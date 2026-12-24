"""The routes of the self-audit (B0.9, `server.audit`): the issues, Fix and report, Keep and
Refuse, the log, the counts, the ready list, the switch and the health check. Every answer that
is no success names the module (R23)."""

import json
import logging
import re
from collections.abc import Callable, Coroutine
from typing import Annotated, Any

from fastapi import APIRouter, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, StringConstraints

from api.audit import errors, issues, repair, runs
from api.audit.look import Look
from api.audit.ready import ready as ready_list
from api.audit.registry import OUR_REPAIR, PANEL, Finding
from api.db import Conn
from api.errors import ApiError
from api.history.repair import option_from
from api.history.store import option_row
from api.routes import Signed
from api.web import services

log = logging.getLogger("api.audit")
IDENTITY = re.compile(r"^[0-9a-f]{32}$")
MESSAGES = 20


class AuditRoute(APIRoute):
    """Whatever goes wrong in a route of this module is answered in its name."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handle = super().get_route_handler()

        async def named(request: Request) -> Response:
            try:
                return await handle(request)
            except errors.AuditError:
                raise
            except RequestValidationError as error:
                places = ", ".join(
                    ".".join(str(p) for p in e.get("loc", ()) if p != "body") or "body"
                    for e in error.errors()
                )
                raise errors.AuditError(
                    422, "invalid_request", f"The request is not valid at: {places}."
                ) from None
            except ApiError as error:
                found = errors.AuditError(error.status, "failed", error.message, error.details)
                found.code = error.code
                raise found from None
            except Exception as error:
                log.error("the audit's route failed type=%s", type(error).__name__)
                raise errors.AuditError(
                    503, "unavailable", "The self-audit is unavailable. Your work is not affected."
                ) from None

        return named


router = APIRouter(route_class=AuditRoute)


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Dismiss(Body):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Fault(Body):
    module: Annotated[str, StringConstraints(pattern=r"^web\.[a-z0-9_]{1,40}$")]
    code: Annotated[str, StringConstraints(pattern=r"^[a-z0-9_.]{1,100}$")]


class Switch(Body):
    on: bool


def _id(value: str, what: str) -> str:
    if not IDENTITY.match(value):
        raise errors.not_found(what)
    return value


async def _visible(c: Conn, project: str) -> None:
    if not await c.fetchval(
        "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid", project
    ):
        raise errors.not_found()


async def _on(request: Request, c: Conn, account: str) -> None:
    if await runs.is_off(c, services(request).settings, account):
        raise errors.switched_off()


@router.get("/projects/{project}/issues")
async def listed(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The issues, newest first, with what was said last and how the audit stands."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        rows = await c.fetch("SELECT * FROM app.issues ORDER BY number DESC")
        said = await c.fetch(
            "SELECT m.message_row, m.issue_id, i.number, i.severity, m.state, m.words,"
            " m.created_at FROM app.issue_messages m JOIN app.issues i USING"
            " (account_id, project_id, issue_id) ORDER BY m.message_row DESC LIMIT $1",
            MESSAGES,
        )
        audit = await c.fetchrow(
            "SELECT state, reason, began_at, finished_at FROM app.audit_runs"
            " ORDER BY began_at DESC LIMIT 1"
        )
        off = await runs.is_off(c, svc.settings, account.account)
        figures = await issues.counts(c)
        in_use = await c.fetchval(
            "SELECT current_option FROM app.projects WHERE project_id = $1::uuid", project
        )
        # The agent runs that the last audit that ended has looked at, or found looked at.
        seen = await c.fetchval(
            "SELECT seen FROM app.audit_runs WHERE state = 'done' ORDER BY began_at DESC LIMIT 1"
        )
    return {
        "format": issues.FORMAT,
        "audit": {
            "on": not off,
            "by_operator": runs.off_for_all(svc.settings, account.account),
            "seen": [] if seen is None else json.loads(seen),
            "last": None
            if audit is None
            else {
                "state": audit["state"],
                "reason": audit["reason"],
                "began_at": audit["began_at"].isoformat(),
                "finished_at": None
                if audit["finished_at"] is None
                else audit["finished_at"].isoformat(),
            },
        },
        "open": figures["open"],
        "option": in_use,
        "issues": [issues.shown(r) for r in rows],
        "messages": [
            {
                "row": m["message_row"],
                "issue": m["issue_id"],
                "number": m["number"],
                "severity": m["severity"],
                "state": m["state"],
                "words": m["words"],
                "at": m["created_at"].isoformat(),
            }
            for m in said
        ],
    }


@router.get("/projects/{project}/issues/counts")
async def counted(request: Request, account: Signed, project: str) -> dict[str, Any]:
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        return {"counts": await issues.counts(c)}


@router.get("/projects/{project}/issues/{issue}")
async def one(request: Request, account: Signed, project: str, issue: str) -> dict[str, Any]:
    """One issue with its messages and its repairs."""
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await repair.issue_row(c, project, _id(issue, "issue"))
        said = await c.fetch(
            "SELECT message_row, state, words, created_at FROM app.issue_messages"
            " WHERE issue_id = $1::uuid ORDER BY message_row",
            issue,
        )
        repairs = await c.fetch(
            "SELECT * FROM app.repairs WHERE issue_id = $1::uuid ORDER BY created_at DESC", issue
        )
    return {
        "issue": issues.shown(row),
        "messages": [
            {
                "row": m["message_row"],
                "state": m["state"],
                "words": m["words"],
                "at": m["created_at"].isoformat(),
            }
            for m in said
        ],
        "repairs": [repair.shown(r) for r in repairs],
    }


@router.post("/projects/{project}/issues/{issue}/fix", status_code=202)
async def fix(request: Request, account: Signed, project: str, issue: str) -> dict[str, Any]:
    """Fix and report: works out a repair in the background. Nothing is changed by it."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        await _on(request, c, account.account)
        row, new = await repair.start(
            c, account.account, account.user, project, _id(issue, "issue")
        )
    if new:
        await svc.waker.wake()
    return {"repair": repair.shown(row)}


