"""The worker (D7, R10).

    python -m api.jobs.worker          runs until stopped, reading the ARCAZAR_* settings
    python -m api.jobs.worker --once   runs until no job is waiting, then exits (the Cloud Run
                                       job, D-037)

It claims each job with `app.claim_job`, which takes the oldest waiting job, or one
whose lease ran out because its worker died, and returns its account and project. The worker
then works inside that account and project only. A job that fails goes back to the queue until
it reaches its attempt limit, and is then marked failed. A job is claimed by one worker at a
time (`FOR UPDATE SKIP LOCKED`), and a finished job is never claimed again. While a job runs,
its worker renews the lease every third of its length, so overlapping workers (several Cloud Run
runs, D-037) never take a job that is still running (backlog 16). Every renewal and every final
write names the attempt, so a worker whose job was taken over changes nothing; and a job that
runs past `job_seconds` is stopped and counted as a failed attempt (review findings 2 and 3).
"""

import asyncio
import contextlib
import json
import logging
import sys
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any

from api.config import ConfigError, Settings
from api.db import Conn, Database, Row
from api.jobs.queue import texts_of
from api.storage import Storage, make_storage

log = logging.getLogger("api.worker")
AUDIT_LOOK_S = 10.0  # how often it is asked which audits are due (B0.9)
TALKS_LOOK_S = 3600.0  # how often talks past their time are cleared away (B0.29)
LANE_FAULTS, LANE_PAUSE_S = 5, 0.5  # faults in a row before a lane gives up; the pause between


@dataclass
class JobContext:
    """What a job handler gets: its job, and a connection already inside its project."""

    job: str
    account: str
    project: str
    kind: str
    arguments: dict[str, Any]
    attempt: int
    conn: Conn
    storage: Storage
    settings: Settings
    # The database, for work that must outlast the job's own transaction, such as the
    # gateway's usage records (B0.6 module H).
    db: Database | None = None
    # What a person typed for the job (B0.9 R38).
    texts: dict[str, str] = field(default_factory=dict)

    async def fetch(self, sql: str, *args: Any) -> list[Row]:
        return await self.conn.fetch(sql, *args)


class JobFault(Exception):
    """A job's own coded failure (B0.6 module I): its code and a message a person can act on
    are recorded as the job's error, in place of the general one. `again`: false when it would
    only come again, so that the job ends at once."""

    def __init__(self, code: str, message: str, again: bool = True) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.again = again


class JobLost(Exception):
    """This attempt no longer owns its job: its lease ran out and another worker claimed it."""


# A handler returns the storage path of its result file, or None.
Handler = Callable[[JobContext], Awaitable[str | None]]


def default_handlers() -> dict[str, Handler]:
    from api import audit
    from api.agents import run_checks
    from api.agents.engine import close_job, step_job
    from api.export.archive import export_job
    from api.reports import report_job
    from api.research import research_job

    run_checks.hand_in()
    return {
        "export": export_job,
        "rules.research": research_job,
        "report": report_job,
        "agent.step": step_job,
        "agent.close": close_job,
        "audit.run": audit.run_job,
        "audit.nightly": audit.run_job,
        "audit.repair": audit.repair_job,
    }


@dataclass(frozen=True)
class Ended:
    """A job that is over: done, or failed with no attempt left."""

    job: str
    account: str
    project: str
    arguments: dict[str, Any]
    failed: bool


# Told that a job of its kind is over, in the transaction that records it (B0.7,
# `server.jobs`), so the module a job belongs to never misses its end.
Ending = Callable[[Conn, Ended], Awaitable[None]]


def default_endings() -> dict[str, Ending]:
    from api import audit
    from api.agents.engine import close_ended, report_ended, step_ended

    return {
        "agent.step": step_ended,
        "agent.close": close_ended,
        "report": report_ended,
        "audit.run": audit.run_ended,
        "audit.nightly": audit.run_ended,
        "audit.repair": audit.repair_ended,
    }


