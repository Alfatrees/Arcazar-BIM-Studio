"""Fix and report, and what a person does with it (B0.9 R3 to R7, R15, R30).

The job confirms the fault, works the repair out beside the design, runs the checks on it and
proposes it. Nothing that anything else reads is written. A person's Keep confirms the fault
again on the design as it is now, does exactly what was proposed or nothing, and runs the check
once more."""

import asyncio
import hashlib
import json
import uuid
from contextlib import nullcontext
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from api import core, register
from api.audit import errors, issues, registry, runs
from api.audit.look import Look
from api.audit.registry import Act, Cannot, Finding, NotRun
from api.audit.run import option_checks, project_checks
from api.config import Settings
from api.core import CoreError, Model
from api.db import Conn, LockTimeout, Row
from api.errors import ApiError
from api.history.store import append, now_ms
from api.jobs.queue import enqueue
from api.jobs.work import JobFault
from api.storage import Storage, StorageError

if TYPE_CHECKING:
    from api.jobs.work import Ended, JobContext
    from api.services import Services

GONE = "The fault is gone. Nothing had to be repaired"
STEP_WORDS = {
    "rules.restore": "Puts the value back as the library has it",
    "rules.mark_unverified": "Marks the value unverified, so that every result and report says so",
    "object.reparent": "Moves the element back under the site",
    "object.delete": "Removes what was left behind",
    "site.set_plot": "Closes the boundary with a straight side",
}
# A fault that a repair outside the model meets on its way.
FAULTS = (CoreError, ApiError, StorageError, JobFault)


def _hash(act: dict[str, Any]) -> str:
    return hashlib.sha256(json.dumps(act, sort_keys=True).encode()).hexdigest()


def _said(error: Exception) -> str:
    return str(getattr(error, "message", None) or error)


async def issue_row(c: Conn, project: str, issue: str, lock: bool = False) -> Row:
    row = await c.fetchrow(
        "SELECT * FROM app.issues WHERE project_id = $1::uuid AND issue_id = $2::uuid"
        + (" FOR UPDATE" if lock else ""),
        project,
        issue,
    )
    if row is None:
        raise errors.not_found("issue")
    return row


async def repair_row(c: Conn, project: str, repair: str, lock: bool = False) -> Row:
    row = await c.fetchrow(
        "SELECT * FROM app.repairs WHERE project_id = $1::uuid AND repair_id = $2::uuid"
        + (" FOR UPDATE" if lock else ""),
        project,
        repair,
    )
    if row is None:
        raise errors.not_found("repair")
    return row


async def _still_told(c: Conn, issue: Row) -> bool:
    """False when the issue is about a talk whose words were deleted. Until this transaction ends no
    such deletion begins. It comes before the locks of the repair and the issue, in the order of
    `app.forget_quotes`, so that neither waits for the other."""
    kept = await c.fetchval(
        "SELECT forgotten_at IS NULL FROM app.agent_runs WHERE run_id = $1::uuid FOR KEY SHARE",
        issue["subject"],
    )
    return kept is not False


def shown(row: Row) -> dict[str, Any]:
    """A repair as the log shows it. What it replaced is kept, and only named here."""

    def read(key: str) -> Any:
        return None if row[key] is None else json.loads(row[key])

    act = read("act")
    return {
        "format": issues.FORMAT,
        "id": row["repair_id"],
        "issue": row["issue_id"],
        "state": row["state"],
        "act": None if act is None else {"name": act["act"], "words": act["words"]},
        "before": read("before"),
        "after": read("after"),
        "steps": read("steps"),
        "reason": row["reason"],
        "replaced": row["replaced"] is not None,
        "created_at": row["created_at"].isoformat(),
        "finished_at": None if row["finished_at"] is None else row["finished_at"].isoformat(),
    }


