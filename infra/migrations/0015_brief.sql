-- A run's request may be a whole brief (B0.15 R21): 20,000 characters.
-- Module: agents.runtime.
ALTER TABLE app.agent_runs DROP CONSTRAINT agent_runs_request_check;
ALTER TABLE app.agent_runs
    ADD CONSTRAINT agent_runs_request_check CHECK (char_length(request) <= 20000);
