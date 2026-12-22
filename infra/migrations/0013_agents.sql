-- B0.7 (`agents.profiles`, `agents.runtime`, `server.gateway`; R3, R4, R16, R27, R29): the
-- agents of a project, their runs, tasks, steps and calls, and the tokens that open the agent
-- door. Run as arcazar_owner. New tables, so no row is filled; row-level security is switched
-- on and forced at the end (D-105).

-- 1. The agents a person adds to a project. The built-in team is read from files. A change is a
-- new version, and old versions stay for the trace, so a row is written once.
CREATE TABLE app.agents (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    agent_id text NOT NULL CHECK (agent_id ~ '^[a-z][a-z0-9-]{1,39}$'),
    version integer NOT NULL CHECK (version >= 1),
    -- Name, what it does, its method, its tools, as `agents.profiles` checked them.
    definition jsonb NOT NULL,
    enabled boolean NOT NULL,
    -- 'person', or 'agent' for one the supervisor proposed, which is never enabled.
    made_by text NOT NULL CHECK (made_by IN ('person', 'agent')),
    person uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, agent_id, version),
    CHECK (made_by = 'person' OR NOT enabled),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- 2. A run: one request of one person.
CREATE TABLE app.agent_runs (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    person uuid NOT NULL,
    request text NOT NULL CHECK (char_length(request) <= 4000),
    -- Where the work starts from: the option that was current, and its last change then.
    base_option uuid NOT NULL,
    base_sequence bigint NOT NULL CHECK (base_sequence >= 0),
    -- 'panel', or 'outside' for a connection of the person's own assistant.
    source text NOT NULL CHECK (source IN ('panel', 'outside')),
    state text NOT NULL CHECK (state IN
        ('running', 'waiting', 'kept', 'discarded', 'finished', 'stopped', 'failed')),
    stopping boolean NOT NULL DEFAULT false,
    round integer NOT NULL DEFAULT 0 CHECK (round >= 0),
    -- The task recommended, the summary and the check of the proposal.
    recommended uuid,
    result jsonb,
    error_code text,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    PRIMARY KEY (account_id, project_id, run_id),
    FOREIGN KEY (account_id, project_id, base_option)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- 3. A task: the work of one agent in a run. The supervisor's own work is task 0.
CREATE TABLE app.agent_tasks (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    task_id uuid NOT NULL,
    run_id uuid NOT NULL,
    number integer NOT NULL CHECK (number >= 0),
    round integer NOT NULL CHECK (round >= 0),
    role text NOT NULL CHECK (role IN ('supervisor', 'worker')),
    agent_id text NOT NULL,
    agent_version text NOT NULL,
    -- The agent as it was when the task began, so a later change of it changes no running task.
    profile jsonb NOT NULL,
    title text NOT NULL,
    request jsonb NOT NULL,
    -- The option the task writes on; none until its first change.
    option_id uuid,
    -- The state the agent last read, on which its next change is made.
    seen_epoch bigint,
    seen_sequence bigint,
    state text NOT NULL CHECK (state IN ('running', 'waiting', 'done', 'failed', 'stopped')),
    attempt integer NOT NULL DEFAULT 1 CHECK (attempt >= 1),
    result jsonb,
    error_code text,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    PRIMARY KEY (account_id, project_id, task_id),
    UNIQUE (account_id, project_id, run_id, number),
    FOREIGN KEY (account_id, project_id, run_id)
        REFERENCES app.agent_runs (account_id, project_id, run_id) ON DELETE CASCADE,
    FOREIGN KEY (account_id, project_id, option_id)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- 4. A step: one question to the model and what the agent did with the answer.
CREATE TABLE app.agent_steps (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    task_id uuid NOT NULL,
    step integer NOT NULL CHECK (step >= 1),
    attempt integer NOT NULL CHECK (attempt >= 1),
    state text NOT NULL CHECK (state IN ('asked', 'replied', 'done')),
    -- What the agent was told before this step beside its calls' results: the checks' findings,
    -- or the reports of a round.
    told text,
    reply jsonb,
    model text,
    created_at timestamptz NOT NULL DEFAULT now(),
    replied_at timestamptz,
    done_at timestamptz,
    PRIMARY KEY (account_id, project_id, task_id, step),
    FOREIGN KEY (account_id, project_id, task_id)
        REFERENCES app.agent_tasks (account_id, project_id, task_id) ON DELETE CASCADE
);

-- 5. A call: one use of a tool by an agent, or one check by the verifier or the checker.
CREATE TABLE app.agent_calls (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    task_id uuid NOT NULL,
    step integer NOT NULL CHECK (step >= 1),
    call integer NOT NULL CHECK (call >= 1),
    -- Who made it: the task's agent, `rule-verifier` or `quality-checker`.
    agent_id text NOT NULL,
    tool text NOT NULL CHECK (char_length(tool) <= 100),
    arguments jsonb NOT NULL,
    state text NOT NULL CHECK (state IN ('running', 'waiting', 'done', 'refused')),
    result jsonb,
    -- The option and the changes it stored there.
    option_id uuid,
    sequences bigint[] NOT NULL DEFAULT '{}',
    -- The job it waits for (a report).
    wait_job uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    done_at timestamptz,
    PRIMARY KEY (account_id, project_id, task_id, step, call),
    FOREIGN KEY (account_id, project_id, task_id)
        REFERENCES app.agent_tasks (account_id, project_id, task_id) ON DELETE CASCADE
);
CREATE INDEX agent_calls_wait ON app.agent_calls (wait_job) WHERE wait_job IS NOT NULL;

-- 6. The tokens. Only a token's hash is kept. A worker's token lives for one step; an outside
-- connection's until it is ended.
CREATE TABLE app.agent_tokens (
    token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    token_id uuid NOT NULL UNIQUE,
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    task_id uuid NOT NULL,
    person uuid NOT NULL,
    label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 100),
    outside boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    ended_at timestamptz,
    FOREIGN KEY (account_id, project_id, task_id)
        REFERENCES app.agent_tasks (account_id, project_id, task_id) ON DELETE CASCADE
);

-- 7. The usage of a run: which run, task and step a call belongs to. A call of a run is set
-- aside before it is made ('reserved', with the most it may use) and settled once by its own
-- record; one whose answer was never saved stays counted at what was set aside ('lost').
ALTER TABLE app.ai_usage
    ADD COLUMN run_id uuid,
    ADD COLUMN task_id uuid,
    ADD COLUMN step integer,
    DROP CONSTRAINT ai_usage_outcome_check,
    ADD CONSTRAINT ai_usage_outcome_check
        CHECK (outcome IN ('ok', 'failed', 'reserved', 'lost')),
    ADD CONSTRAINT ai_usage_run CHECK (
        (run_id IS NULL AND task_id IS NULL AND step IS NULL AND outcome IN ('ok', 'failed'))
        OR (run_id IS NOT NULL AND task_id IS NOT NULL AND step IS NOT NULL)
    );
CREATE INDEX ai_usage_run_calls ON app.ai_usage (account_id, project_id, run_id)
    WHERE run_id IS NOT NULL;
GRANT UPDATE (model, input_tokens, output_tokens, cost_usd, outcome) ON app.ai_usage TO arcazar_app;
CREATE POLICY in_project_settle ON app.ai_usage FOR UPDATE
    USING (account_id = app.current_account() AND project_id = app.current_project())
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());

