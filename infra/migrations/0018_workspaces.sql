-- B0.27 step 5 (`agents.profiles`; R9 to R11): the workspaces of the agents. Run as
-- arcazar_owner. No row is changed. `app.agents` holds every version already, each written once:
-- a changed built-in agent now has its versions there too, marked in its definition.

-- What an agent makes is a proposal: the first version of a new agent, switched off (0013). A
-- further version of any agent is a person's.
ALTER TABLE app.agents ADD CONSTRAINT an_agent_only_proposes
    CHECK (made_by = 'person' OR version = 1);

-- The agent a run tries, with a version that was not saved; none for every other run.
ALTER TABLE app.agent_runs ADD COLUMN trial text
    CHECK (trial ~ '^[a-z][a-z0-9-]{1,39}$');
