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
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from api import documents
from api.config import Settings
from api.core import CoreError, Model
from api.db import Conn
from api.errors import ApiError
from api.history.store import open_model
from api.jobs.queue import enqueue
from api.jobs.work import JobContext, JobFault
from api.packed import packed
from api.rows import option_row
from api.storage import Storage, project_path

MODULE = "web.reports"  # the operator's switch for reports, screen and server alike
SHIPPED = packed("report-templates") / "feasibility-1"
FRAME_VIEWS = ("plan", "axonometric")
# A drawing's name in a failure's words.
VIEW_NAMES = {"plan": "the plot plan", "axonometric": "the massing view"}

SWITCHED_OFF = "server.reports.switched_off"
NOT_FOUND = "server.reports.not_found"
OTHER_VERSION = "server.reports.other_version"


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
    arguments = {"option": option, "date": date}
    return await enqueue(c, account, project, "report", arguments, {"author": author})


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
    data, report = await _make(
        model, option, template, ctx.texts.get("author", ""), str(ctx.arguments.get("date", ""))
    )
    # Each attempt writes its own files, `reports/<report>/<attempt>/<report>.<kind>`, so an attempt
    # whose lease ran out never mixes its files with the attempt that is recorded; and an
    # attempt that fails after writing removes its own (review of D2, findings 1 and 2).
    report_id = ctx.job.replace("-", "")
    attempt = format(ctx.attempt, "x")
    try:
        paths = await _put(ctx.storage, ctx.account, ctx.project, report_id, attempt, report)
        await _record(ctx, option, data, template, paths)
    except BaseException:
        folder = project_path(ctx.account, ctx.project, "reports", report_id, attempt)
        await ctx.storage.delete_prefix(folder + "/")
        raise
    return paths["pdf"]


async def _put(
    storage: Storage,
    account: str,
    project: str,
    report_id: str,
    folder: str,
    report: documents.Report,
) -> dict[str, str]:
    """Stores a report's three files in a folder of their own; their paths."""
    manifest = json.dumps(report.manifest, indent=1, ensure_ascii=False).encode("utf-8")
    paths = {}
    for kind, body in (("pdf", report.pdf), ("xlsx", report.xlsx), ("json", manifest)):
        name = f"{report_id}.{kind}"
        paths[kind] = project_path(account, project, "reports", report_id, folder, name)
        await storage.put(paths[kind], body)
    return paths


async def _make(
    model: Model, option: str, template: documents.Template, author: str, date: str
) -> tuple[dict[str, Any], documents.Report]:
    """The report of an open model, read back against its manifest, and the core's data."""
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

    async def drawn(view: str, frame: list[float], measures: Any = measures) -> None:
        try:
            drawings[view] = {**await model.drawing(view, frame, measures), "frame_mm": frame}
        except CoreError as error:
            # The drawing module's own code and plain words, as a failed section has them
            # (Claude's try-out of 2026-12-21).
            raise JobFault(
                error.module or error.code,
                f"The report stopped at {VIEW_NAMES[view]}: {error.message}"
                " Your model is not affected.",
            ) from None

    async def built() -> documents.Report:
        try:
            return await asyncio.to_thread(
                documents.build, data, drawings, template, author=author, date=date
            )
        except documents.DocumentError as error:
            raise JobFault(error.code, error.message) from None

    for view in () if failed else FRAME_VIEWS:
        await drawn(view, frame)
    report = await built()
    if report.pages > template["most_pages"]:
        # A few rows too many for the page of the massing: a lower drawing makes room for them.
        # Then the names of the plot's sides that had no room on the plan give up their lines of
        # its key. A report that needs more pages all the same, or whose massing has no scale in
        # the low frame, stays as it was (B0.26 F18, F19).
        whole = dict(drawings)
        low = [float(v) for v in template["low_frame_mm"]]
        unnamed = documents.without_side_names(measures)
        for changes in (
            [("axonometric", low, measures)],
            [("plan", frame, unnamed)],
            [("axonometric", low, measures), ("plan", frame, unnamed)],
        ):
            drawings.update(whole)
            try:
                for change in changes:
                    await drawn(*change)
                shorter = await built()
            except JobFault:
                continue
            if shorter.pages <= template["most_pages"]:
                report = shorter
                break
    faults = await asyncio.to_thread(documents.read_back, report.pdf, report.xlsx, report.manifest)
    if faults:
        raise JobFault(faults[0].code, faults[0].message)
    return data, report


