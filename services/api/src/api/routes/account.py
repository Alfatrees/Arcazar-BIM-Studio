"""`GET /health` (the only route open without signing in), `GET /me` and `GET /switches`."""

from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from api.routes import Signed, services
from api.storage import StorageError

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


@router.get("/switches")
async def switches(request: Request, account: Signed) -> dict[str, Any]:
    """The screen modules switched off for the signed-in account (B0.6 module J, R29)."""
    settings = services(request).settings
    mine = account.account.replace("-", "").lower()
    off = list(settings.modules_off)
    for pair in settings.modules_off_accounts:
        who, _, module = pair.partition(":")
        if who == mine and module not in off:
            off.append(module)
    if settings.edition == "desktop":
        # The page then has the parts that only the installed application has (B1.22).
        return {"off": off, "edition": "desktop"}
    return {"off": off}
