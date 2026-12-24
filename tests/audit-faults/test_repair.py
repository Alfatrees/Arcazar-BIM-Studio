"""V3 to V7, V12, V15, V16, V21: what Fix and report proposes for each planted fault, what Keep
does, what stands in the log, and what an undo gives back. Every fault is taken through its whole
life once, and the tests read that."""

import asyncio
import copy
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pytest
from audit_bench import A1, EXPECTED, ROOT, Bench, Site

pytestmark = pytest.mark.database

COMMANDS = {1, 4, 5, 10, 12}  # section 7, V6: the repairs that are a command
# Section 8, "what it would take": words that the report of each must hold.
TAKES = {
    2: "boundary",
    3: "width",
    6: "number of floors",
    7: "repair of the application itself",
    10: "source",
    11: "working source",
    14: "Choose the governing bye-law again",
    18: "repair of the application itself",
    21: "repair of the application itself",
    22: "repair of the application itself",
    24: "repair of the application itself",
}


@dataclass
class Life:
    site: Site
    issue: dict[str, Any] = field(default_factory=dict)
    proposal: dict[str, Any] = field(default_factory=dict)
    kept: dict[str, Any] | None = None
    after: dict[str, Any] = field(default_factory=dict)  # the issue as the last audit left it
    others: list[str] = field(default_factory=list)  # any other issue after the repair
    before_fix: dict[str, Any] = field(default_factory=dict)
    before_keep: dict[str, Any] = field(default_factory=dict)
    after_keep: dict[str, Any] = field(default_factory=dict)
    hash_before: str | None = None
    hash_after: str | None = None


def stands(site: Site) -> dict[str, Any]:
    """Everything the project holds outside the self-audit's own tables."""
    tables = (
        "commands",
        "snapshots",
        "options",
        "elements",
        "project_rule_result",
        "reports",
        "agent_runs",
        "agent_tasks",
    )
    return {
        t: sorted(
            json.dumps(r, default=str, sort_keys=True)
            for r in site.bench.admin(
                f"SELECT to_jsonb(t)::text AS r FROM app.{t} t WHERE project_id = $1::uuid",
                site.project,
            )
        )
        for t in tables
    }


def _hash(site: Site) -> str | None:
    answer = site.a("GET", f"/projects/{site.project}/state?option={site.option}")
    return answer.json()["state_hash"] if answer.status_code == 200 else None


def _live(bench: Bench, number: int) -> Life:
    life = Life(bench.planted(number))
    site = life.site
    (life.issue,) = site.audit()
    life.before_fix = stands(site)
    life.proposal = site.fix(life.issue["id"])
    life.before_keep, life.hash_before = stands(site), _hash(site)
    if life.proposal["state"] == "proposed":
        answer = site.keep(life.proposal["id"])
        assert answer.status_code == 200, answer.text
        life.kept = answer.json()["repair"]
        life.after_keep, life.hash_after = stands(site), _hash(site)
    found = site.audit()
    life.after = next(i for i in found if i["id"] == life.issue["id"])
    life.others = [
        f"{i['check']} {i['evidence']['found']}" for i in found if i["id"] != life.issue["id"]
    ]
    return life


@pytest.fixture(scope="module")
def lives(bench: Bench) -> dict[int, Life]:
    return {}


@pytest.fixture
def life(bench: Bench, lives: dict[int, Life], number: int) -> Life:
    if number not in lives:
        try:
            lives[number] = _live(bench, number)
        finally:
            bench.put_back(number)
    return lives[number]


REPAIRABLE = [n for n, e in EXPECTED.items() if e.repair == "yes"]
NOT = [n for n, e in EXPECTED.items() if e.repair == "no"]


@pytest.mark.parametrize("number", REPAIRABLE)
def test_repair_v3_a_repairable_fault_ends_fixed(life: Life, number: int) -> None:
    assert life.proposal["state"] == "proposed", life.proposal
    assert life.kept is not None and life.kept["state"] == "kept"
    assert life.after["state"] == "fixed", life.after
    assert life.others == []


