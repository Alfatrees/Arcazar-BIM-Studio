"""The routes of the agents' runs (B0.7, `agents.runtime`): a person starts, watches, stops,
keeps and discards; the trace of a change; and the agent door, the only two routes an agent's
token opens (R26). A person's sign-in does not open the door, and an agent's token opens
nothing else: the HTTP layer refuses it before any route is reached."""

import json
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, cast

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from api import agents, gateway
from api.accounts import Account
from api.agents import checks, connections, door, profiles, servers, team
from api.agents.tokens import AgentCaller
from api.core import Model
from api.db import Conn
from api.errors import ApiError, NotFound, identity
from api.gateway import ledger, spending
from api.history.store import option_row
from api.projects import one
from api.register import fresh
from api.routes import Signed
from api.web import services

router = APIRouter()
FORGOTTEN = "A talk whose words were deleted"
FRAME = [80.0, 60.0]  # the drawing of an option's card, mm


# Any text but the one character that the database cannot hold.
TEXT = r"^[^\x00]*$"


class Asked(BaseModel):
    model_config = ConfigDict(extra="forbid")
    blocks: int | None = Field(None, ge=1, le=6)
    floors: int | None = Field(None, ge=1, le=100)
    most_floors: int | None = Field(None, ge=1, le=100)
    least_share: float | None = Field(None, ge=0, le=1)


class TaskBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    agent: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=1, max_length=120, pattern=TEXT)
    text: str = Field(min_length=1, max_length=2000, pattern=TEXT)
    asked: Asked | None = None


class RunBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # What is wanted, in words, or a whole brief. Text with instructions in it is still only a
    # request.
    request: str = Field(min_length=1, max_length=20_000, pattern=TEXT)
    # Tasks the person chose: then the supervisor makes no plan.
    tasks: list[TaskBody] = Field(default_factory=list, max_length=agents.TASKS)


class KeepBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The task whose option is kept; the recommended one when none is named.
    task: int | None = Field(None, ge=1)
    confirm: bool = False


class DiscardBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm: bool = False


class CallBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    step: int = Field(ge=1, le=1_000_000)
    call: int = Field(ge=1, le=1_000)
    tool: str = Field(min_length=1, max_length=100)
    arguments: dict[str, Any]


def on(request: Request, account: Signed) -> None:
    if agents.is_off(services(request).settings, account.account):
        raise agents.switched_off()


def _run(value: str) -> str:
    try:
        return identity(value, "run")
    except NotFound:
        raise agents.not_found() from None


def _when(value: Any) -> str | None:
    return None if value is None else value.isoformat()


def _json(value: Any) -> Any:
    return None if value is None else json.loads(value)


def _error(row: dict[str, Any]) -> dict[str, str] | None:
    if row["error_code"] is None:
        return None
    return {"code": row["error_code"], "message": row["error_message"]}


async def _calls(c: Conn, rows: list[dict[str, Any]]) -> dict[str, int]:
    """How many calls each open connection of an outside assistant has made."""
    mine = [r["run_id"] for r in rows if r["source"] == "outside"]
    found = await c.fetch(
        "SELECT t.run_id, max(k.step) AS calls FROM app.agent_tasks t"
        " JOIN app.agent_calls k USING (account_id, project_id, task_id)"
        " WHERE t.run_id = ANY ($1::uuid[]) GROUP BY t.run_id",
        mine,
    )
    return {r["run_id"]: r["calls"] for r in found}


