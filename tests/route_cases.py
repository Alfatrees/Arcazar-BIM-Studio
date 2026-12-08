"""One case per server route, used by the sign-in test (V2), the leak test (V6) and the route
coverage check (V7, which fails when a route has no case here).

A case is called with a caller and the identities to use: `project`, and `job`, `upload` and
`option` inside it. For the leak test these are another account's or another project's.
"""

from collections.abc import Callable
from typing import Any

Ids = dict[str, str]
Case = Callable[[Any, Ids], Any]

NO_SUCH = "0" * 32


def _set_info(name: str) -> dict[str, Any]:
    return {
        "name": "project.set_info",
        "version": 1,
        "args": {
            "name": name,
            "units": "m",
            "number_format": {"decimals": 2, "grouping": "indian"},
        },
    }


# Routes that do not take a project: answered for the caller's own account only.
ACCOUNT_ROUTES = {
    "GET /api/v1/health",
    "GET /api/v1/me",
    "GET /api/v1/projects",
    "POST /api/v1/projects",
}

CASES: dict[str, Case] = {
    "GET /api/v1/health": lambda c, i: c("GET", "/health"),
    "GET /api/v1/me": lambda c, i: c("GET", "/me"),
    "GET /api/v1/projects": lambda c, i: c("GET", "/projects"),
    "POST /api/v1/projects": lambda c, i: c("POST", "/projects", json={"name": "Probe"}),
    "GET /api/v1/projects/{project}": lambda c, i: c("GET", f"/projects/{i['project']}"),
    "PATCH /api/v1/projects/{project}": lambda c, i: c(
        "PATCH", f"/projects/{i['project']}", json={"name": "Taken over"}
    ),
    "DELETE /api/v1/projects/{project}": lambda c, i: c(
        "DELETE", f"/projects/{i['project']}", json={"confirm_name": i.get("name", "x")}
    ),
    "GET /api/v1/projects/{project}/state": lambda c, i: c(
        "GET", f"/projects/{i['project']}/state"
    ),
    "POST /api/v1/projects/{project}/commands": lambda c, i: c(
        "POST", f"/projects/{i['project']}/commands", json={"command": _set_info("Taken over")}
    ),
    "POST /api/v1/projects/{project}/undo": lambda c, i: c(
        "POST", f"/projects/{i['project']}/undo", json={}
    ),
    "POST /api/v1/projects/{project}/redo": lambda c, i: c(
        "POST", f"/projects/{i['project']}/redo", json={}
    ),
    "GET /api/v1/projects/{project}/history": lambda c, i: c(
        "GET", f"/projects/{i['project']}/history?after=0"
    ),
    "GET /api/v1/projects/{project}/options": lambda c, i: c(
        "GET", f"/projects/{i['project']}/options"
    ),
    "POST /api/v1/projects/{project}/options": lambda c, i: c(
        "POST", f"/projects/{i['project']}/options", json={"name": "Taken over"}
    ),
    "POST /api/v1/projects/{project}/uploads": lambda c, i: c(
        "POST", f"/projects/{i['project']}/uploads?name=probe.txt", content=b"probe"
    ),
    "GET /api/v1/projects/{project}/uploads/{upload}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/uploads/{i.get('upload', NO_SUCH)}"
    ),
    "POST /api/v1/projects/{project}/export": lambda c, i: c(
        "POST", f"/projects/{i['project']}/export", json={}
    ),
    "GET /api/v1/projects/{project}/jobs/{job}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/jobs/{i.get('job', NO_SUCH)}"
    ),
    "GET /api/v1/projects/{project}/jobs/{job}/result": lambda c, i: c(
        "GET", f"/projects/{i['project']}/jobs/{i.get('job', NO_SUCH)}/result"
    ),
}


def route_keys(app: Any) -> set[str]:
    """`METHOD /path` for every route the server publishes, from its own route list: the
    OpenAPI description FastAPI builds from the routes, made afresh on each call. (The server
    does not serve that description; it is read here in the test only.)"""
    app.openapi_schema = None
    paths = app.openapi()["paths"]
    return {f"{method.upper()} {path}" for path, methods in paths.items() for method in methods}
