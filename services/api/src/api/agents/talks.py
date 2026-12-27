"""The talks of a project (B0.29 R15): a run is a talk, from the words a person sent to what the
agents did. A talk can be read whole as a text file, and its words deleted: by a person, or when
their time is over. Only words go. Its row, its usage, the approvals and the history of the design
stay, and say who did what as before."""

import json
import logging
from datetime import datetime, tzinfo
from typing import Any

from api.agents import AgentError, checks, servers
from api.db import Conn, Database
from api.gateway import privacy

log = logging.getLogger("api.agents")

LISTED = 50  # talks of one page
OVER = "state NOT IN ('running', 'waiting') AND forgotten_at IS NULL"
# The words of a refusal can be those of an agent.
GONE = "The words of this talk were deleted."
# How an issue of the self-audit repeats a sentence of a talk (`run_checks`).
SAYS = "Its summary says: "


def not_over() -> AgentError:
    return AgentError(
        409,
        "agents.runtime.not_over",
        "This talk is under way, or its proposal waits for you. Stop it, or keep or discard the"
        " proposal, first.",
    )


async def listed(c: Conn, project: str, before: str | None) -> dict[str, Any]:
    """The talks whose words are kept, newest first, `LISTED` at a time."""
    rows = await c.fetch(
        "SELECT r.run_id, left(r.request, 200) AS request, r.source, r.state, r.created_at,"
        " (SELECT count(*) FROM app.agent_tasks t WHERE t.run_id = r.run_id AND t.number > 0)"
        " AS tasks FROM app.agent_runs r"
        " WHERE r.project_id = $1::uuid AND r.forgotten_at IS NULL AND ($2::uuid IS NULL OR"
        " (r.created_at, r.run_id) < (SELECT b.created_at, b.run_id FROM app.agent_runs b"
        "  WHERE b.run_id = $2::uuid))"
        " ORDER BY r.created_at DESC, r.run_id DESC LIMIT $3",
        project,
        before,
        LISTED + 1,
    )
    shown = [
        {
            "id": r["run_id"],
            "request": r["request"],
            "outside": r["source"] == "outside",
            "over": r["state"] not in ("running", "waiting"),
            "tasks": r["tasks"],
            "at": r["created_at"].isoformat(),
        }
        for r in rows[:LISTED]
    ]
    return {"talks": shown, "more": len(rows) > LISTED}


# Deleting -----------------------------------------------------------------------------------


async def forget(c: Conn, runs: list[str]) -> int:
    """Deletes the words of these talks, of those that are over; how many. The rows are locked: one
    that is kept or taken back at this moment is seen as it is after that."""
    found = await c.fetch(
        f"SELECT run_id FROM app.agent_runs WHERE run_id = ANY ($1::uuid[]) AND {OVER}"
        " ORDER BY run_id FOR UPDATE",
        runs,
    )
    mine = [r["run_id"] for r in found]
    if not mine:
        return 0
    tasks = "task_id IN (SELECT task_id FROM app.agent_tasks WHERE run_id = ANY ($1::uuid[]))"
    for change in (
        "DELETE FROM app.ai_sent WHERE run_id = ANY ($1::uuid[])",
        # What is left of a call: which tool, how it ended, and whether it went out.
        "UPDATE app.agent_calls SET arguments = '{}', result = CASE WHEN result IS NULL THEN NULL"
        " ELSE jsonb_strip_nulls(jsonb_build_object('sent', result->'sent', 'error', CASE"
        "  WHEN result->'error' IS NULL THEN NULL"
        "  ELSE jsonb_build_object('code', result->'error'->'code', 'message', $2::text) END)) END"
        f" WHERE {tasks}",
        f"UPDATE app.agent_steps SET told = NULL, reply = NULL WHERE {tasks}",
        f"UPDATE app.agent_tokens SET label = 'deleted' WHERE {tasks}",
        # Which task it followed stays: the work of one stands on that of the other.
        "UPDATE app.agent_tasks SET title = '', result = NULL,"
        " request = jsonb_strip_nulls(jsonb_build_object('after', request->'after')),"
        " error_message = CASE WHEN error_code IS NULL THEN NULL ELSE $2::text END"
        " WHERE run_id = ANY ($1::uuid[])",
        # The name a person gave their assistant, and an agent that was tried before it was saved. The
        # database allows these words and no others (0021).
        "UPDATE app.agent_tasks t SET profile = t.profile || jsonb_build_object('method', '',"
        " 'purpose', '', 'rules', '[]'::jsonb, 'name', CASE r.source WHEN 'outside'"
        "  THEN 'An assistant of a person' ELSE 'An agent that was tried' END)"
        " FROM app.agent_runs r WHERE r.run_id = t.run_id AND r.run_id = ANY ($1::uuid[])"
        " AND (r.source = 'outside' OR r.trial = t.agent_id)",
        "UPDATE app.agent_runs SET request = '', forgotten_at = now(), result = NULL,"
        " error_message = CASE WHEN error_code IS NULL THEN NULL ELSE $2::text END"
        " WHERE run_id = ANY ($1::uuid[])",
    ):
        await c.execute(change, *([mine] if "$2" not in change else [mine, GONE]))
    # What the self-audit repeats of them (0023).
    await c.execute("SELECT app.forget_quotes($1::uuid[])", mine)
    return len(mine)


async def forget_one(c: Conn, run: dict[str, Any]) -> None:
    if not await forget(c, [str(run["run_id"])]):
        raise not_over()


