"""B0.7, the agent door: V1 (its first two senders; the third is in test_outside.py), V2, V3, V17, V19,
V24, V25, V27, V28, V34 and V35 (R1, R2, R10, R16, R18, R23, R24, R26, R27, R30)."""

import asyncio
import json
import secrets
from concurrent.futures import ThreadPoolExecutor

import pytest
from agent_kit import call, finish, massing, says, task
from route_cases import CASES, NO_SUCH, route_keys
from server_kit import create_project

pytestmark = pytest.mark.database

BINDING = ("project", "project_id", "account", "account_id", "option", "option_id", "branch")
AGENT_TABLES = (
    "agents",
    "agent_runs",
    "agent_tasks",
    "agent_steps",
    "agent_calls",
    "agent_tokens",
)


def test_v1_a_button_and_an_agent_make_the_same_model(agents):
    """One command, by the button's route on one option and by an agent on another."""
    agents.site()
    add = {
        "parent": "site",
        "name": "East",
        "footprint": {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}},
        "floors": 2,
        "floor_height": 3.0,
        "base_level": 0.0,
    }
    base = agents.current()
    path = f"/projects/{agents.project}/options"
    option = agents.a.ok("POST", path, json={"name": "By hand"})["option"]["id"]
    # Two elements are put in both by hand, so that both options hold the same identity.
    element = "0193d00000007000800000000000000a"
    agents.command({"name": "block.add", "version": 2, "args": {**add, "id": element}}, base)
    agents.command({"name": "block.add", "version": 2, "args": {**add, "id": element}}, option)
    change = {"id": element, "name": "floors", "value": 5}
    by_button = agents.command(
        {"name": "object.set_parameter", "version": 1, "args": change}, option
    )
    agents.script(
        {
            "rule-adviser": [
                says(call("object", id=element)),
                says(call("object.set_parameter", **change)),
                finish("It has 5 floors."),
            ]
        }
    )
    run = agents.run(task(agent="rule-adviser"))
    mine = run["tasks"][0]["option"]
    hashes = [agents.state(o)["state_hash"] for o in (option, mine)]
    assert hashes[0] == hashes[1] == by_button["state_hash"]
    hand, agent = agents.history(option)[-1], agents.history(mine)[-1]
    assert agent["author"]["person"] == hand["author"]["person"]
    assert agent["author"]["agent_run"] and "agent_run" not in hand["author"]
    same = ("command", "kind", "epoch", "params_hash", "engine", "changed")
    assert {k: hand.get(k) for k in same} == {k: agent.get(k) for k in same}


def test_v2_no_tool_names_a_project_an_account_or_an_option():
    from api.agents import profiles, tools

    class Shipped:
        skills = ""

    # What a person alone may do is offered to no agent, so its arguments do not count here.
    for tool in tools.registry().values():
        if tool.label in (tools.PERSON, tools.SCREEN):
            continue
        names = set(tool.parameters.get("properties", {}))
        assert not names & set(BINDING), tool.name
    team, faults = profiles.built_in(Shipped)
    assert faults == [] and len(team) == 8  # Ready to submit is the eighth (D-186)
    for agent in team.values():
        for tool in agent.offered():
            assert tool.label not in (tools.GEOMETRY, tools.PERSON, tools.SCREEN), tool.name


def test_ff18b_an_agent_of_ours_gives_no_height_level_size_or_layout(agents):
    """INV-09b: `object.set_parameter` takes the floors, not a height or a level, and the
    questions about a layout take a level of the model, never positions."""
    element, option, one, _ = _one_element(agents)
    agents.door(one, 1, 1, "object", id=element)
    before = agents.state(option)["state_hash"]
    for n, name in enumerate(("floor_height", "base_level", "elevation", "area"), 2):
        answer = agents.door(one, 1, n, "object.set_parameter", id=element, name=name, value=9)
        assert answer.json()["state"] == "refused", name
        assert answer.json()["result"]["error"]["code"] == "agents.runtime.tool_refused"
    assert agents.state(option)["state_hash"] == before
    good = agents.door(one, 1, 6, "object.set_parameter", id=element, name="floors", value=3)
    assert good.json()["state"] == "done"