async def start(c: Conn, account: str, person: str, project: str, issue: str) -> tuple[Row, bool]:
    """Begins Fix and report of an issue: its repair, and whether it is a new one. One that is
    under way, or waits to be kept, is given back."""
    row = await issue_row(c, project, issue, lock=True)
    under_way = await c.fetchrow(
        "SELECT * FROM app.repairs WHERE issue_id = $1::uuid AND state IN ('running', 'proposed')",
        issue,
    )
    if under_way is not None:
        return under_way, False
    if row["state"] in ("fixed", "dismissed"):
        raise errors.not_waiting(f"This issue is {row['state']}: there is nothing to repair.")
    repair = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.repairs (account_id, project_id, repair_id, issue_id, asked_by, state)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'running')",
        account,
        project,
        repair,
        issue,
        person,
    )
    await issues.move(c, row, "fixing", "Fix and report began")
    await enqueue(c, account, project, "audit.repair", {"repair": repair})
    return await repair_row(c, project, repair), True


# ---- looking again, and working out what to do ----


async def _look(
    c: Conn, storage: Storage, settings: Settings, issue: Row, account: str, project: str
) -> Look:
    last = 0
    if issue["option_id"] is not None:
        last = int(
            await c.fetchval(
                "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid",
                issue["option_id"],
            )
            or 0
        )
    return Look(
        c,
        storage,
        settings,
        account,
        project,
        issue["option_id"],
        last=last,
        subject=issue["subject"],
    )


async def _found(look: Look, issue: Row) -> Finding | None:
    """The issue's own finding, by its check run again; none when it is gone. A check that does
    not run says why."""
    check = issue["check_id"]
    results = await (option_checks if look.option else project_checks)(look, {check})
    result = next((r for r in results), None)
    if result is None:
        # A stopped panel, a check that failed: what it takes was said when it was found.
        raise Cannot(json.loads(issue["evidence"]).get("needs") or registry.OUR_REPAIR)
    if result.state != "done":
        raise Cannot(f"The check has to run again first: {result.why}.")
    if issue["place"] in look.unsure:
        raise Cannot("An answer of the site: it gave none just now. Try again later.")
    return next(
        (f for f in result.findings if issues.key(check, look.option, f) == issue["matched_by"]),
        None,
    )


async def _plan(look: Look, issue: Row, f: Finding) -> tuple[dict[str, Any], Act | None]:
    """What exactly puts the finding right, as data, and the act when it is no command."""
    from api.audit.checks import CORE_ACTS

    if f.command is not None:
        name = str(f.command["name"])
        words = STEP_WORDS.get(name, "Applies a command")
        return {"act": "command", "words": words, "command": f.command}, None
    check = registry.one(issue["check_id"])
    act = CORE_ACTS.get(issue["check_id"]) or (None if check is None else check.act)
    if act is None or f.needs is not None:
        raise Cannot(f.needs or (check.needs if check else "") or registry.OUR_REPAIR)
    plan = await act.plan(look, f)
    return {"act": act.name, "words": act.words, **plan}, act


async def _on_a_copy(look: Look, issue: Row, command: dict[str, Any], person: str) -> str:
    """Applies the command to a copy in memory and runs every check of the model on it: this
    one, and then that no other finds something that was not there before."""
    copy: Model = await look.model()
    before = {
        (r["check"], f["place"]) for r in (await look.core())["checks"] for f in r["findings"]
    }
    base = {"epoch": copy.epoch, "sequence": look.last}
    answer = await copy.submit(command, person, now_ms(), base=base)
    state = await copy.save_state()
    last = int(answer["entry"]["sequence"])
    request: dict[str, Any] = {
        "format": 1,
        "project": look.project,
        "option": look.option,
        "saved_state": state,
        "last": last,
        "bundle": (await look.opening())["bundle"],
    }
    held = await look.library_copy(state)
    if held is not None:
        request["library"] = held
    checks = (await core.audit(request))["checks"]
    after = {(r["check"], f["place"]) for r in checks for f in r["findings"]}
    mine = (issue["check_id"], issue["place"])
    if mine in after and issue["repairable"] != "partly":
        raise Cannot("The repair does not put it right.")
    worse = sorted(after - before)
    failed = [r["check"] for r in checks if r["state"] == "failed"]
    if worse or failed:
        names = ", ".join(sorted({*(w[0] for w in worse), *failed}))
        raise Cannot(f"The repair would make something else wrong: {names}.")
    return "Every check of the design ran on a copy with the repair, and nothing else goes wrong."


