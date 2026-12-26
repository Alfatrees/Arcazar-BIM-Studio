"""B0.7: restarts, caps, sizes, faults of the model, and agents a person adds: V4, V5, V6, V8,
V14, V15 (the kit refuses every outside connection), V16, V18, V29, V31."""

import dataclasses
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest
from agent_kit import call, finish, massing, says, task

pytestmark = pytest.mark.database

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def _acts(agents, option):
    """The option's history without what differs between any two runs: identities and times."""
    found = []
    for e in agents.history(option):
        # A name's text is kept beside the history under an identity of its own.
        args = {k: v for k, v in e["command"]["args"].items() if k not in ("id", "name")}
        found.append((e["sequence"], e["command"]["name"], args))
    return found


@pytest.mark.parametrize("point", ["asked", "replied", "called", "ended"])
def test_v4_a_worker_killed_at_any_state_of_a_step(agents, point):
    """Step 3 puts two elements in the model. The worker dies there; the next one goes on. Five
    answers are saved; only a death before the saving costs one more call."""
    agents.site()
    agents.script({"massing-designer": massing(2, 4)})
    calm = agents.run(task())
    run = agents.start(task())
    settings = agents.worker_settings()
    fields = {f.name: getattr(settings, f.name) for f in dataclasses.fields(settings)}
    fields["secrets"] = list(fields["secrets"])
    died = subprocess.run(
        [sys.executable, str(HERE / "kill_script.py"), json.dumps(fields), point],
        timeout=120,
        check=False,
    )
    assert died.returncode == 9
    assert agents.shown(run)["tasks"][0]["steps"] == 3
    time.sleep(settings.lease_seconds + 1)  # the dead worker's lease runs out
    agents.work()
    after = agents.shown(run)
    assert after["state"] == "waiting", after
    one, two = calm["tasks"][0], after["tasks"][0]
    assert _acts(agents, two["option"]) == _acts(agents, one["option"])
    assert len(_acts(agents, two["option"])) == 2
    assert two["steps"] == one["steps"] == 5
    assert two["result"]["figures"] == one["result"]["figures"]
    outcomes = agents.env.admin(
        "SELECT outcome, count(*) AS n FROM app.ai_usage WHERE run_id = $1::uuid"
        " GROUP BY outcome ORDER BY outcome",
        run,
    )
    lost = [{"outcome": "lost", "n": 1}] if point == "asked" else []
    assert [dict(r) for r in outcomes] == [*lost, {"outcome": "ok", "n": 5}]


def test_v5_a_run_stops_at_its_cap(agents):
    """Each call uses 300 + 100 tokens. Under a cap of 1,000 two fit; the third does not."""
    agents.site()
    agents.script({"massing-designer": [says(call("rules.permissible"))]})
    run = agents.start(task())
    agents.work(run_tokens=1000)
    shown = agents.shown(run)
    t = shown["tasks"][0]
    assert t["error"]["code"] == "server.gateway.budget_reached"
    assert "1,000 tokens" in t["error"]["message"]
    assert (shown["usage"]["calls"], shown["usage"]["tokens"]) == (2, 800)
    assert shown["state"] == "failed"


def test_v5_the_cap_in_money(agents):
    """1 USD a million tokens in and none out: 300 tokens cost 0.0003 USD = ₹0.03 at ₹100. Under
    ₹0.07 two calls fit, a third would make ₹0.09."""
    agents.site()
    agents.script({"massing-designer": [says(call("rules.permissible"))]})
    run = agents.start(task())
    agents.work(ai_price_in=1.0, ai_price_out=0.0, rupees_per_dollar=100, run_rupees=0.07)
    shown = agents.shown(run)
    assert shown["tasks"][0]["error"]["code"] == "server.gateway.budget_reached"
    assert shown["usage"]["calls"] == 2


def test_v29_four_tasks_side_by_side_never_pass_the_cap_together(agents):
    """Under 3,000 tokens seven calls of 400 fit (2,800), whoever makes them."""
    agents.site()
    agents.script({"massing-designer": [says(call("rules.permissible"))]})
    run = agents.start(*[task(title=f"T{n}") for n in range(4)])
    agents.work(run_tokens=3000)
    shown = agents.shown(run)
    assert shown["usage"]["tokens"] == 2800
    assert {t["state"] for t in shown["tasks"]} == {"failed"}


