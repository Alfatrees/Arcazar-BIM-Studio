"""Outside assistants over MCP (B0.7 `agents.tool_server`; R1, R22; V1, V23), with the client of
the `mcp` library against a real server."""

import asyncio
import json
from dataclasses import replace
from typing import Any

import httpx
import pytest
from agent_kit import ADD, ATTACH, F2, Assistant, call, finish, says, task
from server_kit import create_project

pytestmark = pytest.mark.database


def test_v1_an_outside_assistant_makes_the_same_model_as_a_button(agents):
    """The third sender of V1: one command, by the button's route and over MCP."""
    agents.site()
    base = agents.current()
    path = f"/projects/{agents.project}/options"
    option = agents.a.ok("POST", path, json={"name": "By hand"})["option"]["id"]
    element = "0193d00000007000800000000000000a"
    for o in (base, option):
        agents.command({"name": "block.add", "version": 2, "args": {**ADD, "id": element}}, o)
    change = {"id": element, "name": "floors", "value": 5}
    by_button = agents.command(
        {"name": "object.set_parameter", "version": 1, "args": change}, option
    )
    mine = Assistant(agents)
    answers = mine.use(("object", {"id": element}), ("object_set_parameter", change))
    assert [refused for refused, _ in answers] == [False, False], answers
    theirs = agents.shown(mine.run)["tasks"][0]["option"]
    assert agents.state(theirs)["state_hash"] == by_button["state_hash"]
    hand, agent = agents.history(option)[-1], agents.history(theirs)[-1]
    assert agent["author"]["person"] == hand["author"]["person"]
    assert agent["author"]["agent_run"] and "agent_run" not in hand["author"]
    same = ("command", "kind", "epoch", "params_hash", "engine", "changed")
    assert {k: hand.get(k) for k in same} == {k: agent.get(k) for k in same}


def test_v23_it_works_on_its_own_option_and_a_person_keeps_it(agents):
    from api.agents import tools

    agents.site()
    before = agents.current()
    mine = Assistant(agents)
    names = mine.tools()
    # Its tools: a worker's and those that take a shape. Never a person's act, the screen's, or
    # the steps of our own team.
    allowed = {t.name.replace(".", "_") for t in tools.outside()}
    assert set(names) == allowed and len(names) == len(set(names))
    assert "block_add" in names and "massing_propose" in names
    for never in ("rules_confirm", "rules_attach", "site_set_plot", "team_assign", "task_finish"):
        assert never not in names
    # Names as assistants take them.
    assert all(n.replace("_", "").isalnum() and len(n) <= 64 for n in names)

    # A change before a read is refused; then the element is made, on an option of its own.
    early, _, made, fault = mine.use(
        ("block_add", ADD), ("site", {}), ("block_add", ADD), ("rules_confirm", {})
    )
    assert early[0] and early[1]["error"]["code"] == "core.authority.stale_base"
    assert made[0] is False and made[1]["done"] is True
    assert fault[0] and fault[1]["error"]["code"] == "agents.runtime.tool_not_allowed"
    assert agents.current() == before and len(agents.history(before)) == 2

    run = agents.shown(mine.run)
    assert (run["source"], run["state"], run["request"]) == ("outside", "running", "My assistant")
    option = run["tasks"][0]["option"]
    assert option != before and run["usage"]["calls"] == 0
    log = agents.log("outside-assistant")
    assert [k["tool"] for k in log] == ["block.add", "site", "block.add", "rules_confirm"]
    trace = agents.a.ok(
        "GET", f"/projects/{agents.project}/trace/{log[2]['sequences'][0]}?option={option}"
    )
    assert "outside-assistant" in json.dumps(trace)

    # The person ends it: the option is checked and waits.
    assert agents.act(mine.run, "stop").status_code == 200
    agents.work()
    run = agents.shown(mine.run)
    # 10 x 8 m x 2 floors = 160 m2 of the 1,800 m2 allowed, inside the setbacks.
    assert run["state"] == "waiting" and run["proposal"]["passed"] is True, run
    assert run["tasks"][0]["result"]["figures"]["floor_area"] == pytest.approx(160)
    assert agents.act(mine.run, "keep").status_code == 200
    assert agents.current() == option