@pytest.mark.parametrize("number", NOT)
def test_repair_v4_what_cannot_be_repaired_says_what_it_would_take(life: Life, number: int) -> None:
    assert life.proposal["state"] == "not fixed", life.proposal
    assert TAKES[number] in life.proposal["reason"], life.proposal["reason"]
    assert life.after["state"] == "not fixed"
    assert life.before_fix == life.before_keep
    if number in (2, 3):
        # It opens no more, since the planted change; the one before it can be opened.
        assert life.after["evidence"]["earlier"] == life.site.last - 1
    if number == 14:
        assert "holds version 1 " in life.proposal["reason"]


@pytest.mark.parametrize("number", [10])
def test_repair_v4_a_part_of_it_is_put_right_and_the_rest_is_said(life: Life, number: int) -> None:
    assert life.kept is not None and life.kept["state"] == "kept"
    assert life.after["state"] == "partly fixed"
    assert TAKES[10] in life.after["evidence"]["needs"]
    assert life.others == []


@pytest.mark.parametrize("number", list(EXPECTED))
def test_repair_v5_the_log_holds_every_step(life: Life, number: int) -> None:
    log = life.site.get("repairs")["repairs"]
    assert len(log) == 1
    steps = [s["step"] for s in log[0]["steps"]]
    if EXPECTED[number].repair == "no":
        assert steps == ["confirm", "report"]
        return
    assert steps == ["confirm", "plan", "check", "confirm again", "carry out", "check again"]
    held = {s["step"]: s for s in log[0]["steps"]}
    assert (
        held["confirm"]["passed"] is False
        and life.issue["evidence"]["found"] in (held["confirm"]["words"])
    )
    assert held["check again"]["passed"] is (number != 10)
    assert log[0]["before"]["found"] == life.issue["evidence"]["found"]


@pytest.mark.parametrize("number", [n for n, e in EXPECTED.items() if e.repair != "no"])
def test_repair_v6_undo_and_what_was_replaced(life: Life, number: int) -> None:
    # A proposal changes nothing that anything reads.
    assert life.before_fix == life.before_keep
    site = life.site
    if number in COMMANDS:
        added = [e for e in life.after_keep["commands"] if e not in life.before_keep["commands"]]
        assert len(added) == 1
        assert life.hash_after != life.hash_before
        site.post("undo", option=site.option)
        assert _hash(site) == life.hash_before is not None
        return
    same = ("commands", "snapshots", "options")
    assert {t: life.after_keep[t] for t in same} == {t: life.before_keep[t] for t in same}
    assert life.hash_after is not None
    if number != 8:  # the damaged saved state cannot be opened before
        assert life.hash_after == life.hash_before
    row = site.bench.admin(
        "SELECT replaced FROM app.repairs WHERE project_id = $1::uuid", site.project
    )[0]
    replaced = json.loads(row["replaced"]) if row["replaced"] else None
    if number == 9:
        assert any("900" in json.dumps(r) for r in replaced)
    if number in (19, 23):
        assert replaced[0]["words"] in ("Three elements were added.", "A level was added.")
    if number == 20:
        assert replaced["state"] == "running"
    if number == 13:
        rows = site.bench.admin(
            "SELECT result FROM app.project_rule_result WHERE option_id = $1::uuid"
            " ORDER BY sequence DESC, result_row DESC LIMIT 2",
            site.option,
        )
        assert len({r["result"] for r in rows}) == 2  # the wrong one is still there to read
    if number in (15, 16, 17):
        # The old files stay stored, beside those now in use.
        assert all(p.exists() for p in site.report_files().values())
        # A person who opens the report gets the new ones.
        report = site.names["report"]
        for kind, starts in (("pdf", b"%PDF"), ("xlsx", b"PK")):
            answer = site.a("GET", f"/projects/{site.project}/reports/{report}/{kind}")
            assert answer.content.startswith(starts)
            wrong = kind in {15: ("pdf",), 16: ("pdf", "xlsx"), 17: ("xlsx",)}[number]
            if wrong:
                assert answer.content != site.report_files()[kind].read_bytes()


def test_repair_v16_the_counts(bench: Bench, lives: dict[int, Life]) -> None:
    for number in range(1, 21):
        if number not in lives:
            lives[number] = _live(bench, number)
    total: dict[str, int] = {}
    for number in range(1, 21):
        for name, n in lives[number].site.get("issues/counts")["counts"].items():
            total[name] = total.get(name, 0) + (n or 0)
    # Section 8: 20 found, 12 fixed the first time, 1 partly, 7 not fixed, none reopened.
    got = {k: total[k] for k in ("found", "fixed_first_time", "partly_fixed", "not_fixed")}
    assert got == {"found": 20, "fixed_first_time": 12, "partly_fixed": 1, "not_fixed": 7}
    assert total["reopened"] == 0


