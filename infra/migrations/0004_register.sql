-- B0.11 module C1: the elements register, the project's own properties, the catalogue's
-- office and project layers, and the register's out-of-date mark (D-069, D-079, D-091, D-092).
-- Run as arcazar_owner.
--
-- The server's role reads the register and never writes it directly: the three functions at
-- the end write it, with the owner's rights, only for the account and project the request has
-- set, and only when the login is the server's own (not the job worker's).

CREATE TABLE app.elements (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    element text NOT NULL,
    register_version integer NOT NULL DEFAULT 1 CHECK (register_version = 1),
    kind text NOT NULL DEFAULT '',
    parent text,
    name text NOT NULL DEFAULT '',
    layer text,
    target_lod text,
    reached_lod text,
    missing jsonb NOT NULL DEFAULT '[]',
    proposed jsonb NOT NULL DEFAULT '[]',
    problem jsonb,
    properties jsonb NOT NULL DEFAULT '{}',
    quantities jsonb NOT NULL DEFAULT '{}',
    changed_at bigint NOT NULL DEFAULT 0,
    catalogue_version text NOT NULL DEFAULT '',
    needs_input boolean GENERATED ALWAYS AS (jsonb_array_length(missing) > 0) STORED,
    PRIMARY KEY (project_id, option_id, element),
    FOREIGN KEY (project_id, option_id) REFERENCES app.options (project_id, option_id)
        ON DELETE CASCADE
);
CREATE INDEX elements_by_kind ON app.elements (project_id, option_id, kind);

CREATE TABLE app.property_definitions (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    property_id text NOT NULL CHECK (property_id LIKE 'prj.%'),
    definition jsonb NOT NULL,
    PRIMARY KEY (project_id, option_id, property_id),
    FOREIGN KEY (project_id, option_id) REFERENCES app.options (project_id, option_id)
        ON DELETE CASCADE
);

CREATE TABLE app.register_state (
    account_id uuid NOT NULL,
    project_id uuid NOT NULL,
    option_id uuid NOT NULL,
    stale boolean NOT NULL,
    reason text NOT NULL DEFAULT '',
    marked_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, option_id),
    FOREIGN KEY (project_id, option_id) REFERENCES app.options (project_id, option_id)
        ON DELETE CASCADE
);

-- The office layer has no project; a project layer has its project. Numbered versions, never
-- changed in place: the newest good one is in use (D-074, module C4).
CREATE TABLE app.catalogue_layers (
    account_id uuid NOT NULL,
    project_id uuid,
    layer text NOT NULL CHECK (layer IN ('office', 'project')),
    version integer NOT NULL CHECK (version >= 1),
    content jsonb NOT NULL,
    created_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((layer = 'office') = (project_id IS NULL))
);
CREATE UNIQUE INDEX catalogue_layers_version ON app.catalogue_layers
    (account_id, coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid), version);

ALTER TABLE app.elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.property_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.register_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.catalogue_layers ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['elements', 'property_definitions', 'register_state']
    LOOP
        EXECUTE format(
            'CREATE POLICY in_project ON app.%I USING ('
            'account_id = app.current_account() AND project_id = app.current_project())',
            t
        );
    END LOOP;
END
$$;

-- An account's office layer is seen in any of its projects; a project layer only in its own.
CREATE POLICY own_layers ON app.catalogue_layers
    USING (
        account_id = app.current_account()
        AND (project_id IS NULL OR project_id = app.current_project())
    )
    WITH CHECK (
        account_id = app.current_account()
        AND (project_id IS NULL OR project_id = app.current_project())
    );

GRANT SELECT ON app.elements, app.property_definitions, app.register_state TO arcazar_app;
GRANT SELECT, INSERT ON app.catalogue_layers TO arcazar_app;

-- The guard of every write: the server's own login, and an option of the request's project.
CREATE FUNCTION app.register_guard(p_option uuid) RETURNS void
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
    BEGIN
        IF session_user <> 'arcazar_app' THEN
            RAISE EXCEPTION 'server.register.direct_write: only the server writes the elements table'
                USING ERRCODE = '42501';
        END IF;
        IF app.current_account() IS NULL OR app.current_project() IS NULL OR NOT EXISTS (
            SELECT 1 FROM app.options o
            WHERE o.option_id = p_option
              AND o.project_id = app.current_project()
              AND o.account_id = app.current_account()
        ) THEN
            RAISE EXCEPTION 'server.register: option % is not in this project', p_option
                USING ERRCODE = '42501';
        END IF;
    END
    $$;