def test_ff18b_what_our_agents_are_shown_is_narrower_than_an_outside_assistant_is():
    from api.agents import connections, profiles, tools

    mine = profiles.Agent("a", "1", "worker", "A", "p", "m", list(tools.NARROW), 5, False)
    ours = {t.name: t.parameters["properties"] for t in mine.offered()}
    theirs = {t.name: t.parameters["properties"] for t in connections._assistant("x").offered()}
    assert "floor_height" not in ours["object.set_parameter"]["name"]["enum"]
    assert "enum" not in theirs["object.set_parameter"]["name"]
    for name in ("layout.check", "adjacency.score"):
        assert ours[name]["layout"]["type"] == "string"
        assert "type" not in theirs[name]["layout"]
    assert set(theirs["grid.propose"]) - set(ours["grid.propose"]) == {"footprint", "wall"}
    # A tool relabelled after the agent was stored is no longer its own.
    late = profiles.Agent("a", "1", "worker", "A", "p", "m", ["site", "block.add"], 5, False)
    assert [t.name for t in late.offered()] == ["site", "task.finish"]
    given = {"layout": {"spaces": []}}
    tool = next(t for t in mine.offered() if t.name == "layout.check")
    assert tools.fault(tool.parameters, given) == "layout must be string"


def test_a_wanted_height_is_a_persons_and_an_agent_keeps_it(agents):
    """B0.15: an agent gives no row a height; those a person gave stay when it rewrites the
    programme; and a change made since it last read is still noticed."""
    tools = ["project", "programme.set", "programme.totals"]
    body = {"name": "Programmer", "purpose": "Keeps the programme.", "tools": tools}
    made = agents.a.ok("POST", f"/projects/{agents.project}/agents", json=body)
    _, option, one, _ = _one_element(agents, made["agent"]["id"])
    ward = {"name": "Ward", "type": "store", "count": 1, "size": {"area": 40.0}, "level": "ground"}
    more = {**ward, "name": "Linen"}

    def args(*rows):
        return {"programme": {"circulation": 0.2, "rows": list(rows)}}

    given = {"name": "programme.set", "version": 2, "args": args({**ward, "height": 3.6})}
    agents.command(given, option)
    agents.door(one, 1, 1, "project")
    for n, name in enumerate(("programme.set", "programme.totals"), 2):
        answer = agents.door(one, 1, n, name, **args({**ward, "height": 9.0}))
        assert answer.json()["state"] == "refused", name
        assert answer.json()["result"]["error"]["code"] == "agents.runtime.tool_refused"
    listed = ["Ward", "store", 1, {"area": 40.0}, "ground", None, None, 9.0]
    for n, programme in enumerate((args(listed)["programme"], [0.2, [listed]]), 10):
        answer = agents.door(one, 1, n, "programme.totals", programme=programme).json()
        assert answer["result"]["error"]["code"] == "agents.runtime.tool_refused"
    assert agents.door(one, 1, 14, "programme.set", **args(ward, more)).json()["state"] == "done"
    rows = agents.history(option)[-1]["command"]["args"]["programme"]["rows"]
    assert [r.get("height") for r in rows] == [3.6, None]
    agents.command({**given, "args": args(ward)}, option)
    late = agents.door(one, 1, 15, "programme.set", **args(more)).json()
    assert late["state"] == "refused"
    assert late["result"]["error"]["code"] == "core.authority.stale_base"


def test_an_agent_gives_no_row_a_name_that_judges_and_keeps_a_persons(agents):
    """B0.9 R33: a room a person called "Compliance office" stays when an agent rewrites the
    programme; a name with a verdict of the agent's own is refused."""
    body = {"name": "Programmer", "purpose": "Keeps rooms.", "tools": ["project", "programme.set"]}
    made = agents.a.ok("POST", f"/projects/{agents.project}/agents", json=body)
    _, option, one, _ = _one_element(agents, made["agent"]["id"])
    office = {"type": "store", "count": 1, "size": {"area": 40.0}, "name": "Compliance office"}

    def args(*rows):
        return {"programme": {"circulation": 0.2, "rows": list(rows)}}

    agents.command({"name": "programme.set", "version": 2, "args": args(office)}, option)
    agents.door(one, 1, 1, "project")
    own = {**office, "name": "The compliant room"}
    refused = agents.door(one, 1, 2, "programme.set", **args(office, own)).json()
    assert refused["state"] == "refused", refused
    linen = {**office, "name": "Linen"}
    done = agents.door(one, 1, 3, "programme.set", **args(office, linen)).json()
    assert done["state"] == "done", done


