-- B0.13 module A (`infra.migrations`): row-level security forced on every table, separate
-- rules for reading and writing, links that carry the account and the project, and the
-- project number (D-105, D-117, D-122 item 1). Run as arcazar_owner.
--
-- Forcing takes effect inside this transaction, so everything that fills existing rows comes
-- before it, at the top. From this file on, the migration runner refuses any file that leaves
-- a table of schema app without forced row-level security.
--
-- A later migration that must fill or change rows across accounts (a data migration) does it
-- inside one file: `ALTER TABLE ... NO FORCE ROW LEVEL SECURITY`, the change, then
-- `ALTER TABLE ... FORCE ROW LEVEL SECURITY` again. If the second step is forgotten, the
-- runner's check after that file refuses it and the file rolls back.

-- 1. The project number (D-117 item 2): a number per account that people can say, P-0001.
-- One counter row per account, taken in the creating transaction: a failed creation rolls its
-- number back, and two creations in one account wait for each other on the row.
CREATE TABLE app.account_counters (
    account_id uuid PRIMARY KEY,
    last_project_number integer NOT NULL CHECK (last_project_number >= 1)
);

ALTER TABLE app.projects ADD COLUMN project_number integer CHECK (project_number >= 1);

-- Projects made before this file: numbered by creation within each account.
UPDATE app.projects AS p
SET project_number = n.number
FROM (
    SELECT project_id,
           row_number() OVER (PARTITION BY account_id ORDER BY created_at, project_id) AS number
    FROM app.projects
) AS n
WHERE p.project_id = n.project_id;

INSERT INTO app.account_counters (account_id, last_project_number)
SELECT account_id, max(project_number) FROM app.projects GROUP BY account_id;

-- The next number of an account, taken from its counter in the caller's transaction.
-- SECURITY INVOKER: the server's role reaches only its own account's counter.
CREATE FUNCTION app.next_project_number(p_account uuid) RETURNS integer
    LANGUAGE sql VOLATILE
    SET search_path = pg_catalog
    AS $$
        INSERT INTO app.account_counters AS c (account_id, last_project_number)
        VALUES (p_account, 1)
        ON CONFLICT (account_id) DO UPDATE SET last_project_number = c.last_project_number + 1
        RETURNING c.last_project_number
    $$;
REVOKE ALL ON FUNCTION app.next_project_number(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.next_project_number(uuid) TO arcazar_app;

-- Every project inserted gets the next number of its account, so every way of making a
-- project (the projects route, the importer) is numbered, and a number sent with the row, such
-- as the one held in an imported archive, is ignored (R15).
CREATE FUNCTION app.number_project() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        NEW.project_number := app.next_project_number(NEW.account_id);
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.number_project() FROM PUBLIC;

CREATE TRIGGER number_project BEFORE INSERT ON app.projects
    FOR EACH ROW EXECUTE FUNCTION app.number_project();

ALTER TABLE app.projects ALTER COLUMN project_number SET NOT NULL;
ALTER TABLE app.projects ADD CONSTRAINT projects_number_once UNIQUE (account_id, project_number);

-- UPDATE is needed: `next_project_number` takes the number with INSERT ... ON CONFLICT DO
-- UPDATE, which requires the UPDATE privilege on the counter.
GRANT SELECT, INSERT, UPDATE ON app.account_counters TO arcazar_app;

-- The server may rename a project or change its state, never its number or its identity.
REVOKE UPDATE ON app.projects FROM arcazar_app;
GRANT UPDATE (name, location_summary, current_option, state) ON app.projects TO arcazar_app;

-- 2. The keys the new links point at.
ALTER TABLE app.options ADD CONSTRAINT options_in_account UNIQUE (account_id, project_id, option_id);
ALTER TABLE app.jobs ADD CONSTRAINT jobs_in_account UNIQUE (account_id, project_id, job_id);

-- 3. Every link between project tables carries the account and the project (R7).
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['commands', 'snapshots', 'elements', 'property_definitions',
                             'register_state']
    LOOP
        EXECUTE format('ALTER TABLE app.%I DROP CONSTRAINT %I', t, t || '_project_id_option_id_fkey');
        EXECUTE format(
            'ALTER TABLE app.%I ADD CONSTRAINT %I FOREIGN KEY (account_id, project_id, option_id)'
            ' REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE',
            t, t || '_option_fkey'
        );
    END LOOP;
END
$$;

-- 4. catalogue_layers: a primary key, and a project layer removed with its project (R8).
-- A row of its own (a surrogate key), as in audit_log: the natural key would need the office
-- layer's empty project folded into a value, which the unique index of 0004 already does.
-- Project-layer rows of projects deleted before this file are unreachable (no project to read
-- them in); the person approved their removal when deleting the project, so they go now, and
-- each removal is written to the audit log (D-123 item 2). Only rows whose project no longer
-- exists at all: a row naming a project of another account is not removed, so the link below
-- fails and this file does not apply.
WITH gone AS (
    DELETE FROM app.catalogue_layers AS l
    WHERE l.project_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM app.projects AS p WHERE p.project_id = l.project_id)
    RETURNING l.account_id, l.project_id
)
INSERT INTO app.audit_log (account_id, project_id, event, detail)
SELECT account_id, project_id, 'catalogue_layers_orphans_removed',
       jsonb_build_object('rows', count(*), 'by', '0005_forced.sql')
