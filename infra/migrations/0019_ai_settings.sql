-- B0.29 part 1 (`server.gateway`; R4 to R9): the person's keys, the AI settings of an account, and
-- what was spent with a key. Run as arcazar_owner. New tables, so no row is filled; row-level
-- security is switched on and forced at the end (D-105).

-- 1. The keys. `sealed` opens only with a key that stands outside the database, and only for this
-- account, provider and key_id. Only the last four signs are in the clear.
CREATE TABLE app.ai_keys (
    account_id uuid NOT NULL,
    provider text NOT NULL CHECK (provider IN ('anthropic')),
    key_id uuid NOT NULL,
    sealed bytea NOT NULL,
    last_four text NOT NULL CHECK (char_length(last_four) = 4),
    added_by uuid NOT NULL REFERENCES app.users (user_id),
    added_at timestamptz NOT NULL DEFAULT now(),
    -- What the last test said, and when. Not tested yet: both empty.
    test text CHECK (test IN ('ok', 'refused')),
    tested_at timestamptz,
    last_used_at timestamptz,
    PRIMARY KEY (account_id, provider),
    CHECK ((test IS NULL) = (tested_at IS NULL))
);

-- 2. The AI settings of an account. What is empty is as the server has it.
CREATE TABLE app.ai_settings (
    account_id uuid PRIMARY KEY,
    pays text CHECK (pays IN ('plan', 'key')),
    model text CHECK (char_length(model) BETWEEN 1 AND 100),
    -- For when the first model is down.
    spare text CHECK (char_length(spare) BETWEEN 1 AND 100),
    thought text CHECK (thought IN ('low', 'medium', 'high', 'xhigh', 'max')),
    reply_tokens integer CHECK (reply_tokens BETWEEN 1000 AND 32000),
    -- The caps, in rupees. No call that a key pays for is made before a person confirmed them.
    run_rupees integer CHECK (run_rupees BETWEEN 1 AND 500),
    day_rupees integer CHECK (day_rupees BETWEEN 1 AND 100000),
    month_rupees integer CHECK (month_rupees BETWEEN 1 AND 1000000),
    confirmed_by uuid REFERENCES app.users (user_id),
    confirmed_at timestamptz,
    -- "Stop all": no call for a run begun before this.
    stopped_at timestamptz,
    changed_by uuid REFERENCES app.users (user_id),
    changed_at timestamptz NOT NULL DEFAULT now(),
    CHECK (confirmed_at IS NULL OR (confirmed_by IS NOT NULL AND run_rupees IS NOT NULL
        AND day_rupees IS NOT NULL AND month_rupees IS NOT NULL))
);

-- 3. What a key paid for: one line for each call, of the account and not of one project, so that
-- a month's cap counts every project, also one that was deleted since.
CREATE TABLE app.ai_spending (
    account_id uuid NOT NULL,
    call_id uuid NOT NULL,
    project_id uuid NOT NULL,
    run_id uuid NOT NULL,
    agent text NOT NULL CHECK (char_length(agent) BETWEEN 1 AND 40),
    provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 50),
    model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 100),
    -- The day it was set aside, where the server counts its days.
    day date NOT NULL,
    input_tokens integer NOT NULL CHECK (input_tokens >= 0),
    output_tokens integer NOT NULL CHECK (output_tokens >= 0),
    rupees numeric(14, 4) NOT NULL CHECK (rupees >= 0),
    -- The cap of the run when this was set aside: what the self-audit holds the run against.
    run_cap integer NOT NULL CHECK (run_cap BETWEEN 1 AND 500),
    -- 'reserved' while the call is made; 'counted' when nobody could say what it used, and all
    -- that was set aside stays counted.
    outcome text NOT NULL CHECK (outcome IN ('reserved', 'ok', 'failed', 'counted')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, call_id)
);
CREATE INDEX ai_spending_days ON app.ai_spending (account_id, day);

CREATE FUNCTION app.spending_settled_once() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF OLD.outcome <> 'reserved' OR NEW.outcome = 'reserved' THEN
            RAISE EXCEPTION 'server.gateway.settled_once: a line of spending is settled once'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.spending_settled_once() FROM PUBLIC;
CREATE TRIGGER spending_settled_once BEFORE UPDATE ON app.ai_spending
    FOR EACH ROW EXECUTE FUNCTION app.spending_settled_once();

-- 4. Rights and rules. A key may be deleted; a line of spending never.
GRANT SELECT, INSERT, UPDATE, DELETE ON app.ai_keys TO arcazar_app;
GRANT SELECT, INSERT, UPDATE ON app.ai_settings TO arcazar_app;
GRANT SELECT, INSERT ON app.ai_spending TO arcazar_app;
GRANT UPDATE (model, input_tokens, output_tokens, rupees, outcome) ON app.ai_spending
    TO arcazar_app;

CREATE POLICY own_read ON app.ai_keys FOR SELECT USING (account_id = app.current_account());
CREATE POLICY own_insert ON app.ai_keys FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_update ON app.ai_keys FOR UPDATE
    USING (account_id = app.current_account()) WITH CHECK (account_id = app.current_account());
CREATE POLICY own_delete ON app.ai_keys FOR DELETE USING (account_id = app.current_account());
CREATE POLICY own_read ON app.ai_settings FOR SELECT USING (account_id = app.current_account());
CREATE POLICY own_insert ON app.ai_settings FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_update ON app.ai_settings FOR UPDATE
    USING (account_id = app.current_account()) WITH CHECK (account_id = app.current_account());
CREATE POLICY own_read ON app.ai_spending FOR SELECT USING (account_id = app.current_account());
CREATE POLICY own_insert ON app.ai_spending FOR INSERT
    WITH CHECK (account_id = app.current_account());
CREATE POLICY own_update ON app.ai_spending FOR UPDATE
    USING (account_id = app.current_account()) WITH CHECK (account_id = app.current_account());

ALTER TABLE app.ai_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_keys FORCE ROW LEVEL SECURITY;
ALTER TABLE app.ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE app.ai_spending ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_spending FORCE ROW LEVEL SECURITY;