# Clears away what a job kept for its own next attempt, once its end is written down: when it is
# done, or failed for good.
Tidy = Callable[[Storage, str, str, str], Awaitable[None]]


def default_tidies() -> dict[str, Tidy]:
    from api.research import clear_answers

    return {"rules.research": clear_answers}


async def _tidy(storage: Storage, row: Row) -> None:
    """What cannot be cleared away stays in the project's own folder; the job's end stands."""
    tidy = default_tidies().get(row["kind"])
    if tidy is None:
        return
    try:
        await tidy(storage, row["account_id"], row["project_id"], row["job_id"])
    except Exception as error:
        log.warning("answers not cleared job=%s type=%s", row["job_id"], type(error).__name__)


def _ended(row: Row, failed: bool) -> Ended:
    arguments = row["arguments"]
    return Ended(
        row["job_id"],
        row["account_id"],
        row["project_id"],
        json.loads(arguments) if isinstance(arguments, str) else arguments,
        failed,
    )


async def run_pending(settings: Settings, handlers: dict[str, Handler] | None = None) -> int:
    """Runs jobs until none is waiting or running here, up to `job_lanes` side by side (B0.7
    R28). Returns the number of attempts made."""
    handlers = default_handlers() if handlers is None else handlers
    endings = default_endings()
    lanes = settings.job_lanes
    # Each running job holds a connection, and may need a few more for a moment.
    db = Database(settings.database_url, size=max(10, lanes * 4))
    await db.open()
    storage = make_storage(settings.storage, settings.s3_region)
    attempts = busy = 0

    async def lane() -> None:
        nonlocal attempts, busy
        faults = 0
        while True:
            busy += 1
            try:
                claimed = await _claim(db, storage, settings, endings)
                if claimed is not None:
                    attempts += 1
                    await _attempt(db, storage, settings, handlers, endings, claimed)
                faults = 0
            except Exception as error:
                # A fault while a job is claimed or its end is written down stops no other lane.
                # The job's lease runs out, and it is taken up again.
                faults += 1
                log.warning("lane fault %s type=%s", faults, type(error).__name__)
                if faults >= LANE_FAULTS:
                    raise
                await asyncio.sleep(LANE_PAUSE_S)
                continue
            finally:
                busy -= 1
            if claimed is None:
                if busy == 0:
                    return
                # Another lane still works, and its job may bring new ones.
                await asyncio.sleep(0.05)

    try:
        async with asyncio.TaskGroup() as group:
            for _ in range(lanes):
                group.create_task(lane())
        return attempts
    finally:
        await db.close()


async def _claim(
    db: Database, storage: Storage, settings: Settings, endings: dict[str, Ending]
) -> Row | None:
    try:
        # One job at a time, each in a transaction of its own, so one that cannot be ended keeps
        # no other from ending.
        while await _expire(db, storage, endings):
            pass
    except Exception as error:
        log.warning("a job past its lease was not ended type=%s", type(error).__name__)
    async with db.tx(None) as c:
        return await c.fetchrow("SELECT * FROM app.claim_job($1)", settings.lease_seconds)


async def _expire(db: Database, storage: Storage, endings: dict[str, Ending]) -> bool:
    """Ends one job whose worker died on its last attempt. False when there is none."""
    async with db.tx(None) as c:
        row = await c.fetchrow("SELECT * FROM app.expire_jobs()")
        if row is None:
            return False
        if row["kind"] in endings:
            await c.set_context(row["account_id"], row["project_id"])
            await endings[row["kind"]](c, _ended(row, True))
    await _tidy(storage, row)
    return True