# ---- the job ----


class _Log:
    """The steps of a repair, each with the check's answer."""

    def __init__(self) -> None:
        self.steps: list[dict[str, Any]] = []

    def add(self, step: str, words: str, passed: bool | None = None) -> None:
        self.steps.append({"step": step, "words": words, "passed": passed, "at": now_ms()})


async def repair_job(ctx: JobContext) -> None:
    c = ctx.conn
    repair = str(ctx.arguments["repair"])
    row = await repair_row(c, ctx.project, repair)
    if row["state"] != "running":
        return
    issue = await issue_row(c, ctx.project, row["issue_id"])
    steps = _Log()
    done: _Proposal | None = None
    why = ""
    if await runs.is_off(c, ctx.settings, ctx.account):
        why = errors.switched_off().message
    else:
        done, why = await _worked_out(ctx, row, issue, steps)
    if not await _still_told(c, issue):
        # Deleted while it was worked out: what was looked at is not written down.
        done, why, steps = None, "", _Log()
    # Only now are its rows taken: nobody waits for the working out.
    row = await repair_row(c, ctx.project, repair, lock=True)
    if row["state"] != "running":
        return  # an audit found the fault gone meanwhile
    issue = await issue_row(c, ctx.project, row["issue_id"], lock=True)
    if why:
        await _not_fixed(c, row, issue, steps, why)
    elif done is None:
        await _end(c, row, "not fixed", steps, reason=GONE)
        await issues.move(c, issue, "fixed", GONE, fixed_first_time=False)
    else:
        await _propose(c, row, issue, steps, done)


@dataclass(frozen=True)
class _Proposal:
    act: dict[str, Any]
    before: dict[str, Any]
    after: dict[str, Any]


async def _worked_out(
    ctx: JobContext, row: Row, issue: Row, steps: _Log
) -> tuple[_Proposal | None, str]:
    """What is proposed, or why nothing can be; neither when the fault is gone."""
    try:
        # Its own savepoint: a repair stopped at its limit leaves nothing half written.
        async with ctx.conn.savepoint():
            return await asyncio.wait_for(
                _work(ctx, row, issue, steps), timeout=ctx.settings.repair_seconds
            ), ""
    except TimeoutError:
        limit = f"{ctx.settings.repair_seconds:g} seconds"
        return None, f"server.audit.budget_reached: The repair stopped at its limit of {limit}."
    except NotRun as error:
        return None, f"A check it needs did not run: {error}."
    except (Cannot, *FAULTS) as error:
        return None, _said(error)


async def _work(ctx: JobContext, row: Row, issue: Row, steps: _Log) -> _Proposal | None:
    c = ctx.conn
    look = await _look(c, ctx.storage, ctx.settings, issue, ctx.account, ctx.project)
    finding = await _found(look, issue)
    if finding is None:
        steps.add("confirm", GONE, True)
        return None
    steps.add("confirm", f"The fault is there: {finding.found}", False)
    act, how = await _plan(look, issue, finding)
    steps.add("plan", act["words"])
    if how is None:
        after = await _on_a_copy(look, issue, act["command"], row["asked_by"])
    else:
        after = await how.prepare(look, finding, act, row["repair_id"])
    steps.add("check", after, True)
    if finding.partly and finding.needs:
        after = f"{after} It still needs: {finding.needs}"
    return _Proposal(
        act,
        {"found": finding.found, "sequence": look.last},
        {"expected": finding.expected, "words": after, "partly": finding.partly},
    )


async def _propose(c: Conn, row: Row, issue: Row, steps: _Log, p: _Proposal) -> None:
    await c.execute(
        "UPDATE app.repairs SET state = 'proposed', act = $2::jsonb, act_hash = $3,"
        " before = $4::jsonb, after = $5::jsonb, steps = $6::jsonb WHERE repair_id = $1::uuid",
        row["repair_id"],
        json.dumps(p.act),
        _hash(p.act),
        json.dumps(p.before),
        json.dumps(p.after),
        json.dumps(steps.steps),
    )
    await issues.move(c, issue, "proposed", f"{p.act['words']}. Nothing changes until it is kept")