def test_each_row_keeps_its_own_height():
    """The review of 2026-12-23: three unnamed bedrooms with 3.0 m, 4.0 m and none all became
    4.0 m, and a department written "X / Y" for "X/Y" lost its height."""
    from api.agents.tools import keep_heights

    bed = {"type": "bedroom", "count": 1, "size": "M"}
    ward = {"name": "Ward", "type": "ward", "count": 1, "size": "L", "unit": "X/Y"}
    now = [{**bed, "height": 3.0}, {**bed, "size": "L", "height": 4.0}, {**bed, "size": "S"}]
    now.append({**ward, "height": 3.6})
    asked = [{**bed, "size": "S"}, {**ward, "count": 2, "unit": "X / Y"}, bed]
    asked += [{**bed, "size": "L"}, bed]

    def of(rows):
        return {"programme": {"circulation": 0.0, "rows": rows}}

    kept = keep_heights(of(asked), of(now))["programme"]["rows"]
    assert [r.get("height") for r in kept] == [None, 3.6, 3.0, 4.0, None]
    # 5 and 5.0 are one figure: the second room alone is left, and keeps its own height.
    now = [{**bed, "size": [3.0, 4.0], "height": 2.7}, {**bed, "size": [5.0, 4.0], "height": 3.6}]
    kept = keep_heights(of([{**bed, "size": [5, 4], "tags": None}]), of(now))["programme"]["rows"]
    assert [r["height"] for r in kept] == [3.6]
    keep_heights(of([{**bed, "size": [10**400, 4]}]), of(now))


# What a brief may ask for, passed on by an agent: the floor height and the gap of a new proposal
# (D-166 item 11), and the size of a room in the programme. The core makes every shape from them.
ASKED = {
    "massing.propose.floor_height",
    "massing.propose.gap",
    # Pieces of the brief as written, never numbers: the code reads them there (D-183 item 24).
    *("programme.propose.rows.area", "programme.propose.rows.size"),
    *(
        f"{tool}.programme.rows.size{part}"
        for tool in ("programme.set", "programme.totals", "grid.propose")
        for part in ("", ".area", "[]")
    ),
}
SIZES = {
    *("floor_height", "base_level", "elevation", "height", "gap", "width", "depth", "wall"),
    *("size", "area", "outline", "footprint", "centre", "point", "points", "rotation"),
}


def _sizes(node, defs, path, inside=()):
    """Every argument, however deep, that is named as a size or is a list of numbers."""
    found = set()
    if ref := node.get("$ref"):
        name = ref.removeprefix("#/$defs/")
        if name not in inside:
            found |= _sizes(defs[name], defs, path, (*inside, name))
    for name, inner in node.get("properties", {}).items():
        if name in SIZES:
            found.add(f"{path}.{name}")
        found |= _sizes(inner, defs, f"{path}.{name}", inside)
    items = node.get("items", {})
    if items.get("type") in ("number", "integer"):
        found.add(f"{path}[]")
    several = [items] if items else []
    for inner in (*several, *(x for k in ("anyOf", "oneOf", "allOf") for x in node.get(k, []))):
        found |= _sizes(inner, defs, path, inside)
    return found


def test_ff18b_no_tool_of_our_agents_takes_a_size_but_those_a_brief_asks_for():
    from api.agents import tools

    def of(all_tools):
        shapes = [(t.name, t.parameters) for t in all_tools]
        return set().union(*(_sizes(p, p.get("$defs", {}), name) for name, p in shapes))

    assert of(tools.narrowed(t) for t in tools.choices()) == ASKED
    # The check can fail: the whole tools take more.
    assert {"grid.propose.footprint", "grid.propose.wall"} <= of(tools.choices())