FROM gone GROUP BY account_id, project_id;
ALTER TABLE app.catalogue_layers
    ADD COLUMN layer_row bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
-- An office-layer row has no project, so the link does not apply to it (MATCH SIMPLE).
ALTER TABLE app.catalogue_layers ADD CONSTRAINT catalogue_layers_project_fkey
    FOREIGN KEY (account_id, project_id) REFERENCES app.projects (account_id, project_id)
    ON DELETE CASCADE;

-- 5. An export names a job of its own account and project (R9).
ALTER TABLE app.exports ADD CONSTRAINT exports_job_fkey
    FOREIGN KEY (account_id, project_id, job_id) REFERENCES app.jobs (account_id, project_id, job_id);

-- 6. Separate rules for reading and writing (R5): every FOR ALL policy replaced.
DROP POLICY own_user ON app.users;
DROP POLICY own_project ON app.projects;
DROP POLICY own_events ON app.audit_log;
DROP POLICY own_layers ON app.catalogue_layers;
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['options', 'commands', 'snapshots', 'jobs', 'uploads', 'exports',
                             'elements', 'property_definitions', 'register_state']
    LOOP
        EXECUTE format('DROP POLICY in_project ON app.%I', t);
    END LOOP;
END
$$;

-- users: a person's own row, by account, or by sign-in subject while signing in.
CREATE POLICY own_user_read ON app.users FOR SELECT
    USING (
        account_id = app.current_account()
        OR subject = nullif(current_setting('app.subject', true), '')
    );
CREATE POLICY own_user_insert ON app.users FOR INSERT
    WITH CHECK (
        account_id = app.current_account()
        AND subject = nullif(current_setting('app.subject', true), '')
    );
CREATE POLICY own_user_update ON app.users FOR UPDATE
    USING (
        account_id = app.current_account()
        OR subject = nullif(current_setting('app.subject', true), '')
    )
    WITH CHECK (
        account_id = app.current_account()
        AND subject = nullif(current_setting('app.subject', true), '')
    );

-- projects: at account level (listing, creating) or inside one project.
CREATE POLICY own_project_read ON app.projects FOR SELECT
    USING (account_id = app.current_account()
           AND (app.current_project() IS NULL OR project_id = app.current_project()));
CREATE POLICY own_project_insert ON app.projects FOR INSERT
    WITH CHECK (account_id = app.current_account()
                AND (app.current_project() IS NULL OR project_id = app.current_project()));
CREATE POLICY own_project_update ON app.projects FOR UPDATE
    USING (account_id = app.current_account()
           AND (app.current_project() IS NULL OR project_id = app.current_project()))
    WITH CHECK (account_id = app.current_account()
                AND (app.current_project() IS NULL OR project_id = app.current_project()));
CREATE POLICY own_project_delete ON app.projects FOR DELETE
    USING (account_id = app.current_account()
           AND (app.current_project() IS NULL OR project_id = app.current_project()));

-- audit_log: written and read at account level or inside one project; never changed.
CREATE POLICY own_events_read ON app.audit_log FOR SELECT
    USING (account_id = app.current_account()
           AND (app.current_project() IS NULL OR project_id = app.current_project()));
CREATE POLICY own_events_insert ON app.audit_log FOR INSERT
    WITH CHECK (account_id = app.current_account()
                AND (app.current_project() IS NULL OR project_id = app.current_project()));

-- The project tables the server writes: the account and the project must both match.
DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['options', 'commands', 'snapshots', 'jobs', 'uploads', 'exports']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format('CREATE POLICY in_project_insert ON app.%I FOR INSERT WITH CHECK (%s)',
                       t, rule);
        EXECUTE format(
            'CREATE POLICY in_project_update ON app.%I FOR UPDATE USING (%s) WITH CHECK (%s)',
            t, rule, rule);
        EXECUTE format('CREATE POLICY in_project_delete ON app.%I FOR DELETE USING (%s)', t, rule);
    END LOOP;
END
$$;

-- The register's tables: read by the server; written only by the six register functions,
-- which run as arcazar_owner (SECURITY DEFINER) and are subject to these rules now that the
-- tables are forced. The server's role has no write grant on them.
DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['elements', 'property_definitions', 'register_state']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format(
            'CREATE POLICY register_insert ON app.%I FOR INSERT TO arcazar_owner WITH CHECK (%s)',
            t, rule);
        EXECUTE format(
            'CREATE POLICY register_update ON app.%I FOR UPDATE TO arcazar_owner'
            ' USING (%s) WITH CHECK (%s)', t, rule, rule);
        EXECUTE format(
            'CREATE POLICY register_delete ON app.%I FOR DELETE TO arcazar_owner USING (%s)',
            t, rule);
    END LOOP;
