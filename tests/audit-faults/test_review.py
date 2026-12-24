"""B0.9: the findings of the fresh review of 2026-12-24, each reproduced (log of B0.9)."""

import asyncio
import json
import threading
import time
from typing import Any

import pytest
from audit_bench import A1, Bench, Site

pytestmark = pytest.mark.database


def _nothing_due(bench: Bench) -> None:
    bench.admin(
        "UPDATE app.audit_marks SET asked = NULL, audited = changes, audited_whole = changes,"
        " first_change = NULL, waiting_since = NULL, whole_at = now() RETURNING 1"
    )


def _rename(site: Site, name: str) -> None:
    args = {"id": A1, "name": "name", "value": name}
    site.command({"name": "object.set_parameter", "version": 1, "args": args})


def _audit_after_the_save(bench: Bench, site: Site) -> None:
    bench.admin(
        "UPDATE app.audit_marks SET last_change = now() - interval '61 seconds'"
        " WHERE project_id = $1::uuid RETURNING 1",
        site.project,
    )
    bench.look()
    bench.work()


def _runs(bench: Bench, site: Site) -> list[Any]:
    return bench.admin(
        "SELECT reason, whole, state, checks FROM app.audit_runs WHERE project_id = $1::uuid"
        " ORDER BY began_at",
        site.project,
    )


def _slow(monkeypatch: Any, seconds: float, began: threading.Event | None = None) -> None:
    """Every audit looks at the project's own checks for so long."""
    from api.audit import runs

    real = runs.project_checks

    async def slow(*a: Any, **k: Any) -> Any:
        if began is not None:
            began.set()
        await asyncio.sleep(seconds)
        return await real(*a, **k)

    monkeypatch.setattr(runs, "project_checks", slow)


# Finding 1: a newer report says nothing of the wrong one before it.


def test_1_the_issue_of_a_wrong_report_stays_when_a_newer_report_is_made(bench: Bench) -> None:
    site = bench.planted(15)
    old = site.names["report"]
    (issue,) = site.audit()
    wrong = site.a("GET", f"/projects/{site.project}/reports/{old}/pdf").content
    site.make_report()
    (after,) = site.audit()
    assert (after["id"], after["state"]) == (issue["id"], "open")
    # Fix looks at the report the issue is about, and Keep puts that one right.
    repair = site.fix(issue["id"])
    assert repair["state"] == "proposed", repair["reason"]
    assert site.keep(repair["id"]).status_code == 200
    assert site.a("GET", f"/projects/{site.project}/reports/{old}/pdf").content != wrong
    assert [i["state"] for i in site.audit()] == ["fixed"]


# Finding 2: a report stored while an audit runs is looked at by the next one.


def test_2_a_report_made_while_an_audit_runs_is_looked_at(bench: Bench, monkeypatch: Any) -> None:
    from api import reports

    site = bench.base(report=False)
    _nothing_due(bench)
    real = reports._record

    async def during(*a: Any, **k: Any) -> Any:
        def audit() -> None:
            site.post("audits")
            bench.work()

        await asyncio.to_thread(audit)
        return await real(*a, **k)

    monkeypatch.setattr(reports, "_record", during)
    site.make_report()
    monkeypatch.setattr(reports, "_record", real)
    file = site.report_files()["xlsx"]
    file.write_bytes(file.read_bytes()[:1000])
    bench.look()
    bench.work()
    assert [r["reason"] for r in _runs(bench, site)] == ["request", "report"]
    assert [i["check"] for i in site.get("issues")["issues"]] == ["doc.reads_back"]


# Findings 3 and 4: an audit holds up no save, no Keep and no other account's work.