def test_an_assistant_that_changed_nothing_in_the_end_offers_nothing(agents):
    agents.site()
    mine = Assistant(agents)
    *_, (_, there) = mine.use(("site", {}), ("block_add", ADD), ("children", {"id": "site"}))
    element = there[0]["id"]
    done = mine.use(("object", {"id": element}), ("object_delete", {"id": element}))
    assert [refused for refused, _ in done] == [False, False], done
    agents.act(mine.run, "stop")
    agents.work()
    run = agents.shown(mine.run)
    assert (run["state"], run["tasks"][0]["option"]) == ("finished", None)


def test_v23_it_is_refused_when_it_should_be(agents):
    agents.site()
    mine = Assistant(agents)
    assert mine.plain().status_code == 200
    # A web page's call carries its origin.
    assert mine.plain(Origin="https://evil.example").status_code == 403
    assert mine.plain(Host="evil.example").status_code == 421
    # Its token opens no other address: not its project, another, nor our own agents' door.
    other = create_project(agents.a, "Other")
    head = {"Authorization": f"Bearer {mine.token}"}
    for path in (
        "/projects",
        f"/projects/{agents.project}",
        f"/projects/{other}/state",
        f"/projects/{agents.project}/agent/tools",
        f"/projects/{other}/agent/tools",
        f"/projects/{agents.project}/agent-runs/{mine.run}",
    ):
        answer = agents.http.get("/api/v1" + path, headers=head)
        assert answer.status_code == 403, path
        assert answer.json()["error"]["code"] == "server.accounts.person_only"
    # Neither a person's sign-in nor a worker's token opens its address.
    worker = agents.token(mine.run)
    person = agents.env.issuer.token("agents-a", email="agents-a@example.org")
    for token, status, code in (
        (worker, 403, "server.accounts.person_only"),
        (person, 404, "not_found"),
        ("x", 401, "not_signed_in"),
        ("arcazar_agent_wrong", 401, "agents.tool_server.token_invalid"),
    ):
        answer = mine.plain(Authorization=f"Bearer {token}")
        assert (answer.status_code, answer.json()["error"]["code"]) == (status, code)
    # Switched off, it is refused at once, and may still be ended.
    services = agents.app.state.services
    whole = services.settings
    services.settings = replace(whole, modules_off=("web.chat",))
    try:
        answer = mine.plain()
        assert answer.status_code == 503
        assert answer.json()["error"]["code"] == "agents.tool_server.off"
        assert agents.act(mine.run, "stop").status_code == 200
    finally:
        services.settings = whole
    # Ended: refused from its next call on. Nothing was changed, so nothing waits.
    answer = mine.plain()
    assert answer.status_code == 401
    assert answer.json()["error"]["code"] == "agents.tool_server.token_invalid"
    agents.work()
    assert agents.shown(mine.run)["state"] == "finished"
    assert agents.act(mine.run, "stop").status_code == 409


def test_v23_it_sees_its_own_project_only(agents):
    """Two projects with an element each: neither assistant is answered with the other's."""
    agents.site()
    other = create_project(agents.a, "Other")
    for command in (F2, ATTACH):
        agents.a.ok("POST", f"/projects/{other}/commands", json={"command": command})
    here, there = "0193d00000007000800000000000000a", "0193d00000007000800000000000000b"
    for project, element in ((agents.project, here), (other, there)):
        add = {"name": "block.add", "version": 2, "args": {**ADD, "id": element}}
        agents.a.ok("POST", f"/projects/{project}/commands", json={"command": add})
    for project, own, foreign in ((agents.project, here, there), (other, there, here)):
        mine = Assistant(agents, project=project)
        seen, asked = mine.use(("elements", {}), ("object", {"id": foreign}))
        assert own in json.dumps(seen[1]) and foreign not in json.dumps(seen[1])
        assert asked[0], "an element of another project was answered"