async def _end(c: Conn, row: Row, state: str, steps: _Log, reason: str | None = None) -> None:
    await c.execute(
        "UPDATE app.repairs SET state = $2, steps = $3::jsonb, reason = $4, finished_at = now()"
        " WHERE repair_id = $1::uuid",
        row["repair_id"],
        state,
        json.dumps(steps.steps),
        reason,
    )


async def _not_fixed(c: Conn, row: Row, issue: Row, steps: _Log, why: str) -> None:
    steps.add("report", why, False)
    await _end(c, row, "not fixed", steps, reason=why[:2000])
    await issues.back(c, issue, "not fixed", f"Not fixed. It would take: {why}")


async def repair_ended(c: Conn, job: Ended) -> None:
    """A repair whose job failed is over, and its issue waits for the person again."""
    if not job.failed:
        return
    row = await c.fetchrow(
        "SELECT * FROM app.repairs WHERE repair_id = $1::uuid AND state = 'running' FOR UPDATE",
        job.arguments["repair"],
    )
    if row is None:
        return
    issue = await issue_row(c, job.project, row["issue_id"], lock=True)
    steps = _Log()
    steps.steps = json.loads(row["steps"])
    await _not_fixed(c, row, issue, steps, "The repair could not finish. Try it again.")


# ---- a person's answer ----


class _Stale(Exception):
    """What was proposed does not apply any more."""


async def keep(svc: Services, account: str, person: str, project: str, repair: str) -> Row:
    """Carries out a proposed repair, once, for the person who asks (R7, R30)."""
    try:
        return await _keep(svc, account, person, project, repair)
    except LockTimeout:
        raise errors.busy() from None
    except _Stale as error:
        why = str(error)
    except (NotRun, *FAULTS) as error:
        if isinstance(error, errors.AuditError):
            raise
        why = _said(error)
    async with svc.db.tx(account, project) as c:
        row = await repair_row(c, project, repair)
        if not await _still_told(c, await issue_row(c, project, row["issue_id"])):
            why = GONE
        row = await repair_row(c, project, repair, lock=True)
        if row["state"] == "proposed":
            issue = await issue_row(c, project, row["issue_id"], lock=True)
            steps = _Log()
            steps.steps = json.loads(row["steps"])
            steps.add("keep", why, False)
            await _end(c, row, "not fixed", steps, reason=why[:2000])
            await issues.back(c, issue, "open", f"The repair no longer applies: {why}")
    raise errors.repair_stale(why)


def _of_design(issue: Row, row: Row) -> bool:
    """Whether the design has to stand still for what was proposed: not for a report made again
    at its own change, nor for a job or a run."""
    from api.audit.checks import CORE_ACTS

    if row["act"] is None or json.loads(row["act"])["act"] == "command":
        return True
    check = registry.one(issue["check_id"])
    act = CORE_ACTS.get(issue["check_id"]) or (None if check is None else check.act)
    return act is None or act.of_design


