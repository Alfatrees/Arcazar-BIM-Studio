"""The log of Arcazar AI in a project (B0.29 R16): every run, task, question to a model, call of a
tool, error and refusal, from the records that are kept of them anyway. It holds no
key: none is in those records. It stays when the words of a talk are deleted, less those of its
refusals."""

import csv
import io
from dataclasses import dataclass
from datetime import UTC, datetime, tzinfo
from typing import Any

from api.agents import OUTSIDE, servers
from api.db import Conn
from api.errors import ApiError

KINDS = ("run", "task", "model", "tool", "server")
PAGE = 100
MOST = 50_000  # lines of one file
# Who asks a model for a bye-law's research.
RESEARCH = "research"

_LINES = f"""
SELECT r.created_at AS at, 'run' AS kind, 'run:' || r.run_id AS id, r.run_id,
    coalesce(r.trial, CASE r.source WHEN 'outside' THEN '{OUTSIDE}' ELSE 'supervisor' END) AS agent,
    r.source AS what, r.state AS outcome, r.error_code AS code, r.error_message AS reason,
    NULL::integer AS tokens_in, NULL::integer AS tokens_out
FROM app.agent_runs r
UNION ALL
SELECT t.created_at, 'task', 'task:' || t.task_id, t.run_id, t.agent_id, t.agent_version, t.state,
    t.error_code, t.error_message, NULL, NULL
FROM app.agent_tasks t
UNION ALL
SELECT u.created_at, 'model', 'model:' || u.job_id || ':' || u.call, u.run_id,
    coalesce(t.agent_id, '{RESEARCH}'), u.provider || ' ' || u.model, u.outcome, NULL, NULL,
    u.input_tokens, u.output_tokens
FROM app.ai_usage u LEFT JOIN app.agent_tasks t USING (account_id, project_id, task_id)
UNION ALL
SELECT k.created_at, CASE WHEN starts_with(k.tool, '{servers.PREFIX}') THEN 'server' ELSE 'tool' END,
    'call:' || k.task_id || ':' || k.step || ':' || k.call, t.run_id, k.agent_id, k.tool, k.state,
    CASE WHEN k.state = 'refused' THEN k.result->'error'->>'code' END,
    CASE WHEN k.state = 'refused' THEN k.result->'error'->>'message' END, NULL, NULL
FROM app.agent_calls k JOIN app.agent_tasks t USING (account_id, project_id, task_id)
"""


@dataclass(frozen=True)
class Wanted:
    agent: str | None = None
    kind: str | None = None
    # Only what went wrong or was refused.
    wrong: bool = False
    since: datetime | None = None
    until: datetime | None = None


def moment(at: datetime | None) -> datetime | None:
    """A time as the database holds it. At the edge of the calendar another zone has no such day."""
    try:
        return None if at is None else at.astimezone(UTC)
    except OverflowError:
        raise ApiError(422, "agents.runtime.no_such_time", "There is no such time.") from None


async def lines(
    c: Conn, wanted: Wanted, after: str | None = None, most: int = PAGE
) -> tuple[list[dict[str, Any]], str | None]:
    """The lines wanted, newest first, and where the next page begins, if there is one."""
    at, _, identity = (after or "").partition("|")
    try:
        begin = datetime.fromisoformat(at) if at else None
    except ValueError:
        begin = None
    if after is not None and (begin is None or begin.tzinfo is None or not identity):
        raise ApiError(422, "agents.runtime.no_such_page", "There is no such page of the log.")
    begin = moment(begin)
    rows = await c.fetch(
        f"SELECT * FROM ({_LINES}) l WHERE ($1::text IS NULL OR agent = $1)"
        " AND ($2::text IS NULL OR kind = $2)"
        " AND (NOT $3::boolean OR code IS NOT NULL OR outcome IN ('failed', 'refused', 'lost'))"
        " AND ($4::timestamptz IS NULL OR at >= $4) AND ($5::timestamptz IS NULL OR at < $5)"
        " AND ($6::timestamptz IS NULL OR (at, id) < ($6, $7::text))"
        " ORDER BY at DESC, id DESC LIMIT $8",
        wanted.agent,
        wanted.kind,
        wanted.wrong,
        wanted.since,
        wanted.until,
        begin,
        identity,
        most + 1,
    )
    kept = rows[:most]
    more = len(rows) > most
    return kept, f"{kept[-1]['at'].isoformat()}|{kept[-1]['id']}" if more else None


def shown(r: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": r["id"],
        "at": r["at"].isoformat(),
        "kind": r["kind"],
        "agent": r["agent"],
        "what": r["what"],
        "outcome": r["outcome"],
        "reason": r["reason"],
        "run": r["run_id"],
        "tokens_in": r["tokens_in"],
        "tokens_out": r["tokens_out"],
    }


async def agents(c: Conn) -> list[str]:
    """Those the log has a line of."""
    rows = await c.fetch(f"SELECT DISTINCT agent FROM ({_LINES}) l ORDER BY agent")
    return [r["agent"] for r in rows]


def _cell(value: Any) -> str:
    """A value that no spreadsheet takes for a formula."""
    text = "" if value is None else str(value)
    return f"'{text}" if text[:1] in ("=", "+", "-", "@", "\t", "\r", "\n") else text


async def table(c: Conn, wanted: Wanted, zone: tzinfo) -> bytes:
    """The lines wanted as a table for a spreadsheet."""
    found, more = await lines(c, wanted, most=MOST)
    out = io.StringIO()
    sheet = csv.writer(out)
    sheet.writerow(
        ["Time", "Kind", "Agent", "What", "Outcome", "Reason", "Run", "Tokens in", "Tokens out"]
    )
    for r in found:
        names = ("kind", "agent", "what", "outcome", "reason", "run_id", "tokens_in", "tokens_out")
        time = f"{r['at'].astimezone(zone):%Y-%m-%d %H:%M:%S}"
        sheet.writerow([time, *(_cell(r[n]) for n in names)])
    if more is not None:
        sheet.writerow([f"Only the newest {MOST} lines are here. Choose a shorter time."])
    # The mark by which a spreadsheet reads the signs right.
    return "\ufeff".encode() + out.getvalue().encode()