def test_v6_what_is_sent_does_not_grow_with_the_history(agents):
    """One element, changed 5 times and 5,000 times; the same task on both."""
    from api.agents import SENT
    from api.gateway import fake_prompts

    agents.site()
    element = "0193d00000007000800000000000000e"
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
    agents.command({"name": "block.add", "version": 2, "args": args})
    agents.script(
        {
            "rule-adviser": [
                says(call("option.check"), call("children", id="site"), call("rules.results")),
                says(call("object", id=element)),
                finish("Nothing is broken."),
            ]
        }
    )

    def sent():
        before = len(fake_prompts())
        assert agents.run(task(agent="rule-adviser"))["tasks"][0]["state"] == "done"
        return max(len(p) for p in fake_prompts()[before:])

    few = sent()
    for n in range(5000):
        change = {"id": element, "name": "floors", "value": 2 + (n + 1) % 2}
        agents.command({"name": "object.set_parameter", "version": 1, "args": change})
    many = sent()
    assert many < SENT * 1.2 and few < SENT * 1.2  # the method and tools come on top
    assert abs(many - few) <= 0.1 * few


def test_what_is_sent_stays_inside_the_limit_with_long_answers(agents):
    """400 zones: `children` answers more than one result may hold, asked for again and again."""
    from api.agents import SENT
    from api.gateway import fake_prompts

    agents.site()
    for n in range(400):
        zone = {"id": f"0193d000000070008000{n:012x}", "parent": "site", "name": f"Zone {n}"}
        agents.command({"name": "zone.add", "version": 1, "args": {**zone, "use": "x"}})
    agents.script({"rule-adviser": [says(call("children", id="site"))]})
    before = len(fake_prompts())
    agents.run(task(agent="rule-adviser"))
    prompts = [json.loads(p) for p in fake_prompts()[before:]]
    assert len(prompts) == 20
    sizes = [len(json.dumps(messages, ensure_ascii=False)) for _, messages, _ in prompts]
    # The words of the messages' own form come on top of the limit's content.
    assert max(sizes) < SENT * 1.15, sizes
    assert "This older result was left out" in json.dumps(prompts[-1][1])


def test_v8_ten_runs_tell_the_truth(agents):
    """Every figure of each report against the core's own answer, and every act against the
    history."""
    agents.site()
    for n in range(10):
        blocks, floors = 1 + n % 3, 2 + n % 4
        agents.script({"massing-designer": massing(blocks, floors)})
        run = agents.run(task(blocks=blocks, floors=floors))
        t = run["tasks"][0]
        assert t["result"]["summary"] == f"{blocks} elements of {floors} floors."
        assert t["result"]["passed"] is True, (n, t)
        entries = agents.history(t["option"])
        stated = [s for c in t["result"]["changes"] for s in c["sequences"]]
        assert stated == [e["sequence"] for e in entries] == list(range(1, blocks + 1))
        area = sum(
            e["command"]["args"]["footprint"]["box"]["width"]
            * e["command"]["args"]["footprint"]["box"]["depth"]
            * e["command"]["args"]["floors"]
            for e in entries
        )
        figures = t["result"]["figures"]
        assert figures["elements"] == blocks
        assert figures["floor_area"] == pytest.approx(area, abs=1e-6)
        assert figures["share"] == pytest.approx(area / 1800, abs=1e-9)
        assert agents.act(run["id"], "discard").status_code == 200


def test_v14_no_provider_is_named_outside_the_gateway_and_the_settings():
    source = ROOT / "services" / "api" / "src" / "api"
    names = re.compile(r"anthropic|claude|openai|\bgpt|gemini|mistral|llama|cohere", re.IGNORECASE)
    found = []
    for p in [*source.rglob("*.py"), *(ROOT / "packs" / "skills").rglob("*.*")]:
        if "gateway" in p.parts or p.name == "config.py":
            continue
        for n, line in enumerate(p.read_text("utf-8").splitlines(), 1):
            # A comment may say who tried something out; it chooses no provider.
            if names.search(line.split("#")[0]):
                found.append(f"{p.name}:{n}")
    assert found == []


