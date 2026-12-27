-- B0.29 part 4 (`server.gateway`, `agents.runtime`; R14 to R16): what a person decided for the AI of
-- a project, what the last run sent, and talks whose words were deleted. Run as arcazar_owner. No
-- row is filled; row-level security is switched on and forced at the end (D-105).

-- 1. The AI of a project. No row: it is on, and talks are kept for 180 days.
CREATE TABLE app.project_ai (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    is_off boolean NOT NULL DEFAULT false,
    keep_days integer NOT NULL DEFAULT 180 CHECK (keep_days BETWEEN 1 AND 3650),
    changed_by uuid NOT NULL REFERENCES app.users (user_id),
    changed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- 2. Each request to a provider, whole: of the last run and of the last research of a project.
CREATE TABLE app.ai_sent (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    sent_id uuid NOT NULL,
    job_id uuid NOT NULL,
    -- Empty for a research.
    run_id uuid,
    agent text NOT NULL CHECK (char_length(agent) BETWEEN 1 AND 40),
    task integer,
    step integer,
    provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 50),
    model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 100),
    -- As it was sent: `json` keeps every sign and the order. Never a key, which goes beside it.
    body json NOT NULL,
    sent_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (account_id, project_id, sent_id),
    FOREIGN KEY (account_id, project_id, run_id)
        REFERENCES app.agent_runs (account_id, project_id, run_id) ON DELETE CASCADE,
    FOREIGN KEY (account_id, project_id, job_id)
        REFERENCES app.jobs (account_id, project_id, job_id) ON DELETE CASCADE
);

-- 3. A talk whose words were deleted. Its row stays, for the usage, the approvals and the history of
-- the design that point to it.
ALTER TABLE app.agent_runs ADD COLUMN forgotten_at timestamptz,
    ADD CONSTRAINT agent_runs_forgotten CHECK (
        forgotten_at IS NULL OR (request = '' AND state NOT IN ('running', 'waiting')));

GRANT SELECT, INSERT ON app.project_ai TO arcazar_app;
GRANT UPDATE (is_off, keep_days, changed_by, changed_at) ON app.project_ai TO arcazar_app;
GRANT SELECT, INSERT, DELETE ON app.ai_sent TO arcazar_app;
GRANT UPDATE (request, forgotten_at) ON app.agent_runs TO arcazar_app;
GRANT UPDATE (title, request, profile) ON app.agent_tasks TO arcazar_app;
GRANT UPDATE (told) ON app.agent_steps TO arcazar_app;
GRANT UPDATE (arguments) ON app.agent_calls TO arcazar_app;
GRANT UPDATE (label) ON app.agent_tokens TO arcazar_app;

DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['project_ai', 'ai_sent']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format('CREATE POLICY in_project_insert ON app.%I FOR INSERT WITH CHECK (%s)',
                       t, rule);
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END
$$;
CREATE POLICY in_project_update ON app.project_ai FOR UPDATE
    USING (account_id = app.current_account() AND project_id = app.current_project())
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());
CREATE POLICY in_project_delete ON app.ai_sent FOR DELETE
    USING (account_id = app.current_account() AND project_id = app.current_project());

-- 4. These rights are for deleting alone: the words of a talk go, and no others come in their place.
-- A superuser (the test kit's fixtures) is not the server, as in 0013, item 9.
CREATE FUNCTION app.words_only_go() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        wrong boolean := false;
        bare jsonb := '{"method": "", "purpose": "", "rules": []}';
    BEGIN
        IF TG_TABLE_NAME = 'agent_runs' THEN
            wrong := (NEW.request IS DISTINCT FROM OLD.request AND NEW.request <> '')
                OR (OLD.forgotten_at IS NOT NULL
                    AND NEW.forgotten_at IS DISTINCT FROM OLD.forgotten_at);
        ELSIF TG_TABLE_NAME = 'agent_tasks' THEN
            wrong := (NEW.title IS DISTINCT FROM OLD.title AND NEW.title <> '')
                OR (NEW.request IS DISTINCT FROM OLD.request
                    AND NEW.request NOT IN ('{}', jsonb_build_object('after', OLD.request->'after')))
                OR (NEW.profile IS DISTINCT FROM OLD.profile
                    AND NEW.profile NOT IN (
                        OLD.profile || bare || '{"name": "An assistant of a person"}',
                        OLD.profile || bare || '{"name": "An agent that was tried"}'));
        ELSIF TG_TABLE_NAME = 'agent_steps' THEN
            wrong := NEW.told IS DISTINCT FROM OLD.told AND NEW.told IS NOT NULL;
        ELSE
            wrong := NEW.arguments IS DISTINCT FROM OLD.arguments AND NEW.arguments <> '{}';
        END IF;
        IF wrong
            AND NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname = session_user) THEN
            RAISE EXCEPTION 'agents.runtime.words_only_go: the words of a talk are only deleted'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.words_only_go() FROM PUBLIC;