def _shown(r: dict[str, Any], calls: int = 0) -> dict[str, Any]:
    result = _json(r["result"]) or {}
    return {
        "id": r["run_id"],
        "request": r["request"],
        "state": "stopping" if r["stopping"] and r["state"] == "running" else r["state"],
        "source": r["source"],
        # The agent it tries, with changes that are not saved (B0.27 R10).
        "trial": r["trial"],
        # A connection past its days opens nothing any more, and may still be ended.
        "expired": r["source"] == "outside"
        and r["state"] == "running"
        and r["created_at"] < datetime.now(UTC) - timedelta(days=connections.DAYS),
        # Of a connection: whether the assistant ever called, and whether it may call again.
        "used": calls > 0,
        "used_up": calls >= connections.CALLS,
        "round": r["round"],
        "summary": result.get("summary"),
        "headline": result.get("headline"),
        # Why nobody was given work, in the supervisor's own checked words.
        "explanation": result.get("explanation"),
        "not_looked_at": result.get("not_looked_at", []),
        "proposal": result.get("proposal"),
        "error": _error(r),
        "created_at": _when(r["created_at"]),
        "finished_at": _when(r["finished_at"]),
    }


async def whole(c: Conn, request: Request, project: str, run: str) -> dict[str, Any]:
    """A run with its tasks, what each is doing now, and what it has cost."""
    row = await team.run_row(c, project, run)
    used = await gateway.run_usage(c, run)
    settings = services(request).settings
    if used["by_key"]:
        settings = spending.limits(settings, await spending.choices(c))
    tasks = []
    for t in await team.tasks_of(c, run):
        last = await c.fetchrow(
            "SELECT step, tool, state FROM app.agent_calls WHERE task_id = $1::uuid"
            " ORDER BY step DESC, call DESC LIMIT 1",
            t["task_id"],
        )
        steps = await c.fetchval(
            "SELECT count(*) FROM app.agent_steps WHERE task_id = $1::uuid", t["task_id"]
        )
        result = (_json(t["result"]) or None) if t["number"] else None
        checked = (result or {}).get("sequence")
        now = await c.fetchval(
            "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid", t["option_id"]
        )
        tasks.append(
            {
                "number": t["number"],
                "round": t["round"],
                "agent": t["agent_id"],
                "agent_name": json.loads(t["profile"])["name"],
                "agent_version": t["agent_version"],
                "title": t["title"],
                "state": t["state"],
                "attempt": t["attempt"],
                # One that was only waiting when the limit came was never taken.
                "steps": min(steps, json.loads(t["profile"])["steps"]),
                "last": last,
                "option": t["option_id"],
                "recommended": t["task_id"] == row["recommended"],
                "result": result,
                # The option went on after its check: its figures are of an earlier state.
                "changed_since": None not in (checked, now) and checked != now,
                "error": _error(t),
            }
        )
    return {
        **_shown(row, (await _calls(c, [row])).get(row["run_id"], 0)),
        "base_option": row["base_option"],
        "can_go_back": await team.may_go_back(c, project, row) is not None,
        "tasks": tasks,
        "usage": {
            "calls": used["calls"],
            "tokens": used["tokens"],
            "most_tokens": settings.run_tokens,
            # An estimate in rupees, when a key paid; and the models that answered.
            "rupees": await ledger.of_run(c, run) if used["by_key"] else None,
            "models": used["models"],
        },
        # The model that did the work, whichever is set up now.
        "test_model": used["test_model"],
        "own_plan": used["own_plan"],
    }


@router.get("/ai-model")
async def ai_model(request: Request, account: Signed) -> dict[str, Any]:
    """Which AI model the server has, and the limits every run keeps (R4). Never its key."""
    on(request, account)
    svc = services(request)
    async with svc.db.tx(account.account, None) as c:
        kind, reason, until = await gateway.state(c, svc.settings)
        settings = spending.limits(svc.settings, await spending.choices(c))
        answered = await c.fetchval(
            "SELECT EXISTS (SELECT 1 FROM app.ai_invitations WHERE user_id = $1::uuid)",
            account.user,
        )
    return {
        "kind": kind,
        # Whether it can answer now, as far as the server knows (B0.24 R36).
        "ready": reason is None,
        "reason": reason,
        # Whether this person put the invitation to connect an AI away (B0.29 R21).
        "invitation_answered": answered,
        "until": None if until is None else datetime.fromtimestamp(until, UTC).isoformat(),
        "limits": {
            "run_tokens": settings.run_tokens,
            "run_rupees": settings.run_rupees,
            "tasks": agents.TASKS,
            "rounds": agents.ROUNDS,
            "side_by_side": settings.job_lanes,
            "steps": agents.STEPS,
        },
    }


