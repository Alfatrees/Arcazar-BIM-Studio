"""`GET /health` (the only route open without signing in) and `GET /me`."""

from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from api.routes import Signed
from api.storage import StorageError
from api.web import services

router = APIRouter()


@router.get("/health")
async def health(request: Request) -> JSONResponse:
    """Reports whether the server, the database and the file store are reachable."""
    svc = services(request)
    report = {"status": "ok", "server": "ok", "database": "ok", "storage": "ok"}
    try:
        async with svc.db.tx(None) as c:
            await c.fetchval("SELECT 1")
    except Exception:
        report["database"] = "unreachable"
    try:
        await svc.storage.check()
    except StorageError:
        report["storage"] = "unreachable"
    healthy = report["database"] == "ok" and report["storage"] == "ok"
    if not healthy:
        report["status"] = "degraded"
    return JSONResponse(report, status_code=200 if healthy else 503)


@router.get("/me")
async def me(account: Signed) -> dict[str, Any]:
    return {
        "account": account.account,
        "user": account.user,
        "email": account.email,
        "name": account.name,
    }
