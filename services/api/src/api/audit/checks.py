"""The checks that compare modules with each other, beside the core's own (B0.9 section 8), and
the acts that put right what they find. Each act goes through the module it changes (R21)."""

import asyncio
import json
from typing import Any

from api import documents, governing, register, reports, research
from api.audit.look import Look
from api.audit.registry import (
    MOVED,
    OUR_REPAIR,
    SNAPSHOT,
    Act,
    Cannot,
    Check,
    Finding,
    NotRun,
)
from api.core import CoreError, engine_version
from api.errors import ApiError
from api.history import repair as history
from api.jobs.worker import fail_stuck, stuck_after
from api.register import Requester

TABLE = "elements table"
RESULTS = "rule results"
BYE_LAW = "bye-law"


def few(items: list[str], most: int = 5) -> str:
    """The first few of a list in words."""
    more = f" and {len(items) - most} more" if len(items) > most else ""
    return "; ".join(items[:most]) + more


async def _nothing(look: Look, finding: Finding, plan: dict[str, Any], repair: str) -> str:
    return ""


# ---- the history: a saved state's file ----


async def _state_plan(look: Look, f: Finding) -> dict[str, Any]:
    at = f.since
    assert look.option is not None and at is not None
    try:
        path, _ = await history.given_back(look.c, look.storage, look.project, look.option, at)
    except ApiError as error:
        raise Cannot(error.message) from None
    return {"option": look.option, "sequence": at, "file": path.rsplit("/", 1)[-1]}


async def _state_prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    return "The history gives back exactly the file that was saved. Every change stays."


async def _state_carry(look: Look, plan: dict[str, Any], repair: str) -> Any:
    return await history.restore_state_file(
        look.c, look.storage, look.project, plan["option"], plan["sequence"]
    )


RESTORE_STATE = Act(
    "restore_state_file",
    "Puts the saved state's file back from the history",
    _state_plan,
    _state_prepare,
    _state_carry,
)


# ---- derived values: the elements table and the rule results ----


def _differences(want: dict[str, Any], have: dict[str, Any]) -> list[tuple[str, str, str]]:
    """Where two rows of the elements table differ: what, as it should be, as it is."""
    out: list[tuple[str, str, str]] = []

    def go(way: str, a: Any, b: Any) -> None:
        if a == b:
            return
        if isinstance(a, dict) and isinstance(b, dict):
            for k in sorted({*a, *b}):
                go(k if way == "" else f"{way}, {k}", a.get(k), b.get(k))
        else:
            out.append((way.replace("_", " "), _said(a), _said(b)))

    go("", want, have)
    return out


def _said(v: Any) -> str:
    if v is None:
        return "nothing"
    if isinstance(v, dict) and "value" in v:
        return _said(v["value"])
    if isinstance(v, dict | list):
        return "other content"
    return f"{v:g}" if isinstance(v, float) else str(v)


async def totals_current(look: Look) -> list[Finding]:
    assert look.option is not None
    if register.is_off(look.settings, look.account):
        raise NotRun("the elements table is switched off")
    model = await look.values()
    want = {r["element"]: r for r in await model.elements()}
    stored = await register.stored_rows(look.c, look.project, look.option)
    have = {r["element"]: r for r in stored}
    expected: list[str] = []
    found: list[str] = []
    for element in sorted(want.keys() | have.keys()):
        name = (want.get(element) or have[element])["name"] or element
        if element not in have:
            found.append(f"{name} is not in the table")
        elif element not in want:
            found.append(f"{name} is in the table and not in the design")
        else:
            for what, a, b in _differences(want[element], have[element]):
                expected.append(f"{name}: {what} {a}")
                found.append(f"{name}: {what} {b}")
    if await register.definitions_differ(look.c, look.option, model):
        found.append("the meanings of the properties differ")
    if not found:
        return []
    await _unmoved(look)
    return [
        Finding(
            TABLE, few(expected) or "The table as the design gives it", few(found), since=look.last
        )
    ]