FILES = {"pdf": "pdf_path", "xlsx": "xlsx_path", "json": "manifest_path"}


async def files_of(c: Conn, report: str) -> dict[str, str] | None:
    """The paths of a report's files, `pdf`, `xlsx` and `json`: those of its newest remake
    (B0.9), or the first ones. None when there is no such report."""
    columns = ", ".join(FILES.values())
    row = await c.fetchrow(
        f"SELECT {columns} FROM app.report_remakes WHERE report_id = $1::uuid"
        " ORDER BY remake_row DESC LIMIT 1",
        report,
    ) or await c.fetchrow(f"SELECT {columns} FROM app.reports WHERE report_id = $1::uuid", report)
    return None if row is None else {kind: str(row[column]) for kind, column in FILES.items()}


@dataclass(frozen=True)
class Again:
    """A stored report as the model gives it now, at the report's own change."""

    report: documents.Report
    marks: tuple[str, ...]  # the words printed at a figure: unverified, by an answer, both


async def again(
    c: Conn,
    storage: Storage,
    settings: Settings,
    project: str,
    report: str,
    damaged: int | None = None,
) -> Again:
    """Makes a stored report again, in memory, from the model at the report's own change, with
    its author and date (B0.9). `server.reports.other_version` when the template in use is not
    the one it was made with: the two are then not to be compared. `damaged`: a saved state not to
    be read (`history.repair.model_at`)."""
    from api.history.repair import model_at
    from api.jobs.queue import texts_of

    row = await c.fetchrow(
        "SELECT r.option_id, r.sequence, r.template_id, r.template_version, j.arguments"
        " FROM app.reports r JOIN app.jobs j ON j.job_id = r.report_id"
        " WHERE r.report_id = $1::uuid",
        report,
    )
    if row is None:
        raise not_found()
    try:
        template = template_in_use(settings)
    except documents.DocumentError as error:
        raise JobFault(error.code, error.message) from None
    if (template["id"], template["version"]) != (row["template_id"], row["template_version"]):
        raise JobFault(OTHER_VERSION, "This report was made with another version of its template.")
    arguments = json.loads(row["arguments"])
    texts = await texts_of(c, report)
    # A report made before B0.9 has its author among the job's arguments.
    author = texts.get("author", str(arguments.get("author", "")))
    option = str(row["option_id"])
    model = await model_at(c, storage, project, option, int(row["sequence"]), damaged)
    _, made = await _make(model, option, template, author, str(arguments.get("date", "")))
    unverified, answer = str(template["unverified_mark"]), str(template["answer_mark"])
    return Again(made, (unverified, answer, f"{unverified}, {answer}"))


async def prepare_again(
    storage: Storage, account: str, project: str, report: str, repair: str, made: Again
) -> dict[str, str]:
    """Stores a report made again in a folder of the repair's own, which nothing points to
    until a person keeps the repair. Its files' paths."""
    return await _put(storage, account, project, report, repair, made.report)


async def use_again(c: Conn, account: str, project: str, report: str, repair: str) -> None:
    """Makes the files of `prepare_again` the report's files. The old ones stay stored."""
    paths = [
        project_path(account, project, "reports", report, repair, f"{report}.{kind}")
        for kind in FILES
    ]
    await c.execute(
        "INSERT INTO app.report_remakes (account_id, project_id, report_id, repair_id, pdf_path,"
        " xlsx_path, manifest_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7)",
        account,
        project,
        report,
        repair,
        *paths,
    )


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
