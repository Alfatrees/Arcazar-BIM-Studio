"""The HTTP layer: builds the application (D1). With the route modules in `api/routes/`, the
only code that imports FastAPI (D-033).

Every answer carries a request identifier. Every route except `/api/v1/health` needs a valid
sign-in token, checked before routing, so a request without one learns nothing, not even
whether its route exists (R2). Each request is logged with identifiers only: method, route
template, status, time, request identifier and account; never a body, a name or a token (R12).
"""

import logging
import re
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from api.agents import connections, door, run_checks
from api.agents import tokens as agent_tokens
from api.agents.tool_server import ToolServer
from api.auth.tokens import JwksKeys, KeySource, KeysUnavailable, TokenError, Verifier
from api.config import Settings
from api.db import Database
from api.errors import ApiError
from api.history.cache import ModelCache
from api.jobs.waker import Waker, make_waker
from api.library import store_standard
from api.storage import Storage, make_storage

log = logging.getLogger("api.request")
fault = logging.getLogger("api.fault")

PREFIX = "/api/v1"
OPEN_PATHS = {f"{PREFIX}/health"}
# The agent door (B0.7 R26): the only address an agent's token opens.
AGENT_DOOR = re.compile(rf"^{PREFIX}/projects/[0-9a-f]{{32}}/agent/tools$")
# The address of outside assistants (R22): the only one a connection's token opens.
MCP_PATH = f"{PREFIX}/mcp"


@dataclass
class Services:
    """What the routes use, one set per application."""

    settings: Settings
    db: Database
    storage: Storage
    verifier: Verifier
    models: ModelCache
    waker: Waker
    # The fingerprint of the standard catalogue bundle built in, which a new project pins; kept
    # in the file store at start (B0.14 R40).
    standard: str = ""


def services(request: Request) -> Services:
    found: Services = request.app.state.services
    return found


def error_answer(
    status: int,
    code: str,
    message: str,
    request_id: str,
    details: dict[str, Any] | None = None,
    module: str | None = None,
) -> JSONResponse:
    error: dict[str, Any] = {"code": code, "message": message, "request_id": request_id}
    if details is not None:
        error["details"] = details
    # The core module's own code of a refusal, such as `core.authority.stale_base` (B0.14).
    if module is not None:
        error["module"] = module
    return JSONResponse(
        {"error": error},
        status_code=status,
        headers={"X-Request-Id": request_id},
    )


