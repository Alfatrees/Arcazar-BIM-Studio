-- B0.6 module E (`infra.migrations`, R16, R36; V17, V38): the account's library of rule sheets,
-- kept in versions, and the rule results the server stores for each change of a project. Run
-- as arcazar_owner. Every table is new, so no row is filled here; row-level security is
-- switched on and forced on each at the end (D-105), and the runner checks it after the file.

-- 1. A rule sheet in an account's library, one row per sheet identifier (the sheet's own
-- `header.id`). The library belongs to the account: it is read from any of the account's
-- projects, and written only with no project set, as the office layer is (0005).
CREATE TABLE app.rule_sheet (
    account_id uuid NOT NULL,
    sheet_id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    sheet_key text NOT NULL CHECK (char_length(sheet_key) BETWEEN 1 AND 200),
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT rule_sheet_in_account UNIQUE (account_id, sheet_id),
    CONSTRAINT rule_sheet_key_once UNIQUE (account_id, sheet_key)
);

-- 2. Its versions, numbered 1, 2, 3 in the order stored, each the whole sheet as the core read
-- it. A version is never changed or removed: a project keeps the version it attached (R9), and
-- one sheet version (`header.version`) is stored once with one content.
CREATE TABLE app.rule_sheet_version (
    account_id uuid NOT NULL,
    sheet_id uuid NOT NULL,
    version integer NOT NULL CHECK (version >= 1),
    sheet_version text NOT NULL CHECK (char_length(sheet_version) BETWEEN 1 AND 100),
    content jsonb NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, sheet_id, version),
    CONSTRAINT rule_sheet_version_once UNIQUE (account_id, sheet_id, sheet_version),
    FOREIGN KEY (account_id, sheet_id) REFERENCES app.rule_sheet (account_id, sheet_id)
);

-- 3. The rule results of an option after a stored change, computed by the core on the server
-- (module G, R17, R27): with the core version and the attached sheet's identifier and version,
-- or, when the core could not compute them, the error code alone. Written once per change.
CREATE TABLE app.project_rule_result (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    sequence bigint NOT NULL CHECK (sequence >= 0),
    core_version text NOT NULL CHECK (char_length(core_version) BETWEEN 1 AND 50),
    sheet_key text CHECK (char_length(sheet_key) BETWEEN 1 AND 200),
    sheet_version text CHECK (char_length(sheet_version) BETWEEN 1 AND 100),
    state text NOT NULL CHECK (state IN ('computed', 'not_computed')),
    result jsonb,
    error_code text CHECK (char_length(error_code) BETWEEN 1 AND 200),
    computed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, option_id, sequence),
    CHECK ((state = 'computed') = (result IS NOT NULL)),
    CHECK ((state = 'not_computed') = (error_code IS NOT NULL)),
    CHECK ((sheet_key IS NULL) = (sheet_version IS NULL)),
    FOREIGN KEY (account_id, project_id, option_id)
        REFERENCES app.options (account_id, project_id, option_id) ON DELETE CASCADE
);

-- 4. What the server may do: add sheets and versions, and add results. Nothing is changed or
-- removed (a project's results go with its option, by the link above).
GRANT SELECT, INSERT ON app.rule_sheet TO arcazar_app;
GRANT SELECT, INSERT ON app.rule_sheet_version TO arcazar_app;
GRANT SELECT, INSERT ON app.project_rule_result TO arcazar_app;

-- 5. Separate rules for reading and writing (0005, R5). The library: read by its own account,
-- inside a project or not; written by its own account with no project set.
CREATE POLICY own_sheet_read ON app.rule_sheet FOR SELECT
    USING (account_id = app.current_account());
CREATE POLICY own_sheet_insert ON app.rule_sheet FOR INSERT
    WITH CHECK (account_id = app.current_account() AND app.current_project() IS NULL);
CREATE POLICY own_sheet_version_read ON app.rule_sheet_version FOR SELECT
    USING (account_id = app.current_account());
CREATE POLICY own_sheet_version_insert ON app.rule_sheet_version FOR INSERT
    WITH CHECK (account_id = app.current_account() AND app.current_project() IS NULL);

-- The results: the account and the project must both match.
CREATE POLICY in_project_read ON app.project_rule_result FOR SELECT
    USING (account_id = app.current_account() AND project_id = app.current_project());
CREATE POLICY in_project_insert ON app.project_rule_result FOR INSERT
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());

-- 6. Row-level security switched on and forced on the new tables (D-105), the owner included.
ALTER TABLE app.rule_sheet ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.rule_sheet FORCE ROW LEVEL SECURITY;
ALTER TABLE app.rule_sheet_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.rule_sheet_version FORCE ROW LEVEL SECURITY;
ALTER TABLE app.project_rule_result ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.project_rule_result FORCE ROW LEVEL SECURITY;
