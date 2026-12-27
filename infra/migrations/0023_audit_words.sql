-- B0.29 part 5 (`server.audit`; R15): an issue about the words of a talk repeats them, and so does its
-- repair. When the talk is deleted they go there too. Run as arcazar_owner. Item 5 does it once for the
-- talks that were deleted before this file.

-- 1. The words of a message go, and no others come in their place. A superuser (the test kit's
-- fixtures) is not the server, as in 0013, item 9.
GRANT UPDATE (words) ON app.issue_messages TO arcazar_app;
CREATE POLICY in_project_update ON app.issue_messages FOR UPDATE
    USING (account_id = app.current_account() AND project_id = app.current_project())
    WITH CHECK (account_id = app.current_account() AND project_id = app.current_project());

CREATE FUNCTION app.audit_words_only_go() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF NEW.words IS DISTINCT FROM OLD.words
            AND NEW.words <> 'The words of this talk were deleted.'
            AND NOT (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname = session_user) THEN
            RAISE EXCEPTION 'server.audit.words_only_go: the words of a message are only deleted'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;
REVOKE ALL ON FUNCTION app.audit_words_only_go() FROM PUBLIC;
CREATE TRIGGER audit_words_only_go BEFORE UPDATE ON app.issue_messages
    FOR EACH ROW EXECUTE FUNCTION app.audit_words_only_go();

-- 2. Whether a list differs from another only by `words` that are deleted.
CREATE FUNCTION app.only_words_gone(old jsonb, new jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF new IS NOT DISTINCT FROM old THEN
            RETURN true;
        END IF;
        IF jsonb_typeof(old) IS DISTINCT FROM 'array' OR jsonb_typeof(new) IS DISTINCT FROM 'array'
           OR jsonb_array_length(old) <> jsonb_array_length(new) THEN
            RETURN false;
        END IF;
        RETURN NOT EXISTS (
            SELECT 1 FROM generate_series(0, jsonb_array_length(old) - 1) AS n
            WHERE new->n <> old->n
              AND new->n <> old->n || '{"words": "The words of this talk were deleted."}');
    END
    $$;
REVOKE ALL ON FUNCTION app.only_words_gone(jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.only_words_gone(jsonb, jsonb) TO arcazar_app;

-- 3. As in 0016, item 11: a decided repair is final for every login. The words it repeats may go.
CREATE OR REPLACE FUNCTION app.repair_person_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        may text[] := ARRAY['before', 'replaced', 'steps'];
    BEGIN
        IF TG_OP = 'UPDATE' AND OLD.state IN ('kept', 'refused') THEN
            IF to_jsonb(NEW) - may = to_jsonb(OLD) - may
               AND (NEW.before IS NOT DISTINCT FROM OLD.before OR NEW.before =
                    OLD.before || '{"found": "The words of this talk were deleted."}')
               AND app.only_words_gone(OLD.replaced, NEW.replaced)
               AND app.only_words_gone(OLD.steps, NEW.steps) THEN
                RETURN NEW;
            END IF;
            RAISE EXCEPTION 'server.audit.decided: a repair that was kept or refused stays so'
                USING ERRCODE = '42501';
        END IF;
        IF (NEW.state IN ('kept', 'refused') OR NEW.decided_by IS NOT NULL)
           AND app.is_job_worker() THEN
            RAISE EXCEPTION 'server.audit.person_only: only a person keeps or refuses a repair'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END
    $$;

-- 4. Takes what an issue says of these runs' words out of it, its messages and its repairs. In the
-- order in which a repair is kept: the runs are locked by the caller, then repairs, then issues.
-- 'Its summary says: ' is how `agents/run_checks.py` begins such a sentence.
CREATE FUNCTION app.forget_quotes(runs uuid[]) RETURNS void
    LANGUAGE plpgsql
    SET search_path = pg_catalog
    AS $$
    DECLARE
        says constant text := 'Its summary says: ';
        gone constant text := 'The words of this talk were deleted.';
        about uuid[] := ARRAY(SELECT issue_id FROM app.issues WHERE subject = ANY (runs));
    BEGIN
        UPDATE app.repairs SET
            before = CASE WHEN strpos(before->>'found', says) > 0
                THEN before || jsonb_build_object('found', gone) ELSE before END,
            reason = CASE WHEN strpos(reason, says) > 0 THEN gone ELSE reason END,
            steps = CASE WHEN strpos(steps::text, says) > 0 THEN (
                SELECT jsonb_agg(CASE WHEN strpos(e->>'words', says) > 0
                    THEN e || jsonb_build_object('words', gone) ELSE e END ORDER BY n)
                FROM jsonb_array_elements(steps) WITH ORDINALITY AS x(e, n)) ELSE steps END,
            -- What the repair of a summary replaced is the summary itself.
            replaced = CASE WHEN jsonb_typeof(replaced) = 'array' AND replaced->0 ? 'of' THEN (
                SELECT jsonb_agg(e || jsonb_build_object('words', gone) ORDER BY n)
                FROM jsonb_array_elements(replaced) WITH ORDINALITY AS x(e, n)) ELSE replaced END
        WHERE issue_id = ANY (about);
        UPDATE app.issue_messages SET words = gone
        WHERE issue_id = ANY (about) AND strpos(words, says) > 0;
        UPDATE app.issues SET evidence = evidence || jsonb_build_object('found', gone)
        WHERE issue_id = ANY (about) AND strpos(evidence->>'found', says) > 0;
    END
    $$;
REVOKE ALL ON FUNCTION app.forget_quotes(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.forget_quotes(uuid[]) TO arcazar_app;

-- 5. Talks deleted before this file, in every account (as 0005 says a data migration is written).
ALTER TABLE app.agent_runs NO FORCE ROW LEVEL SECURITY;
ALTER TABLE app.issues NO FORCE ROW LEVEL SECURITY;
ALTER TABLE app.issue_messages NO FORCE ROW LEVEL SECURITY;
ALTER TABLE app.repairs NO FORCE ROW LEVEL SECURITY;
SELECT app.forget_quotes(ARRAY(SELECT run_id FROM app.agent_runs WHERE forgotten_at IS NOT NULL));
ALTER TABLE app.agent_runs FORCE ROW LEVEL SECURITY;
ALTER TABLE app.issues FORCE ROW LEVEL SECURITY;
ALTER TABLE app.issue_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE app.repairs FORCE ROW LEVEL SECURITY;
