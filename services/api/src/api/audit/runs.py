"""When an audit runs, and the job that runs it (B0.9 R8, R10, R11, R24)."""

import json
from typing import TYPE_CHECKING, Any

from api.audit import issues, registry
from api.audit.look import Look
from api.audit.registry import CORE, MOVED
from api.audit.run import Result, core_answer, failures, option_checks, project_checks
from api.config import Settings
from api.db import Conn, Database
from api.jobs.queue import enqueue

if TYPE_CHECKING:
    from api.jobs.worker import Ended, JobContext

MODULE = "server.audit"
# The keys of the project's locks: one audit at a time, and one asking for an audit.
ONE_AUDIT, ASKING = 21, 22
# What is asked for by a person, at night and after a kept repair is an audit of everything.
WHOLE = ("request", "night", "repair")
ENDINGS = {"agent.close": "agent_run", "report": "report", "export": "export"}


# A wish for an audit, written down. One for an audit of everything is not taken over.
_WISH = (
    "INSERT INTO app.audit_marks AS m (account_id, project_id, asked)"
    " VALUES ($1::uuid, $2::uuid, $3) ON CONFLICT (account_id, project_id) DO UPDATE"
    " SET asked = CASE WHEN m.asked = ANY($4::text[]) THEN m.asked ELSE excluded.asked END"
)


def off_for_all(settings: Settings, account: str) -> bool:
    """The operator's switch, for everyone or for one account. No route can move it."""
    mine = account.replace("-", "").lower()
    return MODULE in settings.modules_off or f"{mine}:{MODULE}" in settings.modules_off_accounts


async def is_off(c: Conn, settings: Settings, account: str) -> bool:
    if off_for_all(settings, account):
        return True
    return bool(
        await c.fetchval("SELECT is_off FROM app.audit_switch WHERE account_id = $1::uuid", account)
    )


async def ask(c: Conn, account: str, project: str, reason: str) -> bool:
    """Queues an audit, unless one like it waits already. False when one does."""
    kind = "audit.nightly" if reason == "night" else "audit.run"
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, $2))", project, ASKING)
    waiting = await c.fetch(
        "SELECT arguments->>'reason' AS reason FROM app.jobs"
        " WHERE kind IN ('audit.run', 'audit.nightly') AND state = 'queued'"
    )
    if any(w["reason"] in WHOLE or reason not in WHOLE for w in waiting):
        return False
    await enqueue(c, account, project, kind, {"reason": reason})
    return True


async def job_done(c: Conn, account: str, project: str, kind: str) -> None:
    """An agent run, a report or an export has ended: an audit is due (`server.jobs` tells it).
    Only written down here; the worker's next look queues it."""
    reason = ENDINGS.get(kind)
    if reason is None:
        return
    await c.execute(
        _WISH,
        account,
        project,
        reason,
        list(WHOLE),
    )


async def queue_due(db: Database, settings: Settings) -> None:
    """Queues the audits that are due, one that waits at a time (R8)."""
    for nightly in (False, True):
        for _ in range(100):
            async with db.tx(None) as c:
                due = await c.fetchrow("SELECT * FROM app.audits_due($1)", nightly)
            if due is None:
                break
            account, project = due["account_id"], due["project_id"]
            async with db.tx(account, project) as c:
                if await is_off(c, settings, account):
                    # Not due any more, and no audit is recorded.
                    await _began(c, project)
                    if nightly:
                        await _looked_at_all(c, project)
                    continue
                asked = await c.fetchval(
                    "SELECT coalesce(asked, 'save') FROM app.audit_marks"
                    " WHERE project_id = $1::uuid",
                    project,
                )
                # Asked first and written down after, in the order in which Keep does both.
                if asked is not None:
                    await ask(c, account, project, "night" if nightly else asked)
                    await c.execute(
                        "UPDATE app.audit_marks SET waiting_since = clock_timestamp()"
                        " WHERE project_id = $1::uuid",
                        project,
                    )
            break


async def _began(c: Conn, project: str, whole: bool = True, running: bool = False) -> int:
    """The changes counted so far are looked at from here on; how many there are. A wish for an
    audit of everything stays when this one is not."""
    found = await c.fetchval(
        "UPDATE app.audit_marks SET audited = changes, first_change = NULL, waiting_since = NULL,"
        " asked = CASE WHEN $2 OR asked <> ALL($3::text[]) THEN NULL ELSE asked END,"
        " running_since = CASE WHEN $4 THEN clock_timestamp() END"
        " WHERE project_id = $1::uuid RETURNING changes",
        project,
        whole,
        list(WHOLE),
        running,
    )
    return int(found or 0)


