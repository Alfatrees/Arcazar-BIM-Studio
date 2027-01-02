"""History routes (D5): state, commands, undo, redo, history and options (R4, R5)."""

import json
from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from api import approvals, library, register, rule_sheets
from api.core import CoreError
from api.errors import ApiError, NotFound, identity
from api.history.changes import make_change, make_option
from api.history.store import append, saved_and_after
from api.routes import Signed, services
from api.rows import one, option_row
from api.storage import Damaged, Missing

router = APIRouter()


CLIENT = r"^[0-9a-f]{32}$"


class Base(BaseModel):
    """The state a command was made on: the epoch and sequence its sender last saw (B0.14)."""

    model_config = ConfigDict(extra="forbid")
    epoch: int = Field(ge=1)
    sequence: int = Field(ge=0)


class CommandBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    command: dict[str, Any]
    option: str | None = None
    # The browser's id of this change, so it is stored once only (B0.5 review, finding 2).
    client: str | None = Field(None, pattern=CLIENT)
    # The state the command was made on; the head the server reads when none (B0.14 R29).
    base: Base | None = None


class StepBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    option: str | None = None
    client: str | None = Field(None, pattern=CLIENT)
    # The command entry this undo or redo means, by sequence or by its client id; applied only
    # if it is the entry the core would act on now (B0.5 review, findings 3 and 10).
    target: int | None = Field(None, ge=1)
    target_client: str | None = Field(None, pattern=CLIENT)


class NewOption(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=200)
    from_option: str | None = None


def _option(value: str | None) -> str | None:
    return None if value is None else identity(value, "option")


async def change(
    request: Request,
    account: Any,
    project: str,
    option: str | None,
    op: str,
    command: Any = None,
    **named: Any,
) -> dict[str, Any]:
    return await make_change(
        services(request),
        account.account,
        account.user,
        identity(project),
        _option(option),
        op,
        command,
        **named,
    )


@router.post("/projects/{project}/commands")
async def command(
    request: Request, account: Signed, project: str, body: CommandBody
) -> dict[str, Any]:
    """Validates one command through the core, appends it, and returns its sequence."""
    return await change(
        request,
        account,
        project,
        body.option,
        "apply",
        body.command,
        client=body.client,
        base=None if body.base is None else body.base.model_dump(),
    )


class UpgradeBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # The id of a person's `library.upgrade` approval naming the current preview (B0.14 R32);
    # a field of the body never approves it.
    approval: str | None = None
    option: str | None = None


@router.post("/projects/{project}/library/upgrade")
async def library_upgrade(
    request: Request, account: Signed, project: str, body: UpgradeBody
) -> dict[str, Any]:
    """The approved upgrade of the project's library versions (B0.14, `server.library`; R32,
    R33, R38): the approval is checked against the current preview, the core command
    `project.upgrade_catalogue` is recorded in the option's history, the pin moves to the
    previewed versions and the approval is used, all in one transaction. Served here, beside
    the history it writes, so `server.library` needs nothing of the history store."""
    project = identity(project)
    svc = services(request)
    async with svc.models.lock(account.account, project):
        async with svc.db.tx(account.account, project) as c:
            row = await option_row(c, project, _option(body.option), lock=True)
            option = row["option_id"]
            command, seen = await library.approved_upgrade(
                c, svc.storage, svc.settings, project, option, body.approval
            )
            answer, model = await append(
                c,
                svc.storage,
                svc.models,
                account.account,
                project,
                option,
                account.user,
                "apply",
                command,
                approved_upgrade=True,
            )
            await library.move_pin(c, project, seen["to"])
            assert body.approval is not None  # `approved_upgrade` refuses none
            await approvals.use(c, project, option, approvals.UPGRADE, body.approval)
            await register.write(c, svc.settings, account.account, option, answer, model)
        svc.models.put((account.account, project, option), model, answer["sequence"])
    answer.pop("rows")
    answer.pop("removed")
    return {**answer, "pin": seen["to"]}


class AttachBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # A version of a sheet in the account's library (B0.6 module F).
    sheet: str
    version: int = Field(ge=1, le=1_000_000)
    # Move the attached sheet to this version (`rules.update`) rather than attach it.
    update: bool = False
    # The authority, for a sheet that serves every development authority of a state.
    authority: str | None = Field(None, min_length=1, max_length=200)
    option: str | None = None
    client: str | None = Field(None, pattern=CLIENT)
    base: Base | None = None


