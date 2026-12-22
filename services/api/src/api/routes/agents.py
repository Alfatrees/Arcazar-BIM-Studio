"""The routes of the agents of a project (B0.7, `agents.profiles`; R29): the team and the tools
a person may tick; add one, change one, switch one on or off."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api.agents import profiles, tools
from api.errors import identity
from api.projects import one
from api.routes import Signed
from api.routes.agent_runs import on
from api.web import services

router = APIRouter()


class AgentBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=60)
    purpose: str = Field(min_length=1, max_length=300)
    # How it works, in words. A person who writes nothing gets the plain method.
    method: str = Field(profiles.PLAIN_METHOD, min_length=1, max_length=4000)
    tools: list[str] = Field(min_length=1, max_length=60)
    enabled: bool = True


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
    }


@router.get("/projects/{project}/agents")
async def listed(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The team, the tools an agent may be given, and the agent files left out as faulty."""
    on(request, account)
    project = identity(project)
    settings = services(request).settings
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        team = await profiles.team(c, settings, project)
    return {
        "agents": [_shown(a) for a in team.values()],
        "tools": [
            {"name": t.name, "description": t.description, "writes": t.writes}
            for t in tools.choices()
        ],
        "faults": profiles.built_in(settings)[1],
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
