"""The report service (B0.8 module D2, `server.reports`): the `report` job, the template in
use, the reports switch, and the list of a project's reports.

The job opens the option in the core, asks it for the report data and the two drawings, lays
out the PDF and the spreadsheet through the documents interface, reads them back against the
manifest, and keeps the three files in the project's storage with one record. Every figure comes
from the core; nothing here computes one. A job that fails records its `server.reports` code,
and editing, saving and other jobs go on (R19).
"""

import asyncio
import datetime
import json
import re
from pathlib import Path
from typing import Any

from api import documents
from api.config import Settings
from api.core import CoreError
from api.db import Conn
from api.errors import ApiError
from api.history.store import open_model, option_row
from api.jobs.queue import enqueue
from api.jobs.worker import JobContext, JobFault
from api.storage import project_path

MODULE = "web.reports"  # the operator's switch for reports, screen and server alike
SHIPPED = Path(__file__).resolve().parents[5] / "packs" / "report-templates" / "feasibility-1"
FRAME_VIEWS = ("plan", "axonometric")
# A drawing's name in a failure's words.
VIEW_NAMES = {"plan": "the plot plan", "axonometric": "the massing view"}

SWITCHED_OFF = "server.reports.switched_off"
NOT_FOUND = "server.reports.not_found"


def template_path(settings: Settings) -> Path:
    return Path(settings.report_template) if settings.report_template else SHIPPED / "template.json"


def is_off(settings: Settings, account: str) -> bool:
    """Reports switched off for everyone, or for this account (R22)."""
    mine = account.replace("-", "").lower()
    return MODULE in settings.modules_off or f"{mine}:{MODULE}" in settings.modules_off_accounts


def switched_off() -> ApiError:
    return ApiError(503, SWITCHED_OFF, "Reports are switched off for this account.")


def not_found() -> ApiError:
    return ApiError(404, NOT_FOUND, "This report does not exist in this project.")


# The template in use for each configured file, with the time the file was read. A file that
# changes is read again; if it is faulty now, its last good version stays in use (R20).
_held: dict[str, tuple[documents.Templates, float]] = {}


def template_in_use(settings: Settings) -> documents.Template:
    """The configured template, or its last good version. Raises `DocumentError` when the
    file has never loaded."""
    path = template_path(settings)
    key = str(path)
    try:
        mtime = path.stat().st_mtime
    except OSError:
        mtime = -1.0
    holder, read = _held.get(key, (documents.Templates(), None))
    if read != mtime:
        try:
            holder.use(path)
        except documents.DocumentError:
            if holder.current() is None:
                raise
        _held[key] = (holder, mtime)
    current = holder.current()
    assert current is not None
    return current


def health(settings: Settings) -> dict[str, str]:
    """The template as it is on disk now, and the two builders (R23)."""
    try:
        documents.load_template(template_path(settings))
        template = "ok"
    except documents.DocumentError:
        template = "not working"
    built = documents.builders()
    answer = {
        "template": template,
        "pdf": "ok" if built["pdf"] else "not working",
        "sheet": "ok" if built["sheet"] else "not working",
    }
    healthy = all(v == "ok" for v in answer.values())
    return {"status": "ok" if healthy else "degraded", **answer}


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


async def begin(
    c: Conn, settings: Settings, account: str, project: str, option: str, author: str
) -> dict[str, Any]:
    """Queues a report of the option as it stands, for a person or an agent (R19; B0.7). The
    report's identity is its job's."""
    if is_off(settings, account):
        raise switched_off()
    today = datetime.date.today()
    date = f"{today.day} {MONTHS[today.month - 1]} {today.year}"
    arguments = {"option": option, "author": author, "date": date}
    return await enqueue(c, account, project, "report", arguments)


