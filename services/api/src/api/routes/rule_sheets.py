"""The rule sheet library's routes (B0.6 module F, `server.library`): the account's sheets, a
sheet stored as its next version, and one version read back. Attaching a version to a project
is `POST /projects/{project}/rule-sheet`, served beside the history it writes."""

from typing import Any

from fastapi import APIRouter, Path, Request, Response
from pydantic import BaseModel, ConfigDict

from api import governing, questions, rule_sheets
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


@router.get("/bye-law-questions")
async def open_questions(account: Signed) -> dict[str, Any]:
    """The open questions of the bye-law with their readings (B0.27 R12), and the orders held in
    English. A person's answers are in their project's history."""
    listed = [{k: o[k] for k in questions.SAID} for o in questions.orders()]
    return {"questions": questions.questions()["questions"], "orders": listed}


@router.get("/bye-law-orders/{order}")
async def order(account: Signed, order: str = Path(max_length=100)) -> dict[str, Any]:
    """An order with its English text, and who translated it (B0.27 R15)."""
    return questions.order(order)


@router.get("/bye-law-orders/{order}/pages/{page}")
async def order_page(
    account: Signed, order: str = Path(max_length=100), page: int = Path(ge=0, le=1000)
) -> Response:
    """One page of the order's original, as a picture."""
    return Response(
        questions.page(order, page),
        media_type="image/png",
        headers={"X-Content-Type-Options": "nosniff"},
    )
