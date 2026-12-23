"""Export and job routes (D7, D8, R10)."""

from typing import Any

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from api.errors import NotFound, identity
from api.jobs.queue import enqueue, shown
from api.routes import Signed
from api.web import services

router = APIRouter()


class ExportBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default="", max_length=200)


@router.post("/projects/{project}/export", status_code=202)
async def export(
    request: Request, account: Signed, project: str, body: ExportBody
) -> dict[str, Any]:
    """Starts an export job: the whole project as one archive. The worker is woken after the
    job is committed, so it finds the job (D-037)."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        job = await enqueue(c, account.account, project, "export", {}, {"name": body.name})
    await svc.waker.wake()
    return {"job": job}


@router.get("/projects/{project}/jobs/{job}")
async def job_status(request: Request, account: Signed, project: str, job: str) -> dict[str, Any]:
    project, job = identity(project), identity(job, "job")
    async with services(request).db.tx(account.account, project) as c:
        row = await c.fetchrow("SELECT * FROM app.jobs WHERE job_id = $1::uuid", job)
    if row is None:
        raise NotFound("job")
    return {"job": shown(row)}


@router.get("/projects/{project}/jobs/{job}/result")
async def job_result(request: Request, account: Signed, project: str, job: str) -> Response:
    """The file a finished job made, such as an export archive."""
    project, job = identity(project), identity(job, "job")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await c.fetchrow(
            "SELECT kind, state, result_path FROM app.jobs WHERE job_id = $1::uuid", job
        )
    if row is None or row["state"] != "succeeded" or not row["result_path"]:
        raise NotFound("job result")
    # A research job's result is its JSON report (B0.6 module I); an export's, its archive.
    media, name = (
        ("application/json", "research.json")
        if row["kind"] == "rules.research"
        else ("application/zip", "project-export.zip")
    )
    return Response(
        await svc.storage.get(row["result_path"]),
        media_type=media,
        headers={"Content-Disposition": f"attachment; filename={name}"},
    )
