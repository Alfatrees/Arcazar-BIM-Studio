"""The approval route (B0.13 module B, `server.approvals`; R16): a signed-in person records an
approval of an action on one option of a project."""

from typing import Any, Literal, Self

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

from api import approvals
from api.errors import identity
from api.history.store import option_row
from api.routes import Signed
from api.web import services

router = APIRouter()


class Approval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    action: Literal["register.rebuild", "library.upgrade"]
    # The option; the project's current one when not given.
    option: str | None = None
    # What is approved: an upgrade names the fingerprint of the preview it approves (B0.14,
    # R38); a rebuild names nothing.
    object: str | None = Field(None, pattern=r"^[0-9a-f]{64}$")

    @model_validator(mode="after")
    def _object_for_upgrade_only(self) -> Self:
        if (self.action == "library.upgrade") != (self.object is not None):
            raise ValueError("an upgrade's approval names its preview; a rebuild's names nothing")
        return self


@router.post("/projects/{project}/approvals", status_code=201)
async def approve(
    request: Request, account: Signed, project: str, body: Approval
) -> dict[str, Any]:
    """Records the approval by the signed-in person and returns its id."""
    project = identity(project)
    option = None if body.option is None else identity(body.option, "option")
    async with services(request).db.tx(account.account, project) as c:
        row = await option_row(c, project, option, lock=False)
        approval = await approvals.record(
            c,
            account.account,
            project,
            row["option_id"],
            account.user,
            body.action,
            row["last_sequence"],
            body.object,
        )
    return {"approval": {"id": approval}}
