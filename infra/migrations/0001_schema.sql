-- B0.4: the first tables (specification section 5). Run as arcazar_owner.
-- Every table carries account_id and, except users, project_id. Identities are UUIDs, written
-- by the server as 32 lower-case hex digits.

CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO arcazar_app;

CREATE TABLE app.users (
    user_id uuid PRIMARY KEY,
    account_id uuid NOT NULL UNIQUE,
    subject text NOT NULL UNIQUE,
    email text NOT NULL,
    display_name text NOT NULL,
    -- The sign-in time of the newest token seen, seconds since 1970: a newer one is a sign-in.
    last_sign_in bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.projects (
    project_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
    location_summary text NOT NULL DEFAULT '',
    current_option uuid NOT NULL,
    state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'archived')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (account_id, project_id)
);

CREATE TABLE app.options (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    name text NOT NULL,
    parent_option uuid,
    branched_at bigint NOT NULL DEFAULT 0,
    last_sequence bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, option_id),
    FOREIGN KEY (account_id, project_id) REFERENCES app.projects (account_id, project_id)
        ON DELETE CASCADE
);

-- The history. `entry` is the core's entry text exactly as the core returned it; the other
-- columns repeat its fields for queries.
CREATE TABLE app.commands (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    sequence bigint NOT NULL CHECK (sequence >= 1),
    author_person uuid NOT NULL,
    author_agent_run uuid,
    kind text NOT NULL CHECK (kind IN ('command', 'undo', 'redo', 'upgrade')),
    command text,
    format_version integer,
    arguments jsonb,
    entry text NOT NULL,
    time_ms bigint NOT NULL,
    PRIMARY KEY (project_id, option_id, sequence),
    FOREIGN KEY (project_id, option_id) REFERENCES app.options (project_id, option_id)
        ON DELETE CASCADE
);

CREATE TABLE app.snapshots (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    sequence bigint NOT NULL CHECK (sequence >= 0),
    storage_path text NOT NULL,
    state_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, option_id, sequence),
    FOREIGN KEY (project_id, option_id) REFERENCES app.options (project_id, option_id)
        ON DELETE CASCADE
);

CREATE TABLE app.jobs (
    job_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    kind text NOT NULL,
    arguments jsonb NOT NULL DEFAULT '{}',
    state text NOT NULL DEFAULT 'queued'
        CHECK (state IN ('queued', 'running', 'succeeded', 'failed')),
    attempts integer NOT NULL DEFAULT 0,
    max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
    lease_until timestamptz,
    result_path text,
    error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    finished_at timestamptz,
    FOREIGN KEY (account_id, project_id) REFERENCES app.projects (account_id, project_id)
        ON DELETE CASCADE
);
CREATE INDEX jobs_waiting ON app.jobs (created_at) WHERE state IN ('queued', 'running');

CREATE TABLE app.uploads (
    upload_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    name text NOT NULL,
    size bigint NOT NULL,
    checksum text NOT NULL,
    storage_path text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (account_id, project_id) REFERENCES app.projects (account_id, project_id)
        ON DELETE CASCADE
);

CREATE TABLE app.exports (
    export_id uuid PRIMARY KEY,
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    job_id uuid NOT NULL,
    name text NOT NULL,
    size bigint NOT NULL,
    checksum text NOT NULL,
    storage_path text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (account_id, project_id) REFERENCES app.projects (account_id, project_id)
        ON DELETE CASCADE
);

-- Kept when a project is deleted, so the deletion itself stays on record: no foreign key.
-- project_id is empty for events of the account, such as a sign-in.
CREATE TABLE app.audit_log (
    event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id uuid NOT NULL,
    project_id uuid,
    event text NOT NULL,
    detail jsonb NOT NULL DEFAULT '{}',
    at timestamptz NOT NULL DEFAULT now()
);