async def _unmoved(look: Look) -> None:
    """What is stored follows the newest change. When one came in while the check ran, the two
    are not to be compared: the audit looks again at once (`runs._settled`)."""
    now = await look.c.fetchval(
        "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid", look.option
    )
    if now != look.last:
        raise NotRun(MOVED)


async def _option_plan(look: Look, f: Finding) -> dict[str, Any]:
    return {"option": look.option}


async def _table_prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    rows = await (await look.values()).elements()
    return f"The table made again from the design: {len(rows)} rows. The design stays as it is."


async def _table_carry(look: Look, plan: dict[str, Any], repair: str) -> Any:
    rows = await register.stored_rows(look.c, look.project, plan["option"])
    # A person pressed Keep: that is the approval (D-079).
    who = Requester("person", approved=True)
    await register.rebuild(look.c, look.storage, who, look.project, plan["option"], look.last)
    return rows


REBUILD_TABLE = Act(
    "rebuild_table",
    "Makes the elements table again from the design",
    _option_plan,
    _table_prepare,
    _table_carry,
)


async def results_current(look: Look) -> list[Finding]:
    row = await look.c.fetchrow(
        "SELECT sequence, core_version, state, result, error_code FROM app.project_rule_result"
        " WHERE option_id = $1::uuid ORDER BY sequence DESC, result_row DESC LIMIT 1",
        look.option,
    )
    if row is None:
        return []
    if row["core_version"] != await engine_version():
        raise NotRun("stored by another version of the core")
    model = await look.values()
    try:
        now, code = await model.rule_results(), None
    except CoreError as error:
        now, code = None, error.module or error.code
    stored = None if row["result"] is None else json.loads(row["result"])
    if stored == now and row["error_code"] == code:
        return []
    await _unmoved(look)
    if stored is None or now is None:
        return [Finding(RESULTS, _state_said(now, code), _state_said(stored, row["error_code"]))]
    differs = _differences(now, stored)
    return [
        Finding(
            RESULTS,
            few([f"{w}: {a}" for w, a, _ in differs]),
            few([f"{w}: {b}" for w, _, b in differs]),
            since=int(row["sequence"]),
        )
    ]


def _state_said(result: Any, code: str | None) -> str:
    return "Results worked out" if result is not None else f"No results ({code})"


async def _results_prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    try:
        await (await look.values()).rule_results()
    except CoreError as error:
        return f"The core says: {error.message}"
    return "The rule results worked out again from the design as it stands"


async def _results_carry(look: Look, plan: dict[str, Any], repair: str) -> Any:
    await history.store_results_again(
        look.c, look.storage, look.account, look.project, plan["option"], look.last
    )
    return None  # the older results stay stored


STORE_RESULTS = Act(
    "store_results_again",
    "Works the rule results out again and stores them as the newest",
    _option_plan,
    _results_prepare,
    _results_carry,
)


# ---- the rules ----


async def _sheet(look: Look) -> dict[str, Any] | None:
    info = await (await look.model()).project_info()
    attached = (info.get("rules") or {}).get("attached")
    return None if attached is None else dict(attached["sheet"])


async def sheet_version_exists(look: Look) -> list[Finding]:
    sheet = await _sheet(look)
    if sheet is None:
        return []
    key, version = str(sheet["header"]["id"]), str(sheet["header"]["version"])
    if await look.held(key, version) is not None:
        return []
    if look.settings.library_off:
        raise NotRun("the library is switched off")
    shipped = [s["header"]["version"] for s in governing.shipped() if s["header"]["id"] == key]
    if any(governing.newer(v, version) for v in shipped):
        return []  # an older version: the update offers the new one
    rows = await look.c.fetch(
        "SELECT v.sheet_version FROM app.rule_sheet s JOIN app.rule_sheet_version v"
        " ON v.account_id = s.account_id AND v.sheet_id = s.sheet_id WHERE s.sheet_key = $1"
        " ORDER BY v.version",
        key,
    )
    held = [*shipped, *(r["sheet_version"] for r in rows)]
    return [
        Finding(
            BYE_LAW,
            "A version of the bye-law that the library holds",
            f"{key}, version {version}, is not in the library",
            needs="Choose the governing bye-law again. The library holds "
            + (f"version {', '.join(held)} of it" if held else "no version of it"),
            more={"versions": held},
        )
    ]


