"""B0.29 step 2, the table of agents and tools (R10, R17): V5. It shows every pair as it is held,
and the server refuses every forbidden one whatever is sent."""

from typing import Any

import pytest
from agent_kit import Assistant, finish, task
from api.agents import OUTSIDE, tools
from route_cases import CASES
from server_kit import create_project

pytestmark = pytest.mark.database

DESIGNER = "massing-designer"
MAY = ("always", "on", "off")
# Written out by hand, apart from the labels in the code: what no agent may ever do, and what only
# an outside assistant may (D-166). A new command of either kind is added here by a person.
PERSONS = """
project.set_info project.set_stage project.set_drawing_scale project.upgrade_catalogue
property.confirm rules.answer rules.attach rules.confirm rules.correct rules.detach rules.govern
rules.mark_unverified rules.restore rules.set_facts rules.update site.set_bend site.set_edge
site.set_front site.set_location site.set_plot site.set_side layer.keep_set layer.lock view.delete
view.set
""".split()
SHAPES = """
block.add grid.set level.add object.set_outline object.set_properties object.transform sketch.add
space.place space.reshape
""".split()
HAND = {"name": "Garden hand", "purpose": "Gardens.", "tools": ["site", "space.add"]}


def table(agents: Any) -> dict[str, Any]:
    found: dict[str, Any] = agents.a.ok("GET", f"/projects/{agents.project}/agents?table=true")
    table: dict[str, Any] = found["table"]
    return table


def row(found: dict[str, Any], agent: str) -> dict[str, Any]:
    return next(a for a in found["agents"] if a["id"] == agent)


def space(agents: Any, agent: str) -> str:
    return f"/projects/{agents.project}/agents/{agent}/workspace"


def ticked(agents: Any, agent: str, names: list[str]) -> Any:
    """What the screen sends to give `agent` these tools."""
    now = agents.a.ok("GET", space(agents, agent))["agent"]
    keep = {k: now[k] for k in ("method", "rules", "steps", "tokens", "enabled")}
    body = {"base": now["number"], **keep, "tools": names}
    return agents.a("PUT", space(agents, agent), json=body)


def test_v5_the_table_shows_every_agent_and_every_tool_with_a_reason_for_each_never(agents):
    agents.a.ok(
        "POST",
        f"/projects/{agents.project}/agents",
        json=HAND,
    )
    found = table(agents)
    names = {t["name"] for t in found["tools"]}
    assert names == set(tools.registry())
    team = agents.a.ok("GET", f"/projects/{agents.project}/agents")["agents"]
    assert [a["id"] for a in found["agents"]] == [*(a["id"] for a in team), OUTSIDE]
    for agent in found["agents"]:
        assert set(agent["may"]) == names, agent["id"]
        for tool, state in agent["may"].items():
            assert state in MAY or found["reasons"][state].endswith("."), (agent["id"], tool)
    assert {t["name"] for t in found["tools"] if t["proposes"]} == {
        n for n, t in tools.registry().items() if t.writes
    }
    # By hand, one of each kind.
    designer = row(found, DESIGNER)["may"]
    assert designer["massing.propose"] == "on"
    assert designer["task.finish"] == "always"
    assert designer["block.add"] == "geometry"
    assert designer["rules.confirm"] == "person"
    assert designer["team.assign"] == "team"
    assert designer["drawing"] == "screen"
    hand = row(found, "garden-hand")["may"]
    assert (hand["site"], hand["space.add"], hand["object.delete"]) == ("on", "on", "off")
    leader = row(found, "supervisor")["may"]
    assert (leader["team.assign"], leader["site"]) == ("always", "leads")
    assert row(found, "rule-verifier")["may"]["rules.confirm"] == "checker"
    outside = row(found, OUTSIDE)["may"]
    assert (outside["block.add"], outside["site"]) == ("always", "always")
    assert (outside["rules.confirm"], outside["task.finish"]) == ("person", "work")
    assert outside[tools.FROM_BRIEF] == "brief"


def test_v5_what_only_a_person_does_and_what_takes_sizes_is_given_to_no_agent_of_ours(agents):
    agents.a.ok("POST", f"/projects/{agents.project}/agents", json=HAND)
    found = table(agents)
    labels = {t["name"]: t["label"] for t in found["tools"]}
    assert sorted(n for n, of in labels.items() if of == tools.PERSON) == sorted(PERSONS)
    assert sorted(n for n, of in labels.items() if of == tools.GEOMETRY) == sorted(SHAPES)
    for agent in found["agents"]:
        assert not [t for t in PERSONS if agent["may"][t] in MAY], agent["id"]
        if agent["id"] != OUTSIDE:
            assert not [t for t in SHAPES if agent["may"][t] in MAY], agent["id"]


