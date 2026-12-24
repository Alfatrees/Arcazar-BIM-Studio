"""The issues: one for each finding, however often it returns (R12)."""

import json
import uuid
from dataclasses import replace
from typing import Any

from api.audit.registry import Check, Finding
from api.audit.run import Result
from api.audit.titles import title
from api.db import Conn, Row

FORMAT = 1
NUMBERING = "SELECT pg_advisory_xact_lock(hashtextextended($1, 20))"
OPEN = ("open", "fixing", "proposed", "not fixed", "partly fixed", "reopened")


def key(check: str, option: str | None, f: Finding) -> str:
    return f"{check}:{option or '-'}:{f.subject or '-'}:{f.place}"[:500]


def repairable(check: Check, f: Finding) -> str:
    from api.audit.checks import CORE_ACTS

    if f.partly:
        return "partly"
    if f.command is not None or ((check.act or CORE_ACTS.get(check.id)) and not f.needs):
        return "yes"
    return "no"


def evidence(f: Finding, sequence: int | None) -> dict[str, Any]:
    return {
        "expected": f.expected,
        "found": f.found,
        "name": f.name,
        "since": f.since,
        "sequence": sequence,
        "needs": f.needs,
        "earlier": f.earlier,
        **f.more,
    }


async def say(c: Conn, issue: Row, state: str, words: str) -> None:
    await c.execute(
        "INSERT INTO app.issue_messages (account_id, project_id, issue_id, state, words)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5)",
        issue["account_id"],
        issue["project_id"],
        issue["issue_id"],
        state,
        words[:2000],
    )


async def move(c: Conn, issue: Row, state: str, words: str, **more: Any) -> None:
    """The issue's next state, and what is said of it."""
    more.setdefault("dismissed_because", None)
    sets = "".join(f", {k} = ${n}" for n, k in enumerate(more, start=3))
    fixed = "clock_timestamp()" if state == "fixed" else "NULL"
    await c.execute(
        f"UPDATE app.issues SET state = $2, changed_at = now(), fixed_at = {fixed}{sets}"
        " WHERE issue_id = $1::uuid",
        issue["issue_id"],
        state,
        *more.values(),
    )
    await say(c, issue, state, words)


async def back(c: Conn, issue: Row, state: str, words: str) -> None:
    """The state after a repair that was not made: one that was partly fixed before stays so."""
    before = await c.fetchval(
        "SELECT state FROM app.issue_messages WHERE issue_id = $1::uuid"
        " AND state NOT IN ('fixing', 'proposed') ORDER BY message_row DESC LIMIT 1",
        issue["issue_id"],
    )
    await move(c, issue, before if before == "partly fixed" else state, words)


async def _end_repair(c: Conn, issue: str, why: str) -> None:
    await c.execute(
        "UPDATE app.repairs SET state = 'not fixed', reason = $2, finished_at = now()"
        " WHERE issue_id = $1::uuid AND state IN ('running', 'proposed')",
        issue,
        why,
    )


def _same(old: dict[str, Any], new: dict[str, Any]) -> bool:
    return all(old.get(k) == new.get(k) for k in ("expected", "found"))


async def record(
    c: Conn, account: str, project: str, option: str | None, sequence: int | None, result: Result
) -> set[str]:
    """Keeps what one check found; the keys of its findings."""
    check, seen = result.check, set()
    for f in result.findings:
        matched, proof = key(check.id, option, f), evidence(f, sequence)
        seen.add(matched)
        row = await c.fetchrow(
            "SELECT *, coalesce(fixed_at > now(), false) AS just_fixed FROM app.issues"
            " WHERE matched_by = $1",
            matched,
        )
        if row is None:
            await add(c, account, project, check, option, f, sequence)
            continue
        if row["just_fixed"]:
            # A person kept its repair while this audit was looking. The one asked for by the
            # repair looks again.
            continue
        old, state = json.loads(row["evidence"]), row["state"]
        if state == "fixed" or (state == "dismissed" and not _same(old, proof)):
            await move(
                c,
                row,
                "reopened",
                f"It is back: {f.found}",
                times_reopened=row["times_reopened"] + 1,
                evidence=json.dumps(proof),
                repairable=repairable(check, f),
            )
        elif old != proof and state != "partly fixed":
            await c.execute(
                "UPDATE app.issues SET evidence = $2::jsonb, repairable = $3"
                " WHERE issue_id = $1::uuid",
                row["issue_id"],
                json.dumps(proof),
                repairable(check, f),
            )
    return seen