async def source_reachable(look: Look) -> list[Finding]:
    sheet = await _sheet(look)
    if sheet is None:
        return []
    cited: dict[str, int] = {}
    for value in sheet["values"]:
        cited[value["source"]] = cited.get(value["source"], 0) + 1
    links = [s for s in sheet["header"]["sources"] if s["id"] in cited and s["url"].strip()]
    states = await asyncio.gather(*(research.link_state(look.settings, s["url"]) for s in links))
    look.unsure.update(
        f"source {s['id']}" for s, state in zip(links, states, strict=True) if state == "unknown"
    )
    return [
        Finding(
            f"source {s['id']}",
            "A page that opens",
            f"The site answers that the page is not there: {s['url']}",
            name=s["title"],
            needs=f"A working source for {cited[s['id']]} values of the bye-law",
            more={"link": s["url"]},
        )
        for s, state in zip(links, states, strict=True)
        if state == "gone"
    ]


# ---- reports ----

FILE_NAMES = {"pdf": "PDF", "xlsx": "spreadsheet", "json": "record of its figures"}


async def _newest_report(look: Look) -> str | None:
    """The option's newest report, or none; for an issue, the report it is about. After a save it
    is looked at once: what an audit has seen, and not when, says whether it is new."""
    if look.subject is None:
        found = await look.c.fetchval(
            "SELECT report_id FROM app.reports WHERE option_id = $1::uuid"
            " ORDER BY created_at DESC LIMIT 1",
            look.option,
        )
    else:
        found = await look.c.fetchval(
            "SELECT report_id FROM app.reports WHERE option_id = $1::uuid AND report_id = $2::uuid",
            look.option,
            look.subject,
        )
    if found is None:
        return None
    report = str(found)
    look.newest.add(report)
    if not look.whole and report in look.seen:
        raise NotRun("no report was made since the audit before")
    look.examined.add(report)
    return report


async def _unreadable(files: dict[str, bytes | None]) -> list[str]:
    pdf, xlsx, record = files["pdf"], files["xlsx"], files["json"]
    bad = await asyncio.to_thread(documents.unreadable, pdf or b"", xlsx or b"")
    try:
        if not isinstance(json.loads(record or b""), dict):
            bad.append("json")
    except ValueError:
        bad.append("json")
    return bad


async def _report(look: Look) -> tuple[str, dict[str, bytes], reports.Again] | None:
    report = await _newest_report(look)
    if report is None:
        return None
    files = await look.report_files(report)
    if await _unreadable(files):
        raise _waits_for_files()
    made = await look.report_again(report)
    # What another version of the core gives is not held against this one's.
    versions = [
        {f.get("core_version") for f in record.get("figures", [])}
        for record in (made.report.manifest, json.loads(files["json"] or b"{}"))
    ]
    if versions[0] != versions[1]:
        raise NotRun("made with another version of the core")
    return report, {k: v for k, v in files.items() if v is not None}, made


def _waits_for_files() -> NotRun:
    from api.audit.registry import Waits

    return Waits("doc.reads_back")


