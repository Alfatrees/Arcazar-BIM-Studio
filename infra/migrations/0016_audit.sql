-- B0.9 (`server.audit`; R19, R22, R30, R31; D-184): the tables of the self-audit, and what a kept
-- repair needs from the tables before it. Run as arcazar_owner. No row is filled or changed;
-- row-level security is switched on and forced on every new table at the end (D-105).

-- 1. Rule results: a further row at a sequence that has one. The newest counts, and a row is
-- still never changed.
ALTER TABLE app.project_rule_result
    ADD COLUMN result_row bigint GENERATED ALWAYS AS IDENTITY,
    DROP CONSTRAINT project_rule_result_pkey,
    ADD PRIMARY KEY (account_id, project_id, option_id, sequence, result_row);

-- 2. A finished task's two fingerprints (IMP-130): of its option's state, and of its result.
ALTER TABLE app.agent_tasks
    ADD COLUMN state_hash text CHECK (char_length(state_hash) BETWEEN 1 AND 128),
    ADD COLUMN result_hash text CHECK (char_length(result_hash) BETWEEN 1 AND 128);
GRANT UPDATE (state_hash, result_hash) ON app.agent_tasks TO arcazar_app;

-- 3. What a person typed for a job (FF-36, INV-24): the job carries ids, dates and fixed words.
CREATE TABLE app.job_texts (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    job_id uuid NOT NULL,
    field text NOT NULL CHECK (field ~ '^[a-z_]{1,40}$'),
    text text NOT NULL CHECK (char_length(text) <= 2000),
    PRIMARY KEY (account_id, project_id, job_id, field),
    FOREIGN KEY (account_id, project_id, job_id)
        REFERENCES app.jobs (account_id, project_id, job_id) ON DELETE CASCADE
);

-- 4. The self-audit switched off by a person for their account. No row: it is on.
CREATE TABLE app.audit_switch (
    account_id uuid PRIMARY KEY,
    is_off boolean NOT NULL,
    changed_at timestamptz NOT NULL DEFAULT now()
);