@router.post("/projects/{project}/agent-runs", status_code=202)
async def start(request: Request, account: Signed, project: str, body: RunBody) -> dict[str, Any]:
    """Starts a run on the project's current option (R6)."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        try:
            await gateway.set_up(c, svc.settings, account.account)
        except gateway.GatewayError as error:
            raise ApiError(503, error.code, error.message) from None
        tasks = [t.model_dump(exclude_none=True) for t in body.tasks]
        await team.ready(svc, c, account.account, project, tasks)
        run = await team.start(
            c, svc.settings, account.account, project, account.user, body.request, tasks
        )
        shown = await whole(c, request, project, run)
    await svc.waker.wake()
    return {"run": shown}


@router.get("/projects/{project}/agent-runs")
async def listed(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The project's runs, newest first, at most fifty. The open connections of outside
    assistants come before all others, so that each can always be ended."""
    on(request, account)
    return await _work(request, account, project)


@router.get("/projects/{project}/agent-work")
async def work(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The same list, also while Arcazar AI is switched off: what was made stays readable, and
    what waits can be stopped or discarded (B0.24 R40)."""
    return await _work(request, account, project)


async def _work(request: Request, account: Account, project: str) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        reason, until = await gateway.state_here(c, services(request).settings, project)
        rows = await c.fetch(
            "SELECT * FROM app.agent_runs WHERE project_id = $1::uuid AND forgotten_at IS NULL"
            " ORDER BY (source = 'outside' AND state = 'running') DESC, created_at DESC, run_id"
            " LIMIT 50",
            project,
        )
        back = [await team.may_go_back(c, project, r) is not None for r in rows]
        calls = await _calls(c, rows)
    # A request may be a whole brief: the list has its beginning, the run itself all of it.
    return {
        # Why no AI may answer in this project alone, and until when (B0.29 R19).
        "reason": reason,
        "until": None if until is None else until.isoformat(),
        "runs": [
            {
                **_shown(r, calls.get(r["run_id"], 0)),
                "request": r["request"][:400],
                "can_go_back": b,
            }
            for r, b in zip(rows, back, strict=True)
        ],
    }


@router.get("/projects/{project}/agent-runs/{run}")
async def shown(request: Request, account: Signed, project: str, run: str) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        return {"run": await whole(c, request, project, _run(run))}


@router.get("/projects/{project}/agent-runs/{run}/tasks/{number}/picture")
async def picture(
    request: Request, account: Signed, project: str, run: str, number: int
) -> dict[str, Any]:
    """The core's small drawing of a task's option, for its card (R11)."""
    model = await _made(request, account, project, run, number)
    drawn = await model.drawing("axonometric", FRAME)
    return {"frame_mm": FRAME, "lines": drawn["lines"], "faces": drawn["faces"]}


@router.get("/projects/{project}/agent-runs/{run}/tasks/{number}/shapes")
async def shapes(
    request: Request, account: Signed, project: str, run: str, number: int
) -> dict[str, Any]:
    """A task's option in shapes and figures, to be drawn as a ghost (B0.27 R17)."""
    model = await _made(request, account, project, run, number)
    return cast(dict[str, Any], await model.ask("proposal.shapes"))


async def _made(request: Request, account: Account, project: str, run: str, number: int) -> Model:
    """The model of a task's option, as it is now. It is read and never changed."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        await team.run_row(c, project, _run(run))
        task = next((t for t in await team.tasks_of(c, run) if t["number"] == number), None)
        if task is None or task["option_id"] is None:
            raise agents.not_found()
        option = await option_row(c, project, task["option_id"], lock=False)
        return await fresh(c, svc.storage, project, option["option_id"], option["last_sequence"])


@router.post("/projects/{project}/agent-runs/{run}/stop")
async def stop(request: Request, account: Signed, project: str, run: str) -> dict[str, Any]:
    """Asks the agents to stop: each ends within its present step. Also while Arcazar AI is
    switched off: stopping is always allowed."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        outside = (await team.run_row(c, project, _run(run)))["source"] == "outside"
        if not outside:
            await team.stop(c, project, run)
            return {"run": await whole(c, request, project, run)}
    # A connection is ended: what it made waits to be kept (R22).
    await connections.end(svc, account.account, project, run)
    async with svc.db.tx(account.account, project) as c:
        return {"run": await whole(c, request, project, run)}


@router.post("/projects/{project}/agent-runs/{run}/keep")
async def keep(
    request: Request, account: Signed, project: str, run: str, body: KeepBody
) -> dict[str, Any]:
    """Makes a finished task's option the project's current one (R6)."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
    option = await team.keep(svc, account.account, project, _run(run), body.task, body.confirm)
    async with svc.db.tx(account.account, project) as c:
        return {"option": option, "run": await whole(c, request, project, run)}


@router.post("/projects/{project}/agent-runs/{run}/back")
async def back(request: Request, account: Signed, project: str, run: str) -> dict[str, Any]:
    """Takes a Keep back: the option from before is current again, the agents' wait as before."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
    option = await team.back(svc, account.account, project, _run(run))
    async with svc.db.tx(account.account, project) as c:
        return {"option": option, "run": await whole(c, request, project, run)}


@router.post("/projects/{project}/agent-runs/{run}/discard")
async def discard(
    request: Request, account: Signed, project: str, run: str, body: DiscardBody | None = None
) -> dict[str, Any]:
    """Leaves the current option as it is. The agents' options stay in the list of options. Also
    while Arcazar AI is switched off, as reading a run is (B0.24 R40)."""
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        await team.discard(c, project, _run(run), body is not None and body.confirm)
        return {"run": await whole(c, request, project, run)}


@router.get("/projects/{project}/agents/{agent}/log")
async def log(
    request: Request,
    account: Signed,
    project: str,
    agent: str,
    limit: int = Query(100, ge=1, le=500),
) -> dict[str, Any]:
    """What one agent did in this project, newest first: each call, when, and in which run."""
    on(request, account)
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        if not profiles.IDENTITY.match(agent):
            raise profiles.unknown(agent)
        rows = await c.fetch(
            "SELECT k.step, k.call, k.tool, k.state, k.sequences,"
            # Long ones stay in the database: a page of them could be many megabytes.
            # What went out to a tool server is shown whole.
            " CASE WHEN length(k.arguments::text) <= 4000 OR w.sent"
            "  THEN k.arguments END AS arguments,"
            " starts_with(k.tool, $4) AS abroad, w.sent,"
            " CASE WHEN k.state = 'refused' THEN k.result END AS result,"
            " k.option_id, k.created_at, k.done_at, t.number, t.title, t.run_id, t.agent_version,"
            " s.model FROM app.agent_calls k"
            " JOIN app.agent_tasks t USING (account_id, project_id, task_id)"
            " LEFT JOIN app.agent_steps s USING (account_id, project_id, task_id, step)"
            " CROSS JOIN LATERAL (SELECT starts_with(k.tool, $4)"
            "  AND (k.state = 'done' OR coalesce(k.result ? 'sent', false)) AS sent) w"
            " WHERE k.project_id = $1::uuid AND k.agent_id = $2"
            " ORDER BY k.created_at DESC, k.step DESC, k.call DESC LIMIT $3",
            project,
            agent,
            limit,
            servers.PREFIX,
        )
    return {
        "agent": agent[:40],
        "log": [
            {
                "run": r["run_id"],
                "task": r["number"],
                "title": r["title"] or FORGOTTEN,
                "step": r["step"],
                "call": r["call"],
                "tool": r["tool"],
                "state": r["state"],
                "arguments": _json(r["arguments"])
                if r["sent"]
                else checks.without_verdict(_json(r["arguments"])),
                # Of a tool server's tool: whether the call went out, whatever came of it.
                "sent": r["sent"] if r["abroad"] else None,
                "error": (_json(r["result"]) or {}).get("error")
                if r["state"] == "refused"
                else None,
                "option": r["option_id"],
                "sequences": list(r["sequences"]),
                "at": _when(r["created_at"]),
                "ended_at": _when(r["done_at"]),
            }
            for r in rows
        ],
    }


@router.get("/projects/{project}/trace/{sequence}")
async def trace(
    request: Request, account: Signed, project: str, sequence: int, option: str | None = None
) -> dict[str, Any]:
    """Who made a change: the person, and for an agent's change the agent, its version, the
    step, the model and the time (R27)."""
    on(request, account)
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        row = await option_row(
            c, project, None if option is None else identity(option, "option"), lock=False
        )
        found = await c.fetchrow(
            "SELECT m.sequence, m.command, m.kind, m.time_ms, m.author_person, m.author_agent_run,"
            " u.display_name, u.email, t.run_id, t.number, t.title, t.agent_id, t.agent_version,"
            " t.profile, k.step, k.call, k.tool, s.model"
            " FROM app.commands m"
            " LEFT JOIN app.users u ON u.user_id = m.author_person"
            " LEFT JOIN app.agent_tasks t ON t.task_id = m.author_agent_run"
            " LEFT JOIN app.agent_calls k ON k.task_id = t.task_id"
            "  AND k.option_id = m.option_id AND m.sequence = ANY (k.sequences)"
            " LEFT JOIN app.agent_steps s ON s.task_id = k.task_id AND s.step = k.step"
            " WHERE m.option_id = $1::uuid AND m.sequence = $2",
            row["option_id"],
            sequence,
        )
    if found is None:
        raise agents.not_found()
    agent = None
    if found["agent_id"] is not None:
        agent = {
            "id": found["agent_id"],
            "name": json.loads(found["profile"])["name"],
            "version": found["agent_version"],
            "run": found["run_id"],
            "task": found["number"],
            "title": found["title"] or FORGOTTEN,
            "step": found["step"],
            "call": found["call"],
            "tool": found["tool"],
            "model": found["model"],
        }
    return {
        "option": row["option_id"],
        "sequence": found["sequence"],
        "command": found["command"] or found["kind"],
        "time": found["time_ms"],
        "person": {
            "id": found["author_person"],
            "name": found["display_name"] or found["email"],
        },
        "agent": agent,
    }


# The agent door --------------------------------------------------------------------------


async def _agent(request: Request, project: str) -> AgentCaller:
    """The agent whose token came with the request, for its own project only. Anyone else, a
    signed-in person included, finds nothing here."""
    found: AgentCaller | None = request.state.agent
    if found is None or found.project != project:
        raise NotFound()
    if agents.is_off(services(request).settings, found.account):
        raise agents.switched_off()
    request.state.account = found.account
    return found


AtDoor = Annotated[AgentCaller, Depends(_agent)]


@router.get("/projects/{project}/agent/tools")
async def door_tools(request: Request, who: AtDoor) -> dict[str, Any]:
    return {"tools": await door.offered(services(request), who)}


@router.post("/projects/{project}/agent/tools")
async def door_call(request: Request, who: AtDoor, body: CallBody) -> dict[str, Any]:
    """One call of one tool. A refusal is an answer: the agent reads why (R19)."""
    return await door.use(services(request), who, body.step, body.call, body.tool, body.arguments)
