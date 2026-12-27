-- B0.29 part 3 (`agents.servers`; R11 to R13): the tool servers of a project, and what a person
-- allowed of each of their tools. Run as arcazar_owner. New tables, so no row is filled; row-level
-- security is switched on and forced at the end (D-105).

-- 1. A server: its address, and its sign-in, sealed as a key is (R4), if it has one.
CREATE TABLE app.tool_servers (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    -- Letters and digits alone: it stands in the names of its tools.
    server_id text NOT NULL CHECK (server_id ~ '^[a-z][a-z0-9]{0,19}$'),
    name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
    address text NOT NULL CHECK (char_length(address) BETWEEN 1 AND 500),
    -- A person allowed this server by name to lead into this computer or the inner network.
    inward boolean NOT NULL,
    -- What the sign-in is sealed for, beside the account and the project.
    seal_id uuid NOT NULL,
    sealed bytea,
    -- The tools of its last list that cannot be used here, each with the reason.
    left_out jsonb NOT NULL DEFAULT '[]',
    added_by uuid NOT NULL REFERENCES app.users (user_id),
    added_at timestamptz NOT NULL DEFAULT now(),
    looked_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, project_id, server_id),
    FOREIGN KEY (account_id, project_id)
        REFERENCES app.projects (account_id, project_id) ON DELETE CASCADE
);

-- 2. Its tools, as they were when they were last listed. Each starts switched off.
CREATE TABLE app.tool_server_tools (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    server_id text NOT NULL,
    tool text NOT NULL CHECK (tool ~ '^[A-Za-z0-9_.-]{1,64}$'),
    description text NOT NULL,
    -- What it takes, in our own words: what a person sees is what an agent is given.
    -- `json`, which keeps the fields in the order of the server.
    parameters json NOT NULL,
    -- Of the name, the description and the fields as the server gave them, whole.
    fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
    -- It was another tool when a person last looked.
    changed boolean NOT NULL DEFAULT false,
    -- What may be sent to it, and the agents that may use it.
    fields text[] NOT NULL DEFAULT '{}',
    agents text[] NOT NULL DEFAULT '{}',
    allowed_by uuid REFERENCES app.users (user_id),
    allowed_at timestamptz,
    PRIMARY KEY (account_id, project_id, server_id, tool),
    -- One that changed is off until a person looks.
    CHECK (NOT changed OR agents = '{}'),
    FOREIGN KEY (account_id, project_id, server_id)
        REFERENCES app.tool_servers (account_id, project_id, server_id) ON DELETE CASCADE
);

GRANT SELECT, INSERT, DELETE ON app.tool_servers, app.tool_server_tools TO arcazar_app;
-- The address of a server never changes: its sign-in would go to another.
GRANT UPDATE (left_out, looked_at) ON app.tool_servers TO arcazar_app;
GRANT UPDATE (description, parameters, fingerprint, changed, fields, agents, allowed_by, allowed_at)
    ON app.tool_server_tools TO arcazar_app;

DO $$
DECLARE
    t text;
    rule text := 'account_id = app.current_account() AND project_id = app.current_project()';
BEGIN
    FOREACH t IN ARRAY ARRAY['tool_servers', 'tool_server_tools']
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
