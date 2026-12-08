-- B0.4: separation enforced by the database (specification section 5, "How separation is
-- enforced"). Run as arcazar_owner.
--
-- The server sets, inside each transaction, with set_config(..., true):
--   app.account  the account of the verified session
--   app.project  the project of the route, or empty for account-level work
--   app.subject  the sign-in subject, only while signing in
-- A setting that is missing or empty matches nothing, so a query with no settings sees no rows.

CREATE FUNCTION app.setting_uuid(name text) RETURNS uuid
    LANGUAGE sql STABLE
    SET search_path = pg_catalog
    AS $$ SELECT nullif(current_setting(name, true), '')::uuid $$;

CREATE FUNCTION app.current_account() RETURNS uuid
    LANGUAGE sql STABLE
    SET search_path = pg_catalog
    AS $$ SELECT app.setting_uuid('app.account') $$;

CREATE FUNCTION app.current_project() RETURNS uuid
    LANGUAGE sql STABLE
    SET search_path = pg_catalog
    AS $$ SELECT app.setting_uuid('app.project') $$;

GRANT EXECUTE ON FUNCTION app.setting_uuid(text), app.current_account(), app.current_project()
    TO arcazar_app;

-- users: a person's own row, by account, or by sign-in subject while signing in.
ALTER TABLE app.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_user ON app.users
    USING (
        account_id = app.current_account()
        OR subject = nullif(current_setting('app.subject', true), '')
    )
    WITH CHECK (
        account_id = app.current_account()
        AND subject = nullif(current_setting('app.subject', true), '')
    );

-- projects and audit_log: readable at account level (listing) or inside one project.
ALTER TABLE app.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_project ON app.projects
    USING (
        account_id = app.current_account()
        AND (app.current_project() IS NULL OR project_id = app.current_project())
    );

ALTER TABLE app.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_events ON app.audit_log
    USING (
        account_id = app.current_account()
        AND (app.current_project() IS NULL OR project_id = app.current_project())
    );

-- Every other table: the account and the project must both match.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['options', 'commands', 'snapshots', 'jobs', 'uploads', 'exports']
    LOOP
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format(
            'CREATE POLICY in_project ON app.%I USING ('
            'account_id = app.current_account() AND project_id = app.current_project())',
            t
        );
    END LOOP;
END
$$;

GRANT SELECT, INSERT, UPDATE ON app.users TO arcazar_app;
GRANT SELECT, INSERT, UPDATE, DELETE
    ON app.projects, app.options, app.commands, app.snapshots, app.jobs, app.uploads, app.exports
    TO arcazar_app;
GRANT SELECT, INSERT ON app.audit_log TO arcazar_app;

-- The job worker's claim: the one place that looks across accounts. It takes the oldest job
-- that is waiting, or whose lease ran out while running (a worker that died), and returns
-- that one row. The worker then sets the row's account and project before anything else.
-- Runs as the owner, which row-level security does not apply to (the tables are not FORCEd).
CREATE FUNCTION app.claim_job(lease_seconds integer)
    RETURNS TABLE (job_id uuid, account_id uuid, project_id uuid, kind text, arguments jsonb,
                   attempts integer)
    LANGUAGE sql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
        UPDATE app.jobs AS j
        SET state = 'running',
            attempts = j.attempts + 1,
            lease_until = clock_timestamp() + make_interval(secs => lease_seconds),
            started_at = clock_timestamp()
        WHERE j.job_id = (
            SELECT w.job_id FROM app.jobs AS w
            WHERE w.attempts < w.max_attempts
              AND (w.state = 'queued'
                   OR (w.state = 'running' AND w.lease_until < clock_timestamp()))
            ORDER BY w.created_at
            FOR UPDATE SKIP LOCKED
            LIMIT 1
        )
        RETURNING j.job_id, j.account_id, j.project_id, j.kind, j.arguments, j.attempts
    $$;
REVOKE ALL ON FUNCTION app.claim_job(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.claim_job(integer) TO arcazar_worker;

-- A job whose lease ran out on its last attempt is failed by the same rule, so it does not
-- stay "running" for ever. Also account-blind; it changes state only, and returns nothing.
CREATE FUNCTION app.expire_jobs() RETURNS void
    LANGUAGE sql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
        UPDATE app.jobs
        SET state = 'failed', error = 'the worker stopped and no attempts are left',
            finished_at = clock_timestamp()
        WHERE state = 'running' AND lease_until < clock_timestamp()
          AND attempts >= max_attempts
    $$;
REVOKE ALL ON FUNCTION app.expire_jobs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.expire_jobs() TO arcazar_worker;