@router.post("/projects/{project}/issues/{issue}/dismiss")
async def dismiss(
    request: Request, account: Signed, project: str, issue: str, body: Dismiss
) -> dict[str, Any]:
    """The person says that it is no fault. It stays so while the evidence is the same."""
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await repair.issue_row(c, project, _id(issue, "issue"), lock=True)
        if row["state"] in ("fixing", "proposed", "fixed", "dismissed"):
            raise errors.not_waiting(f"This issue is {row['state']}. It cannot be dismissed now.")
        await issues.move(
            c, row, "dismissed", f"Dismissed: {body.reason}", dismissed_because=body.reason
        )
        return {"issue": issues.shown(await repair.issue_row(c, project, issue))}


@router.post("/projects/{project}/issues/{issue}/reopen")
async def reopen(request: Request, account: Signed, project: str, issue: str) -> dict[str, Any]:
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await repair.issue_row(c, project, _id(issue, "issue"), lock=True)
        if row["state"] != "dismissed":
            raise errors.not_waiting("Only a dismissed issue can be opened again.")
        await issues.move(c, row, "open", "Opened again")
        return {"issue": issues.shown(await repair.issue_row(c, project, issue))}


@router.post("/projects/{project}/issues/{issue}/open-earlier", status_code=201)
async def open_earlier(
    request: Request, account: Signed, project: str, issue: str
) -> dict[str, Any]:
    """The design as it was before the fault, as a new option. The old one stays as it is."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await repair.issue_row(c, project, _id(issue, "issue"))
        proof = json.loads(row["evidence"])
        if row["option_id"] is None or proof.get("earlier") is None:
            raise errors.not_waiting("This issue has no earlier design to open.")
        option = await option_row(c, project, row["option_id"], lock=False)
    at = int(proof["earlier"])
    made = await option_from(
        svc,
        account.account,
        project,
        str(option["option_id"]),
        at,
        f"{option['name'] or 'Option'}, before change {at + 1}",
    )
    return {"option": {"id": made["option_id"], "name": made["name"]}}


@router.get("/projects/{project}/repairs")
async def repairs(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The repair log, newest first."""
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        rows = await c.fetch("SELECT * FROM app.repairs ORDER BY created_at DESC, repair_id")
    return {"format": issues.FORMAT, "repairs": [repair.shown(r) for r in rows]}