async def _attempt(
    db: Database,
    storage: Storage,
    settings: Settings,
    handlers: dict[str, Handler],
    endings: dict[str, Ending],
    claimed: Row,
) -> None:
    job, account, project = claimed["job_id"], claimed["account_id"], claimed["project_id"]
    attempt = claimed["attempts"]
    keeper = asyncio.create_task(
        _keep_lease(db, account, project, job, attempt, settings.lease_seconds)
    )
    try:
        try:
            await asyncio.wait_for(
                _run_handler(db, storage, settings, handlers, endings, claimed),
                settings.job_seconds,
            )
        finally:
            keeper.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await keeper
        log.info("job done job=%s kind=%s attempt=%s", job, claimed["kind"], claimed["attempts"])
        await _tidy(storage, claimed)
    except Exception as error:
        log.warning(
            "job failed job=%s kind=%s attempt=%s type=%s",
            job,
            claimed["kind"],
            claimed["attempts"],
            type(error).__name__,
        )
        # A job's own coded failure names its code and message; any other, only the attempt.
        coded = f"{error.code}: {error.message} " if isinstance(error, JobFault) else ""
        over = isinstance(error, JobFault) and not error.again
        async with db.tx(account, project) as c:
            state = await c.fetchval(
                "UPDATE app.jobs SET"
                " state = CASE WHEN attempts >= max_attempts OR $4 THEN 'failed' ELSE 'queued' END,"
                " error = $3 || 'The job failed on attempt ' || attempts || ' of ' || max_attempts"
                " || '.', lease_until = NULL,"
                " finished_at = CASE WHEN attempts >= max_attempts OR $4 THEN now() END"
                " WHERE job_id = $1::uuid AND state = 'running' AND attempts = $2 RETURNING state",
                job,
                attempt,
                coded,
                over,
            )
            if state == "failed" and claimed["kind"] in endings:
                await endings[claimed["kind"]](c, _ended(claimed, True))
        if state == "failed":
            await _tidy(storage, claimed)


async def _run_handler(
    db: Database,
    storage: Storage,
    settings: Settings,
    handlers: dict[str, Handler],
    endings: dict[str, Ending],
    claimed: Row,
) -> None:
    job, account, project = claimed["job_id"], claimed["account_id"], claimed["project_id"]
    async with db.tx(account, project) as c:
        handler = handlers.get(claimed["kind"])
        if handler is None:
            raise LookupError(f"no handler for the job kind {claimed['kind']}")
        arguments = claimed["arguments"]
        ctx = JobContext(
            job,
            account,
            project,
            claimed["kind"],
            json.loads(arguments) if isinstance(arguments, str) else arguments,
            claimed["attempts"],
            c,
            storage,
            settings,
            db,
            await texts_of(c, job),
        )
        result = await handler(ctx)
        owned = await c.fetchval(
            "UPDATE app.jobs SET state = 'succeeded', result_path = $2, error = NULL,"
            " lease_until = NULL, finished_at = now()"
            " WHERE job_id = $1::uuid AND state = 'running' AND attempts = $3 RETURNING job_id",
            job,
            result,
            claimed["attempts"],
        )
        if owned is None:
            # Another worker took the job over, or a person's kept repair ended it (B0.9): undo
            # this attempt's writes.
            raise JobLost()
        if claimed["kind"] in endings:
            await endings[claimed["kind"]](c, _ended(claimed, False))
        await _tell_audit(c, claimed)


async def _tell_audit(c: Conn, claimed: Row) -> None:
    """Tells the self-audit that a job is done. It never changes the job's outcome (B0.9)."""
    from api import audit

    try:
        async with c.savepoint():
            await audit.job_done(c, claimed["account_id"], claimed["project_id"], claimed["kind"])
    except Exception as error:
        log.warning("server.jobs.event_not_sent kind=%s %s", claimed["kind"], type(error).__name__)


def stuck_after(settings: Settings) -> int:
    """The seconds after its start at which a running job is stuck: an attempt is stopped at
    `job_seconds`, so one that still runs at twice that is held by nobody."""
    return settings.job_seconds * 2