async def _keep(svc: Services, account: str, person: str, project: str, repair: str) -> Row:
    changed: tuple[Model, str, int] | None = None
    async with svc.db.tx(account, project) as c:
        # Read before anything is held: a repair still being worked out holds nobody up.
        row = await repair_row(c, project, repair)
        issue = await issue_row(c, project, row["issue_id"])
    if row["state"] == "running":
        raise errors.not_waiting("This repair does not wait to be kept.")
    of_design = _of_design(issue, row)
    held = svc.models.lock(account, project) if of_design else nullcontext()
    async with held:
        async with svc.db.tx(account, project) as c:
            # An audit writes its issues in a moment. Saves wait behind this one, so it does not
            # wait long for anything.
            await c.execute("SET LOCAL lock_timeout = '2s'")
            await _still_told(c, issue)
            row = await repair_row(c, project, repair, lock=True)
            if row["state"] == "kept":
                return row  # pressed twice: it was carried out once
            if row["state"] != "proposed":
                raise errors.not_waiting("This repair does not wait to be kept.")
            if await runs.is_off(c, svc.settings, account):
                raise errors.switched_off()
            issue = await issue_row(c, project, row["issue_id"], lock=True)
            await c.execute("SET LOCAL lock_timeout = 0")
            if issue["option_id"] is not None and of_design:
                # The design stands still until the repair is stored.
                await c.execute(
                    "SELECT 1 FROM app.options WHERE option_id = $1::uuid FOR UPDATE",
                    issue["option_id"],
                )
            look = await _look(c, svc.storage, svc.settings, issue, account, project)
            steps = _Log()
            steps.steps = json.loads(row["steps"])
            try:
                finding = await _found(look, issue)
                if finding is None:
                    raise _Stale(GONE)
                act, how = await _plan(look, issue, finding)
                if _hash(act) != row["act_hash"]:
                    raise _Stale("the repair would now be another one")
                steps.add(
                    "confirm again", f"Looked at again before the change: {finding.found}", False
                )
                replaced = None
                if how is None:
                    answer, model = await append(
                        c,
                        svc.storage,
                        svc.models,
                        account,
                        project,
                        issue["option_id"],
                        person,
                        "apply",
                        act["command"],
                    )
                    option, at = str(answer["option"]), int(answer["sequence"])
                    await register.write(c, svc.settings, account, option, answer, model)
                    changed = (model, option, at)
                    steps.add("carry out", f"{act['words']}: change {at} of the history")
                else:
                    replaced = await how.carry(look, act, row["repair_id"])
                    steps.add("carry out", act["words"])
                again = await _look(c, svc.storage, svc.settings, issue, account, project)
                left = await _found(again, issue)
            except Cannot as error:
                raise _Stale(_said(error)) from None
            if left is not None and not finding.partly:
                raise _Stale(f"after the repair the fault was still there: {left.found}")
            partly = left is not None
            steps.add("check again", left.found if left else "It is no longer found", not partly)
            await c.execute(
                "UPDATE app.repairs SET state = 'kept', decided_by = $2::uuid, steps = $3::jsonb,"
                " replaced = $4::jsonb, finished_at = now() WHERE repair_id = $1::uuid",
                row["repair_id"],
                person,
                json.dumps(steps.steps),
                None if replaced is None else json.dumps(replaced, default=str),
            )
            if partly:
                needs = finding.needs or ""
                await issues.move(
                    c, issue, "partly fixed", f"{act['words']}. Still needed: {needs}"
                )
            else:
                tries = await c.fetchval(
                    "SELECT count(*) FROM app.repairs WHERE issue_id = $1::uuid", issue["issue_id"]
                )
                first = tries == 1 and issue["times_reopened"] == 0
                await issues.move(
                    c, issue, "fixed", f"{act['words']}. Kept", fixed_first_time=first
                )
            await runs.ask(c, account, project, "repair")
            kept = await repair_row(c, project, repair)
        if changed is not None:
            model, option, at = changed
            svc.models.put((account, project, option), model, at)
    await svc.waker.wake()
    return kept


async def refuse(c: Conn, person: str, project: str, repair: str) -> Row:
    """A person does not want the repair. The issue is open again."""
    row = await repair_row(c, project, repair, lock=True)
    if row["state"] == "refused":
        return row
    if row["state"] != "proposed":
        raise errors.not_waiting("This repair does not wait to be kept.")
    issue = await issue_row(c, project, row["issue_id"], lock=True)
    steps = _Log()
    steps.steps = json.loads(row["steps"])
    steps.add("refuse", "Refused. Nothing was changed")
    await c.execute(
        "UPDATE app.repairs SET state = 'refused', decided_by = $2::uuid, steps = $3::jsonb,"
        " finished_at = now() WHERE repair_id = $1::uuid",
        repair,
        person,
        json.dumps(steps.steps),
    )
    await issues.back(c, issue, "open", "The repair was refused. Nothing was changed")
    return await repair_row(c, project, repair)