@router.post("/projects/{project}/repairs/{number}/keep")
async def keep(request: Request, account: Signed, project: str, number: str) -> dict[str, Any]:
    """A person keeps a proposed repair: it is carried out, once."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
    row = await repair.keep(svc, account.account, account.user, project, _id(number, "repair"))
    return {"repair": repair.shown(row)}


@router.post("/projects/{project}/repairs/{number}/refuse")
async def refuse(request: Request, account: Signed, project: str, number: str) -> dict[str, Any]:
    project = _id(project, "project")
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await repair.refuse(c, account.user, project, _id(number, "repair"))
    return {"repair": repair.shown(row)}


@router.post("/projects/{project}/audits", status_code=202)
async def audit(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """An audit of the whole project, now."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        await _on(request, c, account.account)
        queued = await runs.ask(c, account.account, project, "request")
    await svc.waker.wake()
    return {"queued": queued}


@router.post("/projects/{project}/faults", status_code=201)
async def fault(request: Request, account: Signed, project: str, body: Fault) -> dict[str, Any]:
    """Report on a panel that stopped working: one issue for each panel."""
    project = _id(project, "project")
    f = Finding(
        "panel",
        "A panel that works",
        f"The panel stopped working: {body.code}",
        name=body.module,
        needs=OUR_REPAIR,
    )
    check = PANEL
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        issue = await issues.reported(c, account.account, project, check, body.module, f)
    return {"issue": issues.shown(issue)}


@router.get("/projects/{project}/ready")
async def ready(
    request: Request, account: Signed, project: str, option: str | None = None
) -> dict[str, Any]:
    """Ready to submit: what is missing, broken and not checked. Advice, and nothing more."""
    project = _id(project, "project")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        row = await option_row(c, project, option and _id(option, "option"), lock=False)
        look = Look(
            c,
            svc.storage,
            svc.settings,
            account.account,
            project,
            str(row["option_id"]),
            last=int(row["last_sequence"]),
        )
        return await ready_list(look, str(row["name"]))


@router.get("/audit/switch")
async def switch(request: Request, account: Signed) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        off = await runs.is_off(c, svc.settings, account.account)
    return {"on": not off, "by_operator": runs.off_for_all(svc.settings, account.account)}


@router.put("/audit/switch")
async def set_switch(request: Request, account: Signed, body: Switch) -> dict[str, Any]:
    """The self-audit on or off for the person's account. The operator's switch stays."""
    svc = services(request)
    async with svc.db.tx(account.account) as c:
        await c.execute(
            "INSERT INTO app.audit_switch (account_id, is_off) VALUES ($1::uuid, $2)"
            " ON CONFLICT (account_id) DO UPDATE SET is_off = excluded.is_off, changed_at = now()",
            account.account,
            not body.on,
        )
        off = await runs.is_off(c, svc.settings, account.account)
    return {"on": not off, "by_operator": runs.off_for_all(svc.settings, account.account)}


@router.get("/audit/health")
async def health(request: Request, account: Signed) -> JSONResponse:
    """Whether the self-audit can work: its tables, and the checks it holds."""
    from api.audit.registry import every

    svc = services(request)
    async with svc.db.tx(account.account) as c:
        await c.fetchval("SELECT count(*) FROM app.audit_runs")
        off = await runs.is_off(c, svc.settings, account.account)
    return JSONResponse(
        {
            "status": "ok",
            "module": errors.MODULE,
            "on": not off,
            "checks": [check.id for check in every()],
        }
    )