def test_v19_a_command_without_a_label_is_named_and_not_offered(monkeypatch):
    from api.agents import tools

    assert tools.unlabelled() == [], "give these a label in api/agents/tools.py"
    core = json.loads(json.dumps(tools.core_schema()))
    core["commands"]["roof.add"] = core["commands"]["zone.add"]
    monkeypatch.setattr(tools, "core_schema", lambda: core)
    tools.registry.cache_clear()
    try:
        assert tools.unlabelled() == ["roof.add"]
        assert "roof.add" not in tools.registry()
        monkeypatch.setitem(tools.COMMANDS, "roof.add", tools.PARAMETER)
        tools.registry.cache_clear()
        assert tools.unlabelled() == []
        assert "roof.add" in {t.name for t in tools.choices()}
    finally:
        tools.registry.cache_clear()


def test_every_command_a_tool_sends_has_a_form_the_core_reads(agents):
    """Each command tool, sent with no arguments: the core answers about the arguments, never
    that it does not know the command or its form."""
    from api.agents import tools
    from api.agents.door import SECOND
    from api.core import CoreError, Model

    async def go():
        model = await Model.open("0193d000000070008000000000000001", "1" * 32)
        for name in tools.COMMANDS:
            command = {"name": name, "version": 2 if name in SECOND else 1, "args": {}}
            try:
                await model.submit(command, "2" * 32, 1, base={"epoch": 1, "sequence": 0})
            except CoreError as error:
                assert "version" not in error.message or "catalogue_version" in error.message, (
                    name,
                    error.message,
                )
                assert error.code != "UnknownCommand", name

    asyncio.run(go())


@pytest.fixture
def planted(agents):
    """A1 with markers in its name, its elements, a run and an agent; A2 of the same person,
    with a run of its own whose token does the asking; and B, another person."""
    agents.site()
    marks = {k: f"MARK{k}{secrets.token_hex(6)}" for k in ("name", "element", "request", "agent")}
    agents.command(
        {
            "name": "project.set_info",
            "version": 1,
            "args": {
                "name": marks["name"],
                "units": "m",
                "number_format": {"decimals": 2, "grouping": "indian"},
            },
        }
    )
    element = "0193d00000007000800000000000000b"
    zone = {"id": element, "parent": "site", "name": marks["element"], "use": "x"}
    agents.command({"name": "zone.add", "version": 1, "args": zone})
    path = f"/projects/{agents.project}/agents"
    body = {"name": "Helper", "purpose": marks["agent"], "tools": ["site_totals"]}
    agents.a.ok("POST", path, json=body)
    agents.script({"massing-designer": [finish("Done.")]})
    run = agents.run(task(), request=marks["request"])
    a1 = agents.project
    agents.project = create_project(agents.a, "A2")
    agents.site()
    own = agents.start(task())
    token = agents.token(own)
    return {
        "marks": marks,
        "a1": a1,
        "ids": {"project": a1, "run": run["id"], "agent": "helper", "option": run["base_option"]},
        "element": element,
        "token": token,
    }


def test_v3_every_tool_finds_nothing_of_another_project(agents, planted, monkeypatch, caplog):
    """An agent with every tool there is, in A2, naming A1's element and run in every argument
    that takes an identity."""
    from api.agents import profiles, tools

    everything = [t.name for t in tools.registry().values()]
    agents.env.admin(
        # As an outside assistant has them: whole, and those that take a shape too.
        "UPDATE app.agent_tasks SET profile = jsonb_set(jsonb_set(profile, '{tools}', $1::jsonb),"
        " '{id}', '\"outside-assistant\"') WHERE project_id = $2::uuid RETURNING 1",
        json.dumps(everything),
        agents.project,
    )
    answers = []
    for n, tool in enumerate(tools.registry().values(), 1):
        if tool.name in profiles.OF_ROLE["worker"] or tool.label == tools.TEAM:
            continue
        properties = tool.parameters.get("properties", {})
        needed = tool.parameters.get("required", [])
        arguments = {k: planted["element"] for k in properties if k in needed or k == "id"}
        answer = agents.door(planted["token"], 1, n, tool.name, **arguments)
        assert answer.status_code == 200, (tool.name, answer.text)
        answers.append((tool.name, answer.text))
        named = agents.door(
            planted["token"], 2, n, tool.name, **{**arguments, "project": planted["a1"]}
        )
        assert named.json()["state"] == "refused", (tool.name, named.text)
        answers.append((tool.name, named.text))
    assert len(answers) > 150
    for name, text in answers:
        for mark in planted["marks"].values():
            assert mark not in text, name
    for record in caplog.records:
        for mark in planted["marks"].values():
            assert mark not in record.getMessage()


