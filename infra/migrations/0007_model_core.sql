-- B0.14 T10 (`infra.migrations`): the model core's tables (R22, R39; D-105, D-117 item 4).
-- Run as arcazar_owner. Each new table has forced row-level security, separate rules for
-- reading and writing, and links that carry the account and the project, as in 0005 and 0006.
-- No existing row is changed: the new columns of the log are empty, or take their default, on
-- the rows written before this file.

-- 1. The log's new columns (section 6.3; Q8, Q9). A row the engine before B0.14 wrote leaves
-- them empty; the core refuses to open such a history (R16).
ALTER TABLE app.commands
    -- The epoch the entry belongs to: 1 for every project, raised only by a restore (Q9).
    ADD COLUMN epoch bigint NOT NULL DEFAULT 1 CHECK (epoch >= 1),
    -- The base (epoch, sequence) the command was made on (section 6.3 rule 3).
    ADD COLUMN base_epoch bigint CHECK (base_epoch >= 1),
    ADD COLUMN base_sequence bigint CHECK (base_sequence >= 0),
    -- SHA-256 of the canonical parameters, 64 hex digits (V7).
    ADD COLUMN params_hash text CHECK (params_hash ~ '^[0-9a-f]{64}$'),
    -- The engine that wrote the entry, such as 0.14.0 (R18).
    ADD COLUMN engine text,
    -- The project's design stage when the entry was written, P0 to P13 (Q14).
    ADD COLUMN design_stage text CHECK (design_stage ~ '^P([0-9]|1[0-3])$'),
    -- The change set the command produced, replayed as facts on opening (R9).
    ADD COLUMN change jsonb,
    ADD CONSTRAINT commands_base_whole CHECK ((base_epoch IS NULL) = (base_sequence IS NULL));

-- Its key becomes (account, project, option, epoch, sequence) (Q8).
ALTER TABLE app.commands DROP CONSTRAINT commands_pkey;
ALTER TABLE app.commands
    ADD CONSTRAINT commands_pkey PRIMARY KEY (account_id, project_id, option_id, epoch, sequence);

-- 2. The text behind each text reference (Q7, R14): per project, one row per text and version,
-- written in the command's transaction and never changed.
CREATE TABLE app.texts (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    text_id text NOT NULL CHECK (text_id ~ '^[0-9a-f]{32}$'),
    version bigint NOT NULL CHECK (version >= 1),
    text text NOT NULL,
    PRIMARY KEY (account_id, project_id, text_id, version),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- 3. Bounded undo, outside saved states (Q13, R10): the undo and redo steps of one actor on one
-- option, in order, written in the command's transaction and trimmed there to 500.
CREATE TABLE app.undo_steps (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    -- The actor: person:<id> or agent:<run>, as the core names it.
    actor text NOT NULL CHECK (actor ~ '^(person|agent):'),
    stack text NOT NULL CHECK (stack IN ('undo', 'redo')),
    -- The step's place on its stack, from 1 at the bottom.
    position integer NOT NULL CHECK (position >= 1),
    step jsonb NOT NULL,
    PRIMARY KEY (account_id, project_id, option_id, actor, stack, position),
    FOREIGN KEY (account_id, project_id, option_id)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- 4. The project's pin (D-117 item 4, R39): the standard catalogue's fingerprint and the office
-- and project layer versions it computes from. Written when the project is made (T11).
CREATE TABLE app.project_pin (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    standard_fingerprint text NOT NULL CHECK (standard_fingerprint ~ '^[0-9a-f]{64}$'),
    -- None when the account or the project has no layer.
    office_version integer CHECK (office_version >= 1),
    project_version integer CHECK (project_version >= 1),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- What the server may do: a text is written once; undo steps are pushed, popped and trimmed;
-- the pin is written at creation and moved by an approved upgrade (T11).
GRANT SELECT, INSERT ON app.texts TO arcazar_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.undo_steps TO arcazar_app;
GRANT SELECT, INSERT ON app.project_pin TO arcazar_app;
GRANT UPDATE (standard_fingerprint, office_version, project_version) ON app.project_pin
    TO arcazar_app;

DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['texts', 'undo_steps', 'project_pin']
    LOOP
        EXECUTE format('CREATE POLICY in_project_read ON app.%I FOR SELECT USING (%s)', t, rule);
        EXECUTE format('CREATE POLICY in_project_insert ON app.%I FOR INSERT WITH CHECK (%s)',
                       t, rule);
        EXECUTE format(
            'CREATE POLICY in_project_update ON app.%I FOR UPDATE USING (%s) WITH CHECK (%s)',
            t, rule, rule);
        EXECUTE format('CREATE POLICY in_project_delete ON app.%I FOR DELETE USING (%s)', t, rule);
        EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t);
    END LOOP;
END
$$;

-- 5. Review of T10, finding 1.1: a pin moves only on a person's approved upgrade (R32). The job
-- worker's role inherits the server's rights, so, as for approvals in 0006, the worker may
-- neither write nor change a pin. Superusers (the test kit's fixtures) are not the worker.
CREATE FUNCTION app.pin_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF (pg_has_role(session_user, 'arcazar_worker', 'MEMBER')
            OR pg_has_role(current_user, 'arcazar_worker', 'MEMBER'))
           AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) THEN
            RAISE EXCEPTION 'server.library.person_only: the job worker cannot write or move a project''s pin'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.pin_guard() FROM PUBLIC;
CREATE TRIGGER pin_guard BEFORE INSERT OR UPDATE ON app.project_pin
    FOR EACH ROW EXECUTE FUNCTION app.pin_guard();

-- 6. Review of T10, finding 2.1: the approval of a catalogue upgrade (`library.upgrade`, the
-- `server.approvals` card, R38) names the preview it approves by its fingerprint; a register
-- rebuild names none. The record still changes only from unused to used, once.
ALTER TABLE app.approvals DROP CONSTRAINT approvals_action_check;
ALTER TABLE app.approvals
    ADD CONSTRAINT approvals_action_check CHECK (action IN ('register.rebuild', 'library.upgrade')),
    ADD COLUMN object text,
    ADD CONSTRAINT approvals_object CHECK (
        (action = 'library.upgrade' AND object IS NOT NULL AND object ~ '^[0-9a-f]{64}$')
        OR (action = 'register.rebuild' AND object IS NULL)
    );

CREATE OR REPLACE FUNCTION app.approval_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        -- The login role (session_user) as well as the current one: SET ROLE changes only the
        -- second, so a worker connection that switches to the server's role is still the worker.
        IF (pg_has_role(session_user, 'arcazar_worker', 'MEMBER')
            OR pg_has_role(current_user, 'arcazar_worker', 'MEMBER'))
           AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) THEN
            RAISE EXCEPTION 'server.approvals.person_only: the job worker cannot record or use an approval'
                USING ERRCODE = '42501';
        END IF;
        IF TG_OP = 'UPDATE' AND (
               OLD.used_at IS NOT NULL OR NEW.used_at IS NULL
               OR (NEW.approval_id, NEW.account_id, NEW.project_id, NEW.option_id, NEW.action,
                   NEW.object, NEW.person, NEW.made_by, NEW.created_at)
                  IS DISTINCT FROM
                  (OLD.approval_id, OLD.account_id, OLD.project_id, OLD.option_id, OLD.action,
                   OLD.object, OLD.person, OLD.made_by, OLD.created_at)) THEN
            RAISE EXCEPTION 'server.approvals.once: an approval changes only from unused to used, once'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
