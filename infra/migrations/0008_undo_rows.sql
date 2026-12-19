-- B0.14 T10b (`infra.migrations`): undo steps back through the branch, whoever made the
-- change (D-134). The undo rows of 0007 were kept per actor; they become one pair of stacks
-- per option, each row still naming the actor who made its step. Run as arcazar_owner. No
-- server writes these rows before T12, so the table holds none to reorder.
ALTER TABLE app.undo_steps DROP CONSTRAINT undo_steps_pkey;
ALTER TABLE app.undo_steps
    ADD CONSTRAINT undo_steps_pkey PRIMARY KEY (account_id, project_id, option_id, stack, position);
COMMENT ON COLUMN app.undo_steps.actor IS
    'The actor who made the step: person:<id> or agent:<run> (D-134).';