def test_v3_what_a_model_is_told_holds_nothing_of_another_project(agents, planted):
    """The supervisor and a worker at work in A2: every prompt, whole."""
    from api.gateway import fake_prompts

    asked = says(call("team.assign", tasks=[task(blocks=1, floors=4)]))
    end = says(call("team.finish", recommended=1, summary="Look at it."))
    agents.script({"supervisor": [asked, end], "massing-designer": massing(1, 4)})
    before = len(fake_prompts())
    assert agents.run()["state"] == "waiting"
    told = fake_prompts()[before:]
    assert len(told) >= 7
    for text in told:
        for mark in planted["marks"].values():
            assert mark not in text


def test_v3_the_door_of_another_project_and_the_routes_find_nothing(agents, planted):
    door = f"/api/v1/projects/{planted['a1']}/agent/tools"
    head = {"Authorization": f"Bearer {planted['token']}"}
    body = {"step": 1, "call": 1, "tool": "site", "arguments": {}}
    for answer in (
        agents.http.get(door, headers=head),
        agents.http.post(door, headers=head, json=body),
    ):
        assert answer.status_code == 404 and answer.json()["error"]["code"] == "not_found"
    b = agents.person("agents-b")
    a2_ids = {**planted["ids"], "project": agents.project}
    keys = [k for k in CASES if "/agent" in k or "/trace/" in k]
    assert len(keys) == 16
    for key in keys:
        for caller, ids in ((b, planted["ids"]), (agents.a, a2_ids)):
            answer = CASES[key](caller, ids)
            for mark in planted["marks"].values():
                assert mark not in answer.text, key
            if caller is b or "{run}" in key or "/trace/" in key:
                assert answer.status_code == 404, (key, answer.text)


def test_v17_the_tables_show_and_take_nothing_from_elsewhere(agents, planted):
    account = agents.env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", planted["a1"]
    )[0]["a"]
    b = agents.person("agents-b")
    b1 = create_project(b, "B1")
    other = agents.env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", b1
    )[0]["a"]
    for table in AGENT_TABLES:
        count = f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid"
        assert agents.env.admin(count, planted["a1"])[0]["n"] > 0, table
        inside = agents.env.as_app(count, planted["a1"], context=(account, planted["a1"]))
        assert inside[0]["n"] > 0, table
        for context in ((other, b1), (account, agents.project), (other, planted["a1"]), None):
            found = agents.env.as_app(count, planted["a1"], context=context)
            assert found[0]["n"] == 0, (table, context)
        row = agents.env.admin(
            f"SELECT to_jsonb(t) AS r FROM app.{table} t WHERE project_id = $1::uuid LIMIT 1",
            planted["a1"],
        )[0]["r"]
        with pytest.raises(Exception, match="row-level security"):
            agents.env.as_app(
                f"INSERT INTO app.{table} SELECT * FROM jsonb_populate_record(NULL::app.{table},"
                " $1::jsonb) RETURNING 1",
                row,
                context=(other, b1),
            )
        # Nor can a row be changed from elsewhere: it is not there, or it may not be changed.
        for context in ((other, b1), (account, agents.project)):
            change = (
                f"UPDATE app.{table} SET project_id = project_id"
                " WHERE project_id = $1::uuid RETURNING 1"
            )
            try:
                assert agents.env.as_app(change, planted["a1"], context=context) == []
            except Exception as error:
                assert "permission denied" in str(error), table


