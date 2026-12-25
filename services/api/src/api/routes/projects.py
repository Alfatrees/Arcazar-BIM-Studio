"""Project routes (D4, R3)."""

from typing import Any, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from api import projects
from api.errors import identity
from api.routes import Signed
from api.web import services

router = APIRouter()


class NewProject(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=200)
    location_summary: str = Field(default="", max_length=500)
    # The unit lengths are shown in, checked by the core (`Units`): the project's first commands
    # store it, in the transaction that makes the project (B0.26). None stores no choice.
    units: str | None = Field(default=None, max_length=20)


class ProjectChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=1, max_length=200)
    state: Literal["active", "archived"] | None = None


class Deletion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm_name: str


@router.get("/projects")
async def list_projects(request: Request, account: Signed) -> dict[str, Any]:
    return {"projects": await projects.listed(services(request).db, account.account)}


@router.post("/projects", status_code=201)
async def create_project(request: Request, account: Signed, body: NewProject) -> dict[str, Any]:
    svc = services(request)
    project = await projects.create(
        svc.db,
        svc.storage,
        svc.settings,
        account.account,
        account.user,
        body.name,
        body.location_summary,
        svc.standard,
        body.units,
    )
    return {"project": project}


@router.get("/projects/{project}")
async def open_project(request: Request, account: Signed, project: str) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        return {"project": projects.shown(await projects.one(c, project))}


@router.patch("/projects/{project}")
async def change_project(
    request: Request, account: Signed, project: str, body: ProjectChange
) -> dict[str, Any]:
    project = identity(project)
    changed = await projects.update(
        services(request).db, account.account, project, body.name, body.state
    )
    return {"project": changed}


@router.delete("/projects/{project}")
async def delete_project(
    request: Request, account: Signed, project: str, body: Deletion
) -> dict[str, Any]:
    project = identity(project)
    svc = services(request)
    await projects.delete(
        svc.db, svc.storage, svc.models, account.account, project, body.confirm_name
    )
    return {"deleted": project}
