"""B0.7: the findings of the fresh review of 2026-12-22, each reproduced (log of B0.7)."""

import asyncio
import dataclasses
import json

import pytest
from agent_kit import ATTACH, F2, SHEET, call, finish, massing, says, task

pytestmark = pytest.mark.database

ELEMENT = "0193d00000007000800000000000001e"


def _put(agents, floors=2, option=None, element=ELEMENT):
    args = {
        "id": element,
        "parent": "site",
        "name": "One",
        "footprint": {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}},
        "floors": floors,
        "floor_height": 3.0,
        "base_level": 0.0,
    }
    agents.command({"name": "block.add", "version": 2, "args": args}, option)


def _floors(value):
    return call("object.set_parameter", id=ELEMENT, name="floors", value=value)


READ = says(call("object", id=ELEMENT))


# Finding 1: what no rule could check is never "passed".


def test_without_a_bye_law_nothing_is_called_passed_and_keeping_asks(agents):
    agents.command(F2)
    _put(agents)
    # Our own adviser does not start without a bye-law; an agent that a person added may.
    tools = ["object", "object.set_parameter"]
    body = {"name": "Floor setter", "purpose": "Sets floors.", "tools": tools}
    agents.a.ok("POST", f"/projects/{agents.project}/agents", json=body)
    agents.script(
        {
            "floor-setter": [READ, says(_floors(60)), finish("All rules are kept.")],
            "supervisor": [says(call("team.finish", recommended=1, summary="Take the first."))],
        }
    )
    run = agents.run(task(agent="floor-setter"), task(agent="floor-setter"))
    result = run["tasks"][1]["result"]
    assert result["passed"] is False and result["findings"] == []
    assert len(result["unchecked"]) == 1
    assert run["tasks"][1]["attempt"] == 1  # the agent cannot put this right: no second attempt
    assert run["proposal"]["passed"] is False
    assert run["proposal"]["unchecked"] == result["unchecked"]
    from api.gateway import fake_prompts

    reports = json.loads(fake_prompts()[-1])[1][-1]["text"]
    assert '"not_checked": ["' in reports and '"passed": true' not in reports, reports
    asked = agents.act(run["id"], "keep", task=1)
    assert asked.status_code == 409
    assert asked.json()["error"]["details"]["reasons"][0].startswith("Not checked. ")
    assert agents.act(run["id"], "keep", task=1, confirm=True).status_code == 200


def test_b022_v1_without_an_edge_that_faces_the_road_nothing_is_designed_or_passed(agents):
    words = "Mark the edge that faces the road"
    agents.site()
    side = {"index": 0, "role": "side", "road_width": None}
    agents.script({"massing-designer": massing(1, 2)})
    # The front is taken away after the start; without one, no run begins (test_repairs.py).
    run = agents.start(task())
    agents.command({"name": "site.set_edge", "version": 1, "args": side})
    agents.work()
    run = agents.shown(run)
    assert not [e for e in agents.state(agents.current())["entries"] if "block.add" in str(e)]
    refused = [e for e in agents.log("massing-designer") if words in json.dumps(e)]
    assert refused, "the refusal is in the agent's log, in the core's words"
    assert run["tasks"][0]["option"] is None
    # An element drawn by hand: the check says why it cannot be passed.
    _put(agents)
    agents.script({"rule-adviser": [READ, finish("All rules are kept.")]})
    result = agents.run(task(agent="rule-adviser"))["tasks"][0]["result"]
    assert result["passed"] is False
    assert any(words in u for u in result["unchecked"]), result


def test_b022_v3_a_use_not_permitted_on_the_plot_never_passes(agents):
    """TEST-A with a least plot of 2,000 m2, for the plot of 1,200 m2. No agent can put that
    right, so none is asked to try again."""
    sheet = json.loads(json.dumps(SHEET))
    value = next(v for v in sheet["values"] if v["key"] == "coverage.max")
    least = {k: v for k, v in value.items() if k != "rows"}
    sheet["values"].append({**least, "key": "plot.min_area", "unit": "m2", "value": 2000})
    agents.command(F2)
    agents.command({**ATTACH, "args": {"sheet": sheet}})
    agents.script({"massing-designer": massing(1, 2)})
    run = agents.run(task())
    [t] = run["tasks"]
    said = "Not permitted here: the plot is 1,200.00 m² and must be at least 2,000.00 m²"
    assert (t["result"]["passed"], t["result"]["findings"], t["attempt"]) == (False, [said], 1)
    asked = agents.act(run["id"], "keep", task=1)
    assert asked.json()["error"]["details"]["reasons"] == [said]


def test_b022_v3_what_is_not_known_is_a_note_and_fails_nothing(agents):
    """TEST-A holds no least plot and no least road."""
    agents.site()
    agents.script({"massing-designer": massing(1, 2)})
    result = agents.run(task())["tasks"][0]["result"]
    assert result["passed"] is True
    note = result["notes"][0]
    assert note.startswith("Not known if it is permitted here: ")