@pytest.mark.parametrize(
    ("reply", "code"),
    [
        ({"hang": True}, "server.gateway.unavailable"),
        ({"fail": True}, "server.gateway.unavailable"),
        ({"refuse": True}, "server.gateway.declined"),
        ({"nonsense": True}, "server.gateway.unreadable"),
    ],
)
def test_v16_a_fault_of_the_model_stops_the_task_with_its_code(agents, reply, code):
    agents.site()
    used = {"input_tokens": 300, "output_tokens": 100}
    agents.script({"massing-designer": [{**reply, **used}]})
    run = agents.start(task())
    agents.work(ai_seconds=1)
    shown = agents.shown(run)
    assert shown["tasks"][0]["error"]["code"] == code
    assert shown["state"] == "failed" and shown["error"]["code"] == code
    # What nobody knows is counted as used; a model that was not reached used nothing.
    assert shown["usage"]["tokens"] == (0 if "fail" in reply else 400)
    agents.command({"name": "programme.set", "version": 1, "args": {"programme": None}})


def test_v16_no_model_set_up(agents, monkeypatch):
    services = agents.app.state.services
    monkeypatch.setattr(
        services, "settings", dataclasses.replace(services.settings, ai_provider="")
    )
    refused = agents.a("POST", f"/projects/{agents.project}/agent-runs", json={"request": "x"})
    assert refused.status_code == 503
    assert refused.json()["error"]["code"] == "server.gateway.key_missing"
    monkeypatch.undo()
    # Set up when the run began and not when the worker took it.
    agents.site()
    run = agents.start(task())
    agents.work(ai_provider="")
    assert agents.shown(run)["tasks"][0]["error"]["code"] == "server.gateway.key_missing"
    # Editing goes on.
    agents.command({"name": "programme.set", "version": 1, "args": {"programme": None}})


def test_the_module_switched_off_refuses_every_route(agents, monkeypatch):
    agents.site()
    agents.script({"massing-designer": [finish("Done.")]})
    run = agents.start(task())
    token = agents.token(run)
    services = agents.app.state.services
    off = dataclasses.replace(services.settings, modules_off=("web.chat",))
    monkeypatch.setattr(services, "settings", off)
    path = f"/projects/{agents.project}"
    for method, end, body in (
        ("GET", "/agents", None),
        ("GET", "/agent-runs", None),
        ("POST", "/agent-runs", {"request": "x"}),
        ("POST", f"/agent-runs/{run}/keep", {}),
    ):
        answer = agents.a(method, path + end, json=body)
        assert answer.json()["error"]["code"] == "agents.runtime.switched_off", end
    assert agents.door(token, 1, 1, "option.check").status_code == 503
    # Editing goes on.
    agents.command({"name": "programme.set", "version": 1, "args": {"programme": None}})


def test_v18_a_faulty_agent_file_is_named_and_the_others_work(agents, tmp_path, monkeypatch):
    skills = tmp_path / "skills"
    shutil.copytree(ROOT / "packs" / "skills", skills)

    def plant(name, text, method="It works."):
        (skills / name).mkdir()
        (skills / name / "agent.json").write_text(text, "utf-8")
        (skills / name / "SKILL.md").write_text(method, "utf-8")

    good = {"role": "worker", "name": "X", "purpose": "Y", "tools": []}
    plant("bad-json", "{")
    plant("bad-tool", json.dumps({**good, "tools": ["rules.confirm"]}))
    plant("bad-field", json.dumps({**good, "project": "1"}))
    plant("bad-role", json.dumps({**good, "role": "owner"}))
    services = agents.app.state.services
    changed = dataclasses.replace(services.settings, skills=str(skills))
    monkeypatch.setattr(services, "settings", changed)
    found = agents.a.ok("GET", f"/projects/{agents.project}/agents")
    faults = {f["file"]: f for f in found["faults"]}
    assert set(faults) == {
        f"{n}/agent.json" for n in ("bad-json", "bad-tool", "bad-field", "bad-role")
    }
    assert all(f["code"] == "agents.profiles.invalid_file" for f in faults.values())
    assert "rules.confirm" in faults["bad-tool/agent.json"]["message"]
    assert "'project'" in faults["bad-field/agent.json"]["message"]
    assert len(found["agents"]) == 8  # Ready to submit is the eighth (D-186)
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    assert agents.run(task())["state"] == "waiting"


