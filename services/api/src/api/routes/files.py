"""Uploads (D6, R15). The file's bytes are the request body; its name is a query value. Both
are stored and returned as data: the name only in the `uploads` table and in answers, never in
a storage path, and the content is never read, parsed or run by the server."""

import hashlib
import uuid
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, Query, Request, Response

from api.errors import ApiError, NotFound, identity
from api.routes import Signed
from api.storage import project_path
from api.web import services

router = APIRouter()

MAX_BYTES = 50 * 1024 * 1024


def _shown(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["upload_id"],
        "name": row["name"],
        "size": row["size"],
        "checksum": row["checksum"],
    }


@router.post("/projects/{project}/uploads", status_code=201)
async def upload(
    request: Request, account: Signed, project: str, name: str = Query(min_length=1, max_length=255)
) -> dict[str, Any]:
    """Stores one file in the project."""
    project = identity(project)
    svc = services(request)
    seen = "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid"
    # The project is checked before the body is read (rule 99), and again when the file is
    # recorded, in case it was deleted meanwhile.
    async with svc.db.tx(account.account, project) as c:
        if not await c.fetchval(seen, project):
            raise NotFound()
    data = await request.body()
    if len(data) > MAX_BYTES:
        raise ApiError(413, "too_large", "A file may be at most 50 MB.")
    upload_id = uuid.uuid4().hex
    path = project_path(account.account, project, "uploads", upload_id)
    async with svc.db.tx(account.account, project) as c:
        if not await c.fetchval(seen, project):
            raise NotFound()
        await svc.storage.put(path, data)
        row = await c.fetchrow(
            "INSERT INTO app.uploads (upload_id, account_id, project_id, name, size, checksum,"
            " storage_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7)"
            " RETURNING upload_id, name, size, checksum",
            upload_id,
            account.account,
            project,
            name,
            len(data),
            hashlib.sha256(data).hexdigest(),
            path,
        )
    assert row is not None
    return {"upload": _shown(row)}


@router.get("/projects/{project}/uploads/{upload}")
async def download(request: Request, account: Signed, project: str, upload: str) -> Response:
    """The stored bytes, exactly, as a download."""
    project = identity(project)
    upload = identity(upload, "file")
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        row = await c.fetchrow(
            "SELECT name, storage_path FROM app.uploads WHERE upload_id = $1::uuid", upload
        )
    if row is None:
        raise NotFound("file")
    data = await svc.storage.get(row["storage_path"])
    return Response(
        data,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''" + quote(row["name"], safe="")
        },
    )
