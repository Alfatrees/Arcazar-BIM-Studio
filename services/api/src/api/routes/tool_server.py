"""The routes of outside assistants (B0.7, `agents.tool_server`; R22): a person makes a
connection, and the address the assistant calls. A connection is ended by stopping its run."""

from typing import Any

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from starlette.types import Receive, Scope, Send

from api import agents
from api.agents import connections
from api.errors import NotFound, identity
from api.routes import Signed, services
from api.routes.agent_common import on
from api.routes.agent_runs import whole
from api.rows import one
from api.services import MCP_PATH, PREFIX

router = APIRouter()


class ConnectionBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # What the person calls the assistant.
    label: str = Field(min_length=1, max_length=60, pattern=r"\S")


@router.post("/projects/{project}/agent-connections", status_code=201)
async def connect(
    request: Request, account: Signed, project: str, body: ConnectionBody
) -> dict[str, Any]:
    """Makes a connection for one project. The token is in this answer and nowhere else."""
    on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
    run, token = await connections.make(
        svc, account.account, project, account.user, body.label.strip()
    )
    async with svc.db.tx(account.account, project) as c:
        shown = await whole(c, request, project, run)
    return {"token": token, "path": MCP_PATH, "days": connections.DAYS, "run": shown}


class _Handed(Response):
    """The answer the tool server writes itself."""

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        await scope["app"].state.tool_server(scope, receive, send)


@router.post(MCP_PATH.removeprefix(PREFIX))
async def mcp(request: Request) -> Response:
    """The address of outside assistants. Only a connection's token opens it."""
    who = request.state.agent
    if who is None or not who.outside:
        raise NotFound("address")
    if agents.is_off(services(request).settings, who.account):
        raise connections.off()
    async with services(request).db.tx(who.account, who.project) as c:
        await agents.refuse_off(c)
    return _Handed()
