"""The engine-version handshake (B0.14 R18, `server.app`): the first message of a project's
link. The page names its engine; the server answers with its own when the core accepts the
page's, and otherwise with `core.api.engine_mismatch`, so the page sends no command."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api import core
from api.errors import ApiError, NotFound, identity
from api.routes import Signed
from api.web import services

router = APIRouter()


class Handshake(BaseModel):
    model_config = ConfigDict(extra="forbid")
    engine: str = Field(min_length=1, max_length=40)


@router.post("/projects/{project}/handshake")
async def handshake(
    request: Request, account: Signed, project: str, body: Handshake
) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        if not await c.fetchval(
            "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid", project
        ):
            raise NotFound()
    try:
        return await core.accepts(body.engine)
    except core.CoreError as error:
        if error.module == "core.api.engine_mismatch":
            raise ApiError(409, error.module, error.message) from None
        raise ApiError(422, error.module or error.code, error.message) from None
