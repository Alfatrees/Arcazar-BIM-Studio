-- Run once per database server by its administrator, before the first migration (B0.4, D-033).
-- `arcazar_owner` owns the schema and runs the migrations. `arcazar_app` is the server's role:
-- it owns nothing, cannot bypass row-level security, and gets only the rights the migrations
-- grant. `arcazar_worker` is the job worker's role: the same rights, through membership of
-- `arcazar_app`, and also the two job functions that look across accounts, which the server's
-- own role cannot call (D-036). Passwords are set afterwards from the host's secret store, never written here:
--   ALTER ROLE arcazar_owner PASSWORD '<from the secret store>';
--   ALTER ROLE arcazar_app PASSWORD '<from the secret store>';
--   ALTER ROLE arcazar_worker PASSWORD '<from the secret store>';
CREATE ROLE arcazar_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE arcazar_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE arcazar_worker LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT arcazar_app TO arcazar_worker WITH INHERIT TRUE;
