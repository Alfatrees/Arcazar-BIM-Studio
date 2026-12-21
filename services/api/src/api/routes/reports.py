"""The report routes (B0.8 module D2, `server.reports`): start a report of the current option,
list the project's reports, download a report's PDF or spreadsheet, and the health check.

All of them answer `server.reports.switched_off` when reports are switched off for the
account, except the health check, which names the template and builders working or not.
"""

import datetime
import logging
import re
from typing import Any

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from api import reports
from api.db import Conn
from api.errors import NotFound, identity
from api.history.store import option_row
from api.jobs.queue import enqueue
from api.routes import Signed
from api.storage import StorageError
from api.web import services

router = APIRouter()
log = logging.getLogger("api.reports")

# The month in English whatever the server's language (review of D2, minor 8).
MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)

IDENTITY = re.compile(r"^[0-9a-f]{32}$")

MEDIA = {
    "pdf": ("application/pdf", "pdf_path"),
    "xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx_path"),
}


async def _visible(c: Conn, project: str) -> None:
    """A project that is not the caller's answers "not found", as every project route does."""
    if not await c.fetchval(
        "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid", project
    ):
        raise NotFound()


def _on(request: Request, account: Signed) -> None:
    if reports.is_off(services(request).settings, account.account):
        raise reports.switched_off()


@router.post("/projects/{project}/reports", status_code=202)
async def start(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """Starts a report of the project's current option, as a job (R19). The report's identity
    is its job's."""
    _on(request, account)
    project = identity(project)
    svc = services(request)
    today = datetime.date.today()
    async with svc.db.tx(account.account, project) as c:
        row = await option_row(c, project, None, lock=False)
        job = await enqueue(
            c,
            account.account,
            project,
            "report",
            {
                "option": str(row["option_id"]),
                "author": account.name or account.email,
                "date": f"{today.day} {MONTHS[today.month - 1]} {today.year}",
            },
        )
    await svc.waker.wake()
    return {"report": {"id": job["id"], "state": "running"}}


@router.get("/projects/{project}/reports")
async def listed(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """The project's reports, newest first, each running, done, failed or out of date."""
    _on(request, account)
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await _visible(c, project)
        rows = await c.fetch(
            "SELECT j.job_id, j.state AS job_state, j.error, j.created_at, r.option_id,"
            " r.sequence, o.last_sequence FROM app.jobs j"
            " LEFT JOIN app.reports r ON r.report_id = j.job_id"
            " LEFT JOIN app.options o ON o.option_id = r.option_id"
            " WHERE j.kind = 'report' AND j.project_id = $1::uuid"
            " ORDER BY j.created_at DESC, j.job_id DESC",
            project,
        )
    return {"reports": [reports.shown(r) for r in rows]}


async def _file(
    request: Request, account: Signed, project: str, report: str, kind: str
) -> Response:
    _on(request, account)
    project = identity(project)
    media, column = MEDIA[kind]
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await _visible(c, project)
        if not IDENTITY.match(report):
            raise reports.not_found()
        path = await c.fetchval(
            f"SELECT {column} FROM app.reports WHERE report_id = $1::uuid", report
        )
    if path is None:
        raise reports.not_found()
    try:
        body = await svc.storage.get(path)
    except StorageError:
        # A record whose file is gone: logged by identity, answered as not found (review of D2,
        # minor 6).
        log.error("report file missing report=%s kind=%s", report, kind)
        raise reports.not_found() from None
    return Response(
        body,
        media_type=media,
        headers={"Content-Disposition": f"attachment; filename=feasibility-report.{kind}"},
    )


@router.get("/projects/{project}/reports/{report}/pdf")
async def pdf(request: Request, account: Signed, project: str, report: str) -> Response:
    return await _file(request, account, project, report, "pdf")


@router.get("/projects/{project}/reports/{report}/xlsx")
async def xlsx(request: Request, account: Signed, project: str, report: str) -> Response:
    return await _file(request, account, project, report, "xlsx")


@router.get("/health/reports")
async def health(request: Request, account: Signed) -> JSONResponse:
    """The template and the PDF and spreadsheet builders, working or not (R23)."""
    answer = reports.health(services(request).settings)
    return JSONResponse(answer, status_code=200 if answer["status"] == "ok" else 503)