async def figures_match(look: Look) -> list[Finding]:
    found = await _report(look)
    if found is None:
        return []
    report, files, made = found
    want, record = made.report.manifest, json.loads(files["json"])
    figures = {f["id"]: f for f in want["figures"]}
    stored = {f["id"]: f for f in record.get("figures", [])}

    def compare() -> list[tuple[str, str]]:
        # Each file by itself, beside a sound copy of the other.
        differ = [("PDF", f) for f in documents.differing(files["pdf"], made.report.xlsx, want)] + [
            ("spreadsheet", f) for f in documents.differing(made.report.pdf, files["xlsx"], want)
        ]
        same = ("text", "value", "unit")
        return differ + [
            ("record", i)
            for i, f in figures.items()
            if any(stored.get(i, {}).get(k) != f[k] for k in same)
        ]

    differ = await asyncio.to_thread(compare)
    if not differ:
        return []
    ids = list(dict.fromkeys(i for _, i in differ))
    where = list(dict.fromkeys(w for w, _ in differ))

    def said(source: dict[str, Any]) -> list[str]:
        return [f"{_figure(i)} {source[i]['text']}" for i in ids if i in source]

    wrong = [i for i in ids if i in stored and stored[i]["text"] != figures[i]["text"]]
    return [
        Finding(
            "report",
            few(said(figures)),
            (few([f"{_figure(i)} {stored[i]['text']}" for i in wrong]) + ", " if wrong else "")
            + f"another figure in the {' and the '.join(where)}",
            subject=report,
            more={"files": where, "figures": ids[:20]},
        )
    ]


def _figure(key: str) -> str:
    """A figure's place in the report in words: `rules.far.used` is "rules, floor area ratio,
    used"."""
    parts = ("floor area ratio" if part == "far" else part for part in key.split("."))
    return ", ".join(parts).replace("_", " ")


async def unverified_marked(look: Look) -> list[Finding]:
    found = await _report(look)
    if found is None:
        return []
    report, files, made = found

    def count(pdf: bytes, xlsx: bytes) -> dict[tuple[str, str], int]:
        return {
            (mark, k): n for mark in made.marks for k, n in documents.marks(pdf, xlsx, mark).items()
        }

    want = await asyncio.to_thread(count, made.report.pdf, made.report.xlsx)
    have = await asyncio.to_thread(count, files["pdf"], files["xlsx"])
    short = [k for k in want if have[k] < want[k]]
    if not short:
        return []
    return [
        Finding(
            "report",
            few([f"{want[m, k]} marks “{m}” in the {FILE_NAMES[k]}" for m, k in short]),
            few([f"{have[m, k]} in the {FILE_NAMES[k]}" for m, k in short]),
            subject=report,
        )
    ]


async def reads_back(look: Look) -> list[Finding]:
    report = await _newest_report(look)
    if report is None:
        return []
    bad = await _unreadable(await look.report_files(report))
    if not bad:
        return []
    names = [FILE_NAMES[k] for k in bad]
    return [
        Finding(
            "report",
            "Files that open",
            f"The {' and the '.join(names)} will not open",
            subject=report,
            more={"files": names},
        )
    ]


async def _report_plan(look: Look, f: Finding) -> dict[str, Any]:
    from api.audit.registry import Waits

    try:
        await look.report_again(str(f.subject))
    except Waits as wait:
        raise Cannot(f"First the issue of {wait.check} has to be put right.") from None
    except NotRun as error:
        raise Cannot(f"A new report: this one was {error}.") from None
    return {"report": f.subject}


async def _report_prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    report = str(plan["report"])
    made = await look.report_again(report)
    look.files[report] = await reports.prepare_again(
        look.storage, look.account, look.project, report, repair, made
    )
    # The same checks on the new files, before anyone is asked to keep them.
    for check in (reads_back, figures_match, unverified_marked):
        for wrong in await check(look):
            raise Cannot(f"The report made again is not right either: {wrong.found}")
    return "The report made again from the design at its own change, with its author and date"


async def _report_carry(look: Look, plan: dict[str, Any], repair: str) -> Any:
    report = str(plan["report"])
    replaced = await reports.files_of(look.c, report)
    await reports.use_again(look.c, look.account, look.project, report, repair)
    return None if replaced is None else {k: p.rsplit("/", 1)[-1] for k, p in replaced.items()}