async def _ended(c: Conn, project: str) -> None:
    await c.execute(
        "UPDATE app.audit_marks SET running_since = NULL, waiting_since = NULL"
        " WHERE project_id = $1::uuid",
        project,
    )


async def _after_this_one(c: Conn, account: str, project: str, reason: str) -> None:
    """Another audit is running: this one is written down, to be queued when that one has ended,
    and takes no lane while it waits."""
    await c.execute(
        f"{_WISH}, waiting_since = NULL",
        account,
        project,
        reason,
        list(WHOLE),
    )


async def _looked_at_all(c: Conn, project: str, changes: int | None = None) -> None:
    await c.execute(
        "UPDATE app.audit_marks SET whole_at = now(),"
        " audited_whole = coalesce($2, audited_whole) WHERE project_id = $1::uuid",
        project,
        changes,
    )


async def _held_options(c: Conn, project: str) -> list[dict[str, Any]]:
    """The options a person holds: not those that an agent's run still offers, or that were
    discarded."""
    left_out = await registry.not_held(c)
    rows = await c.fetch(
        "SELECT o.option_id, o.last_sequence, o.option_id = p.current_option AS current"
        " FROM app.options o JOIN app.projects p USING (account_id, project_id)"
        " WHERE o.project_id = $1::uuid ORDER BY o.created_at, o.option_id",
        project,
    )
    return [r for r in rows if r["current"] or r["option_id"] not in left_out]


async def run_job(ctx: JobContext) -> None:
    """One audit. It reads first and writes its issues at its end, all at once, so that no save
    and no Keep waits for its looking."""
    c, project = ctx.conn, ctx.project
    assert ctx.db is not None
    if await is_off(c, ctx.settings, ctx.account):
        await _began(c, project)
        return
    reason = str(ctx.arguments["reason"])
    whole = reason in WHOLE
    # One audit of a project at a time.
    if not await c.fetchval(
        "SELECT pg_try_advisory_xact_lock(hashtextextended($1, $2))", project, ONE_AUDIT
    ):
        await _after_this_one(c, ctx.account, project, reason)
        return
    before = await c.fetchrow(
        "SELECT sequences, seen FROM app.audit_runs WHERE project_id = $1::uuid"
        " AND state = 'done' ORDER BY began_at DESC LIMIT 1",
        project,
    )
    known: dict[str, int] = {} if before is None else json.loads(before["sequences"])
    async with ctx.db.tx(ctx.account, project) as short:
        changes = await _began(short, project, whole, running=True)
        # This one holds the lock, so one that still says it runs was lost with its worker.
        await short.execute(
            "UPDATE app.audit_runs SET state = 'failed', finished_at = clock_timestamp()"
            " WHERE project_id = $1::uuid AND state = 'running' AND audit_id <> $2::uuid",
            project,
            ctx.job,
        )
        await short.execute(
            "INSERT INTO app.audit_runs (account_id, project_id, audit_id, reason, whole, state)"
            " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'running') ON CONFLICT DO NOTHING",
            ctx.account,
            project,
            ctx.job,
            reason,
            whole,
        )
    sequences = dict(known)
    states: dict[str, dict[str, str]] = {}
    looked: dict[str, int] = {}
    seen = frozenset(() if before is None else json.loads(before["seen"]))
    next_seen: set[str] = set()
    found: list[tuple[str | None, int | None, list[Result], list[str] | None, Look]] = []

    def keep_seen(look: Look, results: list[Result]) -> None:
        # What a check could not finish on, or not begin with, is looked at again.
        failed = any(
            r.check.by_subject and (r.state == "failed" or r.why.startswith("waits for"))
            for r in results
        )
        next_seen.update(look.newest & seen if failed else look.newest)

    for row in await _held_options(c, project):
        option, last = row["option_id"], int(row["last_sequence"])
        since = None if whole else known.get(option)
        look = Look(
            c,
            ctx.storage,
            ctx.settings,
            ctx.account,
            project,
            option,
            last=last,
            since=since,
            whole=whole,
            seen=seen,
        )
        if since == last:
            # Nothing was changed: only a report made since then is looked at.
            results = await option_checks(
                look, {"doc.reads_back", "doc.figures_match_model", "doc.unverified_marked"}
            )
        else:
            results = await _settled(look, await option_checks(look))
            for check, n in (await _counted(look)).items():
                looked[check] = looked.get(check, 0) + n
        found.append((option, last, results, await look.touched(), look))
        keep_seen(look, results)
        if any(r.state == "failed" for r in results if r.check in CORE):
            # Looked at again from the same place: what changed since has not been checked.
            sequences.pop(option, None)
            if option in known:
                sequences[option] = known[option]
        else:
            sequences[option] = last
        states[option] = _states(results)
    look = Look(c, ctx.storage, ctx.settings, ctx.account, project, whole=whole, seen=seen)
    results = await project_checks(look)
    found.append((None, None, results, None, look))
    keep_seen(look, results)
    states["project"] = _states(results)
    for one in found:
        await _keep(c, ctx.account, project, *one)
    await c.execute(
        "UPDATE app.audit_runs SET state = 'done', sequences = $2::jsonb, checks = $3::jsonb,"
        " counts = $4::jsonb, seen = $5::jsonb, finished_at = clock_timestamp()"
        " WHERE audit_id = $1::uuid",
        ctx.job,
        json.dumps(sequences),
        json.dumps(states),
        json.dumps(looked),
        json.dumps(sorted(next_seen)),
    )
    # Last, so that a save waits for this row for a moment only.
    await _ended(c, project)
    if whole:
        await _looked_at_all(c, project, changes)


