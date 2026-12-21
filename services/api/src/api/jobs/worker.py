"""The worker (D7, R10).

    python -m api.jobs.worker          runs until stopped, reading the ARCAZAR_* settings
    python -m api.jobs.worker --once   runs until no job is waiting, then exits (the Cloud Run
                                       job, D-037)

It claims one job at a time with `app.claim_job`, which takes the oldest waiting job, or one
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
from dataclasses import dataclass
from typing import Any

from api.config import ConfigError, Settings
from api.db import Conn, Database, Row
from api.storage import Storage, make_storage

log = logging.getLogger("api.worker")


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

    async def fetch(self, sql: str, *args: Any) -> list[Row]:
        return await self.conn.fetch(sql, *args)


class JobFault(Exception):
    """A job's own coded failure (B0.6 module I): its code and a message a person can act on
    are recorded as the job's error, in place of the general one."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class JobLost(Exception):
    """This attempt no longer owns its job: its lease ran out and another worker claimed it."""


# A handler returns the storage path of its result file, or None.
Handler = Callable[[JobContext], Awaitable[str | None]]


def default_handlers() -> dict[str, Handler]:
    from api.export.archive import export_job
    from api.reports import report_job
    from api.research import research_job

    return {"export": export_job, "rules.research": research_job, "report": report_job}


async def run_pending(settings: Settings, handlers: dict[str, Handler] | None = None) -> int:
    """Runs jobs until none is waiting. Returns the number of attempts made."""
    handlers = default_handlers() if handlers is None else handlers
    db = Database(settings.database_url)
    await db.open()
    storage = make_storage(settings.storage, settings.s3_region)
    attempts = 0
    try:
        while True:
            async with db.tx(None) as c:
                await c.execute("SELECT app.expire_jobs()")
                claimed = await c.fetchrow(
                    "SELECT * FROM app.claim_job($1)", settings.lease_seconds
                )
            if claimed is None:
                return attempts
            attempts += 1
            await _attempt(db, storage, settings, handlers, claimed)
    finally:
        await db.close()


async def _attempt(
    db: Database, storage: Storage, settings: Settings, handlers: dict[str, Handler], claimed: Row
) -> None:
    job, account, project = claimed["job_id"], claimed["account_id"], claimed["project_id"]
    attempt = claimed["attempts"]
    keeper = asyncio.create_task(
        _keep_lease(db, account, project, job, attempt, settings.lease_seconds)
    )
    try:
        try:
            await asyncio.wait_for(
                _run_handler(db, storage, settings, handlers, claimed), settings.job_seconds
            )
        finally:
            keeper.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await keeper
        log.info("job done job=%s kind=%s attempt=%s", job, claimed["kind"], claimed["attempts"])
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
        async with db.tx(account, project) as c:
            await c.execute(
                "UPDATE app.jobs SET"
                " state = CASE WHEN attempts >= max_attempts THEN 'failed' ELSE 'queued' END,"
                " error = $3 || 'The job failed on attempt ' || attempts || ' of ' || max_attempts"
                " || '.', lease_until = NULL,"
                " finished_at = CASE WHEN attempts >= max_attempts THEN now() END"
                " WHERE job_id = $1::uuid AND attempts = $2",
                job,
                attempt,
                coded,
            )


async def _run_handler(
    db: Database, storage: Storage, settings: Settings, handlers: dict[str, Handler], claimed: Row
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
        )
        result = await handler(ctx)
        owned = await c.fetchval(
            "UPDATE app.jobs SET state = 'succeeded', result_path = $2, error = NULL,"
            " lease_until = NULL, finished_at = now()"
            " WHERE job_id = $1::uuid AND attempts = $3 RETURNING job_id",
            job,
            result,
            claimed["attempts"],
        )
        if owned is None:
            # Another worker took the job over: undo this attempt's writes.
            raise JobLost()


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


async def run_forever(settings: Settings, pause_seconds: float = 2.0) -> None:
    while True:
        await run_pending(settings)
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
        attempts = asyncio.run(run_pending(settings))
        log.info("worker finished attempts=%s", attempts)
    else:
        asyncio.run(run_forever(settings))
    return 0


if __name__ == "__main__":
    sys.exit(main())