def test_b022_r4_a_design_on_a_condition_says_the_condition(agents):
    """TEST-A whose rear setback stands on a condition the core cannot see."""
    sheet = json.loads(json.dumps(SHEET))
    rear = next(v for v in sheet["values"] if v["key"] == "setback.rear")
    rear["rows"] = [{"value": rear.pop("value"), "condition": "only in an approved layout"}]
    agents.command(F2)
    agents.command({**ATTACH, "version": 3, "args": {"sheet": sheet}})
    agents.script({"massing-designer": massing(1, 2)})
    result = agents.run(task())["tasks"][0]["result"]
    assert result["passed"] is True
    said = "On a condition: only in an approved layout (clause T-setback.rear)"
    assert result["notes"].count(said) == 1


def test_a_task_that_changed_nothing_shows_what_the_option_breaks(agents):
    """40 floors of 3 m are 120 m, over the 15 m allowed."""
    agents.site()
    _put(agents, floors=40)
    agents.script({"rule-adviser": [READ, finish("Everything is within the bye-law.")]})
    run = agents.run(task(agent="rule-adviser"))
    t = run["tasks"][0]
    assert t["result"]["passed"] is False
    assert "Height is over the limit" in t["result"]["findings"]
    assert t["attempt"] == 1
    assert len(agents.log("rule-verifier")) == 1


# Finding 2: a figure counts only when the core gave it as a figure.


@pytest.mark.parametrize(
    ("steps", "summary"),
    [
        ([], "It has 5,000 m2 of floor area."),  # the person's own wish
        ([], "The site allows 9,999 m2."),  # words in the task's text
        ([says(call("massing.met", floors=77))], "It has 77 floors."),  # the core's echo
        ([], "It has approx.8888 m2."),  # stuck to a word
    ],
)
def test_v8_a_figure_the_core_never_gave_is_found(agents, steps, summary):
    agents.site()
    agents.script({"massing-designer": [*massing(1, 4)[:-1], *steps, finish(summary)]})
    wanted = {**task(blocks=1, floors=4), "text": "The site allows 9,999 m2."}
    t = agents.run(wanted, request="I would like 5,000 m2, 77 floors, 8888.")["tasks"][0]
    assert t["result"]["passed"] is False, t
    assert t["result"]["summary"] is None
    assert any("which no answer of the core gives" in f for f in t["result"]["findings"])


def test_what_may_be_written_in_a_summary():
    from api.agents.checks import wrong_figures

    core = [{"floor_area": 1797.76, "share": 0.9988, "unmet": ["At most 7"], "clause": "3.5"}]
    assert wrong_figures("1,797.8 m2 on Tower A1, 99.9% used (clause 3.5).", core) == []
    assert wrong_figures("7 floors, 3.5 m, area1500", core) == ["7", "3.5", "1500"]


# Finding 4: nothing is written on a state that was not read.


def test_v34_an_agent_that_read_nothing_changes_nothing(agents):
    agents.site()
    _put(agents)
    agents.script({"rule-adviser": [says(_floors(5)), finish("Done.")]})
    run = agents.run(task(agent="rule-adviser"))
    refused = agents.log("rule-adviser")[0]
    assert refused["error"]["code"] == "core.authority.stale_base"
    assert run["tasks"][0]["option"] is None


def test_v34_a_change_between_the_look_and_the_option_is_noticed(agents, monkeypatch):
    from api.agents import door

    agents.site()
    _put(agents)
    run = agents.start(task(agent="rule-adviser"))
    token = agents.token(run)
    assert agents.door(token, 1, 1, "object", id=ELEMENT).json()["state"] == "done"
    real = door.make_option

    async def late(*args, **kw):
        change = {"id": ELEMENT, "name": "floors", "value": 9}
        body = {"name": "object.set_parameter", "version": 1, "args": change}
        await asyncio.to_thread(agents.command, body)
        return await real(*args, **kw)

    monkeypatch.setattr(door, "make_option", late)
    change = {"id": ELEMENT, "name": "floors", "value": 5}
    answer = agents.door(token, 1, 2, "object.set_parameter", **change).json()
    assert answer["result"]["error"]["code"] == "core.authority.stale_base"
    assert agents.shown(run)["tasks"][0]["option"] is None


# Finding 5: the size of a shape is not a parameter.


def test_v2_no_agent_of_ours_may_hold_a_tool_that_sets_a_size(agents):
    body = {"name": "Sizer", "purpose": "Sizes.", "tools": ["object.set_properties"]}
    refused = agents.a("POST", f"/projects/{agents.project}/agents", json=body)
    assert refused.status_code == 422 and "object.set_properties" in refused.text


# Finding 6: an answer that cannot be saved is refused once, and paid for once.


@pytest.mark.parametrize(
    "reply",
    [
        says(text="a\0b"),
        says(call("option.check", x="a\0b")),
        says(call("option.check", x="\ud800")),
        says(call("option.check", x=float("nan"))),
        says(call("")),
        says(*[call("option.check")] * 51),
    ],
)
def test_v16_an_answer_that_cannot_be_stored_is_paid_for_once(agents, reply):
    agents.site()
    agents.script({"massing-designer": [reply]})
    shown = agents.run(task())
    assert shown["tasks"][0]["error"]["code"] == "server.gateway.unreadable"
    assert shown["usage"]["tokens"] == 400