def test_a_change_on_its_way_when_the_connection_ends_is_not_stored(agents, monkeypatch):
    """The end comes between the start of a call and its change."""
    from api.agents import door

    agents.site()
    mine = Assistant(agents)
    mine.use(("site", {}), ("block_add", ADD))
    option = agents.shown(mine.run)["tasks"][0]["option"]
    before = len(agents.history(option))
    carried = door._carry_out

    async def late(call: Any, name: str, arguments: Any) -> Any:
        if name == "block.add":
            answer = await asyncio.to_thread(agents.act, mine.run, "stop")
            assert answer.status_code == 200
        return await carried(call, name, arguments)

    monkeypatch.setattr(door, "_carry_out", late)
    ((refused, answer),) = mine.use(("block_add", ADD))
    assert refused and answer["error"]["code"] == "agents.runtime.stopped"
    assert len(agents.history(option)) == before
    agents.work()
    assert agents.shown(mine.run)["state"] == "waiting"


def ends_before(agents: Any, run: str, monkeypatch: Any, where: str) -> None:
    """The person ends the connection just before the door's step `where`, once."""
    from api.agents.door import Call

    step, done = getattr(Call, where), []

    async def late(self: Any, *given: Any) -> Any:
        if not done:
            done.append(True)
            answer = await asyncio.to_thread(agents.act, run, "stop")
            assert answer.status_code == 200, answer.text
        return await step(self, *given)

    monkeypatch.setattr(Call, where, late)


def test_a_first_change_on_its_way_leaves_no_option(agents, monkeypatch):
    agents.site()
    mine = Assistant(agents)
    mine.use(("site", {}))
    ends_before(agents, mine.run, monkeypatch, "own_option")
    ((refused, answer),) = mine.use(("block_add", ADD))
    assert refused and answer["error"]["code"] == "agents.runtime.stopped"
    options = "SELECT count(*) AS n FROM app.options WHERE project_id = $1::uuid"
    assert agents.env.admin(options, agents.project)[0]["n"] == 1
    agents.work()
    run = agents.shown(mine.run)
    assert run["state"] == "finished" and run["tasks"][0]["option"] is None


def test_no_report_is_asked_for_after_the_end(agents, monkeypatch):
    agents.site()
    mine = Assistant(agents)
    ends_before(agents, mine.run, monkeypatch, "own")
    ((refused, answer),) = mine.use(("report_generate", {}))
    assert refused and answer["error"]["code"] == "agents.runtime.stopped"
    jobs = "SELECT count(*) AS n FROM app.jobs WHERE project_id = $1::uuid AND kind = 'report'"
    assert agents.env.admin(jobs, agents.project)[0]["n"] == 0


def test_a_massing_cut_short_says_so(agents, monkeypatch):
    from api.agents.door import Call

    agents.site()
    mine = Assistant(agents)
    ((_, found),) = mine.use(("massing_propose", {"blocks": 2, "floors": 2, "share": 0.5}))
    assert len(found["candidates"][0]["elements"]) == 2
    command = Call.command

    async def second_late(self: Any, name: str, args: Any, part: int = 0) -> Any:
        if part == 1:
            await asyncio.to_thread(agents.act, mine.run, "stop")
        return await command(self, name, args, part)

    monkeypatch.setattr(Call, "command", second_late)
    ((refused, _),) = mine.use(("massing_apply", {"candidate": 1}))
    assert refused
    agents.work()
    run = agents.shown(mine.run)
    result = run["tasks"][0]["result"]
    assert run["state"] == "waiting" and result["figures"]["elements"] == 1
    assert result["passed"] is False and run["tasks"][0]["recommended"] is False
    assert any("cut short" in f for f in result["findings"])
    # B0.23: the comparison shows it under "Asked for", never as a broken rule.
    assert result["met"] is False
    assert "cut short" in result["unmet"][-1]
    assert result["findings"][-len(result["unmet"]) :] == result["unmet"]


def test_a_connection_ends_also_when_its_design_cannot_be_checked(agents, monkeypatch):
    from api.agents import checks

    agents.site()
    mine = Assistant(agents)
    mine.use(("site", {}), ("block_add", ADD))

    async def broken(*_: Any) -> Any:
        raise RuntimeError("planted")

    monkeypatch.setattr(checks, "verify", broken)
    assert agents.act(mine.run, "stop").status_code == 200
    assert mine.plain().status_code == 401
    agents.work()
    run = agents.shown(mine.run)
    # The work is not lost: it waits, and says that nobody has checked it.
    assert run["state"] == "waiting", run
    assert run["tasks"][0]["result"]["passed"] is False
    assert run["tasks"][0]["result"]["unchecked"] == ["The design has not been checked."]
    monkeypatch.undo()
    assert agents.act(mine.run, "keep", task=1, confirm=True).status_code == 200