CREATE TRIGGER words_only_go BEFORE UPDATE OF request, forgotten_at ON app.agent_runs
    FOR EACH ROW EXECUTE FUNCTION app.words_only_go();
CREATE TRIGGER words_only_go BEFORE UPDATE OF title, request, profile ON app.agent_tasks
    FOR EACH ROW EXECUTE FUNCTION app.words_only_go();
CREATE TRIGGER words_only_go BEFORE UPDATE OF told ON app.agent_steps
    FOR EACH ROW EXECUTE FUNCTION app.words_only_go();
CREATE TRIGGER words_only_go BEFORE UPDATE OF arguments ON app.agent_calls
    FOR EACH ROW EXECUTE FUNCTION app.words_only_go();

-- 5. Only a person keeps or discards (0013, item 9). The worker may still clear the words of a run
-- that a person kept or discarded: what is refused is that it becomes so, or that another of its tasks is chosen.
CREATE OR REPLACE FUNCTION app.agent_person_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        refused boolean := false;
    BEGIN
        IF TG_TABLE_NAME = 'agent_runs' THEN
            refused := NEW.state IN ('kept', 'discarded');
            IF TG_OP = 'UPDATE' THEN
                refused := refused AND (NEW.state IS DISTINCT FROM OLD.state
                    OR NEW.recommended IS DISTINCT FROM OLD.recommended);
            END IF;
        ELSIF TG_TABLE_NAME = 'agents' THEN
            refused := NEW.enabled OR NEW.made_by = 'person';
        ELSE
            refused := NEW.current_option IS DISTINCT FROM OLD.current_option;
        END IF;
        IF refused AND app.is_job_worker() THEN
            RAISE EXCEPTION 'agents.runtime.person_only: only a person does this'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;

-- 6. Which projects hold words past their time, across accounts, for the worker alone: as
-- `app.audits_due` (0016, item 13). The answer is an identity and nothing else.
CREATE POLICY worker_due_read ON app.agent_runs FOR SELECT TO arcazar_worker
    USING (current_setting('app.talks_due', true) = 'on');
CREATE POLICY worker_due_read ON app.ai_sent FOR SELECT TO arcazar_worker
    USING (current_setting('app.talks_due', true) = 'on');
CREATE POLICY worker_due_read ON app.project_ai FOR SELECT TO arcazar_worker
    USING (current_setting('app.talks_due', true) = 'on');

CREATE FUNCTION app.talks_due() RETURNS TABLE (account_id uuid, project_id uuid)
    LANGUAGE plpgsql VOLATILE SECURITY INVOKER
    SET search_path = pg_catalog
    AS $$
    #variable_conflict use_column
    BEGIN
        PERFORM set_config('app.talks_due', 'on', true);
        RETURN QUERY
        SELECT DISTINCT w.account_id, w.project_id FROM (
            SELECT r.account_id, r.project_id, coalesce(r.finished_at, r.created_at) AS at
            FROM app.agent_runs AS r
            WHERE r.forgotten_at IS NULL AND r.state NOT IN ('running', 'waiting')
            UNION ALL
            SELECT s.account_id, s.project_id, s.sent_at FROM app.ai_sent AS s
            WHERE s.run_id IS NULL
        ) AS w
        LEFT JOIN app.project_ai AS p
            ON p.account_id = w.account_id AND p.project_id = w.project_id
        WHERE w.at < now() - make_interval(days => coalesce(p.keep_days, 180))
        LIMIT 500;
        PERFORM set_config('app.talks_due', '', true);
    END
    $$;
REVOKE ALL ON FUNCTION app.talks_due() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.talks_due() TO arcazar_worker;