def test_v27_an_agents_token_opens_the_door_and_nothing_else(agents):
    agents.site()
    agents.script({"massing-designer": [finish("Done.")]})
    run = agents.start(task())
    token = agents.token(run)
    head = {"Authorization": f"Bearer {token}"}
    ids = {"project": agents.project, "run": run, "option": agents.current(), "name": "Agents"}

    def as_agent(method, path, **kw):
        return agents.http.request(
            method, "/api/v1" + path, headers={**head, **kw.pop("headers", {})}, **kw
        )

    keys = route_keys(agents.app)
    assert keys == set(CASES)
    for key in sorted(keys):
        answer = CASES[key](as_agent, ids)
        if key.endswith("/agent/tools"):
            assert answer.status_code == 200, (key, answer.text)
        elif key != "GET /api/v1/health":
            assert answer.status_code == 403, (key, answer.text)
            assert answer.json()["error"]["code"] == "server.accounts.person_only", key
    # A person at the door, a token nobody made, one that was ended, and one past its time.
    assert CASES["GET /api/v1/projects/{project}/agent/tools"](agents.a, ids).status_code == 404
    door = f"/api/v1/projects/{agents.project}/agent/tools"
    made_up = {"Authorization": "Bearer arcazar_agent_" + "x" * 43}
    assert agents.http.get(door, headers=made_up).status_code == 401
    agents.env.admin("UPDATE app.agent_tokens SET ended_at = now() RETURNING 1")
    assert agents.http.get(door, headers=head).status_code == 401
    agents.env.admin("UPDATE app.agent_tokens SET ended_at = NULL, expires_at = now() RETURNING 1")
    assert agents.http.get(door, headers=head).status_code == 401


def test_a_workers_token_is_never_stored_and_ends_with_its_step(agents, caplog):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    agents.run(task())
    rows = agents.env.admin("SELECT to_jsonb(t)::text AS r, ended_at FROM app.agent_tokens t")
    assert len(rows) == 5 and all(r["ended_at"] is not None for r in rows)
    assert not any("arcazar_agent_" in r["r"] for r in rows)
    assert "arcazar_agent_" not in caplog.text


def test_v28_every_change_of_a_run_names_who_made_it(agents):
    agents.site()
    agents.script({"massing-designer": massing(2, 4)})
    run = agents.run(task())
    option = run["tasks"][0]["option"]
    entries = agents.history(option)
    assert len(entries) == 2
    for entry in entries:
        found = agents.a.ok(
            "GET", f"/projects/{agents.project}/trace/{entry['sequence']}?option={option}"
        )
        agent = found["agent"]
        assert (agent["id"], agent["tool"], agent["step"]) == (
            "massing-designer",
            "massing.apply",
            3,
        )
        assert (agent["model"], agent["run"], agent["task"]) == ("fake", run["id"], 1)
        assert len(agent["version"]) == 12
        assert found["person"]["name"] == "agents-a@example.org"
        assert found["time"] == entry["time"]
    hand = agents.a.ok("GET", f"/projects/{agents.project}/trace/1")
    assert hand["agent"] is None and hand["command"] == "site.set_plot"


def _one_element(agents, agent="rule-adviser"):
    """A1's option with one element, two tasks at work on that same option."""
    agents.site()
    element = "0193d00000007000800000000000000c"
    box = {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}}
    args = {
        "id": element,
        "parent": "site",
        "name": "One",
        "footprint": box,
        "floors": 2,
        "floor_height": 3.0,
        "base_level": 0.0,
    }
    path = f"/projects/{agents.project}/options"
    option = agents.a.ok("POST", path, json={"name": "Shared"})["option"]["id"]
    agents.command({"name": "block.add", "version": 2, "args": args}, option)
    run = agents.start(task(agent=agent), task(agent=agent))
    agents.env.admin(
        "UPDATE app.agent_tasks SET option_id = $1::uuid WHERE number > 0 RETURNING 1", option
    )
    return element, option, agents.token(run, 1), agents.token(run, 2)


