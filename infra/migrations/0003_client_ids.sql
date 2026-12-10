-- B0.5 review, finding 2: the browser gives every change a client id, so a change is never
-- stored twice (two tabs, or an answer lost and the change sent again). The id is kept beside
-- the entry, not in it: the entry stays exactly what the core returned, and histories replay
-- with the same hash. Entries stored before this have none.
ALTER TABLE app.commands ADD COLUMN client_id text
    CHECK (client_id IS NULL OR client_id ~ '^[0-9a-f]{32}$');

CREATE UNIQUE INDEX commands_client_once ON app.commands (project_id, option_id, client_id)
    WHERE client_id IS NOT NULL;