def test_repair_v3_a_worker_still_busy_cannot_finish_a_job_that_was_ended(bench: Bench) -> None:
    """A report's job, stuck: Keep ends it and tells its module once; then its worker, which
    was only slow, comes to its end."""
    from api.jobs import worker

    site = bench.base(report=False)
    report = site.post("reports").json()["report"]["id"]
    job = bench.admin(
        "UPDATE app.jobs SET state = 'running', attempts = 1, started_at = now() - interval '1 day',"
        " lease_until = now() + interval '1 hour' WHERE project_id = $1::uuid AND kind = 'report'"
        " RETURNING replace(job_id::text, '-', '') AS j",
        site.project,
    )[0]["j"]
    (issue,) = site.audit()
    assert issue["check"] == "app.jobs_not_stuck"
    repair = site.fix(issue["id"])
    assert site.keep(repair["id"]).status_code == 200
    states = lambda: {r["id"]: r for r in site.get("reports")["reports"]}[report]["state"]  # noqa: E731
    assert states() == "failed"

    async def finish_late() -> None:
        from api.db import Database

        async def handler(ctx: Any) -> None:
            return None

        settings = bench.agents.worker_settings()
        db = Database(settings.database_url, size=2)
        await db.open()
        told: list[str] = []

        async def ending(c: Any, ended: Any) -> None:
            told.append(ended.job)

        claimed = {
            "job_id": job,
            "account_id": site.account,
            "project_id": site.project,
            "kind": "report",
            "arguments": "{}",
            "attempts": 1,
        }
        try:
            with pytest.raises(worker.JobLost):
                await worker._run_handler(
                    db, None, settings, {"report": handler}, {"report": ending}, claimed
                )
        finally:
            await db.close()
        assert told == []

    asyncio.run(finish_late())
    assert bench.admin("SELECT state FROM app.jobs WHERE job_id = $1::uuid", job) == [
        {"state": "failed"}
    ]


def test_repair_v7_the_fault_is_gone_before_it_is_kept(bench: Bench) -> None:
    site = bench.planted(4)
    (issue,) = site.audit()
    before = _hash(site)
    repair = site.fix(issue["id"])
    assert _hash(site) == before  # untouched until kept
    site.command({"name": "object.delete", "version": 1, "args": {"id": A1}})
    stood = stands(site)
    answer = site.keep(repair["id"])
    assert answer.status_code == 409, answer.text
    problem = answer.json()["error"]
    assert (problem["module"], problem["code"]) == ("server.audit", "server.audit.repair_stale")
    assert "gone" in problem["message"]
    assert stands(site) == stood
    log = site.get("repairs")["repairs"][0]
    assert log["state"] == "not fixed" and "gone" in log["reason"]
    # Pressed again, it is still refused, and nothing is done.
    assert site.keep(repair["id"]).status_code == 409


def test_repair_v7_a_change_elsewhere_does_not_stop_it(bench: Bench) -> None:
    site = bench.planted(4)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    rename = {
        "name": "object.set_parameter",
        "version": 1,
        "args": {"id": A1, "name": "name", "value": "Main"},
    }
    site.command(rename)
    assert site.keep(repair["id"]).status_code == 200
    assert [i["state"] for i in site.audit()] == ["fixed"]


def test_repair_r30_kept_twice_is_carried_out_once(bench: Bench) -> None:
    site = bench.planted(4)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    first, last = site.keep(repair["id"]), site.last
    assert first.status_code == 200
    second = site.keep(repair["id"])
    assert second.status_code == 200 and second.json() == first.json()
    assert site.last == last


