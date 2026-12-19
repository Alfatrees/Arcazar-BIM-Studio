"""The export job: one zip archive of a whole project.

manifest.json                       format, project, options, uploads, the export's name,
                                    and the SHA-256 of every other file
options/<option>/entries.jsonl      every history entry, one per line, exactly as stored
options/<option>/snapshots/<n>.json every saved state
texts.json                          the texts the entries and saved states refer to, which
                                    are kept beside them (B0.14 R14)
uploads/<upload>                    every uploaded file, byte for byte
summary.txt                         a readable summary
"""

import hashlib
import io
import json
import uuid
import zipfile
from typing import Any

from api.export import FORMAT
from api.history.store import texts_of
from api.jobs.worker import JobContext
from api.storage import project_path


def _summary(
    project: dict[str, Any], options: list[dict[str, Any]], uploads: list[dict[str, Any]]
) -> str:
    lines = [
        f"Project: {project['name']}",
        f"Location: {project['location_summary']}",
        "",
        "Options:",
    ]
    lines += [f"  {o['name']}: {o['last_sequence']} history entries" for o in options]
    lines += ["", "Files:"] + [f"  {u['name']} ({u['size']} bytes)" for u in uploads]
    return "\n".join(lines) + "\n"


async def export_job(ctx: JobContext) -> str:
    """Writes the archive to the project's storage, records it, and returns its path."""
    c = ctx.conn
    project = await c.fetchrow(
        "SELECT project_id, name, location_summary, current_option FROM app.projects"
        " WHERE project_id = $1::uuid",
        ctx.project,
    )
    if project is None:
        raise LookupError("the project of the job is not visible")
    options = await c.fetch(
        "SELECT option_id, name, parent_option, branched_at, last_sequence FROM app.options"
        " ORDER BY created_at, option_id"
    )
    uploads = await c.fetch(
        "SELECT upload_id, name, size, checksum, storage_path FROM app.uploads"
        " ORDER BY created_at, upload_id"
    )
    files: dict[str, bytes] = {}
    for option in options:
        rows = await c.fetch(
            "SELECT entry FROM app.commands WHERE option_id = $1::uuid ORDER BY sequence",
            option["option_id"],
        )
        files[f"options/{option['option_id']}/entries.jsonl"] = "".join(
            r["entry"] + "\n" for r in rows
        ).encode("utf-8")
        for snap in await c.fetch(
            "SELECT sequence, storage_path FROM app.snapshots WHERE option_id = $1::uuid"
            " ORDER BY sequence",
            option["option_id"],
        ):
            files[
                f"options/{option['option_id']}/snapshots/{snap['sequence']}.json"
            ] = await ctx.storage.get(snap["storage_path"])
    files["texts.json"] = json.dumps(
        await texts_of(c, ctx.project), separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")
    for upload in uploads:
        files[f"uploads/{upload['upload_id']}"] = await ctx.storage.get(upload["storage_path"])
    files["summary.txt"] = _summary(project, options, uploads).encode("utf-8")
    manifest = {
        "format": FORMAT,
        "export_name": ctx.arguments.get("name", ""),
        "project": {
            "id": project["project_id"],
            "name": project["name"],
            "location_summary": project["location_summary"],
            "current_option": project["current_option"],
        },
        "options": [
            {
                "id": o["option_id"],
                "name": o["name"],
                "parent": o["parent_option"],
                "branched_at": o["branched_at"],
                "sequence": o["last_sequence"],
            }
            for o in options
        ],
        "uploads": [
            {
                "id": u["upload_id"],
                "name": u["name"],
                "size": u["size"],
                "checksum": u["checksum"],
                "file": f"uploads/{u['upload_id']}",
            }
            for u in uploads
        ],
        "checksums": {
            name: hashlib.sha256(data).hexdigest() for name, data in sorted(files.items())
        },
    }
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=1, ensure_ascii=False))
        for name, data in sorted(files.items()):
            archive.writestr(name, data)
    data = buffer.getvalue()
    export = uuid.uuid4().hex
    path = project_path(ctx.account, ctx.project, "exports", f"{export}.zip")
    await ctx.storage.put(path, data)
    await c.execute(
        "INSERT INTO app.exports (export_id, account_id, project_id, job_id, name, size,"
        " checksum, storage_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6, $7,"
        " $8)",
        export,
        ctx.account,
        ctx.project,
        ctx.job,
        ctx.arguments.get("name", "") or project["name"],
        len(data),
        hashlib.sha256(data).hexdigest(),
        path,
    )
    await c.execute(
        "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
        " VALUES ($1::uuid, $2::uuid, 'project_exported', $3::jsonb)",
        ctx.account,
        ctx.project,
        json.dumps({"export": export}),
    )
    return path