-- Rows as the core gives them (D-091). Every row must name the request's project and option.
CREATE FUNCTION app.register_upsert(p_option uuid, p_rows jsonb) RETURNS integer
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
    DECLARE
        r jsonb;
        n integer := 0;
    BEGIN
        FOR r IN SELECT * FROM jsonb_array_elements(coalesce(p_rows, '[]'::jsonb))
        LOOP
            IF (r->>'project')::uuid IS DISTINCT FROM app.current_project()
               OR (r->>'option')::uuid IS DISTINCT FROM p_option THEN
                RAISE EXCEPTION 'server.register: a row of % is not in this project',
                    r->>'element' USING ERRCODE = '42501';
            END IF;
            INSERT INTO app.elements AS e (
                account_id, project_id, option_id, element, register_version, kind, parent,
                name, layer, target_lod, reached_lod, missing, proposed, problem, properties,
                quantities, changed_at, catalogue_version)
            VALUES (
                app.current_account(), app.current_project(), p_option, r->>'element',
                (r->>'register_version')::integer, coalesce(r->>'kind', ''), r->>'parent',
                coalesce(r->>'name', ''), r->>'layer', r->>'target_lod', r->>'reached_lod',
                coalesce(r->'missing', '[]'), coalesce(r->'proposed', '[]'),
                nullif(r->'problem', 'null'::jsonb), coalesce(r->'properties', '{}'),
                coalesce(r->'quantities', '{}'), coalesce((r->>'changed_at')::bigint, 0),
                coalesce(r->>'catalogue_version', ''))
            ON CONFLICT (project_id, option_id, element) DO UPDATE SET
                register_version = excluded.register_version, kind = excluded.kind,
                parent = excluded.parent, name = excluded.name, layer = excluded.layer,
                target_lod = excluded.target_lod, reached_lod = excluded.reached_lod,
                missing = excluded.missing, proposed = excluded.proposed,
                problem = excluded.problem, properties = excluded.properties,
                quantities = excluded.quantities, changed_at = excluded.changed_at,
                catalogue_version = excluded.catalogue_version;
            n := n + 1;
        END LOOP;
        RETURN n;
    END
    $$;

CREATE FUNCTION app.register_definitions(p_option uuid, p_definitions jsonb) RETURNS void
    LANGUAGE sql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
        DELETE FROM app.property_definitions
        WHERE project_id = app.current_project() AND option_id = p_option;
        INSERT INTO app.property_definitions
            (account_id, project_id, option_id, property_id, definition)
        SELECT app.current_account(), app.current_project(), p_option, d.key, d.value
        FROM jsonb_each(p_definitions) AS d;
    $$;

-- The rows of one change, and the elements that no longer exist. Leaves the mark as it is.
CREATE FUNCTION app.register_write(
    p_option uuid, p_rows jsonb, p_removed text[], p_definitions jsonb DEFAULT NULL
) RETURNS integer
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
    DECLARE
        n integer;
    BEGIN
        PERFORM app.register_guard(p_option);
        n := app.register_upsert(p_option, p_rows);
        DELETE FROM app.elements
        WHERE project_id = app.current_project() AND option_id = p_option
          AND element = ANY (coalesce(p_removed, '{}'));
        IF p_definitions IS NOT NULL THEN
            PERFORM app.register_definitions(p_option, p_definitions);
        END IF;
        RETURN n;
    END
    $$;

-- Marks an option's register out of date (D-079). Editing goes on.
CREATE FUNCTION app.register_mark_stale(p_option uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
    BEGIN
        PERFORM app.register_guard(p_option);
        INSERT INTO app.register_state (account_id, project_id, option_id, stale, reason)
        VALUES (app.current_account(), app.current_project(), p_option, true,
                coalesce(p_reason, ''))
        ON CONFLICT (project_id, option_id) DO UPDATE
            SET stale = true, reason = excluded.reason, marked_at = now();
    END
    $$;

-- A rebuild: every row of the option replaced, and the mark cleared. The route that calls it
-- runs only on a person's approval (D-079, module C2).
CREATE FUNCTION app.register_replace(p_option uuid, p_rows jsonb, p_definitions jsonb)
    RETURNS integer
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER
    SET search_path = pg_catalog
    AS $$
    DECLARE
        n integer;
    BEGIN
        PERFORM app.register_guard(p_option);
        DELETE FROM app.elements
        WHERE project_id = app.current_project() AND option_id = p_option;
        n := app.register_upsert(p_option, p_rows);
        PERFORM app.register_definitions(p_option, coalesce(p_definitions, '{}'));
        INSERT INTO app.register_state (account_id, project_id, option_id, stale, reason)
        VALUES (app.current_account(), app.current_project(), p_option, false, 'rebuilt')
        ON CONFLICT (project_id, option_id) DO UPDATE
            SET stale = false, reason = 'rebuilt', marked_at = now();
        RETURN n;
    END
    $$;

REVOKE ALL ON FUNCTION app.register_guard(uuid), app.register_upsert(uuid, jsonb),
    app.register_definitions(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.register_write(uuid, jsonb, text[], jsonb),
    app.register_mark_stale(uuid, text), app.register_replace(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.register_write(uuid, jsonb, text[], jsonb),
    app.register_mark_stale(uuid, text), app.register_replace(uuid, jsonb, jsonb)
    TO arcazar_app;
