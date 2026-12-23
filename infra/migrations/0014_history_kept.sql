-- The history is only added to (INV-03, FF-14; D-179 item 9): undo and repair are new rows.
-- Module: infra.migrations. A project is still deleted whole, by the cascade of its tables, which
-- runs as their owner and needs no grant of the server's.

-- 1. The server's role adds and reads. It loses what it never used.
REVOKE UPDATE, DELETE ON app.commands, app.snapshots FROM arcazar_app;
REVOKE DELETE ON app.options FROM arcazar_app;

-- 2. No role removes or changes it by hand, the owner of the tables included. What the cascade of a
-- project removes is removed from inside a trigger, so its depth is not 0.
CREATE FUNCTION app.history_kept() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        RAISE EXCEPTION 'infra.migrations.history_kept: the history is only added to';
    END
    $$;
REVOKE ALL ON FUNCTION app.history_kept() FROM PUBLIC;
CREATE TRIGGER history_not_changed BEFORE UPDATE ON app.commands
    FOR EACH ROW EXECUTE FUNCTION app.history_kept();
CREATE TRIGGER history_not_changed BEFORE UPDATE ON app.snapshots
    FOR EACH ROW EXECUTE FUNCTION app.history_kept();
CREATE TRIGGER history_not_removed BEFORE DELETE ON app.commands
    FOR EACH ROW WHEN (pg_trigger_depth() = 0) EXECUTE FUNCTION app.history_kept();
CREATE TRIGGER history_not_removed BEFORE DELETE ON app.snapshots
    FOR EACH ROW WHEN (pg_trigger_depth() = 0) EXECUTE FUNCTION app.history_kept();
-- An option takes its history with it.
CREATE TRIGGER history_not_removed BEFORE DELETE ON app.options
    FOR EACH ROW WHEN (pg_trigger_depth() = 0) EXECUTE FUNCTION app.history_kept();
CREATE TRIGGER history_not_emptied BEFORE TRUNCATE ON app.commands
    FOR EACH STATEMENT EXECUTE FUNCTION app.history_kept();
CREATE TRIGGER history_not_emptied BEFORE TRUNCATE ON app.snapshots
    FOR EACH STATEMENT EXECUTE FUNCTION app.history_kept();