async def told(c: Conn, run: str) -> bool:
    """Whether the words of this run are still kept, and will be until this transaction ends: what
    comes late, from a call that was under way, is then not written down."""
    # The lock is the one of a row that points to the run, so it waits for a deletion alone.
    return bool(
        await c.fetchval(
            "SELECT forgotten_at IS NULL FROM app.agent_runs WHERE run_id = $1::uuid FOR KEY SHARE",
            run,
        )
    )


def bare(result: dict[str, Any]) -> dict[str, Any]:
    """What is left of a call's result, as `forget` leaves it: how it ended, and no words."""
    left: dict[str, Any] = {"sent": True} if result.get("sent") else {}
    if error := result.get("error"):
        left |= {"error": {"code": error["code"], "message": GONE}}
    return left


async def forget_all(c: Conn) -> int:
    """Every talk that is over, and what the last research sent; how many talks."""
    await c.execute("DELETE FROM app.ai_sent WHERE run_id IS NULL")
    return await forget(c, await over(c))


async def over(c: Conn, days: int | None = None) -> list[str]:
    """The talks that are over; with `days`, those that ended longer ago."""
    rows = await c.fetch(
        f"SELECT run_id FROM app.agent_runs WHERE {OVER} AND ($1::integer IS NULL OR"
        " coalesce(finished_at, created_at) < now() - make_interval(days => $1))",
        days,
    )
    return [str(r["run_id"]) for r in rows]


async def forget_old(c: Conn) -> int:
    """What is past the time that the project keeps its talks."""
    days = (await privacy.choice(c)).keep_days
    await c.execute(
        "DELETE FROM app.ai_sent WHERE run_id IS NULL AND sent_at < now() - make_interval(days => $1)",
        days,
    )
    return await forget(c, await over(c, days))


async def forget_due(db: Database) -> None:
    """The same for every project that has something past its time (the worker's, by the hour)."""
    async with db.tx(None) as c:
        due = await c.fetch("SELECT * FROM app.talks_due()")
    for d in due:
        try:
            async with db.tx(d["account_id"], d["project_id"]) as c:
                await forget_old(c)
        except Exception as error:
            # One project that cannot be cleared holds up no other.
            log.warning(
                "old talks were not cleared away project=%s type=%s",
                d["project_id"],
                type(error).__name__,
            )


# Reading whole. What an agent says is shown as on the screens: no words of it judge the design
# (B0.9 R33). ------------------------------------------------------------------------------


def _json(value: Any) -> Any:
    return None if value is None else json.loads(value)


def _fenced(value: Any) -> str:
    text = json.dumps(value, ensure_ascii=False, indent=2)
    return "\n".join("    " + line for line in text.splitlines())


async def written(c: Conn, project: str, run: str | None, zone: tzinfo) -> str:
    """One talk, or all of them, oldest first, as a text that a person can read."""
    runs = await c.fetch(
        "SELECT * FROM app.agent_runs WHERE project_id = $1::uuid AND forgotten_at IS NULL"
        " AND ($2::uuid IS NULL OR run_id = $2::uuid) ORDER BY created_at, run_id",
        project,
        run,
    )
    parts = [await _talk(c, r, zone) for r in runs]
    return "\n\n---\n\n".join(parts) + "\n" if parts else "No talk is kept.\n"


async def _talk(c: Conn, run: dict[str, Any], zone: tzinfo) -> str:
    def at(time: datetime) -> str:
        return f"{time.astimezone(zone):%d %B %Y, %H:%M}"

    if run["source"] == "outside":
        lines = [f"# {at(run['created_at'])}: an assistant of your own", "", run["request"]]
    else:
        lines = [f"# {at(run['created_at'])}", "", "You asked:", "", run["request"]]
    summary = (_json(run["result"]) or {}).get("summary")
    if summary:
        lines += ["", "The answer:", "", checks.without_verdict(summary)]
    if run["error_message"]:
        lines += ["", run["error_message"]]
    for t in await c.fetch(
        "SELECT * FROM app.agent_tasks WHERE run_id = $1::uuid ORDER BY number", run["run_id"]
    ):
        lines += ["", f"## {json.loads(t['profile'])['name']}: {t['title']}"]
        asked = _json(t["request"]).get("text")
        if asked:
            lines += ["", f"Its task: {asked}"]
        lines += await _steps(c, t["task_id"])
        done = (_json(t["result"]) or {}).get("summary")
        if done:
            lines += ["", f"It says: {checks.without_verdict(done)}"]
        if t["error_message"]:
            lines += ["", t["error_message"]]
    return "\n".join(lines)


async def _steps(c: Conn, task: str) -> list[str]:
    steps = await c.fetch(
        "SELECT step, told, reply FROM app.agent_steps WHERE task_id = $1::uuid", task
    )
    calls = await c.fetch(
        "SELECT step, tool, arguments, state, result FROM app.agent_calls"
        " WHERE task_id = $1::uuid ORDER BY step, call",
        task,
    )
    said = {s["step"]: s for s in steps}
    lines: list[str] = []
    for n in sorted({*said, *(k["step"] for k in calls)}):
        lines += ["", f"### Step {n}"]
        if n in said and said[n]["told"]:
            lines += ["", f"It was told: {said[n]['told']}"]
        words = (_json(said[n]["reply"]) or {}).get("text") if n in said else None
        if words:
            lines += ["", checks.without_verdict(words)]
        for k in (k for k in calls if k["step"] == n):
            asked = _json(k["arguments"])
            if not k["tool"].startswith(servers.PREFIX):
                asked = checks.without_verdict(asked)
            lines += ["", f"{k['tool']} ({k['state']}), asked:", "", _fenced(asked)]
            if k["result"] is not None:
                lines += ["", "answered:", "", _fenced(_json(k["result"]))]
    return lines