async def fail_stuck(c: Conn, settings: Settings, job: str) -> bool:
    """Marks a job failed that is past its limit, and tells its module, as for any failed job
    (B0.9, a kept repair). False when it is not stuck. A worker still busy with it can no longer
    finish it: every final write asks for a job that is running."""
    row = await c.fetchrow(
        "UPDATE app.jobs SET state = 'failed', lease_until = NULL, finished_at = now(),"
        " error = 'The job ran past its time limit and was ended.'"
        " WHERE job_id = $1::uuid AND state = 'running'"
        " AND started_at < clock_timestamp() - make_interval(secs => $2::integer) RETURNING *",
        job,
        stuck_after(settings),
    )
    if row is None:
        return False
    endings = default_endings()
    if row["kind"] in endings:
        await endings[row["kind"]](c, _ended(row, True))
    return True


async def _keep_lease(
    db: Database, account: str, project: str, job: str, attempt: int, seconds: int
) -> None:
    """Renews the running job's lease until cancelled. A failed renewal is logged by type and
    tried again; if renewals keep failing, the lease runs out and the job is retried."""
    while True:
        await asyncio.sleep(seconds / 3)
        try:
            async with db.tx(account, project) as c:
                await c.execute(
                    "UPDATE app.jobs SET lease_until = clock_timestamp()"
                    " + make_interval(secs => $2::integer)"
                    " WHERE job_id = $1::uuid AND state = 'running' AND attempts = $3",
                    job,
                    seconds,
                    attempt,
                )
        except Exception as error:
            log.warning("lease not renewed job=%s type=%s", job, type(error).__name__)


async def ask_what_is_due(settings: Settings) -> None:
    """Queues the self-audit that is due, if any (B0.9). A fault here stops nothing else."""
    from api import audit

    db = Database(settings.database_url, size=1)
    try:
        await db.open()
        await audit.queue_due(db, settings)
    except Exception as error:
        log.warning("the audits that are due were not asked for type=%s", type(error).__name__)
    finally:
        await db.close()


async def forget_old_talks(settings: Settings) -> None:
    """Deletes the words of talks past their time (B0.29 R15). A fault here stops nothing else."""
    from api.agents import talks

    db = Database(settings.database_url, size=1)
    try:
        await db.open()
        await talks.forget_due(db)
    except Exception as error:
        log.warning("old talks were not cleared away type=%s", type(error).__name__)
    finally:
        await db.close()


async def _every(seconds: float, act: Callable[[], Awaitable[None]]) -> None:
    while True:
        await act()
        await asyncio.sleep(seconds)


async def run_forever(settings: Settings, pause_seconds: float = 2.0) -> None:
    async with asyncio.TaskGroup() as group:
        group.create_task(_every(AUDIT_LOOK_S, lambda: ask_what_is_due(settings)))
        group.create_task(_every(TALKS_LOOK_S, lambda: forget_old_talks(settings)))
        await _run_rounds(settings, pause_seconds)


async def _run_rounds(settings: Settings, pause_seconds: float) -> None:
    while True:
        try:
            await run_pending(settings)
        except Exception as error:
            # The database may be away for a while: the worker waits and looks again.
            log.warning("round of jobs failed type=%s", type(error).__name__)
        await asyncio.sleep(pause_seconds)


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args not in ([], ["--once"]):
        print("usage: python -m api.jobs.worker [--once]", file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    try:
        settings = Settings.from_env()
    except ConfigError as error:
        print(f"the worker cannot start: {error}", file=sys.stderr)
        return 2
    if args == ["--once"]:
        asyncio.run(ask_what_is_due(settings))
        asyncio.run(forget_old_talks(settings))
        attempts = asyncio.run(run_pending(settings))
        log.info("worker finished attempts=%s", attempts)
    else:
        asyncio.run(run_forever(settings))
    return 0


if __name__ == "__main__":
    sys.exit(main())
