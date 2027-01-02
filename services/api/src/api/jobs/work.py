"""What the worker and the modules whose work it runs share: a job with its context, its own
coded failure, and its end. A module that has jobs needs this, and never the worker, which knows
every module (B1.22 R37)."""

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any

from api.config import Settings
from api.db import Conn, Database, Row
from api.storage import Storage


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


# A handler returns the storage path of its result file, or None.
Handler = Callable[[JobContext], Awaitable[str | None]]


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


def _not_told() -> dict[str, Ending]:
    raise RuntimeError("the endings of the jobs were not handed in: api.parts was not loaded")


# Every kind's ending, handed in by `api.parts`, which knows the modules.
_endings: Callable[[], dict[str, Ending]] = _not_told


def hand_in_endings(found: Callable[[], dict[str, Ending]]) -> None:
    global _endings
    _endings = found


def all_endings() -> dict[str, Ending]:
    return _endings()


# Clears away what a job kept for its own next attempt, once its end is written down: when it is
# done, or failed for good.
Tidy = Callable[[Storage, str, str, str], Awaitable[None]]


def ended(row: Row, failed: bool) -> Ended:
    arguments = row["arguments"]
    return Ended(
        row["job_id"],
        row["account_id"],
        row["project_id"],
        json.loads(arguments) if isinstance(arguments, str) else arguments,
        failed,
    )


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
    endings = all_endings()
    if row["kind"] in endings:
        await endings[row["kind"]](c, ended(row, True))
    return True
