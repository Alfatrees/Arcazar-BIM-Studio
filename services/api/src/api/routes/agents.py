"""The routes of the agents of a project (B0.7, `agents.profiles`; R29): the team and the tools
a person may tick; add one, change one, switch one on or off. The workspace of each (B0.27 R9 to
R11): read it, save a version, go back to one, try a change. Every route is a person's: the HTTP
layer refuses the token of an agent and of an outside assistant before it is reached."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api import gateway
from api.agents import permissions, profiles, team, tools
from api.errors import ApiError, identity
from api.routes import Signed, services
from api.routes.agent_common import TEXT, on
from api.routes.agent_runs import whole
from api.rows import one

router = APIRouter()


class AgentBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=60)
    purpose: str = Field(min_length=1, max_length=300)
    # How it works, in words. A person who writes nothing gets the plain method.
    method: str = Field(profiles.PLAIN_METHOD, min_length=1, max_length=4000)
    tools: list[str] = Field(min_length=1, max_length=60)
    # Left out: a new agent is on, and one that is there stays as it is.
    enabled: bool | None = None
    # The version a change was written from.
    base: int | None = None


class ContentBody(BaseModel):
    """What a person writes of an agent; `profiles` checks it. A name and what it is for are
    changed only of an agent that a person added."""

    model_config = ConfigDict(extra="forbid", strict=True)
    name: str | None = None
    purpose: str | None = None
    method: str
    rules: list[str]
    tools: list[str]
    steps: int
    tokens: int | None
    # Left out: as they were (B0.29 R9).
    model: str | None = None
    thought: str | None = None
    reply_tokens: int | None = None

    def wanted(self) -> dict[str, Any]:
        """What was sent, without the choices that were left out."""
        left = {"model", "thought", "reply_tokens"} - self.model_fields_set
        return self.model_dump(exclude=left)


class SaveBody(ContentBody):
    # The version it was written from.
    base: int
    enabled: bool


class BackBody(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    base: int
    version: int


class TryBody(ContentBody):
    base: int
    request: str = Field(min_length=1, max_length=20_000, pattern=TEXT)


def _shown(a: profiles.Agent) -> dict[str, Any]:
    return {
        "id": a.id,
        "version": a.version,
        "role": a.role,
        "name": a.name,
        "purpose": a.purpose,
        "method": a.method,
        "tools": [t.name for t in a.offered()],
        "steps": a.steps,
        "built_in": a.built_in,
        "enabled": a.enabled,
        "made_by": a.made_by,
        "rules": a.rules,
        "tokens": a.tokens,
        "model": a.model,
        "thought": a.thought,
        "reply_tokens": a.reply_tokens,
        "number": a.number,
    }


@router.get("/projects/{project}/agents")
async def listed(
    request: Request, account: Signed, project: str, table: bool = False
) -> dict[str, Any]:
    """The team, the tools an agent may be given, and the agent files left out as faulty. With
    `table`, also every agent and every tool: has it, may be given it, or never, and why."""
    on(request, account)
    project = identity(project)
    settings = services(request).settings
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        found = await profiles.team(c, settings, project)
    return {
        "agents": [_shown(a) for a in found.values()],
        "tools": [
            {"name": t.name, "description": t.description, "writes": t.writes}
            for t in tools.choices()
        ],
        "faults": profiles.built_in(settings)[1],
        **({"table": permissions.table(found)} if table else {}),
    }


async def _write(
    request: Request, account: Signed, project: str, body: AgentBody, agent: str | None
) -> dict[str, Any]:
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        made = await profiles.write(
            c,
            svc.settings,
            account.account,
            project,
            account.user,
            body.model_dump(),
            agent,
            body.enabled,
            base=body.base,
        )
    return {"agent": _shown(made)}


@router.post("/projects/{project}/agents", status_code=201)
async def add(request: Request, account: Signed, project: str, body: AgentBody) -> dict[str, Any]:
    return await _write(request, account, project, body, None)


@router.put("/projects/{project}/agents/{agent}")
async def change(
    request: Request, account: Signed, project: str, agent: str, body: AgentBody
) -> dict[str, Any]:
    """A new version of the agent. A task that is running goes on with the version it has."""
    return await _write(request, account, project, body, agent)


# The workspace ---------------------------------------------------------------------------

_SPACE = "/projects/{project}/agents/{agent}/workspace"


def _written(a: profiles.Agent) -> dict[str, Any]:
    """An agent in its workspace: its tools as a person ticks them, without the steps of its
    role."""
    return {**_shown(a), "tools": a.tools}


@router.get(_SPACE)
async def workspace(request: Request, account: Signed, project: str, agent: str) -> dict[str, Any]:
    """The agent with its rules, limits and every version."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        found = await profiles.workspace(c, svc.settings, project, agent)
    return {**found, "agent": _written(found["agent"])}


@router.put(_SPACE)
async def save(
    request: Request, account: Signed, project: str, agent: str, body: SaveBody
) -> dict[str, Any]:
    """A new version. A task that is running goes on with the version it has."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    wanted = body.wanted()
    base = wanted.pop("base")
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        made = await profiles.save(
            c, svc.settings, account.account, project, account.user, agent, base, wanted
        )
    return {"agent": _written(made)}


@router.post(_SPACE + "/back")
async def back(
    request: Request, account: Signed, project: str, agent: str, body: BackBody
) -> dict[str, Any]:
    """An earlier version again, as a new one."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        made = await profiles.back(
            c,
            svc.settings,
            account.account,
            project,
            account.user,
            agent,
            body.base,
            body.version,
        )
    return {"agent": _written(made)}


@router.post(_SPACE + "/try", status_code=202)
async def attempt(
    request: Request, account: Signed, project: str, agent: str, body: TryBody
) -> dict[str, Any]:
    """A run with the agent as it is being written (R10). It works on an option of its own, and
    nothing of it is kept or saved by itself."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    wanted = body.wanted()
    asked, base = wanted.pop("request"), wanted.pop("base")
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        tried = await profiles.draft(c, svc.settings, project, agent, base, wanted)
        try:
            await gateway.set_up(c, svc.settings, account.account)
        except gateway.GatewayError as error:
            raise ApiError(503, error.code, error.message) from None
        tasks = team.trial_tasks(tried, asked)
        await team.ready(svc, c, account.account, project, tasks, tried)
        run = await team.start(
            c, svc.settings, account.account, project, account.user, asked, tasks, tried
        )
        shown = await whole(c, request, project, run)
    await svc.waker.wake()
    return {"run": shown}