-- 5. One row per project: how often changes were saved, how far the audits have come, and since
-- when something waits to be audited.
CREATE TABLE app.audit_marks (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    changes bigint NOT NULL DEFAULT 0 CHECK (changes >= 0),
    -- The count the last audit after a save, and the last whole audit, began with.
    audited bigint NOT NULL DEFAULT 0,
    audited_whole bigint NOT NULL DEFAULT 0,
    first_change timestamptz,
    last_change timestamptz,
    whole_at timestamptz NOT NULL DEFAULT now(),
    -- What ended and asks for an audit at the worker's next look: a run, a report, an export.
    -- Also an audit that was asked for while another one ran.
    asked text CHECK (asked IN
        ('save', 'agent_run', 'report', 'export', 'request', 'night', 'repair')),
    -- Set while an audit that the worker queued by itself waits to begin.
    waiting_since timestamptz,
    -- Set while an audit runs: none is queued beside it.
    running_since timestamptz,
    PRIMARY KEY (account_id, project_id),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- Counts a save once per transaction, at its very end (deferred), so the row is held for a
-- moment only and no save waits for another option's. A fault here never stops a change: the
-- block undoes its own work alone.
CREATE FUNCTION app.audit_count_change() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        account text := current_setting('app.account', true);
        project text := current_setting('app.project', true);
    BEGIN
        IF current_setting('app.audit_counted', true) = NEW.project_id::text THEN
            RETURN NULL;
        END IF;
        -- The transaction may have moved on to other work: count in the change's own project.
        PERFORM set_config('app.account', NEW.account_id::text, true),
                set_config('app.project', NEW.project_id::text, true);
        INSERT INTO app.audit_marks AS m
            (account_id, project_id, changes, first_change, last_change)
        VALUES (NEW.account_id, NEW.project_id, 1, clock_timestamp(), clock_timestamp())
        ON CONFLICT (account_id, project_id) DO UPDATE
            SET changes = m.changes + 1,
                first_change = coalesce(m.first_change, clock_timestamp()),
                last_change = clock_timestamp();
        PERFORM set_config('app.audit_counted', NEW.project_id::text, true),
                set_config('app.account', coalesce(account, ''), true),
                set_config('app.project', coalesce(project, ''), true);
        RETURN NULL;
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'server.audit: a change was not counted (%)', SQLSTATE;
        RETURN NULL;
    END
    $$;
REVOKE ALL ON FUNCTION app.audit_count_change() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER audit_count_change AFTER INSERT ON app.commands
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION app.audit_count_change();

-- 6. An audit that ran, or runs.
CREATE TABLE app.audit_runs (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    audit_id uuid NOT NULL,
    reason text NOT NULL CHECK (reason IN
        ('save', 'agent_run', 'report', 'export', 'request', 'night', 'repair')),
    whole boolean NOT NULL,
    state text NOT NULL CHECK (state IN ('running', 'done', 'failed')),
    -- {option: the last change audited}
    sequences jsonb NOT NULL DEFAULT '{}',
    -- {option or project: {check: its state}}, and how many objects each check looked at.
    checks jsonb NOT NULL DEFAULT '{}',
    counts jsonb NOT NULL DEFAULT '{}',
    -- The reports and runs that count as looked at from this audit on.
    seen jsonb NOT NULL DEFAULT '[]',
    began_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    finished_at timestamptz,
    PRIMARY KEY (account_id, project_id, audit_id),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);
-- What an agent's task did, for the checks of its words.
CREATE INDEX commands_by_agent_run ON app.commands (account_id, project_id, author_agent_run)
    WHERE author_agent_run IS NOT NULL;
CREATE INDEX audit_runs_newest ON app.audit_runs (account_id, project_id, began_at DESC);

-- 7. The issues. `matched_by` names the check, the option and the place, so the same finding is
-- the same issue whenever it returns (R12).
CREATE TABLE app.issues (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    issue_id uuid NOT NULL,
    number integer NOT NULL CHECK (number >= 1),
    matched_by text NOT NULL CHECK (char_length(matched_by) BETWEEN 1 AND 500),
    check_id text NOT NULL CHECK (char_length(check_id) BETWEEN 1 AND 100),
    module text NOT NULL CHECK (char_length(module) BETWEEN 1 AND 100),
    kind text NOT NULL CHECK (kind IN ('project', 'content', 'application', 'outside')),
    severity text NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
    option_id uuid,
    -- The run, report or job the finding is about, if any.
    subject uuid,
    place text NOT NULL,
    -- {expected, found, name, since, sequence, needs, and what the check adds}
    evidence jsonb NOT NULL,
    repairable text NOT NULL CHECK (repairable IN ('yes', 'partly', 'no')),
    state text NOT NULL CHECK (state IN ('open', 'fixing', 'proposed', 'fixed', 'partly fixed',
                                         'not fixed', 'reopened', 'dismissed')),
    dismissed_because text CHECK (char_length(dismissed_because) BETWEEN 1 AND 1000),
    times_reopened integer NOT NULL DEFAULT 0,
    -- How it was first closed: by a kept repair at the first try, or otherwise.
    fixed_first_time boolean,
    found_at timestamptz NOT NULL DEFAULT now(),
    changed_at timestamptz NOT NULL DEFAULT now(),
    fixed_at timestamptz,
    PRIMARY KEY (account_id, project_id, issue_id),
    UNIQUE (account_id, project_id, number),
    UNIQUE (account_id, project_id, matched_by),
    CHECK ((state = 'dismissed') = (dismissed_because IS NOT NULL)),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE,
    FOREIGN KEY (account_id, project_id, option_id)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- 8. What happened to an issue, in order; the newest are the messages of the screen.
CREATE TABLE app.issue_messages (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    message_row bigint GENERATED ALWAYS AS IDENTITY,
    issue_id uuid NOT NULL,
    state text NOT NULL,
    words text NOT NULL CHECK (char_length(words) <= 2000),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (account_id, project_id, message_row),
    FOREIGN KEY (account_id, project_id, issue_id)
        REFERENCES app.issues (account_id, project_id, issue_id) ON DELETE CASCADE
);

-- 9. A repair: what is proposed, every step with its check before and after, and what a kept
-- one replaced outside the model.
CREATE TABLE app.repairs (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    repair_id uuid NOT NULL,
    issue_id uuid NOT NULL,
    asked_by uuid NOT NULL,
    state text NOT NULL CHECK (state IN
        ('running', 'proposed', 'kept', 'refused', 'not fixed')),
    -- {act, and its command or its subject}: what Keep carries out, and its fingerprint.
    act jsonb,
    act_hash text,
    before jsonb,
    after jsonb,
    replaced jsonb,
    steps jsonb NOT NULL DEFAULT '[]',
    reason text CHECK (char_length(reason) <= 2000),
    decided_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    PRIMARY KEY (account_id, project_id, repair_id),
    CHECK (state NOT IN ('kept', 'refused') OR decided_by IS NOT NULL),
    FOREIGN KEY (account_id, project_id, issue_id)
        REFERENCES app.issues (account_id, project_id, issue_id) ON DELETE CASCADE
);
-- One repair of an issue at a time.
CREATE UNIQUE INDEX repairs_one_at_a_time ON app.repairs (account_id, project_id, issue_id)
    WHERE state IN ('running', 'proposed');

-- 10. A report's files made again (`server.reports`). Only added to: the newest is read, and the
-- first files stay stored.
CREATE TABLE app.report_remakes (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    remake_row bigint GENERATED ALWAYS AS IDENTITY,
    report_id uuid NOT NULL,
    repair_id uuid NOT NULL,
    pdf_path text NOT NULL,
    xlsx_path text NOT NULL,
    manifest_path text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, remake_row),
    UNIQUE (account_id, project_id, repair_id),
    FOREIGN KEY (account_id, project_id, report_id)
        REFERENCES app.reports (account_id, project_id, report_id) ON DELETE CASCADE,
    FOREIGN KEY (account_id, project_id, repair_id)
        REFERENCES app.repairs (account_id, project_id, repair_id) ON DELETE CASCADE
);

-- 11. Only a person keeps or refuses a repair (R30, D-166): the job worker's login is refused,
-- and so is its naming of who decided. A decided repair is final, for every login: its row is
-- never changed again.
CREATE FUNCTION app.repair_person_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF TG_OP = 'UPDATE' AND OLD.state IN ('kept', 'refused') THEN
            RAISE EXCEPTION 'server.audit.decided: a repair that was kept or refused stays so'
                USING ERRCODE = '42501';
        END IF;
        IF (NEW.state IN ('kept', 'refused') OR NEW.decided_by IS NOT NULL)
           AND app.is_job_worker() THEN
            RAISE EXCEPTION 'server.audit.person_only: only a person keeps or refuses a repair'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.repair_person_guard() FROM PUBLIC;
CREATE TRIGGER repair_person_guard BEFORE INSERT OR UPDATE ON app.repairs
    FOR EACH ROW EXECUTE FUNCTION app.repair_person_guard();

-- Nor does the worker put a report's new files in use.
CREATE FUNCTION app.remake_person_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF app.is_job_worker() THEN
            RAISE EXCEPTION 'server.audit.person_only: only a person keeps or refuses a repair'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.remake_person_guard() FROM PUBLIC;
CREATE TRIGGER remake_person_guard BEFORE INSERT ON app.report_remakes
    FOR EACH ROW EXECUTE FUNCTION app.remake_person_guard();

-- 12. Rights and rules. Nothing is deleted by the server, except with its project.
GRANT SELECT, INSERT ON app.job_texts, app.issue_messages, app.report_remakes TO arcazar_app;
GRANT SELECT, INSERT, UPDATE ON app.audit_switch, app.audit_marks TO arcazar_app;
GRANT SELECT, INSERT ON app.audit_runs, app.issues, app.repairs TO arcazar_app;
GRANT UPDATE (state, sequences, checks, counts, seen, finished_at) ON app.audit_runs TO arcazar_app;
GRANT UPDATE (evidence, repairable, state, dismissed_because, times_reopened, fixed_first_time,
              changed_at, fixed_at) ON app.issues TO arcazar_app;
GRANT UPDATE (state, act, act_hash, before, after, replaced, steps, reason, decided_by,
              finished_at) ON app.repairs TO arcazar_app;

DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['job_texts', 'audit_marks', 'audit_runs', 'issues',
                             'issue_messages', 'repairs', 'report_remakes']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format('CREATE POLICY in_project_insert ON app.%I FOR INSERT WITH CHECK (%s)',
                       t, rule);
        IF t IN ('audit_marks', 'audit_runs', 'issues', 'repairs') THEN
            EXECUTE format(
                'CREATE POLICY in_project_update ON app.%I FOR UPDATE USING (%s) WITH CHECK (%s)',
                t, rule, rule);
        END IF;
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END
$$;

CREATE POLICY own_switch_read ON app.audit_switch FOR SELECT
    USING (account_id = app.current_account());
CREATE POLICY own_switch_insert ON app.audit_switch FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_switch_update ON app.audit_switch FOR UPDATE
    USING (account_id = app.current_account()) WITH CHECK (account_id = app.current_account());
ALTER TABLE app.audit_switch ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_switch FORCE ROW LEVEL SECURITY;

-- 13. Which project's audit is due, across accounts, for the worker alone: as `app.claim_job`
-- (0005, item 7), a flag set and cleared inside the function and a rule for the worker's role
-- that opens this one table for reading. The answer is an identity and nothing else.
-- At once when a run, a report or an export has ended. After saves: when they have paused for a
-- minute, or ten minutes after the first. Every night:
-- when something changed since the last whole audit, a day or more ago. None while one that was
-- queued this way still waits, so audits never fill the lanes; a wait of ten minutes is over.
CREATE POLICY worker_due_read ON app.audit_marks FOR SELECT TO arcazar_worker
    USING (current_setting('app.audit_due', true) = 'on');

CREATE FUNCTION app.audits_due(nightly boolean)
    RETURNS TABLE (account_id uuid, project_id uuid)
    LANGUAGE plpgsql VOLATILE SECURITY INVOKER
    SET search_path = pg_catalog
    AS $$
    #variable_conflict use_column
    DECLARE
        at timestamptz := clock_timestamp();
    BEGIN
        PERFORM set_config('app.audit_due', 'on', true);
        RETURN QUERY
        SELECT m.account_id, m.project_id FROM app.audit_marks AS m
        WHERE NOT EXISTS (SELECT 1 FROM app.audit_marks AS w
                          WHERE w.waiting_since > at - interval '10 minutes')
          AND coalesce(m.running_since < at - interval '10 minutes', true)
          AND CASE WHEN nightly
              THEN m.changes > m.audited_whole AND m.whole_at < at - interval '1 day'
              ELSE m.asked IS NOT NULL
                   OR (m.changes > m.audited
                       AND (m.last_change < at - interval '1 minute'
                            OR m.first_change < at - interval '10 minutes'))
              END
        ORDER BY m.first_change, m.project_id
        LIMIT 1;
        PERFORM set_config('app.audit_due', '', true);
    END
    $$;
REVOKE ALL ON FUNCTION app.audits_due(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.audits_due(boolean) TO arcazar_worker;