# Finding 7: switched off, no model is asked and Stop still works.


def test_switched_off_stops_the_agents_and_stop_still_works(agents, monkeypatch):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    one, two = agents.start(task()), agents.start(task())
    services = agents.app.state.services
    off = dataclasses.replace(services.settings, modules_off=("web.chat",))
    monkeypatch.setattr(services, "settings", off)
    assert agents.act(one, "stop").status_code == 200
    agents.work(modules_off=("web.chat",))
    monkeypatch.undo()
    assert agents.shown(one)["state"] == "stopped"
    after = agents.shown(two)
    assert after["tasks"][0]["error"]["code"] == "agents.runtime.switched_off"
    assert after["usage"]["calls"] == 0


# Finding 8: a change and its trace are stored together.


def test_v28_a_change_is_traced_even_when_the_call_was_never_ended(agents, monkeypatch):
    from api.agents import door

    agents.site()
    _put(agents)
    run = agents.start(task(agent="rule-adviser"))
    token = agents.token(run)
    agents.door(token, 1, 1, "object", id=ELEMENT)

    async def dies(*args, **kw):
        raise RuntimeError("the server died here")

    monkeypatch.setattr(door, "_write_down", dies)
    change = {"id": ELEMENT, "name": "floors", "value": 5}
    assert agents.door(token, 1, 2, "object.set_parameter", **change).status_code == 500
    monkeypatch.undo()
    option = agents.shown(run)["tasks"][0]["option"]
    traced = agents.a.ok("GET", f"/projects/{agents.project}/trace/1?option={option}")
    assert "object.set_parameter" in str(traced), traced
    agents.act(run, "stop")
    agents.work()
    changes = agents.shown(run)["tasks"][0]["result"]["changes"]
    assert [c["sequences"] for c in changes] == [[1]]


# Finding 9: a task stopped by the cap says what it had done.


def test_v5_a_task_stopped_at_the_cap_lists_its_changes(agents):
    """Three calls of 400 fit under 1,200; the third puts the element in."""
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.start(task())
    agents.work(run_tokens=1200)
    t = agents.shown(run)["tasks"][0]
    assert t["error"]["code"] == "server.gateway.budget_reached"
    assert [c["tool"] for c in t["result"]["changes"]] == ["massing.apply"]


# Finding 10: a fault while one job is ended leaves the others alone.


def test_a_fault_at_the_end_of_one_job_stops_no_other(agents, monkeypatch):
    from api.agents import engine

    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    bad, good = agents.start(task(title="Bad")), agents.start(task(title="Good"))
    agents.env.admin(
        "UPDATE app.agent_tasks SET profile = '{}' WHERE run_id = $1::uuid RETURNING 1", bad
    )

    async def faulty(c, job):
        if job.failed:
            raise RuntimeError("planted")

    monkeypatch.setattr(engine, "step_ended", faulty)
    agents.work()
    assert agents.shown(good)["state"] == "waiting"
    attempts = agents.env.admin(
        "SELECT max(attempts) AS most FROM app.jobs WHERE arguments->>'task' IN"
        " (SELECT replace(task_id::text, '-', '') FROM app.agent_tasks WHERE run_id = $1::uuid)",
        good,
    )
    assert attempts[0]["most"] == 1


# Finding 12: work that is over takes nothing more.


def test_v27_the_token_of_a_run_that_is_over_opens_nothing(agents):
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    run = agents.run(task())["id"]
    token = agents.token(run)
    assert agents.act(run, "keep").status_code == 200
    log = len(agents.log("massing-designer"))
    listed = agents.http.get(
        f"/api/v1/projects/{agents.project}/agent/tools",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert listed.json()["error"]["code"] == "agents.runtime.stopped"
    late = agents.door(token, 50, 1, "option.check").json()
    assert late["result"]["error"]["code"] == "agents.runtime.stopped"
    assert len(agents.log("massing-designer")) == log


# Finding 13: a server that is starting again is waited for.


def test_the_door_is_tried_again_while_the_server_starts(monkeypatch):
    from http.server import BaseHTTPRequestHandler, HTTPServer
    from threading import Thread

    from api.agents import engine

    answers = [502, 503, 200]

    class Proxy(BaseHTTPRequestHandler):
        def do_POST(self):
            self.rfile.read(int(self.headers["Content-Length"]))
            self.send_response(answers.pop(0))
            self.end_headers()
            self.wfile.write(b'{"state": "done", "result": null}')

        def log_message(self, *args):
            pass

    with HTTPServer(("127.0.0.1", 0), Proxy) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        at = f"http://127.0.0.1:{server.server_port}"
        found = asyncio.run(engine._post(at, "/", "t", {}))
        server.shutdown()
    assert found["state"] == "done" and answers == []
