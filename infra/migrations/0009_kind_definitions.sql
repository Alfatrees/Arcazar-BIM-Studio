-- B0.14 T11 (`infra.migrations`, R41, V30, V36, D-135 item 4): the register stores the
-- catalogue's definitions of the kinds a project uses (`arc.`), from its pinned bundle, beside
-- the project's own (`prj.`). 0004 took the project's own alone. Run as arcazar_owner. Every
-- row stored before this one is a `prj.` row, which the new rule still takes.
ALTER TABLE app.property_definitions DROP CONSTRAINT property_definitions_property_id_check;
ALTER TABLE app.property_definitions
    ADD CONSTRAINT property_definitions_property_id_check
    CHECK (property_id LIKE 'prj.%' OR property_id LIKE 'arc.%');
