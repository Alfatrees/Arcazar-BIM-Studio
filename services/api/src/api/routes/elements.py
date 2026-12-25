"""The elements register's routes (B0.11 module C2, `server.register`; D-093): read the rows,
edit them through one model command, the levels and questions, the health check, and the
rebuild a person approves."""

from typing import Any

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, ConfigDict, Field

from api import approvals, register
from api.errors import ApiError, Invalid, identity
from api.history.store import option_row
from api.routes import Signed
from api.routes.history import change
from api.web import services

router = APIRouter()


class Line(BaseModel):
    model_config = ConfigDict(extra="forbid")
    element: str = Field(min_length=1, max_length=64)
    property: str = Field(min_length=1, max_length=200)
    value: Any = None
    # The element's `changed_at` as the editor read it.
    changed_at: int = Field(ge=0)


class Edit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    option: str | None = None
    lines: list[Line] = Field(max_length=1000)


class Rebuild(BaseModel):
    model_config = ConfigDict(extra="forbid")
    option: str | None = None
    # The id of a person's approval record (D-079, B0.13 R16): without one the rebuild is
    # refused. A field of the body never approves it.
    approval: str | None = None


def _option(value: str | None) -> str | None:
    return None if value is None else identity(value, "option")


def _on(request: Request, account: Any) -> None:
    if register.is_off(services(request).settings, account.account):
        raise register.unavailable()


async def _model(request: Request, c: Any, project: str, row: Any) -> Any:
    """The option opened afresh for reading: never the cache, which a change in progress may
    hold, and never storing anything, so a read needs no lock (review of C2, findings 4, 8)."""
    return await register.fresh(
        c, services(request).storage, project, row["option_id"], row["last_sequence"]
    )


@router.get("/projects/{project}/elements")
async def elements(
    request: Request,
    account: Signed,
    project: str,
    option: str | None = None,
    kind: str | None = Query(None, max_length=64),
    needs_input: bool = False,
) -> dict[str, Any]:
    """The stored rows, of one kind or with a question open; with the register's problem
    while it is out of date (D-093 item 9)."""
    _on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        try:
            stored = await register.stored_rows(c, project, row["option_id"])
            mark = await register.state(c, svc.settings, account.account, row["option_id"])
        except Exception as error:
            raise register.failed("read", row["option_id"], error) from None
    rows = [
        r
        for r in stored
        if (kind is None or r["kind"] == kind) and (not needs_input or r["missing"])
    ]
    answer: dict[str, Any] = {"option": row["option_id"], "rows": rows}
    if mark["state"] == "stale":
        answer["problem"] = {"code": register.STALE, "message": register.STALE_MESSAGE}
    return answer


@router.patch("/projects/{project}/elements")
async def edit(request: Request, account: Signed, project: str, body: Edit) -> dict[str, Any]:
    """The lines as one `object.set_properties` command. A refusal is the core's, with the
    current value of every line (D-093 item 6)."""
    _on(request, account)
    command = {
        "name": "object.set_properties",
        "version": 1,
        "args": {
            "lines": [
                {
                    "element": line.element,
                    "property": line.property,
                    "value": line.value,
                    "seen_at": line.changed_at,
                }
                for line in body.lines
            ]
        },
    }
    try:
        return await change(request, account, project, body.option, "apply", command)
    except Invalid as refused:
        if refused.module is None:
            raise
        current = await _current(request, account, identity(project), body)
        raise ApiError(
            409 if refused.module == "core.model.stale_value" else 422,
            refused.module,
            refused.message,
            {"current": current},
        ) from None


async def _current(request: Request, account: Any, project: str, body: Edit) -> list[Any]:
    """Each line's element and property as they stand now."""
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(body.option), lock=False)
        model = await _model(request, c, project, row)
    rows = {r["element"]: r for r in await model.elements()}
    out = []
    for line in body.lines:
        r = rows.get(line.element)
        value = None if r is None else r["properties"].get(line.property, {}).get("value")
        changed = None if r is None else r["changed_at"]
        out.append(
            {
                "element": line.element,
                "property": line.property,
                "value": value,
                "changed_at": changed,
            }
        )
    return out


@router.get("/projects/{project}/elements/readiness")
async def readiness(
    request: Request,
    account: Signed,
    project: str,
    option: str | None = None,
    element: str | None = Query(None, max_length=64),
) -> dict[str, Any]:
    """Levels and questions, from the core itself, so they are right even while the table is
    out of date."""
    _on(request, account)
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        model = await _model(request, c, project, row)
    return {"option": row["option_id"], "readiness": await model.readiness(element)}


@router.get("/projects/{project}/elements/health")
async def health(
    request: Request, account: Signed, project: str, option: str | None = None, check: bool = False
) -> dict[str, Any]:
    """`ok`, `stale` or `off`; with `check`, the drift from a fresh open (D-093 item 4)."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(option), lock=False)
        try:
            answer: dict[str, Any] = await register.state(
                c, svc.settings, account.account, row["option_id"]
            )
            if check and answer["state"] != "off":
                answer["drift"] = await register.drift(
                    c, svc.storage, project, row["option_id"], row["last_sequence"]
                )
        except Exception as error:
            raise register.failed("health check", row["option_id"], error) from None
    return answer


@router.post("/projects/{project}/elements/rebuild")
async def rebuild(request: Request, account: Signed, project: str, body: Rebuild) -> dict[str, Any]:
    """Rebuilds the option's table from its history, on a person's approval (D-079): a record
    of `server.approvals` of the same project, option and action, given for the option as it
    still is (B0.26) and not yet used, which is marked used in this transaction (B0.13 R16, R17). Every signed caller is a person until B0.7 brings
    agents' tokens; B0.7 takes the requester's kind from the token (D-093 item 3)."""
    _on(request, account)
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, _option(body.option), lock=True)
        who = register.Requester("person", approved=body.approval is not None)
        register.approve_rebuild(who)
        await approvals.use(
            c,
            project,
            row["option_id"],
            approvals.REBUILD,
            str(body.approval),
            row["last_sequence"],
        )
        try:
            n = await register.rebuild(
                c, svc.storage, who, project, row["option_id"], row["last_sequence"]
            )
        except Exception as error:
            raise register.failed("rebuild", row["option_id"], error) from None
    return {"option": row["option_id"], "rows": n}