async def _settled(look: Look, results: list[Result]) -> list[Result]:
    """Checks that a change overtook are made again on the design as it stands now: three times at
    most, for the next audit looks again when a person never stops."""
    for _ in range(3):
        moved = {r.check.id for r in results if r.why == MOVED}
        if not moved:
            break
        last = await look.c.fetchval(
            "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid", look.option
        )
        now = Look(
            look.c,
            look.storage,
            look.settings,
            look.account,
            look.project,
            look.option,
            last=int(last),
            whole=look.whole,
            seen=look.seen,
        )
        again = {r.check.id: r for r in await option_checks(now, moved)}
        for finding in (f for r in again.values() for f in r.findings):
            # The change it was found at, which is newer than the one this audit began with.
            finding.more.setdefault("sequence", now.last)
        results = [again.get(r.check.id, r) for r in results]
    return results


async def _counted(look: Look) -> dict[str, int]:
    try:
        return dict((await core_answer(look))["counts"])
    except Exception:
        return {}  # the core's audit failed: that is an issue already


def _states(results: list[Result]) -> dict[str, str]:
    return {r.check.id: r.state if r.state != "not run" else f"not run: {r.why}" for r in results}


async def _keep(
    c: Conn,
    account: str,
    project: str,
    option: str | None,
    last: int | None,
    results: list[Result],
    touched: list[str] | None,
    look: Look,
) -> None:
    """The findings kept as issues, and what is no longer found closed."""
    failed = failures(results)
    ran = {r.check.id for r in results if r.state == "done"}
    for r in results:
        seen = await issues.record(c, account, project, option, last, r)
        each = r.check.id in EACH
        await issues.close_gone(
            c,
            option,
            r,
            seen,
            touched if each else None,
            look.examined if r.check.by_subject else None,
            look.unsure,
        )
    seen = await issues.record(c, account, project, option, last, failed)
    # A check that failed before is well again only when it has run, or is a check no more.
    gone = {
        r["place"]
        for r in await c.fetch(
            "SELECT DISTINCT place FROM app.issues WHERE check_id = $1", registry.FAILED.id
        )
        if registry.one(r["place"]) is None
    }
    await issues.close_gone(c, option, failed, seen, sorted(ran | gone))


# The core's checks that look at one element after the other.
EACH = {
    "geo.footprint_valid",
    "int.parent_exists",
    "int.children_valid",
    "int.values_possible",
    "int.no_computed_link",
    "int.links_inside_project",
}


async def run_ended(c: Conn, job: Ended) -> None:
    """An audit that could not finish is recorded so; the nightly one looks again tomorrow."""
    if not job.failed:
        return
    await c.execute(
        "UPDATE app.audit_runs SET state = 'failed', finished_at = clock_timestamp()"
        " WHERE audit_id = $1::uuid AND state = 'running'",
        job.job,
    )
    await _ended(c, job.project)
    if job.arguments.get("reason") == "night":
        await _looked_at_all(c, job.project)