def test_v34_the_later_of_two_agents_is_refused_and_nothing_is_lost(agents):
    element, option, one, two = _one_element(agents)
    for token in (one, two):
        assert agents.door(token, 1, 1, "object", id=element).json()["state"] == "done"
    change = {"id": element, "name": "floors"}
    first = agents.door(one, 1, 2, "object.set_parameter", **change, value=3).json()
    second = agents.door(two, 1, 2, "object.set_parameter", **change, value=4).json()
    assert first["state"] == "done"
    assert second["result"]["error"] == {
        "code": "core.authority.stale_base",
        "message": "The model changed. Read it again.",
    }
    assert agents.history(option)[-1]["command"]["args"]["value"] == 3
    read = agents.door(two, 1, 3, "object", id=element).json()
    assert read["result"]["parameters"]["floors"] == 3
    again = agents.door(two, 1, 4, "object.set_parameter", **change, value=4).json()
    assert again["state"] == "done", again


def test_v35_two_writing_calls_of_one_agent_wait_for_each_other(agents, monkeypatch):
    from api.agents import door

    element, option, one, _ = _one_element(agents)
    agents.door(one, 1, 1, "object", id=element)
    inside, most = 0, 0
    real = door.make_change

    async def watched(*args, **kw):
        nonlocal inside, most
        inside += 1
        most = max(most, inside)
        await asyncio.sleep(0.3)
        try:
            return await real(*args, **kw)
        finally:
            inside -= 1

    monkeypatch.setattr(door, "make_change", watched)
    with ThreadPoolExecutor(2) as pool:
        both = [
            pool.submit(
                agents.door,
                one,
                1,
                n,
                "object.set_parameter",
                id=element,
                name="floors",
                value=n,
            )
            for n in (2, 3)
        ]
        answers = [f.result().json()["state"] for f in both]
    assert answers == ["done", "done"] and most == 1
    assert len(agents.history(option)) == 3


def test_a_call_sent_twice_is_carried_out_once(agents):
    element, option, one, _ = _one_element(agents)
    agents.door(one, 1, 2, "object", id=element)
    change = {"id": element, "name": "floors", "value": 6}
    first = agents.door(one, 1, 1, "object.set_parameter", **change).json()
    assert first["state"] == "done"
    # The worker died before it heard the answer, and the call was not yet written down as done.
    agents.env.admin(
        "UPDATE app.agent_calls SET state = 'running', result = NULL, sequences = '{}'"
        " WHERE call = 1 RETURNING 1"
    )
    assert agents.door(one, 1, 1, "object.set_parameter", **change).json() == first
    assert len(agents.history(option)) == 2


def test_two_servers_give_out_one_round_of_tasks_once(agents, monkeypatch):
    """The worker's connection drops and it asks again, while the first server is still at it.
    The lock of a task holds in one server only, so here it holds nothing."""
    from api.agents import door

    class NoLocks(dict):
        def setdefault(self, key, default=None):
            return asyncio.Lock()

    agents.site()
    run = agents.start()
    token = agents.token(run, 0)
    # The first server has written the call down, and has not finished it.
    agents.env.admin(
        "INSERT INTO app.agent_calls (account_id, project_id, task_id, step, call, agent_id, tool,"
        " arguments, state) SELECT account_id, project_id, task_id, 1, 1, 'supervisor',"
        " 'team.assign', '{}', 'running' FROM app.agent_tasks WHERE number = 0 RETURNING 1"
    )
    monkeypatch.setattr(door, "_locks", NoLocks())
    real, met = door._carry_out, asyncio.Barrier(2)

    async def together(*args):
        await met.wait()
        return await real(*args)

    monkeypatch.setattr(door, "_carry_out", together)
    with ThreadPoolExecutor(2) as pool:
        wanted = {"tasks": [task(blocks=1, floors=4)]}
        both = [pool.submit(agents.door, token, 1, 1, "team.assign", **wanted) for _ in range(2)]
        first, second = (f.result().json() for f in both)
    assert first["state"] == "done" and first == second
    assert len(agents.shown(run)["tasks"]) == 2