def test_v5_what_the_table_shows_is_what_an_agent_is_offered(agents):
    """The table is no list of its own: it says what the door and the assistant's list say."""
    from api.agents import profiles

    agents.site()
    agents.script({DESIGNER: [finish("Done.")]})
    found = table(agents)
    for agent in profiles.built_in(agents.settings)[0].values():
        may = {t for t, s in row(found, agent.id)["may"].items() if s in ("always", "on")}
        assert may == {t.name for t in agent.offered()}, agent.id
    mine = {t for t, s in row(found, OUTSIDE)["may"].items() if s == "always"}
    # An assistant takes no full stop in a name.
    assert {t.replace(".", "_") for t in mine} == set(Assistant(agents).tools())


def test_v5_a_tick_in_the_table_is_a_version_of_the_workspace(agents):
    before = row(table(agents), DESIGNER)
    now = agents.a.ok("GET", space(agents, DESIGNER))["agent"]["tools"]
    assert before["number"] == 1 and before["may"]["property.define"] == "off"
    assert ticked(agents, DESIGNER, [*now, "property.define"]).status_code == 200
    after = row(table(agents), DESIGNER)
    assert (after["number"], after["may"]["property.define"]) == (2, "on")


def test_v5_every_forbidden_pair_is_refused_whatever_the_screen_sends(agents):
    found = table(agents)
    pairs = 0
    for agent in found["agents"]:
        if agent["id"] == OUTSIDE:
            continue
        for tool, state in agent["may"].items():
            if state in MAY:
                continue
            answer = ticked(agents, agent["id"], [tool])
            code = answer.json()["error"]["code"]
            wanted = (
                (403, "agents.profiles.locked")
                if state == "checker"
                else (422, "agents.profiles.tool_not_allowed")
            )
            assert (answer.status_code, code) == wanted, (agent["id"], tool)
            pairs += 1
    assert pairs > 300
    assert table(agents) == found


@pytest.mark.parametrize("agent", [DESIGNER, "supervisor", "garden-hand"])
def test_v5_an_agent_that_calls_a_tool_it_does_not_have_is_refused(agents, agent):
    """At the door too: a tool that is never its own, and one that is only switched off."""
    agents.site()
    agents.a.ok("POST", f"/projects/{agents.project}/agents", json=HAND)
    agents.script({agent: [finish("Done.")]})
    may = row(table(agents), agent)["may"]
    leads = agent == "supervisor"
    token = agents.token(agents.start() if leads else agents.start(task(agent)), 0 if leads else 1)
    before = agents.state(agents.current())
    refused = [t for t, s in may.items() if s not in ("always", "on")]
    assert set(PERSONS + SHAPES) <= set(refused)
    for number, tool in enumerate(refused, 1):
        answer = agents.door(token, 1, number, tool).json()
        found = (answer["state"], answer["result"]["error"]["code"])
        assert found == ("refused", "agents.runtime.tool_not_allowed"), tool
    assert agents.state(agents.current()) == before


def test_v5_an_outside_assistant_is_refused_every_tool_that_is_never_its_own(agents):
    agents.site()
    mine = Assistant(agents)
    never = [t for t, s in row(table(agents), OUTSIDE)["may"].items() if s != "always"]
    assert set(PERSONS) <= set(never)
    before = agents.state(agents.current())
    # By the name that an assistant uses, and by our own.
    names = [t.replace(".", "_") for t in never] + never
    for name, (refused, answer) in zip(names, mine.use(*((n, {}) for n in names)), strict=True):
        assert refused, name
        assert answer["error"]["code"] == "agents.runtime.tool_not_allowed", name
    assert agents.state(agents.current()) == before


def test_v5_an_outside_assistant_changes_no_setting(agents):
    """R17: every address of the server is a person's; `test_door.py` V27 says so of our own."""
    mine = Assistant(agents)
    never = [t for t, s in row(table(agents), OUTSIDE)["may"].items() if s != "always"]
    assert not {t.replace(".", "_") for t in never} & set(mine.tools())
    ids = {"project": agents.project, "option": agents.current(), "name": "Agents"}
    kept = table(agents)

    def as_assistant(method: str, path: str, **kw: Any) -> Any:
        head = {**kw.pop("headers", {}), "Authorization": f"Bearer {mine.token}"}
        return agents.http.request(method, "/api/v1" + path, headers=head, **kw)

    for key in sorted(CASES):
        if key in ("GET /api/v1/health", "POST /api/v1/mcp"):
            continue
        answer = CASES[key](as_assistant, ids)
        assert answer.status_code == 403, (key, answer.text)
        assert answer.json()["error"]["code"] == "server.accounts.person_only", key
    assert table(agents) == kept


def test_v5_the_table_is_of_one_project(agents):
    other = create_project(agents.a, "Another")
    now = agents.a.ok("GET", space(agents, DESIGNER))["agent"]["tools"]
    assert ticked(agents, DESIGNER, [*now, "property.define"]).status_code == 200
    there = agents.a.ok("GET", f"/projects/{other}/agents?table=true")["table"]
    assert row(there, DESIGNER)["may"]["property.define"] == "off"
