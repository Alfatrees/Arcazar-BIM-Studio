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
GRANT UPDATE (title, request) ON app.agent_tasks TO arcazar_app;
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

-- 4. Which projects hold words past their time, across accounts, for the worker alone: as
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