async def add(
    c: Conn,
    account: str,
    project: str,
    check: Check,
    option: str | None,
    f: Finding,
    sequence: int | None,
    module: str | None = None,
) -> str:
    """A new issue; its identity."""
    issue = uuid.uuid4().hex
    # One numbering at a time in a project.
    await c.execute(NUMBERING, project)
    await c.execute(
        "INSERT INTO app.issues (account_id, project_id, issue_id, number, matched_by, check_id,"
        " module, kind, severity, option_id, subject, place, evidence, repairable, state)"
        " SELECT $1::uuid, $2::uuid, $3::uuid, coalesce(max(number), 0) + 1, $4, $5, $6, $7, $8,"
        " $9::uuid, $10::uuid, $11, $12::jsonb, $13, 'open' FROM app.issues",
        account,
        project,
        issue,
        key(check.id, option, f),
        check.id,
        module or check.module,
        check.kind,
        check.severity,
        option,
        f.subject,
        f.place,
        json.dumps(evidence(f, sequence)),
        repairable(check, f),
    )
    row = {"account_id": account, "project_id": project, "issue_id": issue}
    await say(c, row, "open", f"Found: {f.found}")
    return issue


async def reported(
    c: Conn, account: str, project: str, check: Check, module: str, f: Finding
) -> Row:
    """What a person's screen reports: one issue for each module, open again when it returns."""
    f = replace(f, place=module)
    matched = key(check.id, None, f)
    # Two screens may report the same at once.
    await c.execute(NUMBERING, project)
    row = await c.fetchrow("SELECT * FROM app.issues WHERE matched_by = $1", matched)
    if row is None:
        await add(c, account, project, check, None, f, None, module=module)
    elif row["state"] in ("fixed", "dismissed"):
        await move(
            c, row, "reopened", f"It is back: {f.found}", times_reopened=row["times_reopened"] + 1
        )
    found = await c.fetchrow("SELECT * FROM app.issues WHERE matched_by = $1", matched)
    assert found is not None
    return found


async def close_gone(
    c: Conn,
    option: str | None,
    result: Result,
    seen: set[str],
    places: list[str] | None,
    subjects: set[str] | None = None,
    unsure: set[str] | None = None,
) -> None:
    """Closes the issues of a check that ran and no longer finds them. `places`: the elements it
    looked at, when it did not look at all of them; `subjects`: the reports or runs;
    `unsure`: the places that gave no answer this time."""
    if result.state != "done":
        return
    rows = await c.fetch(
        "SELECT * FROM app.issues WHERE check_id = $1 AND option_id IS NOT DISTINCT FROM $2::uuid"
        " AND state <> 'fixed'",
        result.check.id,
        option,
    )
    for row in rows:
        if row["matched_by"] in seen or (places is not None and row["place"] not in places):
            continue
        if subjects is not None and row["subject"] not in subjects:
            continue
        if unsure and row["place"] in unsure:
            continue
        await _end_repair(c, row["issue_id"], "The fault is gone")
        await move(
            c,
            row,
            "fixed",
            "It is no longer found",
            fixed_first_time=row["fixed_first_time"] or False,
        )


def shown(row: Row) -> dict[str, Any]:
    proof = json.loads(row["evidence"])
    return {
        "format": FORMAT,
        "id": row["issue_id"],
        "number": row["number"],
        "title": title(row["check_id"], row["place"], proof),
        "check": row["check_id"],
        "module": row["module"],
        "kind": row["kind"],
        "severity": row["severity"],
        "option": row["option_id"],
        "subject": row["subject"],
        "place": row["place"],
        "evidence": proof,
        "repairable": row["repairable"],
        "state": row["state"],
        "dismissed_because": row["dismissed_because"],
        "times_reopened": row["times_reopened"],
        "found_at": row["found_at"].isoformat(),
        "changed_at": row["changed_at"].isoformat(),
        "fixed_at": None if row["fixed_at"] is None else row["fixed_at"].isoformat(),
    }


async def counts(c: Conn) -> dict[str, Any]:
    """The issues of the project in figures (R16)."""
    row = await c.fetchrow(
        "SELECT count(*) AS found, count(*) FILTER (WHERE fixed_first_time) AS fixed_first_time,"
        " count(*) FILTER (WHERE state = 'fixed') AS fixed,"
        " count(*) FILTER (WHERE state = 'partly fixed') AS partly_fixed,"
        " count(*) FILTER (WHERE state = 'not fixed') AS not_fixed,"
        " count(*) FILTER (WHERE state = 'dismissed') AS dismissed,"
        " count(*) FILTER (WHERE state = ANY($1::text[])) AS open,"
        " coalesce(sum(times_reopened), 0) AS reopened,"
        " extract(epoch FROM avg(fixed_at - found_at) FILTER (WHERE state = 'fixed'))::bigint"
        " AS seconds_to_fix FROM app.issues",
        list(OPEN),
    )
    assert row is not None
    return {"format": FORMAT, **{k: None if v is None else int(v) for k, v in row.items()}}