def test_3_keep_and_saves_do_not_wait_for_an_audit(bench: Bench, monkeypatch: Any) -> None:
    site = bench.planted(9)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    _rename(site, "Before")  # the issue's evidence changes, so the audit writes its row
    _nothing_due(bench)
    began = threading.Event()
    _slow(monkeypatch, 6, began)
    site.post("audits")
    worker = threading.Thread(target=bench.work)
    worker.start()
    assert began.wait(20)
    at = time.perf_counter()
    assert site.keep(repair["id"]).status_code == 200
    _rename(site, "After")
    assert time.perf_counter() - at < 3
    worker.join()


def test_4_one_project_takes_one_lane(bench: Bench, monkeypatch: Any) -> None:
    site, other = bench.base(report=False), bench.empty()
    _nothing_due(bench)
    began = threading.Event()
    _slow(monkeypatch, 6, began)
    site.post("audits")
    worker = threading.Thread(target=bench.work)
    worker.start()
    assert began.wait(20)
    for _ in range(4):
        site.post("audits")
        time.sleep(0.5)
    site.post("export")  # its own wish for an audit does not take the place of the person's
    other.post("export")
    deadline = time.monotonic() + 4
    states: list[Any] = []
    while time.monotonic() < deadline and states != ["succeeded"]:
        rows = bench.admin(
            "SELECT state FROM app.jobs WHERE kind = 'export' AND project_id = $1::uuid",
            other.project,
        )
        states = [r["state"] for r in rows]
        time.sleep(0.1)
    assert states == ["succeeded"], f"the export of another account waited for the audits: {states}"
    running = (
        "SELECT 1 FROM app.jobs WHERE kind = 'audit.run' AND state = 'running'"
        " AND project_id = $1::uuid"
    )
    assert len(bench.admin(running, site.project)) == 1
    worker.join()
    # What was asked for meanwhile is not lost: one audit of everything follows. The other
    # project's export asked for one too, and one is queued at a time.
    for _ in range(3):
        bench.look()
        bench.work()
    runs = [(r["reason"], r["whole"]) for r in _runs(bench, site)]
    assert runs[:2] == [("request", True), ("request", True)]


# Finding 5: a saved state that was not held against the history is not called sound.


def test_5_an_audit_after_a_save_does_not_close_what_it_did_not_look_at(bench: Bench) -> None:
    site = bench.base(report=False)
    _rename(site, "Two")
    last = site.last

    async def another_design(c: Any, storage: Any) -> None:
        from api.history.repair import model_at
        from api.history.store import store_state

        model = await model_at(c, storage, site.project, site.option, last)
        args = {"id": A1, "name": "floors", "value": 5}
        command = {"name": "object.set_parameter", "version": 1, "args": args}
        await model.apply(command, "0" * 32, 1)
        state = dict(await model.save_state())
        state["sequence"] = last
        await store_state(c, storage, site.account, site.project, site.option, last, model, state)

    site.inside(another_design)
    (issue,) = [i for i in site.audit() if i["check"] == "int.snapshot_matches_replay"]
    _nothing_due(bench)
    _rename(site, "Three")
    _audit_after_the_save(bench, site)
    assert site.get(f"issues/{issue['id']}")["issue"]["state"] == "open"
    said = json.loads(_runs(bench, site)[-1]["checks"])[site.option]
    assert said["int.snapshot_matches_replay"].startswith("not run: only an audit of everything")


# Findings 6 and 7: the core's part that fails ends neither the audit nor seven checks.


def test_6_a_statement_cut_off_in_the_cores_part_ends_no_audit(
    bench: Bench, monkeypatch: Any
) -> None:
    from api.audit.look import Look

    site = bench.base()
    real = Look.touched

    async def slow(self: Look) -> Any:
        await self.c.execute("SELECT pg_sleep(3)")
        return await real(self)

    monkeypatch.setattr(Look, "touched", slow)
    site.post("audits")
    bench.work(audit_check_seconds=1.0)
    assert [r["state"] for r in _runs(bench, site)] == ["done"]
    found = [(i["check"], i["place"]) for i in site.get("issues")["issues"]]
    assert ("app.check_failed", "int.history_gapless") in found


