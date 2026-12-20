-- B0.6 module H (`server.gateway`, R14; V15): one usage record for every call to an AI model,
-- with its job, provider, model, tokens and cost. Run as arcazar_owner. A new table, so no row
-- is filled; row-level security is switched on and forced at the end (D-105).
CREATE TABLE app.ai_usage (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    job_id uuid NOT NULL,
    call integer NOT NULL CHECK (call >= 1),
    provider text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 50),
    model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 100),
    input_tokens integer NOT NULL CHECK (input_tokens >= 0),
    output_tokens integer NOT NULL CHECK (output_tokens >= 0),
    -- US dollars, from the configured price per million tokens.
    cost_usd numeric(14, 6) NOT NULL CHECK (cost_usd >= 0),
    outcome text NOT NULL CHECK (outcome IN ('ok', 'failed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, job_id, call),
    FOREIGN KEY (account_id, project_id, job_id)
        REFERENCES app.jobs (account_id, project_id, job_id) ON DELETE CASCADE
);

-- A record is written once and never changed or removed by the server.
GRANT SELECT, INSERT ON app.ai_usage TO arcazar_app;

CREATE POLICY in_project_read ON app.ai_usage FOR SELECT
    USING (account_id = app.current_account() AND project_id = app.current_project());
CREATE POLICY in_project_insert ON app.ai_usage FOR INSERT
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());

ALTER TABLE app.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_usage FORCE ROW LEVEL SECURITY;
