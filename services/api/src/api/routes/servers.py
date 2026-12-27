"""The routes of a project's tool servers (B0.29 R11 to R13, `agents.servers`). Every route is a
person's: the HTTP layer refuses the token of an agent and of an outside assistant before it is
reached. No answer holds a sign-in."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api.agents import servers
from api.errors import identity
from api.projects import one
from api.routes import Signed
from api.routes.agent_runs import TEXT, on
from api.web import services

router = APIRouter()


class ServerBody(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    name: str = Field(min_length=1, max_length=40, pattern=TEXT)
    address: str = Field(min_length=1, max_length=500, pattern=TEXT)
    # Signs that can be seen, without a space.
    sign_in: str | None = Field(
        None, min_length=1, max_length=4000, pattern=r"^[!-~]+$", repr=False
    )
    # The person allows this server, by its name, to lead into this computer or the inner network.
    inward: bool = False


class AllowBody(BaseModel):
    """What a person allows of the tool they saw."""

    model_config = ConfigDict(extra="forbid", strict=True)
    fingerprint: str = Field(pattern=r"^[0-9a-f]{64}$")
    fields: list[str] = Field(max_length=servers.FIELDS)
    agents: list[str] = Field(max_length=100)


async def _mine(request: Request, account: Signed, project: str) -> str:
    """The project, which must be the caller's."""
    on(request, account)
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
    return project


async def _shown(request: Request, account: Signed, project: str) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        return await servers.shown(c, svc.settings, project)


@router.get("/projects/{project}/tool-servers")
async def listed(request: Request, account: Signed, project: str) -> dict[str, Any]:
    return await _shown(request, account, await _mine(request, account, project))


@router.post("/projects/{project}/tool-servers")
async def add(request: Request, account: Signed, project: str, body: ServerBody) -> dict[str, Any]:
    """Adds a server, which is asked for its tools first. All of them start switched off."""
    project = await _mine(request, account, project)
    svc = services(request)
    await servers.add(
        svc.db,
        svc.settings,
        account.account,
        account.user,
        project,
        body.name,
        body.address.strip(),
        body.sign_in,
        body.inward,
    )
    return await _shown(request, account, project)


@router.post("/projects/{project}/tool-servers/{server}/look")
async def look(request: Request, account: Signed, project: str, server: str) -> dict[str, Any]:
    """Asks the server for its tools again."""
    project = await _mine(request, account, project)
    svc = services(request)
    await servers.look(svc.db, svc.settings, account.account, project, server)
    return await _shown(request, account, project)


@router.delete("/projects/{project}/tool-servers/{server}")
async def remove(request: Request, account: Signed, project: str, server: str) -> dict[str, Any]:
    project = await _mine(request, account, project)
    await servers.remove(services(request).db, account.account, account.user, project, server)
    return await _shown(request, account, project)


@router.put("/projects/{project}/tool-servers/{server}/tools/{tool}")
async def allow(
    request: Request, account: Signed, project: str, server: str, tool: str, body: AllowBody
) -> dict[str, Any]:
    """What a person allows of one tool: its fields, and the agents that may use it."""
    project = await _mine(request, account, project)
    svc = services(request)
    await servers.allow(
        svc.db,
        svc.settings,
        account.account,
        account.user,
        project,
        server,
        tool,
        body.fingerprint,
        body.fields,
        body.agents,
    )
    return await _shown(request, account, project)
