"""The catalogue library's routes (B0.11 module C4, `server.library`; D-095): read and save the
account's office layer and a project's layer."""

from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api import library, projects
from api.errors import identity
from api.routes import Signed
from api.web import services

router = APIRouter()


class LayerFile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    file: str = Field(min_length=1, max_length=200)
    # A layer file is small: a few kilobytes of changes over the standard.
    text: str = Field(min_length=1, max_length=200_000)


@router.get("/library/office")
async def office(request: Request, account: Signed) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        found = await library.layers(c, svc.settings, None)
    answer: dict[str, Any] = {"layer": found["office"]}
    if "problem" in found:
        answer["problem"] = found["problem"]
    return answer


@router.put("/library/office")
async def save_office(request: Request, account: Signed, body: LayerFile) -> dict[str, Any]:
    svc = services(request)
    if svc.settings.library_off:
        raise library.unavailable()
    async with svc.db.tx(account.account) as c:
        version = await library.save(c, account.account, account.user, None, body.file, body.text)
    return {"version": version}


@router.get("/projects/{project}/library")
async def project_layers(request: Request, account: Signed, project: str) -> dict[str, Any]:
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await projects.one(c, project)
        return await library.layers(c, svc.settings, project)


@router.put("/projects/{project}/library")
async def save_project(
    request: Request, account: Signed, project: str, body: LayerFile
) -> dict[str, Any]:
    project = identity(project)
    svc = services(request)
    if svc.settings.library_off:
        raise library.unavailable()
    async with svc.db.tx(account.account, project) as c:
        await projects.one(c, project)
        version = await library.save(
            c, account.account, account.user, project, body.file, body.text
        )
    return {"version": version}


@router.get("/projects/{project}/library/upgrade")
async def upgrade_preview(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The preview of moving the project's layers to the newest versions: every resolved value
    that would change (old and new), the fingerprint an approval names, and the versions from
    and to (B0.14, R33). The upgrade itself is `POST` on the same address."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await projects.one(c, project)
        return await library.preview(c, svc.storage, svc.settings, project)
