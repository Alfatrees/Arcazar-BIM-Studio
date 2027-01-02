"""`agents.profiles` with only what it stands on (B1.22 R37, V16). `just test-alone agents.profiles` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import pytest
from server_kit import bare_project, in_project

pytestmark = pytest.mark.database


def test_the_agents_that_come_with_it_are_read_and_given_only_known_tools(server_env):
    from api.agents import OUTSIDE, profiles, tools

    at = bare_project(server_env)
    settings = server_env.settings()
    found, faulty = profiles.built_in(settings)
    assert found and faulty == []
    assert OUTSIDE not in found
    known = tools.registry()
    for agent in found.values():
        assert {t.name for t in agent.offered()} <= set(known), agent.id
    team = in_project(server_env, at, lambda c: profiles.team(c, settings, at.project))
    assert set(team) == set(found)
