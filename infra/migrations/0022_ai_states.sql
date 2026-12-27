-- B0.29 part 5 (`server.gateway`; R19, R21): what the chat says of the AI. Run as arcazar_owner. No
-- row is changed. The new table is empty; row-level security is switched on and forced (D-105).

-- What the provider last said to the key, other than an answer: it was out of reach, the person's
-- account there has no credit, or its own limit on spending is reached. An answer, or the free
-- test, ends it. That a key is refused stands in `test`.
ALTER TABLE app.ai_keys
    ADD COLUMN trouble text CHECK (trouble IN ('provider_down', 'no_credit', 'provider_limit')),
    ADD COLUMN trouble_at timestamptz,
    ADD CONSTRAINT trouble_has_its_time CHECK ((trouble IS NULL) = (trouble_at IS NULL));

-- Who put the invitation to connect an AI away, in any browser. Not a column of `app.users`: that
-- row changes only while its person signs in.
CREATE TABLE app.ai_invitations (
    account_id uuid NOT NULL,
    user_id uuid NOT NULL REFERENCES app.users (user_id),
    answered_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON app.ai_invitations TO arcazar_app;
CREATE POLICY own_read ON app.ai_invitations FOR SELECT
    USING (account_id = app.current_account());
CREATE POLICY own_insert ON app.ai_invitations FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_delete ON app.ai_invitations FOR DELETE
    USING (account_id = app.current_account());
ALTER TABLE app.ai_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_invitations FORCE ROW LEVEL SECURITY;