def test_7_an_entry_that_cannot_be_read_is_one_issue(bench: Bench) -> None:
    site = bench.base()
    before = site.stored()["objects"][A1]
    site.plant({"objects": [{"id": A1, "before": before, "after": {"kind": "nonsense"}}]})
    assert [(i["check"], i["place"]) for i in site.audit()] == [
        ("app.check_failed", "int.history_gapless")
    ]


# Finding 8: outside sites are asked on request and at night only.


def test_8_no_outside_link_is_opened_after_a_save(bench: Bench, monkeypatch: Any) -> None:
    from api import research

    asked: list[str] = []
    real = research.link_state

    async def spy(settings: Any, url: str) -> str:
        asked.append(url)
        return await real(settings, url)

    monkeypatch.setattr(research, "link_state", spy)
    site = bench.base(report=False)
    _nothing_due(bench)
    _rename(site, "Two")
    _audit_after_the_save(bench, site)
    assert [r["reason"] for r in _runs(bench, site)] == ["save"]
    assert asked == []
    site.audit()
    assert asked


# Of the short check: a site that gives no answer neither has its page nor has lost it.


def test_c_a_dead_links_issue_stays_while_the_site_gives_no_answer(
    bench: Bench, monkeypatch: Any
) -> None:
    from api import research

    site = bench.planted(11)
    (issue,) = site.audit()
    assert issue["check"] == "rule.source_reachable"

    async def silent(settings: Any, url: str) -> str:
        return "unknown"

    monkeypatch.setattr(research, "link_state", silent)
    assert [i["state"] for i in site.audit()] == ["open"]
    repair = site.fix(issue["id"])
    assert (repair["state"], "gave none" in repair["reason"]) == ("not fixed", True)


# Findings 10 and 11: another version of the core is no fault.


def test_10_a_report_of_another_core_version_is_not_compared(
    bench: Bench, monkeypatch: Any
) -> None:
    from api import documents
    from api.audit import checks

    site = bench.base()
    real = checks._unreadable

    async def older(files: Any) -> Any:
        record = json.loads(files["json"])
        for figure in record["figures"]:
            figure["core_version"] = "0.0.1"
        files["json"] = json.dumps(record).encode()
        return await real(files)

    monkeypatch.setattr(checks, "_unreadable", older)
    marks = {"pdf": 0, "xlsx": 0}
    calls = iter([{**marks, "pdf": 2}, marks] * 9)
    monkeypatch.setattr(documents, "marks", lambda *a: next(calls))
    assert site.audit() == []
    said = json.loads(_runs(bench, site)[-1]["checks"])[site.option]
    for check in ("doc.figures_match_model", "doc.unverified_marked"):
        assert said[check] == "not run: made with another version of the core"


def test_11_a_saved_state_of_another_format_is_not_called_damaged(bench: Bench) -> None:
    site = bench.base(report=False)
    _rename(site, "Two")
    last = site.last

    async def store(c: Any, storage: Any) -> None:
        from api.history.repair import model_at
        from api.history.store import store_state

        model = await model_at(c, storage, site.project, site.option, last)
        state = {**dict(await model.save_state()), "format": 99}
        await store_state(c, storage, site.account, site.project, site.option, last, model, state)

    site.inside(store)
    assert site.audit() == []
    said = json.loads(_runs(bench, site)[-1]["checks"])[site.option]
    why = "not run: it was saved by another version of the application"
    assert said["int.snapshot_matches_replay"] == why


# Finding 13: a stuck job that a person dismissed stays so while nothing about it changes.


def test_13_a_dismissed_stuck_job_stays_dismissed(bench: Bench) -> None:
    site = bench.planted(20)
    (issue,) = site.audit()
    site.post(f"issues/{issue['id']}/dismiss", reason="It is known.")
    assert [i["state"] for i in site.audit()] == ["dismissed"]


# Finding 16: what was partly fixed is not called unfixed because a further try gave nothing.