def test_a_change_waits_for_another_server_process_and_is_stored(agents, monkeypatch):
    """Another process holds the task's row for a moment, as it does to number a call."""
    import asyncpg
    from api.agents.door import Call

    agents.site()
    mine = Assistant(agents)
    mine.use(("site", {}), ("block_add", ADD))
    going_on, held = Call.going_on, []

    async def meanwhile(self: Any, c: Any) -> None:
        if not held:
            other = await asyncpg.connect(agents.env.cluster.dsn(agents.env.database))
            await other.execute("BEGIN")
            await other.execute(
                "SELECT 1 FROM app.agent_tasks WHERE task_id = $1::uuid FOR UPDATE", self.who.task
            )

            async def let_go() -> None:
                await asyncio.sleep(0.5)
                await other.execute("ROLLBACK")
                await other.close()

            held.append(asyncio.create_task(let_go()))
        await going_on(self, c)

    monkeypatch.setattr(Call, "going_on", meanwhile)
    ((refused, answer),) = mine.use(("block_add", {**ADD, "name": "West"}))
    assert held and not refused, answer


def test_a_report_of_an_earlier_state_says_so(agents, monkeypatch):
    from api.agents import door

    agents.site()
    mine = Assistant(agents)
    monkeypatch.setattr(door, "REPORT_WAIT", 0)
    first = mine.use(("site", {}), ("block_add", ADD), ("report_generate", {}))[-1][1]
    # Named as the assistant knows it.
    assert "report_generate" in first["message"]
    agents.work()
    _, (_, old) = mine.use(("block_add", {**ADD, "name": "West"}), ("report_generate", {}))
    assert old["sequence"] == 1 and "has changed since" in old["note"]
    mine.use(("report_generate", {}))
    agents.work()
    ((_, new),) = mine.use(("report_generate", {}))
    assert new["sequence"] == 2 and "note" not in new


def test_what_cannot_be_stored_is_refused_in_words(agents, caplog):
    mine = Assistant(agents)
    bad = [
        ("object", {"id": "a\x00b"}),
        ("a\x00b", {}),
        ("object", {"id": "x" * 70_000}),
    ]
    for refused, answer in mine.use(*bad):
        assert refused and answer["error"]["code"] == "agents.runtime.tool_refused"
    head = {"Authorization": f"Bearer {mine.token}", "Content-Type": "application/json"}
    head["Accept"] = "application/json, text/event-stream"
    for value in ("NaN", "1e999", '"\\ud800"'):
        body = (
            '{"jsonrpc": "2.0", "id": 1, "method": "tools/call",'
            ' "params": {"name": "object", "arguments": {"id": ' + value + "}}}"
        )
        answer = httpx.post(mine.url, content=body, headers=head, timeout=60)
        assert answer.status_code < 500 and "Internal" not in answer.text, answer.text
    assert agents.log("outside-assistant") == []
    assert "Traceback" not in caplog.text


def test_an_open_connection_is_always_listed_and_an_old_one_takes_no_place(agents):
    path = f"/projects/{agents.project}"
    mine = Assistant(agents)
    copy = (
        "INSERT INTO app.agent_runs (account_id, project_id, run_id, person, request, base_option,"
        " base_sequence, source, state, round, created_at) SELECT account_id, project_id,"
        " gen_random_uuid(), person, 'newer', base_option, base_sequence, 'panel', 'finished', 1,"
        " now() + interval '1 minute' FROM app.agent_runs, generate_series(1, 55)"
        " WHERE run_id = $1::uuid"
    )
    agents.env.admin(copy, mine.run)
    runs = agents.a.ok("GET", f"{path}/agent-runs")["runs"]
    assert len(runs) == 50 and runs[0]["id"] == mine.run and runs[0]["expired"] is False
    for n in range(4):
        agents.a.ok("POST", f"{path}/agent-connections", json={"label": f"Assistant {n}"})
    body = {"label": "One more"}
    assert agents.a("POST", f"{path}/agent-connections", json=body).status_code == 422
    # Past its days: it says so, takes none of the five places, and may be ended.
    old = (
        "UPDATE app.agent_runs SET created_at = now() - interval '31 days' WHERE run_id = $1::uuid"
    )
    agents.env.admin(old, mine.run)
    agents.a.ok("POST", f"{path}/agent-connections", json=body)
    found = {r["id"]: r for r in agents.a.ok("GET", f"{path}/agent-runs")["runs"]}
    assert found[mine.run]["expired"] is True
    assert agents.act(mine.run, "stop").status_code == 200