def test_v28_a_refusal_never_wipes_what_a_call_had_stored(agents):
    """The change is stored, the server dies, and the person stops the work before the call is
    sent again: the refusal must leave the change its trace."""
    element, option, one, _ = _one_element(agents)
    agents.door(one, 1, 2, "object", id=element)
    change = {"id": element, "name": "floors", "value": 6}
    assert agents.door(one, 1, 1, "object.set_parameter", **change).json()["state"] == "done"
    agents.env.admin(
        "UPDATE app.agent_calls SET state = 'running', result = NULL WHERE call = 1 RETURNING 1"
    )
    agents.env.admin("UPDATE app.agent_runs SET stopping = true RETURNING 1")
    again = agents.door(one, 1, 1, "object.set_parameter", **change).json()
    assert again["state"] == "refused", again
    entry = agents.history(option)[-1]
    path = f"/projects/{agents.project}/trace/{entry['sequence']}?option={option}"
    assert agents.a.ok("GET", path)["agent"]["tool"] == "object.set_parameter"


def test_v25_a_report_by_an_agent_equals_the_screens(agents):
    """The same model, reported by the person and by an agent: every figure is the same."""
    from api.storage.local import LocalStorage

    agents.site()
    element = "0193d00000007000800000000000000d"
    box = {"box": {"centre": [15, 20], "width": 20, "depth": 20, "rotation": 0}}
    args = {
        "id": element,
        "parent": "site",
        "name": "One",
        "footprint": box,
        "floors": 4,
        "floor_height": 3.0,
        "base_level": 0.0,
    }
    agents.command({"name": "block.add", "version": 2, "args": args})
    mine = agents.a.ok("POST", f"/projects/{agents.project}/reports")["report"]["id"]
    agents.script({"report-maker": [says(call("report.generate")), finish("The report is ready.")]})
    run = agents.run(task(agent="report-maker"))
    assert run["state"] == "finished", run
    done = agents.log("report-maker")[0]
    assert done["state"] == "done"
    rows = agents.env.admin(
        "SELECT report_id::text AS id, manifest_path, state_hash FROM app.reports"
    )
    assert len(rows) == 2 and rows[0]["state_hash"] == rows[1]["state_hash"]
    assert mine in {r["id"].replace("-", "") for r in rows}
    store = LocalStorage(agents.settings.storage.removeprefix("local:"))
    manifests = [json.loads(asyncio.run(store.get(r["manifest_path"]))) for r in rows]
    assert manifests[0] == manifests[1]


def test_v24_a_failed_report_returns_its_error(agents, monkeypatch):
    """The fault of B0.8's V25: a section that cannot be prepared."""
    from api.core import Model

    agents.site()
    before = agents.state(agents.current())["state_hash"]
    real = Model.report_data

    async def faulty(self, option):
        data = await real(self, option)
        data["sections"][3]["error"] = {
            "code": "server.reports.section_failed",
            "message": "This section could not be prepared.",
        }
        return data

    monkeypatch.setattr(Model, "report_data", faulty)
    agents.script({"report-maker": [says(call("report.generate")), finish("It failed.")]})
    run = agents.run(task(agent="report-maker"))
    refused = agents.log("report-maker")[0]
    assert refused["state"] == "refused"
    assert refused["error"]["code"] == "server.reports.section_failed", refused
    assert run["tasks"][0]["state"] == "done"
    assert agents.state(agents.current())["state_hash"] == before


def test_the_job_worker_may_not_do_what_only_a_person_does(agents):
    """The worker's own database login, asked to keep a proposal, add an agent that works, or
    move the current option (migration 0013, part 9)."""
    from server_kit import run_sql

    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.run(task())
    row = agents.env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", agents.project
    )[0]
    dsn = agents.env.cluster.dsn(agents.env.database, "arcazar_worker")
    context = (row["a"], agents.project)
    option = run["tasks"][0]["option"]
    for sql, args in (
        (
            "UPDATE app.agent_runs SET state = 'kept' WHERE run_id = $1::uuid RETURNING 1",
            [run["id"]],
        ),
        ("UPDATE app.projects SET current_option = $1::uuid RETURNING 1", [option]),
        (
            "INSERT INTO app.agents (account_id, project_id, agent_id, version, definition, enabled,"
            " made_by, person) VALUES ($1::uuid, $2::uuid, 'mine', 1, '{}', true, 'person',"
            " $3::uuid) RETURNING 1",
            [row["a"], agents.project, NO_SUCH],
        ),
    ):
        with pytest.raises(Exception, match="only a person does this"):
            run_sql(dsn, sql, *args, context=context)