CREATE FUNCTION app.usage_settled_once() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF OLD.outcome <> 'reserved' OR NEW.outcome = 'reserved' THEN
            RAISE EXCEPTION 'server.gateway.settled_once: a usage record is settled once'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.usage_settled_once() FROM PUBLIC;
CREATE TRIGGER usage_settled_once BEFORE UPDATE ON app.ai_usage
    FOR EACH ROW EXECUTE FUNCTION app.usage_settled_once();

-- 8. Rights and rules. Nothing of a run is deleted by the server, except with its project.
GRANT SELECT, INSERT ON app.agents TO arcazar_app;
GRANT SELECT, INSERT ON app.agent_runs, app.agent_tasks, app.agent_steps, app.agent_calls,
    app.agent_tokens TO arcazar_app;
GRANT UPDATE (state, stopping, round, recommended, result, error_code, error_message, finished_at)
    ON app.agent_runs TO arcazar_app;
GRANT UPDATE (option_id, seen_epoch, seen_sequence, state, attempt, result, error_code,
              error_message, finished_at) ON app.agent_tasks TO arcazar_app;
GRANT UPDATE (state, reply, model, replied_at, done_at) ON app.agent_steps TO arcazar_app;
GRANT UPDATE (state, result, option_id, sequences, wait_job, done_at)
    ON app.agent_calls TO arcazar_app;