def test_repair_r30_kept_while_an_audit_looks_it_is_not_opened_again(
    bench: Bench, monkeypatch: pytest.MonkeyPatch
) -> None:
    from api.audit import runs

    site = bench.planted(9)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    real = runs.option_checks

    async def kept_after_it_looked(*args: Any, **kw: Any) -> Any:
        found = await real(*args, **kw)
        monkeypatch.setattr(runs, "option_checks", real)
        answer = await asyncio.wait_for(asyncio.to_thread(site.keep, repair["id"]), 20)
        assert answer.status_code == 200
        return found

    monkeypatch.setattr(runs, "option_checks", kept_after_it_looked)
    site.post("audits")
    bench.work()
    after = site.get(f"issues/{issue['id']}")["issue"]
    assert (after["state"], after["times_reopened"]) == ("fixed", 0)
    assert [i["state"] for i in site.audit()] == ["fixed"]


def test_repair_refused_changes_nothing_and_opens_the_issue_again(bench: Bench) -> None:
    site = bench.planted(9)
    (issue,) = site.audit()
    repair = site.fix(issue["id"])
    stood = stands(site)
    answer = site.post(f"repairs/{repair['id']}/refuse")
    assert answer.status_code == 200 and answer.json()["repair"]["state"] == "refused"
    assert stands(site) == stood
    assert site.get(f"issues/{issue['id']}")["issue"]["state"] == "open"
    assert site.keep(repair["id"]).status_code == 409


def test_repair_v12_one_issue_through_its_whole_life(bench: Bench) -> None:
    site = bench.base()

    def shrink(o: dict[str, Any]) -> None:
        o.update(parent="0193d0000000700080000000000000ff")

    site.plant_object(A1, shrink)
    (first,) = site.audit()
    (second,) = site.audit()
    assert (first["id"], first["state"], second["state"]) == (second["id"], "open", "open")
    site.keep(site.fix(first["id"])["id"])
    assert [i["state"] for i in site.audit()] == ["fixed"]
    site.plant_object(A1, shrink)
    (again,) = site.audit()
    assert (again["id"], again["state"], again["times_reopened"]) == (first["id"], "reopened", 1)
    said = [m["state"] for m in site.get(f"issues/{first['id']}")["messages"]]
    assert said == ["open", "fixing", "proposed", "fixed", "reopened"]
    # Fixed once more, it does not count as fixed the first time.
    site.keep(site.fix(first["id"])["id"])
    bench.admin(
        "UPDATE app.issues SET found_at = fixed_at - interval '90 seconds'"
        " WHERE project_id = $1::uuid",
        site.project,
    )
    counts = site.get("issues/counts")["counts"]
    assert counts["seconds_to_fix"] == 90
    assert (counts["fixed"], counts["fixed_first_time"], counts["reopened"]) == (1, 0, 1)


def test_repair_r12_a_dismissed_issue_stays_so_while_its_evidence_is_the_same(bench: Bench) -> None:
    site = bench.planted(9)
    (issue,) = site.audit()
    assert site.post(f"issues/{issue['id']}/dismiss").status_code == 422  # a reason is asked for
    assert site.post(f"issues/{issue['id']}/dismiss", reason="Known").status_code == 200
    (still,) = site.audit()
    assert (still["state"], still["dismissed_because"]) == ("dismissed", "Known")
    bench.admin(
        "UPDATE app.elements SET quantities = replace(quantities::text, '900', '950')::jsonb"
        " WHERE option_id = $1::uuid AND kind = 'site' RETURNING 1",
        site.option,
    )
    (other,) = site.audit()
    assert other["state"] == "reopened"
    site.post(f"issues/{issue['id']}/dismiss", reason="Known")
    opened = site.post(f"issues/{issue['id']}/reopen").json()["issue"]
    assert opened["state"] == "open"


def test_repair_v15_a_repair_that_never_ends_stops_at_its_limit(
    bench: Bench, monkeypatch: pytest.MonkeyPatch
) -> None:
    from api.audit import checks

    site = bench.planted(9)
    (issue,) = site.audit()

    async def for_ever(*_: Any) -> str:
        await asyncio.sleep(3600)
        return ""

    act = copy.copy(checks.REBUILD_TABLE)
    object.__setattr__(act, "prepare", for_ever)
    own = tuple(copy.replace(c, act=act) if c.id == "der.totals_current" else c for c in checks.OWN)
    monkeypatch.setattr(checks, "OWN", own)
    site.post(f"issues/{issue['id']}/fix")
    bench.work(repair_seconds=0.5)
    repair = site.get(f"issues/{issue['id']}")["repairs"][0]
    assert repair["state"] == "not fixed"
    assert repair["reason"].startswith("server.audit.budget_reached")
    assert "0.5 seconds" in repair["reason"]
    assert site.get(f"issues/{issue['id']}")["issue"]["state"] == "not fixed"


