"""V8, V10, V11, V22, V24, V29 and V36: when an audit runs, how it copes with a check that fails,
its scope, its switch, and who may keep a repair."""

import asyncio
import json
import threading
import time
from dataclasses import replace
from typing import Any

import pytest
from agent_kit import call, finish, says
from audit_bench import A1, ADD_A1, Bench, Site

pytestmark = pytest.mark.database


def _runs(site: Site) -> list[dict[str, Any]]:
    return site.bench.admin(
        "SELECT reason, state, whole, checks, counts, sequences FROM app.audit_runs"
        " WHERE project_id = $1::uuid ORDER BY began_at",
        site.project,
    )


def _mark(site: Site, sets: str) -> None:
    site.bench.admin(
        f"UPDATE app.audit_marks SET {sets} WHERE project_id = $1::uuid RETURNING 1", site.project
    )


@pytest.fixture
def quiet(bench: Bench) -> Bench:
    """No other project's audit is due, so each test sees its own only."""
    bench.admin(
        "UPDATE app.audit_marks SET asked = NULL, audited = changes, audited_whole = changes,"
        " first_change = NULL, waiting_since = NULL, whole_at = now() RETURNING 1"
    )
    return bench


def _drawn(bench: Bench) -> Site:
    site = bench.empty()
    site.command(ADD_A1)
    return site


def _rename(site: Site, name: str) -> None:
    args = {"id": A1, "name": "name", "value": name}
    site.command({"name": "object.set_parameter", "version": 1, "args": args})


def test_v8_after_a_minute_of_quiet_a_save_is_audited_once(quiet: Bench) -> None:
    site = _drawn(quiet)
    quiet.look()
    assert quiet.work() == 0, "it has not been quiet for a minute"
    _mark(site, "last_change = now() - interval '61 seconds'")
    quiet.look()
    quiet.look()  # asked again while it waits: one audit only
    assert quiet.work() == 1
    assert [(r["reason"], r["state"], r["whole"]) for r in _runs(site)] == [("save", "done", False)]
    quiet.look()
    assert quiet.work() == 0, "nothing is due any more"


def test_v8_steady_work_is_audited_after_ten_minutes(quiet: Bench) -> None:
    site = _drawn(quiet)
    _mark(site, "first_change = now() - interval '601 seconds'")
    quiet.look()
    assert quiet.work() == 1
    assert [r["reason"] for r in _runs(site)] == ["save"]


def test_v8_a_save_while_an_audit_runs_is_still_due(
    quiet: Bench, monkeypatch: pytest.MonkeyPatch
) -> None:
    from api.audit import runs

    site = _drawn(quiet)
    real = runs.option_checks

    async def with_a_save(*args: Any, **kw: Any) -> Any:
        # The person's save is not held up by the audit.
        await asyncio.wait_for(asyncio.to_thread(_rename, site, "Meanwhile"), 10)
        return await real(*args, **kw)

    monkeypatch.setattr(runs, "option_checks", with_a_save)
    assert site.post("audits").status_code == 202
    quiet.work()
    monkeypatch.setattr(runs, "option_checks", real)
    _mark(site, "last_change = now() - interval '61 seconds'")
    quiet.look()
    assert quiet.work() == 1
    assert [(r["reason"], r["state"]) for r in _runs(site)] == [
        ("request", "done"),
        ("save", "done"),
    ]
    assert json.loads(_runs(site)[-1]["sequences"])[site.option] == site.last


