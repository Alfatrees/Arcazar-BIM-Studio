-- B0.13 module B (`server.approvals`): the server-side record of a person's approval (R16,
-- R17, D-079). An action that needs approval, in this package only `register.rebuild`, is
-- carried out only on a record of the same account, project, option and action, made by a
-- person and not yet used; it is marked used in the action's own transaction. Run as
-- arcazar_owner. Forced row-level security, separate rules for reading and writing, and a link
-- that carries the account and the project, as in 0005.

CREATE TABLE app.approvals (
    approval_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    action text NOT NULL CHECK (action IN ('register.rebuild')),
    -- Who approved: the signed-in person. Every signed caller is a person until B0.7 brings
    -- agents' tokens.
    person uuid NOT NULL,
    made_by text NOT NULL CHECK (made_by IN ('person')),
    created_at timestamptz NOT NULL DEFAULT now(),
    used_at timestamptz,
    FOREIGN KEY (account_id, project_id, option_id)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- The server records an approval and marks it used; it never changes anything else of it.
GRANT SELECT, INSERT ON app.approvals TO arcazar_app;
GRANT UPDATE (used_at) ON app.approvals TO arcazar_app;

DO $$
DECLARE
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    EXECUTE format('CREATE POLICY in_project_read ON app.approvals FOR SELECT USING (%s)', rule);
    EXECUTE format('CREATE POLICY in_project_insert ON app.approvals FOR INSERT WITH CHECK (%s)',
                   rule);
    EXECUTE format(
        'CREATE POLICY in_project_update ON app.approvals FOR UPDATE USING (%s) WITH CHECK (%s)',
        rule, rule);
    EXECUTE format('CREATE POLICY in_project_delete ON app.approvals FOR DELETE USING (%s)', rule);
END
$$;

ALTER TABLE app.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.approvals FORCE ROW LEVEL SECURITY;

-- Review of T7 (D-079): the job worker's role inherits the server's rights, but an approval is
-- a person's act through the server, so the worker may neither write nor use one; and the only
-- change a record may have is from unused to used, once. Superusers (the test kit's fixtures)
-- are not the worker.
CREATE FUNCTION app.approval_guard() RETURNS trigger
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
                   NEW.person, NEW.made_by, NEW.created_at)
                  IS DISTINCT FROM
                  (OLD.approval_id, OLD.account_id, OLD.project_id, OLD.option_id, OLD.action,
                   OLD.person, OLD.made_by, OLD.created_at)) THEN
            RAISE EXCEPTION 'server.approvals.once: an approval changes only from unused to used, once'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.approval_guard() FROM PUBLIC;
CREATE TRIGGER approval_guard BEFORE INSERT OR UPDATE ON app.approvals
    FOR EACH ROW EXECUTE FUNCTION app.approval_guard();
