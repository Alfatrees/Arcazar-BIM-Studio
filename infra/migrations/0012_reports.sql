-- B0.8 module D2 (`server.reports`, R8, R12, R19; V7, V11, V19): one record for each finished
-- feasibility report, written by its job: the option and sequence it was made at, the state
-- hash, the template, and the storage paths of its PDF, spreadsheet and manifest. A report's
-- identity is its job's. Run as arcazar_owner. A new table, so no row is filled; row-level
-- security is switched on and forced at the end (D-105).
CREATE TABLE app.reports (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    report_id uuid NOT NULL,
    option_id uuid NOT NULL,
    sequence bigint NOT NULL CHECK (sequence >= 0),
    state_hash text NOT NULL CHECK (char_length(state_hash) BETWEEN 1 AND 128),
    template_id text NOT NULL CHECK (char_length(template_id) BETWEEN 1 AND 100),
    template_version text NOT NULL CHECK (char_length(template_version) BETWEEN 1 AND 50),
    pdf_path text NOT NULL,
    xlsx_path text NOT NULL,
    manifest_path text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, report_id),
    FOREIGN KEY (account_id, project_id, report_id)
        REFERENCES app.jobs (account_id, project_id, job_id) ON DELETE CASCADE
);

-- A record is written once by its job and never changed by the server.
GRANT SELECT, INSERT ON app.reports TO arcazar_app;

CREATE POLICY in_project_read ON app.reports FOR SELECT
    USING (account_id = app.current_account() AND project_id = app.current_project());
CREATE POLICY in_project_insert ON app.reports FOR INSERT
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());

ALTER TABLE app.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.reports FORCE ROW LEVEL SECURITY;
