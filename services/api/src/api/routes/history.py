"""History routes (D5): state, commands, undo, redo, history and options (R4, R5)."""

import json
import uuid
from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from api import approvals, library, projects, register, rule_sheets
from api.core import CoreError
from api.errors import ApiError, Invalid, NotFound, identity
from api.history.store import (
    append,
    open_model,
    option_row,
    saved_and_after,
    store_state,
)
from api.routes import Signed
from api.web import services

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
    project = identity(project)
    svc = services(request)
    # One session and one lock per open project (B0.14 R20): held from reading the head to
    # putting the session back after commit.
    async with svc.models.lock(account.account, project):
        async with svc.db.tx(account.account, project) as c:
            answer, model = await append(
                c,
                svc.storage,
                svc.models,
                account.account,
                project,
                _option(option),
                account.user,
                op,
                command,
                **named,
            )
            # The rows of the change, in the same transaction (D-093 item 2, module C3).
            await register.write(c, svc.settings, account.account, answer["option"], answer, model)
        svc.models.put((account.account, project, answer["option"]), model, answer["sequence"])
    answer.pop("rows")
    answer.pop("removed")
    return answer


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
        await projects.one(c, project)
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


@router.get("/projects/{project}/state")
async def state(
    request: Request, account: Signed, project: str, option: str | None = None
) -> dict[str, Any]:
    """The latest saved state and the entries after it, for the current option or the one
    asked for, with the state hash the core computes from them."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        saved, saved_state, entries = await saved_and_after(
            c, svc.storage, row["option_id"], row["last_sequence"]
        )
        model = await library.open_pinned(
            c, svc.storage, project, row["option_id"], saved_state, entries
        )
    return {
        "option": row["option_id"],
        "sequence": row["last_sequence"],
        "saved_sequence": saved,
        "saved_state": saved_state,
        "entries": entries,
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
    project = identity(project)
    svc = services(request)
    new = uuid.uuid4().hex
    async with svc.models.lock(account.account, project), svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(body.from_option), lock=True)
        key = (account.account, project, row["option_id"])
        model = svc.models.get(key, row["last_sequence"])
        if model is None:
            model, _ = await open_model(
                c, svc.storage, account.account, project, row["option_id"], row["last_sequence"]
            )
        try:
            made = await model.branch(new, body.name)
        except CoreError as error:
            raise Invalid(error.code, error.message) from None
        record = made["option"]
        await c.execute(
            "INSERT INTO app.options (account_id, project_id, option_id, name, parent_option,"
            " branched_at) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6)",
            account.account,
            project,
            new,
            record["name"],
            row["option_id"],
            record["branched_at"],
        )
        opened = await library.open_pinned(c, svc.storage, project, new, made["saved_state"])
        await store_state(
            c, svc.storage, account.account, project, new, 0, opened, made["saved_state"]
        )
        await register.write_all(c, svc.settings, account.account, new, opened)
        created = await option_row(c, project, new, lock=False)
    return {"option": _shown(created)}