def test_v22_a_design_that_changes_while_it_is_compared_is_looked_at_again_at_once(
    quiet: Bench, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Found by the night run of 2026-12-30: an edit in the moment in which the elements table is
    compared left its fault unsaid until the next audit, a minute after the last edit."""
    from api.audit import runs

    site = quiet.planted(9)
    real = runs.option_checks
    looks = 0

    async def with_a_save(*args: Any, **kw: Any) -> Any:
        nonlocal looks
        looks += 1
        if looks == 1:
            await asyncio.wait_for(asyncio.to_thread(_rename, site, "Meanwhile"), 10)
        return await real(*args, **kw)

    monkeypatch.setattr(runs, "option_checks", with_a_save)
    issues = site.audit()
    assert [(i["check"], i["place"]) for i in issues] == [("der.totals_current", "elements table")]
    assert looks == 2


def test_v8_a_run_a_report_and_an_export_each_ask_for_an_audit(quiet: Bench) -> None:
    site = quiet.base(report=False)
    quiet.look()
    quiet.work()
    site.make_report()
    quiet.look()
    quiet.work()
    assert site.post("export").status_code == 202
    quiet.work()
    quiet.look()
    quiet.work()
    assert [r["reason"] for r in _runs(site)] == ["agent_run", "report", "export"]
    assert all(r["state"] == "done" for r in _runs(site))
    assert site.get("issues")["issues"] == []


def test_v8_the_night_audits_a_changed_project_once_a_day(quiet: Bench) -> None:
    site = _drawn(quiet)
    _mark(site, "audited = changes, whole_at = now() - interval '25 hours'")
    quiet.look()
    quiet.look()
    assert quiet.work() == 1
    assert [(r["reason"], r["whole"]) for r in _runs(site)] == [("night", True)]
    kinds = quiet.admin("SELECT kind FROM app.jobs WHERE project_id = $1::uuid", site.project)
    assert kinds == [{"kind": "audit.nightly"}]
    # A day later nothing has changed: nothing is looked at.
    _mark(site, "whole_at = now() - interval '25 hours'")
    quiet.look()
    assert quiet.work() == 0


def test_v11_a_thousand_objects_in_two_seconds_and_then_the_changed_one_alone(
    quiet: Bench,
) -> None:
    site = quiet.empty()
    for n in range(499):
        add = json.loads(json.dumps(ADD_A1))
        add["args"] |= {"id": f"0193d00000007000800000000001{n:04x}", "floors": 1}
        add["args"]["footprint"]["box"]["centre"] = [30.0 * (n % 25), 30.0 * (n // 25)]
        site.command(add)
    site.command(ADD_A1 | {"args": ADD_A1["args"] | {"floors": 1}})
    objects = len(site.stored()["objects"])
    assert objects == 1000  # 500 elements and their levels
    began = time.perf_counter()
    assert site.audit() == []
    took = time.perf_counter() - began
    print(f"an audit of {objects} objects, its job and its answer took {took:.2f} s")
    _rename(site, "Main")
    _mark(site, "last_change = now() - interval '61 seconds'")
    quiet.look()
    quiet.work()
    whole, one = _runs(site)
    assert json.loads(whole["counts"])["int.parent_exists"] == 1000
    assert json.loads(one["counts"])["int.parent_exists"] == 1
    spent = quiet.admin(
        "SELECT extract(epoch FROM finished_at - began_at)::float AS s FROM app.audit_runs"
        " WHERE project_id = $1::uuid ORDER BY began_at LIMIT 1",
        site.project,
    )[0]["s"]
    assert spent < 2.0, f"{spent:.2f} s"


def test_v22_a_check_that_fails_or_never_ends_stops_no_other(quiet: Bench) -> None:
    from api.audit import registry

    site = quiet.planted(9)
    file = site.report_files()["xlsx"]
    file.write_bytes(file.read_bytes()[:1000])

    began = threading.Event()

    async def raises(look: Any) -> Any:
        await look.c.execute("SELECT 1 / 0")

    async def never(look: Any) -> Any:
        began.set()
        await asyncio.sleep(3600)

    planted = (
        registry.Check("test.raises", "server.audit", "project", "low", raises),
        registry.Check("test.never", "server.audit", "project", "low", never),
    )
    worker = threading.Thread(target=quiet.work, kwargs={"audit_check_seconds": 6.0})
    before = site.last
    registry.hand_in(*planted)
    try:
        site.post("audits")
        worker.start()
        assert began.wait(30)
        for name in ("Edited", "Edited twice"):
            at = time.perf_counter()
            _rename(site, name)
            assert time.perf_counter() - at < 3
        assert worker.is_alive(), "the edits were not made while the audit looked"
        assert site.last == before + 2
        worker.join()
        found = {(i["check"], i["place"]): i for i in site.get("issues")["issues"]}
    finally:
        if worker.ident is not None:
            worker.join()
        for check in planted:
            del registry._handed[check.id]
    assert set(found) == {
        ("app.check_failed", "test.raises"),
        ("app.check_failed", "test.never"),
        ("der.totals_current", "elements table"),
        ("doc.reads_back", "report"),
    }
    for name in ("test.raises", "test.never"):
        issue = found["app.check_failed", name]
        assert (issue["module"], issue["kind"]) == ("server.audit", "application")
        assert name in issue["evidence"]["found"]
    assert "spreadsheet" in found["doc.reads_back", "report"]["evidence"]["found"]
    states = json.loads(_runs(site)[-1]["checks"])
    ended = {k: v for held in states.values() for k, v in held.items()}
    assert {k for k, v in ended.items() if v == "failed"} == {"test.raises", "test.never"}
    # The checks that wait for a report that opens say so; every other one is done.
    waits = {k for k, v in ended.items() if v.startswith("not run")}
    assert waits == {"doc.figures_match_model", "doc.unverified_marked"}
    _rename(site, "Edited after")
    # They are checks no more: nothing can look again, and their issues close by themselves.
    after = {i["place"]: i["state"] for i in site.audit() if i["check"] == "app.check_failed"}
    assert after == {"test.raises": "fixed", "test.never": "fixed"}


@pytest.mark.parametrize("whose", ["account", "operator for one", "operator for all"])
def test_v24_switched_off_no_audit_runs_and_everything_else_goes_on(
    quiet: Bench, whose: str
) -> None:
    site = quiet.base(report=False)
    agents = quiet.agents
    held = agents.settings
    server = agents.app.state.services  # type: ignore[attr-defined]
    before = server.settings
    if whose == "account":
        assert site.a.ok("PUT", "/audit/switch", json={"on": False}) == {
            "on": False,
            "by_operator": False,
        }
    else:
        off: dict[str, Any] = (
            {"modules_off": frozenset({"server.audit"})}
            if whose == "operator for all"
            else {"modules_off_accounts": frozenset({f"{site.account}:server.audit"})}
        )
        agents.settings = replace(held, **off)
        server.settings = replace(before, **off)
    try:
        _rename(site, "Off")
        site.make_report()
        assert site.post("export").status_code == 202
        quiet.work()
        # An agent's run, to its end.
        read = [says(call("rules.permissible")), finish("The rules were read.")]
        quiet.run(site, **{"rule-adviser": read})
        _mark(site, "last_change = now() - interval '61 seconds'")
        quiet.look()
        quiet.work()
        assert _runs(site) == []
        assert site.get("issues")["audit"] == {
            "on": False,
            "by_operator": whose != "account",
            "seen": [],
            "last": None,
        }
        answer = site.post("audits")
        assert answer.status_code == 409
        assert answer.json()["error"]["code"] == "server.audit.switched_off"
        jobs = quiet.admin(
            "SELECT DISTINCT state FROM app.jobs WHERE project_id = $1::uuid", site.project
        )
        assert jobs == [{"state": "succeeded"}]
        if whose != "account":
            # The operator's switch stays, whatever the person sets.
            assert site.a.ok("PUT", "/audit/switch", json={"on": True}) == {
                "on": False,
                "by_operator": True,
            }
    finally:
        agents.settings = held
        server.settings = before
    if whose == "account":
        site.a.ok("PUT", "/audit/switch", json={"on": True})
    _rename(site, "On")
    _mark(site, "last_change = now() - interval '61 seconds'")
    quiet.look()
    quiet.work()
    assert [r["reason"] for r in _runs(site)] == ["save"]


def test_v29_only_a_person_keeps(quiet: Bench) -> None:
    site = quiet.planted(9)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    stood = site.get(f"issues/{issue['id']}")
    # A request's field that says it is approved is not read; a wrong field is refused.
    path = f"/projects/{site.project}/issues/{issue['id']}/dismiss"
    answer = site.a("POST", path, json={"reason": "x", "approved": True})
    assert answer.status_code == 422
    # An agent's token and an outside assistant's token open no such route.
    agents = quiet.agents
    held = (agents.a, agents.project)
    try:
        agents.a, agents.project = site.a, site.project
        token = agents.token(site.names["run"])
        connection = site.a.ok(
            "POST", f"/projects/{site.project}/agent-connections", json={"label": "Mine"}
        )
        outside = connection.get("token") or connection["connection"]["token"]
    finally:
        agents.a, agents.project = held
    for bearer in (token, outside):
        for what in ("keep", "refuse"):
            answer = agents.http.post(
                f"/api/v1/projects/{site.project}/repairs/{repair['id']}/{what}",
                headers={"Authorization": f"Bearer {bearer}"},
            )
            assert answer.status_code in (401, 403), answer.text
    assert site.get(f"issues/{issue['id']}") == stood


def test_v29_an_application_fault_is_only_reported(quiet: Bench) -> None:
    site = quiet.planted(18)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    assert repair["state"] == "not fixed" and repair["act"] is None
    assert site.keep(repair["id"]).status_code == 409


def test_v36_no_job_carries_what_a_person_typed(quiet: Bench) -> None:
    """A job for every route that makes one, each with words of a person in it."""
    words = {k: f"WORD{k}{time.time_ns()}" for k in ("name", "state", "city", "category", "ask")}
    site = quiet.base()
    site.a.ok("POST", f"/projects/{site.project}/export", json={"name": words["name"]})
    place = {k: words[k] for k in ("state", "city", "category")}
    site.a.ok("POST", f"/projects/{site.project}/rules/research", json=place)
    body = {"request": words["ask"]}
    quiet.agents.script({"master": [says(call("rules.permissible"))]})
    site.a.ok("POST", f"/projects/{site.project}/agent-runs", json=body)
    site.post("reports")
    site.post("audits")
    site.post("faults", module="web.rules", code="web.rules.panel_failed")
    broken = quiet.planted(9)
    _rename(broken, words["name"])
    (issue,) = broken.audit()
    broken.post(f"issues/{issue['id']}/fix")
    rows = quiet.admin(
        "SELECT DISTINCT kind, arguments::text AS a FROM app.jobs WHERE project_id = ANY($1::uuid[])",
        [site.project, broken.project],
    )
    from api.jobs.worker import default_handlers

    kinds = {r["kind"] for r in rows}
    # Every kind that a route makes; the others follow from these, by identity alone.
    assert kinds >= {
        "export",
        "rules.research",
        "agent.step",
        "report",
        "audit.run",
        "audit.repair",
    }
    assert kinds <= set(default_handlers())
    for row in rows:
        for word in words.values():
            assert word not in row["a"], row["kind"]
    texts = quiet.admin("SELECT text FROM app.job_texts WHERE project_id = $1::uuid", site.project)
    assert {words["name"], words["city"]} <= {t["text"] for t in texts}