def test_a_report_is_made_once_and_waited_for(agents, monkeypatch):
    from api.agents import door

    agents.site()
    mine = Assistant(agents)
    monkeypatch.setattr(door, "REPORT_WAIT", 0)
    _, _, first, again = mine.use(
        ("site", {}), ("block_add", ADD), ("report_generate", {}), ("report_generate", {})
    )
    assert first == again == (False, first[1]) and first[1]["ready"] is False
    agents.work()
    ((refused, answer),) = mine.use(("report_generate", {}))
    assert not refused, answer
    count = "SELECT count(*) AS n FROM app.reports WHERE project_id = $1::uuid"
    assert agents.env.admin(count, agents.project)[0]["n"] == 1
    assert [k["tool"] for k in agents.log("outside-assistant")].count("report.generate") == 1


def test_calls_sent_together_keep_their_own_places(agents):
    agents.site()
    mine = Assistant(agents)

    async def together(client: Any) -> Any:
        return await asyncio.gather(*(client.call_tool("site_totals", {}) for _ in range(8)))

    assert not any(r.is_error for r in mine.session(together))
    assert sorted(k["step"] for k in agents.log("outside-assistant")) == list(range(1, 9))


def test_its_limits(agents, monkeypatch):
    from api.agents import connections

    path = f"/projects/{agents.project}/agent-connections"
    monkeypatch.setattr(connections, "CALLS", 2)
    mine = Assistant(agents)
    answers = mine.use(*[("site_totals", {})] * 3)
    assert [r for r, _ in answers] == [False, False, True]
    assert answers[2][1]["error"]["code"] == "agents.runtime.limit_reached"
    # Nothing is stored past the limit.
    assert len(agents.log("outside-assistant")) == 2
    for n in range(4):
        agents.a.ok("POST", path, json={"label": f"Assistant {n}"})
    sixth = agents.a("POST", path, json={"label": "One more"})
    assert sixth.status_code == 422
    assert sixth.json()["error"]["code"] == "agents.runtime.limit_reached"
    agents.act(mine.run, "stop")
    agents.work()
    agents.a.ok("POST", path, json={"label": "One more"})
    for label in ("", "   ", "x" * 61):
        assert agents.a("POST", path, json={"label": label}).status_code == 422


def test_no_agent_of_a_project_takes_its_name_in_the_log(agents):
    body = {"name": "Outside assistant", "purpose": "x", "method": "x", "tools": ["children"]}
    answer = agents.a("POST", f"/projects/{agents.project}/agents", json=body)
    assert answer.status_code == 409
    assert answer.json()["error"]["code"] == "agents.profiles.name_taken"


def test_the_token_is_shown_once_and_kept_nowhere(agents):
    mine = Assistant(agents)
    secret = mine.token.removeprefix("arcazar_agent_")
    runs = agents.a.ok("GET", f"/projects/{agents.project}/agent-runs")
    assert runs["runs"][0]["source"] == "outside"
    assert secret not in json.dumps(runs) and secret not in json.dumps(agents.shown(mine.run))
    rows = agents.env.admin("SELECT row_to_json(t)::text AS r FROM app.agent_tokens t")
    assert rows and all(secret not in r["r"] for r in rows)


def test_the_panel_has_plain_words_for_every_tool():
    from pathlib import Path

    from api.agents import tools

    words = Path("apps/web/src/agents/words.ts").read_text(encoding="utf-8")
    offered = [t.name for t in tools.outside()]
    assert len(offered) > 40
    assert [n for n in offered if f'"{n}": "' not in words and f"  {n}: " not in words] == []