END
$$;

-- catalogue_layers: the office layer is read from any project of the account, and written
-- only with no project set; a project layer is read and written only in its own project (R6).
CREATE POLICY own_layers_read ON app.catalogue_layers FOR SELECT
    USING (account_id = app.current_account()
           AND (project_id IS NULL OR project_id = app.current_project()));
CREATE POLICY own_layers_insert ON app.catalogue_layers FOR INSERT
    WITH CHECK (account_id = app.current_account()
                AND project_id IS NOT DISTINCT FROM app.current_project());

-- account_counters: an account's own counter only.
CREATE POLICY own_counter_read ON app.account_counters FOR SELECT
    USING (account_id = app.current_account());
CREATE POLICY own_counter_insert ON app.account_counters FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_counter_update ON app.account_counters FOR UPDATE
    USING (account_id = app.current_account())
    WITH CHECK (account_id = app.current_account());

-- 7. The job queue (R3, D-122 item 1). The claim and the expiry look across accounts. They
-- now run with the caller's rights (SECURITY INVOKER), and the only caller allowed is the
-- worker's role. The worker's role is trusted to see every job: one rule, for arcazar_worker
-- alone, lets it read and update any job while `app.job_claim` is 'on'. Each of the two
-- functions sets it on entry and clears it before it returns (an error aborts the transaction,
-- setting and all). Any login can set a custom setting, so the flag is not a barrier against
-- the worker: it only keeps the worker's ordinary, project-bound work from reading other jobs
-- by accident. The rule is written as a SELECT and an UPDATE policy, since no policy may cover
-- both (R5). The server's role is not a member of arcazar_worker (the worker is a member of
-- the server's role, not the other way round), so the rule never reaches the server, whatever
-- it sets. A job's identity, account and project never change, for any role (trigger below),
-- so the worker's rule cannot move a job into another project or account.
CREATE FUNCTION app.job_identity_fixed() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF NEW.job_id IS DISTINCT FROM OLD.job_id
           OR NEW.account_id IS DISTINCT FROM OLD.account_id
           OR NEW.project_id IS DISTINCT FROM OLD.project_id THEN
            RAISE EXCEPTION 'server.jobs.identity_fixed: a job keeps its id, account and project'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.job_identity_fixed() FROM PUBLIC;
CREATE TRIGGER job_identity_fixed BEFORE UPDATE ON app.jobs
    FOR EACH ROW EXECUTE FUNCTION app.job_identity_fixed();

CREATE POLICY worker_claim_read ON app.jobs FOR SELECT TO arcazar_worker
    USING (current_setting('app.job_claim', true) = 'on');
CREATE POLICY worker_claim_update ON app.jobs FOR UPDATE TO arcazar_worker
    USING (current_setting('app.job_claim', true) = 'on')
    WITH CHECK (current_setting('app.job_claim', true) = 'on');

CREATE OR REPLACE FUNCTION app.claim_job(lease_seconds integer)
    RETURNS TABLE (job_id uuid, account_id uuid, project_id uuid, kind text, arguments jsonb,
                   attempts integer)
    LANGUAGE plpgsql VOLATILE SECURITY INVOKER
    SET search_path = pg_catalog
    AS $$
    #variable_conflict use_column
    BEGIN
        PERFORM set_config('app.job_claim', 'on', true);
        RETURN QUERY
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
        RETURNING j.job_id, j.account_id, j.project_id, j.kind, j.arguments, j.attempts;
        PERFORM set_config('app.job_claim', '', true);
    END
    $$;
REVOKE ALL ON FUNCTION app.claim_job(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.claim_job(integer) TO arcazar_worker;

CREATE OR REPLACE FUNCTION app.expire_jobs() RETURNS void
    LANGUAGE plpgsql VOLATILE SECURITY INVOKER
    SET search_path = pg_catalog
    AS $$
    BEGIN
        PERFORM set_config('app.job_claim', 'on', true);
        UPDATE app.jobs
        SET state = 'failed', error = 'the worker stopped and no attempts are left',
            finished_at = clock_timestamp()
        WHERE state = 'running' AND lease_until < clock_timestamp()
          AND attempts >= max_attempts;
        PERFORM set_config('app.job_claim', '', true);
    END
    $$;
REVOKE ALL ON FUNCTION app.expire_jobs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.expire_jobs() TO arcazar_worker;

-- 8. Row-level security switched on and forced on every table of schema app (R1), the owner
-- included. Last, after every row above is filled.
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN SELECT c.relname FROM pg_class c
             WHERE c.relnamespace = 'app'::regnamespace AND c.relkind IN ('r', 'p')
    LOOP
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END
$$;