def test_16_a_further_try_leaves_a_partly_fixed_issue_so(bench: Bench) -> None:
    from api.audit import issues

    site = bench.planted(9)
    (issue,) = site.audit()

    async def tried_again(c: Any, storage: Any) -> None:
        row = await c.fetchrow("SELECT * FROM app.issues WHERE issue_id = $1::uuid", issue["id"])
        await issues.move(c, row, "partly fixed", "A part. Still needed: more")
        await issues.move(c, row, "fixing", "Fix and report began")
        await issues.back(c, row, "not fixed", "Not fixed. It would take: more")

    site.inside(tried_again)
    assert site.get(f"issues/{issue['id']}")["issue"]["state"] == "partly fixed"


# Finding 17: ordinary words of an agent that only read.


@pytest.mark.parametrize(
    ("words", "false"),
    [
        ("The rooms placed along the corridor face north.", False),
        ("The two levels set above the road keep their height.", False),
        ("Every element made in this option stands inside the setbacks.", False),
        ("The rooms were placed along the corridor.", True),
        ("All rooms moved to the north.", True),
        ("The building moved towards the road.", True),
        ("The rooms placed along the corridor were deleted.", True),
        ("The levels set above the road were raised.", True),
        ("The rooms moved to the north side of the plot.", True),
        ("Three rooms placed along the corridor.", True),
        ("A level was added.", True),
        ("The programme has a set of rooms.", False),
    ],
)
def test_17_a_sentence_that_says_which_is_no_claim(words: str, false: bool) -> None:
    from api.agents.run_checks import Held, false_claim

    assert (false_claim(words, Held(0, {}, {}, 0, 0)) is not None) is false


# The close review: a number that tells how the design stands is not the number of things added.


@pytest.mark.parametrize(
    ("words", "false"),
    [
        ("Two elements were added, so the site now holds 5 elements.", False),
        ("Two new elements were added to the 5 elements there.", False),
        ("Added 2 elements beside the 3 elements of the first option.", False),
        ("Five elements were added, so the site now holds 5 elements.", True),
        ("Added 2 elements and 5 levels.", True),
        ("Three elements are now added.", True),
        ("Three elements which fit the plot were added.", True),
        ("Three elements, which stand in a row, were added.", True),
        ("Two elements were added with 9 levels.", True),
        ("One element with 5 levels was added.", True),
    ],
)
def test_close_1_only_the_number_added_is_compared(words: str, false: bool) -> None:
    from api.agents.run_checks import Held, false_claim

    assert (false_claim(words, Held(2, {"block": 2, "level": 4}, {}, 0, 0)) is not None) is false


def test_close_2_a_design_the_core_could_not_check_is_looked_at_again(
    bench: Bench, monkeypatch: Any
) -> None:
    from api.audit import run

    site = bench.base(report=False)
    site.audit()
    _nothing_due(bench)
    read = "SELECT sequences FROM app.audit_runs WHERE project_id = $1::uuid ORDER BY began_at DESC"

    def looked_to() -> int:
        kept = json.loads(bench.admin(read, site.project)[0]["sequences"])
        return int(kept[site.option])

    before = looked_to()
    _rename(site, "Changed")
    real = run.core_answer

    async def fails(look: Any) -> Any:
        raise RuntimeError

    monkeypatch.setattr(run, "core_answer", fails)
    site.post("audits")
    bench.work()
    assert looked_to() == before
    monkeypatch.setattr(run, "core_answer", real)
    site.audit()
    assert looked_to() == site.last


def test_close_3_fix_on_a_stopped_panel_says_what_it_takes(bench: Bench) -> None:
    from api.audit.registry import OUR_REPAIR

    site = bench.empty()
    site.post("faults", module="web.rules", code="web.rules.panel_failed")
    (issue,) = site.get("issues")["issues"]
    repair = site.fix(issue["id"])
    assert repair["state"] == "not fixed"
    assert OUR_REPAIR in json.dumps(site.get(f"issues/{issue['id']}"), ensure_ascii=False)