async def report_job(ctx: JobContext) -> str:
    """Makes one report of the option named in the job, or the project's current one."""
    if is_off(ctx.settings, ctx.account):
        raise JobFault(SWITCHED_OFF, "Reports are switched off for this account.")
    try:
        template = template_in_use(ctx.settings)
    except documents.DocumentError as error:
        raise JobFault(error.code, error.message) from None
    c = ctx.conn
    row = await option_row(c, ctx.project, ctx.arguments.get("option"), lock=False)
    option = str(row["option_id"])
    model, _ = await open_model(
        c, ctx.storage, ctx.account, ctx.project, option, row["last_sequence"]
    )
    frame = [float(v) for v in template["drawing_frame_mm"]]
    try:
        data = await model.report_data(option.replace("-", ""))
    except CoreError as error:
        raise JobFault(error.module or error.code, error.message) from None
    drawings = {}
    # A section that could not be prepared is the report's first fault; the drawings are not
    # asked for, so its words come first (an empty project stops at section 2, Plot).
    failed = any(section.get("error") for section in data["sections"])
    # Each label's texts measured in the report's font, so the core places them clear of
    # each other (B0.8 revision 2, R34).
    try:
        measures = (
            None if failed else await asyncio.to_thread(documents.label_measures, data, template)
        )
    except documents.DocumentError as error:
        raise JobFault(error.code, error.message) from None
    for view in () if failed else FRAME_VIEWS:
        try:
            drawings[view] = await model.drawing(view, frame, measures)
        except CoreError as error:
            # The drawing module's own code and plain words, as a failed section has them
            # (Claude's try-out of 2026-12-21).
            raise JobFault(
                error.module or error.code,
                f"The report stopped at {VIEW_NAMES[view]}: {error.message}"
                " Your model is not affected.",
            ) from None
    try:
        report = await asyncio.to_thread(
            documents.build,
            data,
            drawings,
            template,
            author=str(ctx.arguments.get("author", "")),
            date=str(ctx.arguments.get("date", "")),
        )
    except documents.DocumentError as error:
        raise JobFault(error.code, error.message) from None
    faults = await asyncio.to_thread(documents.read_back, report.pdf, report.xlsx, report.manifest)
    if faults:
        raise JobFault(faults[0].code, faults[0].message)
    # Each attempt writes its own files, `reports/<report>/<attempt>/<report>.<kind>`, so an attempt
    # whose lease ran out never mixes its files with the attempt that is recorded; and an
    # attempt that fails after writing removes its own (review of D2, findings 1 and 2).
    report_id = ctx.job.replace("-", "")
    attempt = format(ctx.attempt, "x")
    paths = {
        kind: project_path(
            ctx.account, ctx.project, "reports", report_id, attempt, f"{report_id}.{kind}"
        )
        for kind in ("pdf", "xlsx", "json")
    }
    manifest = json.dumps(report.manifest, indent=1, ensure_ascii=False).encode("utf-8")
    try:
        for kind, body in (("pdf", report.pdf), ("xlsx", report.xlsx), ("json", manifest)):
            await ctx.storage.put(paths[kind], body)
        await _record(ctx, option, data, template, paths)
    except BaseException:
        folder = project_path(ctx.account, ctx.project, "reports", report_id, attempt)
        await ctx.storage.delete_prefix(folder + "/")
        raise
    return paths["pdf"]


async def _record(
    ctx: JobContext,
    option: str,
    data: dict[str, Any],
    template: documents.Template,
    paths: dict[str, str],
) -> None:
    await ctx.conn.execute(
        "INSERT INTO app.reports (account_id, project_id, report_id, option_id, sequence,"
        " state_hash, template_id, template_version, pdf_path, xlsx_path, manifest_path)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7, $8, $9, $10, $11)",
        ctx.account,
        ctx.project,
        ctx.job,
        option,
        data["sequence"],
        data["state_hash"],
        template["id"],
        template["version"],
        paths["pdf"],
        paths["xlsx"],
        paths["json"],
    )


# A failed job's error as the worker records it: "<code>: <message> The job failed on …".
_CODED = re.compile(r"^([a-z0-9_]+(?:\.[a-z0-9_]+)+): (.*?) ?The job failed on attempt", re.S)


def _error(text: str | None) -> dict[str, str] | None:
    if not text:
        return None
    found = _CODED.match(text)
    if found:
        return {"code": found.group(1), "message": found.group(2)}
    return {"code": "server.jobs.failed", "message": text}


def failure(text: str | None) -> dict[str, str]:
    """A failed job's code and message."""
    return _error(text) or {"code": "server.jobs.failed", "message": "The report failed."}


def shown(row: dict[str, Any]) -> dict[str, Any]:
    """One report as the list answers it: running, done, failed or out of date (R8)."""
    if row["job_state"] in ("queued", "running"):
        state = "running"
    elif row["job_state"] == "failed":
        state = "failed"
    elif row["sequence"] is None:
        state = "failed"
    elif row["last_sequence"] is None or row["last_sequence"] > row["sequence"]:
        # An option no longer there: the report cannot be current.
        state = "out of date"
    else:
        state = "done"
    return {
        "id": row["job_id"],
        "state": state,
        "option": row["option_id"],
        "sequence": row["sequence"],
        "error": _error(row["error"]) if state == "failed" else None,
        "created_at": row["created_at"].isoformat(),
    }