@router.post("/projects/{project}/rule-sheet")
async def attach_rule_sheet(
    request: Request, account: Signed, project: str, body: AttachBody
) -> dict[str, Any]:
    """Attaches a copy of a library sheet's version to the option (`rules.attach`), or moves
    the attached sheet to it (`rules.update`), as a command in its history (B0.6 module F, R9).
    The project is checked first, so another account's project answers "not found" whatever
    the sheet; then the version is read from the library, and the core applies the command."""
    project = identity(project)
    if body.update and body.authority is not None:
        # An update keeps the authority named at attach (review of module F, finding 5).
        raise ApiError(
            422,
            "invalid_request",
            "An authority is named when a sheet is attached, not when it is updated",
        )
    try:
        sheet = identity(body.sheet, "rule sheet")
    except ApiError:
        raise rule_sheets.not_found() from None
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        command = await rule_sheets.attach_command(
            c, svc.settings, sheet, body.version, body.update, body.authority
        )
    return await change(
        request,
        account,
        project,
        body.option,
        "apply",
        command,
        client=body.client,
        base=None if body.base is None else body.base.model_dump(),
    )


@router.post("/projects/{project}/undo")
async def undo(request: Request, account: Signed, project: str, body: StepBody) -> dict[str, Any]:
    return await change(
        request,
        account,
        project,
        body.option,
        "undo",
        client=body.client,
        target=body.target,
        target_client=body.target_client,
    )


@router.post("/projects/{project}/redo")
async def redo(request: Request, account: Signed, project: str, body: StepBody) -> dict[str, Any]:
    return await change(
        request,
        account,
        project,
        body.option,
        "redo",
        client=body.client,
        target=body.target,
        target_client=body.target_client,
    )


DOES_NOT_OPEN = (
    "The design of this project could not be opened, because something in it is damaged."
    " Its issues say what is wrong and what can be done."
)


@router.get("/projects/{project}/state")
async def state(
    request: Request,
    account: Signed,
    project: str,
    option: str | None = None,
    text: bool = False,
) -> dict[str, Any]:
    """The latest saved state and the entries after it, for the current option or the one
    asked for, with the state hash the core computes from them.

    With `text` they come as one text, `model`, which a page hands to its core as it is. A page
    that reads numbers would write 4.0 as 4, and its core would give another hash (B1.22 R31). A
    project that stands on an earlier catalogue than the one in the page's core brings its own."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        try:
            saved, saved_state, entries = await saved_and_after(
                c, svc.storage, row["option_id"], row["last_sequence"]
            )
            model = await library.open_pinned(
                c, svc.storage, project, row["option_id"], saved_state, entries
            )
            earlier = await library.earlier_bundle(c, svc.storage, project) if text else {}
        except (CoreError, Damaged, Missing) as error:
            # Said as what it is: the page would otherwise wait for a server that is not down,
            # and never show the project's issues (B0.9 R34).
            raise ApiError(409, "does_not_open", DOES_NOT_OPEN) from error
    held = {"saved_state": saved_state, "entries": entries}
    return {
        "option": row["option_id"],
        "sequence": row["last_sequence"],
        "saved_sequence": saved,
        **({"model": json.dumps({**held, **earlier}, ensure_ascii=False)} if text else held),
        "state_hash": await model.state_hash(),
    }


@router.get("/projects/{project}/history")
async def history(
    request: Request,
    account: Signed,
    project: str,
    after: int = Query(0, ge=0),
    limit: int = Query(1000, ge=1, le=1000),
    option: str | None = None,
) -> dict[str, Any]:
    """Entries after a given sequence, at most `limit`, and the client ids stored with them."""
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        rows = await c.fetch(
            "SELECT sequence, entry, client_id FROM app.commands WHERE option_id = $1::uuid"
            " AND sequence > $2 ORDER BY sequence LIMIT $3",
            row["option_id"],
            after,
            limit,
        )
    return {
        "option": row["option_id"],
        "entries": [json.loads(r["entry"]) for r in rows],
        "clients": [
            {"sequence": r["sequence"], "client": r["client_id"]}
            for r in rows
            if r["client_id"] is not None
        ],
    }


def _shown(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["option_id"],
        "name": row["name"],
        "parent": row["parent_option"],
        "branched_at": row["branched_at"],
        "sequence": row["last_sequence"],
    }


@router.get("/projects/{project}/options")
async def options(request: Request, account: Signed, project: str) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        if not await c.fetchval(
            "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid", project
        ):
            raise NotFound()
        rows = await c.fetch(
            "SELECT option_id, name, parent_option, branched_at, last_sequence"
            " FROM app.options WHERE project_id = $1::uuid ORDER BY created_at, option_id",
            project,
        )
    return {"options": [_shown(r) for r in rows]}


@router.post("/projects/{project}/options", status_code=201)
async def branch(
    request: Request, account: Signed, project: str, body: NewOption
) -> dict[str, Any]:
    """A new option from the present state of the current option, or of `from_option`."""
    created = await make_option(
        services(request),
        account.account,
        identity(project),
        _option(body.from_option),
        body.name,
    )
    assert created is not None  # no state was named, so none can have moved on
    return {"option": _shown(created)}
