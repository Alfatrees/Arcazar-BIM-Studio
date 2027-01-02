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
import threading
from collections.abc import Awaitable, Callable

from api import parts
from api.config import ConfigError, Settings
from api.db import Conn, Database, Row
from api.jobs.queue import texts_of
from api.jobs.work import Ended as Ended
from api.jobs.work import Ending, Handler, JobContext, JobFault, all_endings, ended
from api.storage import Storage, make_storage

log = logging.getLogger("api.worker")
AUDIT_LOOK_S = 10.0  # how often it is asked which audits are due (B0.9)
TALKS_LOOK_S = 3600.0  # how often talks past their time are cleared away (B0.29)
LANE_FAULTS, LANE_PAUSE_S = 5, 0.5  # faults in a row before a lane gives up; the pause between


class JobLost(Exception):
    """This attempt no longer owns its job: its lease ran out and another worker claimed it."""


def default_handlers() -> dict[str, Handler]:
    return parts.handlers()


async def _tidy(storage: Storage, row: Row) -> None:
    """What cannot be cleared away stays in the project's own folder; the job's end stands."""
    tidy = parts.tidies().get(row["kind"])
    if tidy is None:
        return
    try:
        await tidy(storage, row["account_id"], row["project_id"], row["job_id"])
    except Exception as error:
        log.warning("answers not cleared job=%s type=%s", row["job_id"], type(error).__name__)


async def run_pending(
    settings: Settings,
    handlers: dict[str, Handler] | None = None,
    stop: threading.Event | None = None,
) -> int:
    """Runs jobs until none is waiting or running here, up to `job_lanes` side by side (B0.7
    R28). Returns the number of attempts made. Once `stop` is set no further job is taken."""
    handlers = default_handlers() if handlers is None else handlers
    endings = all_endings()
    lanes = settings.job_lanes
    # Each running job holds a connection, and may need a few more for a moment.
    db = Database(settings.database_url, size=max(10, lanes * 4))
    await db.open()
    storage = make_storage(settings.storage, settings.s3_region)
    attempts = busy = 0

    async def lane() -> None:
        nonlocal attempts, busy
        faults = 0
        while stop is None or not stop.is_set():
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
            await endings[row["kind"]](c, ended(row, True))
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
                await endings[claimed["kind"]](c, ended(claimed, True))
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
            await endings[claimed["kind"]](c, ended(claimed, False))
        await _tell_audit(c, claimed)


async def _tell_audit(c: Conn, claimed: Row) -> None:
    """Tells the self-audit that a job is done. It never changes the job's outcome (B0.9)."""
    try:
        async with c.savepoint():
            for part in parts.work():
                if part.job_done is not None:
                    await part.job_done(
                        c, claimed["account_id"], claimed["project_id"], claimed["kind"]
                    )
    except Exception as error:
        log.warning("server.jobs.event_not_sent kind=%s %s", claimed["kind"], type(error).__name__)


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
    db = Database(settings.database_url, size=1)
    try:
        await db.open()
        for part in parts.work():
            if part.queue_due is not None:
                await part.queue_due(db, settings)
    except Exception as error:
        log.warning("the audits that are due were not asked for type=%s", type(error).__name__)
    finally:
        await db.close()


async def forget_old_talks(settings: Settings) -> None:
    """Deletes the words of talks past their time (B0.29 R15). A fault here stops nothing else."""
    db = Database(settings.database_url, size=1)
    try:
        await db.open()
        for part in parts.work():
            if part.forget_due is not None:
                await part.forget_due(db)
    except Exception as error:
        log.warning("old talks were not cleared away type=%s", type(error).__name__)
    finally:
        await db.close()


async def _every(seconds: float, act: Callable[[], Awaitable[None]]) -> None:
    while True:
        await act()
        await asyncio.sleep(seconds)


async def run_forever(
    settings: Settings, pause_seconds: float = 2.0, stop: threading.Event | None = None
) -> None:
    """Runs until it is ended, or until `stop` is set and the jobs in hand are done."""
    async with asyncio.TaskGroup() as group:
        besides = [
            group.create_task(_every(AUDIT_LOOK_S, lambda: ask_what_is_due(settings))),
            group.create_task(_every(TALKS_LOOK_S, lambda: forget_old_talks(settings))),
        ]
        await _run_rounds(settings, pause_seconds, stop)
        for task in besides:
            task.cancel()


async def _run_rounds(
    settings: Settings, pause_seconds: float, stop: threading.Event | None
) -> None:
    while stop is None or not stop.is_set():
        try:
            await run_pending(settings, stop=stop)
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
