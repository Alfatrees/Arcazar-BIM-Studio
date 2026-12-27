"""The research route (B0.6 module I, `server.research`): starts a `rules.research` job for a
place and building category, or for a document uploaded to the project. The job's result is
read through the job routes."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api.agents import refuse_off
from api.errors import NotFound, identity
from api.jobs.queue import enqueue
from api.routes import Signed
from api.web import services

router = APIRouter()


class ResearchAsk(BaseModel):
    """A place and a building category, or a document uploaded to the project."""

    model_config = ConfigDict(extra="forbid")
    state: str = Field(min_length=1, max_length=100)
    city: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=100)
    authority: str | None = Field(None, min_length=1, max_length=200)
    upload: str | None = Field(None, pattern=r"^[0-9a-f]{32}$")


@router.post("/projects/{project}/rules/research", status_code=202)
async def research(
    request: Request, account: Signed, project: str, body: ResearchAsk
) -> dict[str, Any]:
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await refuse_off(c)
        if body.upload is not None and not await c.fetchval(
            "SELECT count(*) FROM app.uploads WHERE upload_id = $1::uuid", body.upload
        ):
            raise NotFound("upload")
        typed = body.model_dump(exclude={"upload"}, exclude_none=True)
        job = await enqueue(
            c, account.account, project, "rules.research", {"upload": body.upload}, typed
        )
    await svc.waker.wake()
    return {"job": job}