OWN_TABLES = {
    "audit_switch",
    "audit_marks",
    "audit_runs",
    "issues",
    "issue_messages",
    "repairs",
}


def test_repair_v21_v29_the_package_writes_its_own_tables_only_and_no_file() -> None:
    folder = ROOT / "services/api/src/api/audit"
    files = sorted(folder.glob("*.py"))
    assert len(files) >= 8
    writes = re.compile(r"(?:INSERT INTO|DELETE FROM|(?<!FOR )(?<!DO )UPDATE)\s+app\.(\w+)")
    to_files = re.compile(
        r"\bopen\(|write_text|write_bytes|\.unlink|os\.remove|shutil|subprocess|"
        r"storage\.(?:put|delete)|pathlib|\bexec\(|\beval\("
    )

    def breaches(text: str) -> list[str]:
        found = [t for t in writes.findall(text) if t not in OWN_TABLES]
        return found + to_files.findall(text)

    for file in files:
        assert breaches(file.read_text("utf-8")) == [], file.name
    # The search finds what it looks for.
    assert breaches('c.execute("UPDATE app.commands SET x = 1")') == ["commands"]
    assert breaches('Path("a").write_text("b")') == ["write_text"]
    assert isinstance(folder, Path)


@pytest.mark.parametrize("number", [2, 3, 7])
def test_repair_r15_the_design_before_the_fault_opens_as_a_new_option(
    bench: Bench, number: int
) -> None:
    site = bench.planted(number)
    (issue,) = site.audit()
    earlier = issue["evidence"]["earlier"]
    # Faults 2 and 3 are the last change; fault 7 took out change 2.
    assert earlier == (1 if number == 7 else site.last - 1)
    stood = stands(site)
    if number != 7:
        # The page is told what it is, and does not wait for a server that is not down (R34).
        refused = site.a("GET", f"/projects/{site.project}/state")
        assert refused.status_code == 409, refused.text
        assert refused.json()["error"]["code"] == "does_not_open"
    answer = site.post(f"issues/{issue['id']}/open-earlier")
    assert answer.status_code == 201, answer.text
    made = answer.json()["option"]
    state = site.get(f"state?option={made['id']}")
    held = state["state_hash"]
    assert held and state["entries"] is not None
    now = stands(site)
    # The old option is as it was.
    assert [r for r in stood["commands"] if r in now["commands"]] == stood["commands"]
    listed = {o["id"]: o for o in site.get("options")["options"]}
    assert listed[made["id"]]["parent"] == site.option
    # The project opens on it now (R34).
    assert site.get("state")["option"] == made["id"]
    # Pressed again, or from an old tab: the work on the option now in use stays on the screen.
    again = site.post(f"issues/{issue['id']}/open-earlier")
    assert again.status_code == 409, again.text
    assert again.json()["error"]["code"] == "option_not_in_use"
    assert site.get("state")["option"] == made["id"] == site.get("issues")["option"]
    assert len(site.get("options")["options"]) == len(listed)


@pytest.mark.parametrize("left", [None, b'{"elements": {"a"', b"\xff\xfe\x00"])
def test_repair_r34_a_saved_state_cut_off_or_gone_is_said_as_it_is(
    bench: Bench, left: bytes | None
) -> None:
    """A power cut leaves a file that is gone, cut off or not text: the page is told so, and the
    repair puts it back. A store that does not answer stays a fault that passes."""
    site = bench.planted(8)
    file = site.file(site.names["state"])
    if left is None:
        file.unlink()
    else:
        file.write_bytes(left)
    refused = site.a("GET", f"/projects/{site.project}/state")
    assert refused.status_code == 409, refused.text
    assert refused.json()["error"]["code"] == "does_not_open"
    issue = next(i for i in site.audit() if i["check"] == "int.snapshot_matches_replay")
    kept = site.keep(site.fix(issue["id"])["id"])
    assert kept.status_code == 200, kept.text
    assert site.get("state")["state_hash"]
