"""The rule sheet library's routes (B0.6 module F, `server.library`): the account's sheets, a
sheet stored as its next version, and one version read back. Attaching a version to a project
is `POST /projects/{project}/rule-sheet`, served beside the history it writes."""

from typing import Any

from fastapi import APIRouter, Path, Request
from pydantic import BaseModel, ConfigDict

from api import governing, rule_sheets
from api.errors import ApiError, identity
from api.routes import Signed
from api.web import services

router = APIRouter()


class SheetBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The sheet, whole, in rule sheet format 1; the core checks it before it is stored.
    sheet: dict[str, Any]


@router.get("/rule-sheets")
async def sheets(request: Request, account: Signed) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        return {"sheets": await rule_sheets.listing(c, svc.settings)}


@router.post("/rule-sheets")
async def store(request: Request, account: Signed, body: SheetBody) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        return await rule_sheets.store(c, svc.settings, account.account, account.user, body.sheet)


@router.get("/rule-sheets/{sheet}/versions/{version}")
async def version(
    request: Request, account: Signed, sheet: str, version: int = Path(ge=1, le=1_000_000)
) -> dict[str, Any]:
    try:
        sheet = identity(sheet, "rule sheet")
    except ApiError:
        raise rule_sheets.not_found() from None
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        return await rule_sheets.version_of(c, svc.settings, sheet, version)


@router.get("/bye-laws")
async def bye_laws(request: Request, account: Signed) -> dict[str, Any]:
    """The bye-law database (B0.20): the states held, their authorities and sheets."""
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        return await governing.library(c, svc.settings)


@router.get("/bye-laws/{sheet}")
async def bye_law(
    request: Request, account: Signed, sheet: str = Path(max_length=rule_sheets.KEY_MAX)
) -> dict[str, Any]:
    """One sheet of the database with its values in words."""
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        return await governing.library_sheet(c, svc.settings, sheet)