def create_app(settings: Settings, key_source: KeySource | None = None) -> FastAPI:
    """The server. `key_source` replaces the sign-in service's key address (tests)."""
    run_checks.hand_in()
    keys = key_source or JwksKeys(settings.jwks_url)
    svc = Services(
        settings=settings,
        db=Database(settings.database_url),
        storage=make_storage(settings.storage, settings.s3_region),
        verifier=Verifier(settings.issuer, settings.audience, keys, settings.sign_in),
        models=ModelCache(),
        waker=make_waker(settings.job_waker),
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        await svc.db.open()
        try:
            svc.standard = await store_standard(svc.storage, settings)
            outside = app.state.tool_server = ToolServer(
                lambda who: door.offered(svc, who),
                lambda who, name, arguments: door.use_outside(svc, who, name, arguments),
                settings.hosts,
            )
            async with outside.running():
                yield
        finally:
            await svc.db.close()

    app = FastAPI(
        title="Arcazar BIM Studio server",
        lifespan=lifespan,
        openapi_url=None,
        docs_url=None,
        redoc_url=None,
    )
    app.state.services = svc

    @app.middleware("http")
    async def every_request(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        request_id = uuid.uuid4().hex
        request.state.request_id = request_id
        request.state.claims = None
        request.state.agent = None
        start = time.perf_counter()
        if request.url.path not in OPEN_PATHS:
            header = request.headers.get("authorization", "")
            scheme, _, token = header.partition(" ")
            try:
                if scheme.lower() != "bearer" or not token:
                    raise TokenError("no token")
                if agent_tokens.is_agents(token.strip()):
                    found = await agent_tokens.caller(svc.db, token.strip())
                    if found is None:
                        raise TokenError("unknown agent token")
                    path = request.url.path
                    if path != MCP_PATH if found.outside else not AGENT_DOOR.match(path):
                        # Refused before any route is reached, whatever the route is.
                        refusal: Response = error_answer(
                            403,
                            "server.accounts.person_only",
                            "Only a person can do this.",
                            request_id,
                        )
                        _log(request, refusal.status_code, start)
                        return refusal
                    request.state.agent = found
                    return await _served(request, call_next, request_id, start)
                # A key fetch runs on a worker thread, never on this loop (B0.13 R14).
                request.state.claims = await svc.verifier.verify_async(token.strip())
            except TokenError:
                answer: Response = error_answer(
                    401, "not_signed_in", "Sign in to use this.", request_id
                )
                if request.url.path == MCP_PATH and agent_tokens.is_agents(token.strip()):
                    ended = connections.token_invalid()
                    answer = error_answer(401, ended.code, ended.message, request_id)
                _log(request, answer.status_code, start)
                return answer
            except KeysUnavailable:
                # Not "not signed in": the page keeps what is unsent and tries again (B0.26).
                answer = error_answer(
                    503,
                    "server.accounts.keys_unavailable",
                    "The sign-in service cannot be reached at the moment. Try again in a minute.",
                    request_id,
                )
                _log(request, answer.status_code, start)
                return answer
        return await _served(request, call_next, request_id, start)

    async def _served(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
        request_id: str,
        start: float,
    ) -> Response:
        try:
            answer = await call_next(request)
        except Exception as error:
            # Caught here, not left to an exception handler: Starlette re-raises after its
            # handler, and the server would then log the whole error, whose text can hold row
            # content (rule 97). Only the error's type is logged.
            fault.error("unexpected fault request_id=%s type=%s", request_id, type(error).__name__)
            answer = error_answer(
                500,
                "internal_error",
                "Something went wrong on the server."
                " Quote the request identifier when you report it.",
                request_id,
            )
        answer.headers["X-Request-Id"] = request_id
        _log(request, answer.status_code, start)
        return answer

    @app.exception_handler(ApiError)
    async def api_error(request: Request, error: ApiError) -> Response:
        module = getattr(error, "module", None)
        return error_answer(
            error.status, error.code, error.message, _rid(request), error.details, module
        )

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, error: RequestValidationError) -> Response:
        def place(item: Any) -> str:
            at = [str(p) for p in item.get("loc", ()) if p != "body"]
            # The name of an unknown field is the caller's text, and could be a secret (B0.29 R4).
            if item.get("type") == "extra_forbidden":
                at = [*at[:-1], "a field that is not known"]
            return ".".join(at) or "body"

        places = ", ".join(place(item) for item in error.errors())
        return error_answer(
            422, "invalid_request", f"The request is not valid at: {places}.", _rid(request)
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, error: StarletteHTTPException) -> Response:
        if error.status_code == 404:
            return error_answer(404, "not_found", "No such address was found.", _rid(request))
        if error.status_code == 405:
            return error_answer(
                405,
                "method_not_allowed",
                "This address does not take that method.",
                _rid(request),
            )
        return error_answer(error.status_code, "http_error", "The request failed.", _rid(request))

    from api.routes import (
        account,
        agent_runs,
        agents,
        ai,
        approvals,
        elements,
        engine,
        files,
        governing,
        history,
        issues,
        jobs,
        library,
        privacy,
        projects,
        reports,
        research,
        rule_sheets,
        servers,
        tool_server,
    )

    routes = (
        account,
        projects,
        history,
        elements,
        files,
        jobs,
        issues,
        library,
        rule_sheets,
        governing,
        research,
        reports,
        approvals,
        engine,
        agents,
        agent_runs,
        ai,
        servers,
        privacy,
        tool_server,
    )
    for module in routes:
        app.include_router(module.router, prefix=PREFIX)
    return app


def _rid(request: Request) -> str:
    rid: str = getattr(request.state, "request_id", "") or uuid.uuid4().hex
    return rid


def _log(request: Request, status: int, start: float) -> None:
    route: Any = request.scope.get("route")
    template = getattr(route, "path", "unmatched")
    account = getattr(request.state, "account", "")
    log.info(
        "request_id=%s method=%s route=%s status=%s ms=%.1f account=%s",
        _rid(request),
        request.method,
        template,
        status,
        (time.perf_counter() - start) * 1000,
        account or "-",
    )