def test_v31_agents_a_person_adds_and_a_supervisor_proposes(agents):
    agents.site()
    path = f"/projects/{agents.project}/agents"
    body = {"name": "Checker of heights", "purpose": "Reads heights.", "tools": ["option.check"]}
    made = agents.a.ok("POST", path, json=body)["agent"]
    assert (made["id"], made["version"], made["made_by"]) == ("checker-of-heights", "1", "person")
    agents.script(
        {
            "checker-of-heights": [says(call("option.check")), finish("Nothing is broken.")],
            "supervisor": [
                says(
                    call(
                        "team.propose_agent",
                        name="Namer",
                        purpose="Names elements.",
                        method="Name them.",
                        tools=["children"],
                    ),
                    call(
                        "team.propose_agent",
                        name="Approver",
                        purpose="Approves.",
                        method="Approve.",
                        tools=["rules.confirm"],
                    ),
                    call("team.assign", tasks=[task(agent="namer")]),
                ),
                says(call("team.finish", summary="I proposed an agent.")),
            ],
        }
    )
    assert agents.run(task(agent="checker-of-heights"))["state"] == "finished"

    run = agents.run()
    log = agents.log("supervisor")
    assert [e["state"] for e in log] == ["done", "refused", "refused", "done"], log
    assert "rules.confirm" in log[1]["error"]["message"]
    assert "namer" in log[2]["error"]["message"].lower()
    assert len(run["tasks"]) == 1
    listed = {a["id"]: a for a in agents.a.ok("GET", path)["agents"]}
    assert (listed["namer"]["enabled"], listed["namer"]["made_by"]) == (False, "agent")
    assert "approver" not in listed

    refused = agents.a("POST", path, json={**body, "name": "Z1", "tools": ["rules.confirm"]})
    assert refused.status_code == 422 and "rules.confirm" in refused.json()["error"]["message"]
    twice = agents.a("POST", path, json=body)
    assert twice.json()["error"]["code"] == "agents.profiles.name_taken"
    shipped = agents.a("PUT", f"{path}/supervisor", json=body)
    assert shipped.status_code == 404
    # The person switches the proposed agent on: a new version, which works.
    namer = {"name": "Namer", "purpose": "Names.", "method": "Name.", "tools": ["children"]}
    on = agents.a.ok("PUT", f"{path}/namer", json={**namer, "enabled": True})["agent"]
    assert (on["version"], on["enabled"], on["made_by"]) == ("2", True, "person")
    agents.script({"namer": [finish("Done.")]})
    done = agents.run(task(agent="namer"))["tasks"][0]
    assert (done["state"], done["agent_version"]) == ("done", "2")


def test_b024_v23_what_is_open_while_switched_off(agents, monkeypatch):
    """R40: a person still reads, stops and discards; nothing is started, kept or connected."""
    agents.site()
    agents.script({"massing-designer": massing(1, 4)})
    waits = agents.run(task())["id"]
    works = agents.start(task(title="Another"))
    services = agents.app.state.services
    off = dataclasses.replace(services.settings, modules_off=("web.chat",))
    monkeypatch.setattr(services, "settings", off)
    path = f"/projects/{agents.project}"
    listed = agents.a.ok("GET", f"{path}/agent-work")["runs"]
    assert {r["id"]: r["state"] for r in listed} == {waits: "waiting", works: "running"}
    assert agents.a.ok("GET", f"{path}/agent-runs/{waits}")["run"]["tasks"]
    assert agents.a.ok("GET", f"{path}/agent-runs/{waits}/tasks/1/picture")["faces"]
    assert agents.act(works, "stop").status_code == 200
    body = {"request": "x"}
    for end, sent in (
        ("/agent-runs", body),
        (f"/agent-runs/{waits}/keep", {}),
        ("/agent-connections", {"label": "Mine"}),
    ):
        answer = agents.a("POST", path + end, json=sent)
        assert answer.json()["error"]["code"] == "agents.runtime.switched_off", end
    state = agents.a("GET", "/ai-model")
    assert (state.status_code, state.json()["error"]["code"]) == (
        503,
        "agents.runtime.switched_off",
    )
    assert agents.act(waits, "discard").status_code == 200
    # Nobody else finds the work.
    assert agents.person("other")("GET", f"{path}/agent-work").status_code == 404