REMAKE = Act(
    "remake_report",
    "Makes the report again; the old files stay stored",
    _report_plan,
    _report_prepare,
    _report_carry,
    of_design=False,
)


# ---- the application's own state ----


async def jobs_not_stuck(look: Look) -> list[Finding]:
    after = stuck_after(look.settings)
    rows = await look.c.fetch(
        "SELECT job_id, kind, to_char(started_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS at"
        " FROM app.jobs WHERE state = 'running'"
        " AND started_at < clock_timestamp() - make_interval(secs => $1::integer)"
        " ORDER BY job_id",
        after,
    )
    return [
        Finding(
            f"job {r['job_id']}",
            f"Ended within {look.settings.job_seconds // 60} minutes",
            f"Still running. It began at {r['at']} UTC",
            name=JOB_NAMES.get(r["kind"], r["kind"]),
            subject=r["job_id"],
        )
        for r in rows
    ]


JOB_NAMES = {
    "export": "An export",
    "report": "A report",
    "rules.research": "A search for bye-law values",
    "agent.step": "A step of an agent",
    "agent.close": "The end of an agent run",
}


async def _job_plan(look: Look, f: Finding) -> dict[str, Any]:
    return {"job": f.subject}


async def _job_prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    return "The job marked as failed, so that it can be started again"


async def _job_carry(look: Look, plan: dict[str, Any], repair: str) -> Any:
    row = await look.c.fetchrow(
        "SELECT state, attempts, started_at::text AS started_at FROM app.jobs"
        " WHERE job_id = $1::uuid",
        plan["job"],
    )
    if not await fail_stuck(look.c, look.settings, plan["job"]):
        raise Cannot("Nothing: the job is not stuck any more.")
    return row


END_JOB = Act(
    "fail_stuck_job", "Ends the job as failed", _job_plan, _job_prepare, _job_carry, of_design=False
)


async def tables_forced(look: Look) -> list[Finding]:
    rows = await look.c.fetch(
        "SELECT c.relname AS name, c.relrowsecurity AS on FROM pg_catalog.pg_class c"
        " JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace"
        " WHERE n.nspname = 'app' AND c.relkind IN ('r', 'p')"
        " AND NOT (c.relrowsecurity AND c.relforcerowsecurity) ORDER BY c.relname"
    )
    return [
        Finding(
            f"table {r['name']}",
            "Row-level security on and forced",
            "Row-level security is on and not forced" if r["on"] else "Row-level security is off",
            needs=OUR_REPAIR,
        )
        for r in rows
    ]


# In the order they run, after the core's.
OWN = (
    Check("rule.sheet_version_exists", "core.rules", "content", "high", sheet_version_exists),
    Check(
        "rule.source_reachable", "core.rules", "content", "medium", source_reachable, outside=True
    ),
    Check(
        "der.totals_current", "server.register", "project", "high", totals_current, REBUILD_TABLE
    ),
    Check(
        "rule.results_current", "server.projects", "project", "high", results_current, STORE_RESULTS
    ),
    Check(
        "doc.reads_back", "server.reports", "project", "medium", reads_back, REMAKE, by_subject=True
    ),
    Check(
        "doc.figures_match_model",
        "server.reports",
        "project",
        "high",
        figures_match,
        REMAKE,
        by_subject=True,
    ),
    Check(
        "doc.unverified_marked",
        "server.reports",
        "project",
        "high",
        unverified_marked,
        REMAKE,
        by_subject=True,
    ),
    Check(
        "app.jobs_not_stuck",
        "server.jobs",
        "application",
        "medium",
        jobs_not_stuck,
        END_JOB,
        of_option=False,
    ),
    Check(
        "app.tables_forced",
        "infra.migrations",
        "application",
        "high",
        tables_forced,
        of_option=False,
    ),
)
# The acts for what the core finds and no command repairs.
CORE_ACTS = {SNAPSHOT: RESTORE_STATE}