def test_the_hosts_setting_is_checked():
    from api.config import ConfigError, _hosts

    assert _hosts({}) == ("127.0.0.1:*", "localhost:*")
    assert _hosts({"ARCAZAR_HOSTS": "app.example.com, b.example:8000"}) == (
        "app.example.com",
        "b.example:8000",
    )
    with pytest.raises(ConfigError, match="ARCAZAR_HOSTS"):
        _hosts({"ARCAZAR_HOSTS": "https://app.example.com/"})


def test_after_a_fault_it_is_not_said_that_nothing_changed(agents, monkeypatch):
    """A candidate is put in element by element: a fault at the second leaves the first."""
    from api.agents import door

    async def broken(*_: Any) -> Any:
        raise RuntimeError("a fault")

    agents.site()
    assistant = Assistant(agents)
    monkeypatch.setattr(door, "_carry_out", broken)
    [(refused, answer)] = assistant.use(("site", {}))
    assert refused
    assert answer["error"]["message"] == (
        "Something went wrong. Read the model again: a part may have been done."
    )


def test_b025_r10_an_assistant_is_told_how_to_work_with_tools_that_exist():
    import re

    from api.agents import tools
    from api.agents.tool_server import INSTRUCTIONS

    names = {t.name.replace(".", "_") for t in tools.outside()}
    named = set(re.findall(r"\b[a-z]+_[a-z_]+\b", INSTRUCTIONS))
    assert named and named <= names
    read, change, check = (
        INSTRUCTIONS.index(n) for n in ("rules_permissible", "massing_apply", "option_check")
    )
    assert read < change < check


def test_b024_v23_a_connection_says_whether_it_was_used_and_used_up(agents, monkeypatch):
    path = f"/projects/{agents.project}/agent-work"
    mine = Assistant(agents)

    def now():
        run = next(r for r in agents.a.ok("GET", path)["runs"] if r["id"] == mine.run)
        assert {k: agents.shown(mine.run)[k] for k in ("used", "used_up")} == {
            k: run[k] for k in ("used", "used_up")
        }
        return run["used"], run["used_up"]

    assert now() == (False, False)
    mine.use(("site", {}))
    assert now() == (True, False)
    monkeypatch.setattr("api.agents.connections.CALLS", 1)
    assert now() == (True, True)


ANSWER = {
    "question": "front",
    "answer": "Five metres, as Mr Example said on the telephone.",
    "source": "Private letter 7731",
    "name": "Q. Householder",
    "date": "2026-12-26",
    "figures": [{"sheet": "TEST-A", "key": "setback.front", "value": 5.0}],
}
WORDS = ("Mr Example", "7731", "Q. Householder")


def test_b027_the_words_of_an_answer_reach_no_assistant(agents):
    """The form says that an answer is sent to no one: the figure is used, and marked."""
    agents.site()
    agents.command({"name": "rules.answer", "version": 1, "args": ANSWER})
    stored = json.dumps(agents.history(agents.current()))
    assert all(w in stored for w in WORDS), "the person's own history keeps them"
    mine = Assistant(agents)
    assert "rules_answer" not in mine.tools()
    asked = ("rules_results", "rules_table", "rules_permissible", "rules_envelope", "project")
    answers = mine.use(
        *((name, {}) for name in asked),
        ("rules_check", {}),
        ("history", {}),
        ("rules_governing", {"id": "site"}),
        ("option_check", {}),
        ("submission_check", {}),
    )
    assert len(answers) == len(asked) + 5
    for refused, answer in answers:
        assert refused is False, answer
    said = json.dumps(answers)
    assert [w for w in WORDS if w in said] == []
    assert said.count('"by_answer": {"question": "front"}') >= 3
    assert '"value": 5.0' in said
    assert "setback.front: by your answer;" in said


def test_b027_the_words_of_an_answer_reach_no_model(agents):
    from api.gateway import fake_prompts

    agents.site()
    agents.command({"name": "rules.answer", "version": 1, "args": ANSWER})
    reads = [says(call("rules.results"), call("rules.table"), call("option.check"))]
    agents.script({"rule-adviser": [*reads, finish("The front keeps 5 metres.")]})
    before = len(fake_prompts())
    agents.run(task(agent="rule-adviser"))
    sent = json.dumps(fake_prompts()[before:])
    assert "by_answer" in sent and [w for w in WORDS if w in sent] == []
