-- B0.26 (`server.approvals`, backlog 55): the state an approval was given for. Run as
-- arcazar_owner. The approval of a register rebuild holds only while the option's last change is
-- still the one it was given at. Empty on the approvals given before this migration: no state is
-- known for them, so an unused one of a rebuild is refused as stale and is given again.
ALTER TABLE app.approvals ADD COLUMN given_at bigint CHECK (given_at >= 0);

-- The guard of 0007, with the new column among what never changes.
CREATE OR REPLACE FUNCTION app.approval_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        -- The login role (session_user) as well as the current one: SET ROLE changes only the
        -- second, so a worker connection that switches to the server's role is still the worker.
        IF (pg_has_role(session_user, 'arcazar_worker', 'MEMBER')
            OR pg_has_role(current_user, 'arcazar_worker', 'MEMBER'))
           AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname = session_user) THEN
            RAISE EXCEPTION 'server.approvals.person_only: the job worker cannot record or use an approval'
                USING ERRCODE = '42501';
        END IF;
        IF TG_OP = 'UPDATE' AND (
               OLD.used_at IS NOT NULL OR NEW.used_at IS NULL
               OR (NEW.approval_id, NEW.account_id, NEW.project_id, NEW.option_id, NEW.action,
                   NEW.object, NEW.person, NEW.made_by, NEW.created_at, NEW.given_at)
                  IS DISTINCT FROM
                  (OLD.approval_id, OLD.account_id, OLD.project_id, OLD.option_id, OLD.action,
                   OLD.object, OLD.person, OLD.made_by, OLD.created_at, OLD.given_at)) THEN
            RAISE EXCEPTION 'server.approvals.once: an approval changes only from unused to used, once'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
