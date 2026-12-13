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