GRANT UPDATE (ended_at) ON app.agent_tokens TO arcazar_app;

DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['agents', 'agent_runs', 'agent_tasks', 'agent_steps', 'agent_calls',
                             'agent_tokens']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format('CREATE POLICY in_project_insert ON app.%I FOR INSERT WITH CHECK (%s)',
                       t, rule);
        IF t <> 'agents' THEN
            EXECUTE format(
                'CREATE POLICY in_project_update ON app.%I FOR UPDATE USING (%s) WITH CHECK (%s)',
                t, rule, rule);
        END IF;
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END
$$;

-- A caller's token is looked up before its account is known: the one row whose hash the
-- transaction names, as `users` is read by the sign-in subject.
CREATE POLICY own_token_read ON app.agent_tokens FOR SELECT
    USING (token_hash = nullif(current_setting('app.token_hash', true), ''));

-- 9. What only a person does (D-166): the job worker, whose role inherits the server's rights,
-- may neither keep nor discard a proposal, nor add an enabled agent, nor move the current
-- option. Superusers (the test kit's fixtures) are not the worker.
CREATE FUNCTION app.is_job_worker() RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path = pg_catalog
    AS $$
        SELECT (pg_has_role(session_user, 'arcazar_worker', 'MEMBER')
                OR pg_has_role(current_user, 'arcazar_worker', 'MEMBER'))
           AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname = session_user)
    $$;
REVOKE ALL ON FUNCTION app.is_job_worker() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.is_job_worker() TO arcazar_app;

CREATE FUNCTION app.agent_person_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        refused boolean := false;
    BEGIN
        IF TG_TABLE_NAME = 'agent_runs' THEN
            refused := NEW.state IN ('kept', 'discarded');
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
REVOKE ALL ON FUNCTION app.agent_person_guard() FROM PUBLIC;
CREATE TRIGGER agent_person_guard BEFORE INSERT OR UPDATE ON app.agent_runs
    FOR EACH ROW EXECUTE FUNCTION app.agent_person_guard();
CREATE TRIGGER agent_person_guard BEFORE INSERT ON app.agents
    FOR EACH ROW EXECUTE FUNCTION app.agent_person_guard();
CREATE TRIGGER agent_person_guard BEFORE UPDATE ON app.projects
    FOR EACH ROW EXECUTE FUNCTION app.agent_person_guard();

-- 10. A job whose worker died with no attempt left is told to the module it belongs to, so the
-- jobs that expired are returned.
DROP FUNCTION app.expire_jobs();
-- One at a time, in no fixed order: a job whose end cannot be written down holds up no other.
CREATE FUNCTION app.expire_jobs()
    RETURNS TABLE (job_id uuid, account_id uuid, project_id uuid, kind text, arguments jsonb)
    LANGUAGE plpgsql VOLATILE SECURITY INVOKER
    SET search_path = pg_catalog
    AS $$
    #variable_conflict use_column
    BEGIN
        PERFORM set_config('app.job_claim', 'on', true);
        RETURN QUERY
        UPDATE app.jobs AS j
        SET state = 'failed', error = 'the worker stopped and no attempts are left',
            finished_at = clock_timestamp()
        WHERE j.job_id = (
            SELECT k.job_id FROM app.jobs AS k
            WHERE k.state = 'running' AND k.lease_until < clock_timestamp()
              AND k.attempts >= k.max_attempts
            ORDER BY random() LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING j.job_id, j.account_id, j.project_id, j.kind, j.arguments;
        PERFORM set_config('app.job_claim', '', true);
    END
    $$;
REVOKE ALL ON FUNCTION app.expire_jobs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.expire_jobs() TO arcazar_worker;
