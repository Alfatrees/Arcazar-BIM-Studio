"""One case per server route, used by the sign-in test (V2), the leak test (V6) and the route
coverage check (V7, which fails when a route has no case here).

A case is called with a caller and the identities to use: `project`, and `job`, `upload` and
`option` inside it. For the leak test these are another account's or another project's.
A route that works on one option is sent `option` (or `from_option`) when it is given, so the
leak test can offer A1's option to A2 (review finding 11).
"""

import json
from collections.abc import Callable
from pathlib import Path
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


# A good rule sheet: the synthetic TEST-A (B0.6, specification table 8.1).
_SHEET = json.loads(
    (Path(__file__).parent / "rules" / "sheets" / "TEST-A.json").read_text(encoding="utf-8")
)

# The smallest good catalogue layer (B0.11 module C4), of the kind given.
_LAYER = '{"layer": "%s", "layer_version": 1}'


def _opt(i: Ids, first: str = "?") -> str:
    return f"{first}option={i['option']}" if "option" in i else ""


def _body(i: Ids, key: str = "option") -> dict[str, Any]:
    return {key: i["option"]} if "option" in i else {}


def _approval(c: Any, i: Ids) -> str:
    """An approval the caller records for the rebuild, with the same identities; one the
    caller cannot record (another account's or project's) is sent as an id that does not
    exist."""
    answer = c(
        "POST",
        f"/projects/{i['project']}/approvals",
        json={"action": "register.rebuild", **_body(i)},
    )
    return str(answer.json()["approval"]["id"]) if answer.status_code < 300 else NO_SUCH


def _upgrade_approval(c: Any, i: Ids) -> str:
    """An approval the caller records for an upgrade of the library, naming the preview it
    reads; when the caller cannot read the preview or record it, an id that does not exist
    (B0.14 T11)."""
    seen = c("GET", f"/projects/{i['project']}/library/upgrade")
    if seen.status_code >= 300:
        return NO_SUCH
    answer = c(
        "POST",
        f"/projects/{i['project']}/approvals",
        json={"action": "library.upgrade", "object": seen.json()["fingerprint"], **_body(i)},
    )
    return str(answer.json()["approval"]["id"]) if answer.status_code < 300 else NO_SUCH


# An agent a person may add (B0.7).
_AGENT = {"name": "Probe", "purpose": "Probes.", "tools": ["site_totals"]}
# What a person writes in an agent's workspace (B0.27 step 5).
_CONTENT = {
    "method": "Probe.",
    "rules": ["Probe twice"],
    "tools": ["site_totals"],
    "steps": 5,
    "tokens": None,
}


def _space(i: Ids, end: str = "") -> str:
    return f"/projects/{i['project']}/agents/{i.get('agent', 'probe')}/workspace{end}"


# Routes that take an option, from the query or the body.
OPTION_ROUTES = {
    "GET /api/v1/projects/{project}/state",
    "POST /api/v1/projects/{project}/commands",
    "POST /api/v1/projects/{project}/undo",
    "POST /api/v1/projects/{project}/redo",
    "GET /api/v1/projects/{project}/history",
    "POST /api/v1/projects/{project}/options",
    # B0.11 module C2: the elements register.
    "GET /api/v1/projects/{project}/elements",
    "PATCH /api/v1/projects/{project}/elements",
    "GET /api/v1/projects/{project}/elements/readiness",
    "GET /api/v1/projects/{project}/elements/health",
    "POST /api/v1/projects/{project}/elements/rebuild",
    # B0.13 module B: the approval records.
    "POST /api/v1/projects/{project}/approvals",
    # B0.14 T11: the approved upgrade of the library versions, recorded in an option.
    "POST /api/v1/projects/{project}/library/upgrade",
    # B0.6 module F: a library sheet attached to an option.
    "POST /api/v1/projects/{project}/rule-sheet",
    # B0.20 module B: the governing bye-law of an option.
    "GET /api/v1/projects/{project}/governing",
    "POST /api/v1/projects/{project}/governing",
    # B0.7: the trace of a change in an option.
    "GET /api/v1/projects/{project}/trace/{sequence}",
    # B0.9: the ready list of an option.
    "GET /api/v1/projects/{project}/ready",
}

# Routes that name a sheet of the account's library (B0.6 module F), `sheet` in the identities:
# another account's sheet answers `server.library.sheet_not_found`, as a missing one does.
LIBRARY_ROUTES = {
    "GET /api/v1/rule-sheets/{sheet}/versions/{version}",
}

# Routes that do not take a project: answered for the caller's own account only.
ACCOUNT_ROUTES = {
    "GET /api/v1/health",
    "GET /api/v1/me",
    # B0.6 module J: the operator's module switches for the signed-in account.
    "GET /api/v1/switches",
    # B0.7 module D: which AI model the server has, and the limits.
    "GET /api/v1/ai-model",
    # B0.29: the AI settings and the keys of the signed-in account.
    "GET /api/v1/ai/settings",
    "PUT /api/v1/ai/settings",
    "PUT /api/v1/ai/caps",
    "POST /api/v1/ai/stop",
    "PUT /api/v1/ai/invitation",
    "GET /api/v1/ai/usage",
    "PUT /api/v1/ai/keys/{provider}",
    "DELETE /api/v1/ai/keys/{provider}",
    "POST /api/v1/ai/keys/{provider}/test",
    "GET /api/v1/projects",
    "POST /api/v1/projects",
    # B0.11 module C4: the account's own office layer.
    "GET /api/v1/library/office",
    "PUT /api/v1/library/office",
    # B0.6 module F: the account's own rule sheet library.
    "GET /api/v1/rule-sheets",
    "POST /api/v1/rule-sheets",
    # B0.20 module D: the bye-law database, with the account's own newer versions.
    "GET /api/v1/bye-laws",
    "GET /api/v1/bye-laws/{sheet}",
    # B0.27 T4: the open questions and the orders in English, the same for every account.
    "GET /api/v1/bye-law-questions",
    "GET /api/v1/bye-law-orders/{order}",
    "GET /api/v1/bye-law-orders/{order}/pages/{page}",
    # B0.8 module D2: the reports' health check (template and builders).
    "GET /api/v1/health/reports",
    # B0.9: the self-audit's switch for the account, and its health.
    "GET /api/v1/audit/switch",
    "PUT /api/v1/audit/switch",
    "GET /api/v1/audit/health",
}

# Of these, the ones that need a stored key or a place to seal one (B0.29): an account without
# either is refused by name, and nothing is asked of a provider.
KEY_ROUTES = {
    "PUT /api/v1/ai/keys/{provider}": (503, "server.gateway.no_seal"),
    "DELETE /api/v1/ai/keys/{provider}": (404, "server.gateway.no_key"),
    "POST /api/v1/ai/keys/{provider}/test": (404, "server.gateway.no_key"),
}

CASES: dict[str, Case] = {
    "GET /api/v1/health": lambda c, i: c("GET", "/health"),
    "GET /api/v1/me": lambda c, i: c("GET", "/me"),
    "GET /api/v1/ai-model": lambda c, i: c("GET", "/ai-model"),
    "GET /api/v1/switches": lambda c, i: c("GET", "/switches"),
    # Without a sealing key and without a stored key, so nothing is asked of a provider.
    "GET /api/v1/ai/settings": lambda c, i: c("GET", "/ai/settings"),
    "PUT /api/v1/ai/settings": lambda c, i: c(
        "PUT",
        "/ai/settings",
        json={"pays": None, "model": None, "spare": None, "thought": None, "reply_tokens": None},
    ),
    "PUT /api/v1/ai/caps": lambda c, i: c(
        "PUT", "/ai/caps", json={"run": 150, "day": 500, "month": 3000}
    ),
    "POST /api/v1/ai/stop": lambda c, i: c("POST", "/ai/stop"),
    "PUT /api/v1/ai/invitation": lambda c, i: c("PUT", "/ai/invitation", json={"answered": True}),
    "GET /api/v1/ai/usage": lambda c, i: c("GET", "/ai/usage"),
    "PUT /api/v1/ai/keys/{provider}": lambda c, i: c(
        "PUT", "/ai/keys/anthropic", json={"key": "sk-ant-an-invented-key-of-the-tests"}
    ),
    "DELETE /api/v1/ai/keys/{provider}": lambda c, i: c("DELETE", "/ai/keys/anthropic"),
    "POST /api/v1/ai/keys/{provider}/test": lambda c, i: c("POST", "/ai/keys/anthropic/test"),
    "GET /api/v1/library/office": lambda c, i: c("GET", "/library/office"),
    "PUT /api/v1/library/office": lambda c, i: c(
        "PUT", "/library/office", json={"file": "office.json", "text": _LAYER % "office"}
    ),
    # B0.6 module F: the rule sheet library, a version of a sheet, and a version attached.
    "GET /api/v1/rule-sheets": lambda c, i: c("GET", "/rule-sheets"),
    "POST /api/v1/rule-sheets": lambda c, i: c("POST", "/rule-sheets", json={"sheet": _SHEET}),
    "GET /api/v1/bye-laws": lambda c, i: c("GET", "/bye-laws"),
    "GET /api/v1/bye-laws/{sheet}": lambda c, i: c(
        "GET", "/bye-laws/IN-UP-DA-2025-commercial-office"
    ),
    "GET /api/v1/bye-law-questions": lambda c, i: c("GET", "/bye-law-questions"),
    "GET /api/v1/bye-law-orders/{order}": lambda c, i: c("GET", "/bye-law-orders/kennels"),
    "GET /api/v1/bye-law-orders/{order}/pages/{page}": lambda c, i: c(
        "GET", "/bye-law-orders/kennels/pages/1"
    ),
    "GET /api/v1/rule-sheets/{sheet}/versions/{version}": lambda c, i: c(
        "GET", f"/rule-sheets/{i.get('sheet', NO_SUCH)}/versions/1"
    ),
    "POST /api/v1/projects/{project}/rule-sheet": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/rule-sheet",
        json={"sheet": i.get("sheet", NO_SUCH), "version": 1, **_body(i)},
    ),
    # B0.20 module B: what governs a project, and a person's choice of authority and use.
    "GET /api/v1/projects/{project}/governing": lambda c, i: c(
        "GET", f"/projects/{i['project']}/governing{_opt(i)}"
    ),
    "POST /api/v1/projects/{project}/governing": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/governing",
        json={
            "authority": "Lucknow Development Authority",
            "use": "commercial-office",
            **_body(i),
        },
    ),
    # B0.6 module I: a research job for a place and building category.
    "POST /api/v1/projects/{project}/rules/research": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/rules/research",
        json={"state": "Test State", "city": "Test City", "category": "Residential"},
    ),
    "GET /api/v1/projects/{project}/library": lambda c, i: c(
        "GET", f"/projects/{i['project']}/library"
    ),
    "PUT /api/v1/projects/{project}/library": lambda c, i: c(
        "PUT",
        f"/projects/{i['project']}/library",
        json={"file": "project.json", "text": _LAYER % "project"},
    ),
    # B0.14 T11: the preview of an upgrade of the project's library versions, and the
    # approved upgrade.
    "GET /api/v1/projects/{project}/library/upgrade": lambda c, i: c(
        "GET", f"/projects/{i['project']}/library/upgrade"
    ),
    "POST /api/v1/projects/{project}/library/upgrade": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/library/upgrade",
        json={"approval": _upgrade_approval(c, i), **_body(i)},
    ),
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
        "GET", f"/projects/{i['project']}/state{_opt(i)}"
    ),
    "POST /api/v1/projects/{project}/commands": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/commands",
        json={"command": _set_info("Taken over"), **_body(i)},
    ),
    "POST /api/v1/projects/{project}/undo": lambda c, i: c(
        "POST", f"/projects/{i['project']}/undo", json=_body(i)
    ),
    # B0.14 T12: the engine-version handshake, the first message of a project's link.
    "POST /api/v1/projects/{project}/handshake": lambda c, i: c(
        "POST", f"/projects/{i['project']}/handshake", json={"engine": "0.14.0"}
    ),
    "POST /api/v1/projects/{project}/redo": lambda c, i: c(
        "POST", f"/projects/{i['project']}/redo", json=_body(i)
    ),
    "GET /api/v1/projects/{project}/history": lambda c, i: c(
        "GET", f"/projects/{i['project']}/history?after=0{_opt(i, '&')}"
    ),
    "GET /api/v1/projects/{project}/options": lambda c, i: c(
        "GET", f"/projects/{i['project']}/options"
    ),
    "POST /api/v1/projects/{project}/options": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/options",
        json={"name": "Taken over", **_body(i, "from_option")},
    ),
    "GET /api/v1/projects/{project}/elements": lambda c, i: c(
        "GET", f"/projects/{i['project']}/elements{_opt(i)}"
    ),
    "PATCH /api/v1/projects/{project}/elements": lambda c, i: c(
        "PATCH",
        f"/projects/{i['project']}/elements",
        json={
            "lines": [
                {
                    "element": "project",
                    "property": "arc.name",
                    "value": "Taken over",
                    "changed_at": 0,
                }
            ],
            **_body(i),
        },
    ),
    "GET /api/v1/projects/{project}/elements/readiness": lambda c, i: c(
        "GET", f"/projects/{i['project']}/elements/readiness{_opt(i)}"
    ),
    "GET /api/v1/projects/{project}/elements/health": lambda c, i: c(
        "GET", f"/projects/{i['project']}/elements/health?check=true{_opt(i, '&')}"
    ),
    "POST /api/v1/projects/{project}/elements/rebuild": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/elements/rebuild",
        json={"approval": _approval(c, i), **_body(i)},
    ),
    # B0.13 module B: a person's approval, kept on the server (R16).
    "POST /api/v1/projects/{project}/approvals": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/approvals",
        json={"action": "register.rebuild", **_body(i)},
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
    # B0.8 module D2: reports. A report's identity is its job's, so the leak test offers A1's
    # job as the report.
    "POST /api/v1/projects/{project}/reports": lambda c, i: c(
        "POST", f"/projects/{i['project']}/reports"
    ),
    "GET /api/v1/projects/{project}/reports": lambda c, i: c(
        "GET", f"/projects/{i['project']}/reports"
    ),
    "GET /api/v1/projects/{project}/reports/{report}/pdf": lambda c, i: c(
        "GET", f"/projects/{i['project']}/reports/{i.get('job', NO_SUCH)}/pdf"
    ),
    "GET /api/v1/projects/{project}/reports/{report}/xlsx": lambda c, i: c(
        "GET", f"/projects/{i['project']}/reports/{i.get('job', NO_SUCH)}/xlsx"
    ),
    "GET /api/v1/health/reports": lambda c, i: c("GET", "/health/reports"),
    # B0.7: the agents of a project, their runs, and the agent door, which a person's sign-in
    # does not open.
    "GET /api/v1/projects/{project}/agents": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agents"
    ),
    "POST /api/v1/projects/{project}/agents": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agents", json=_AGENT
    ),
    "PUT /api/v1/projects/{project}/agents/{agent}": lambda c, i: c(
        "PUT", f"/projects/{i['project']}/agents/{i.get('agent', 'probe')}", json=_AGENT
    ),
    "GET /api/v1/projects/{project}/agents/{agent}/workspace": lambda c, i: c("GET", _space(i)),
    "PUT /api/v1/projects/{project}/agents/{agent}/workspace": lambda c, i: c(
        "PUT", _space(i), json={**_CONTENT, "base": 1, "enabled": True}
    ),
    "POST /api/v1/projects/{project}/agents/{agent}/workspace/back": lambda c, i: c(
        "POST", _space(i, "/back"), json={"base": 1, "version": 1}
    ),
    "POST /api/v1/projects/{project}/agents/{agent}/workspace/try": lambda c, i: c(
        "POST", _space(i, "/try"), json={**_CONTENT, "base": 1, "request": "Probe"}
    ),
    "GET /api/v1/projects/{project}/agents/{agent}/log": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agents/{i.get('agent', 'probe')}/log"
    ),
    "POST /api/v1/projects/{project}/agent-runs": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-runs", json={"request": "Probe"}
    ),
    "GET /api/v1/projects/{project}/agent-runs": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent-runs"
    ),
    "GET /api/v1/projects/{project}/agent-work": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent-work"
    ),
    "GET /api/v1/projects/{project}/agent-runs/{run}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}"
    ),
    "GET /api/v1/projects/{project}/agent-runs/{run}/tasks/{number}/shapes": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/tasks/1/shapes"
    ),
    "GET /api/v1/projects/{project}/agent-runs/{run}/tasks/{number}/picture": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/tasks/1/picture"
    ),
    # The address of outside assistants: a person's sign-in finds nothing there (B0.7 V23).
    "POST /api/v1/mcp": lambda c, i: c(
        "POST", "/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
    ),
    # B0.29: the tool servers of a project. The address leads nowhere outside.
    "GET /api/v1/projects/{project}/tool-servers": lambda c, i: c(
        "GET", f"/projects/{i['project']}/tool-servers"
    ),
    "POST /api/v1/projects/{project}/tool-servers": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/tool-servers",
        json={"name": "Probe", "address": "https://127.0.0.1/"},
    ),
    "POST /api/v1/projects/{project}/tool-servers/{server}/look": lambda c, i: c(
        "POST", f"/projects/{i['project']}/tool-servers/probe/look"
    ),
    "DELETE /api/v1/projects/{project}/tool-servers/{server}": lambda c, i: c(
        "DELETE", f"/projects/{i['project']}/tool-servers/probe"
    ),
    "PUT /api/v1/projects/{project}/tool-servers/{server}/tools/{tool}": lambda c, i: c(
        "PUT",
        f"/projects/{i['project']}/tool-servers/probe/tools/probe",
        json={"fingerprint": "0" * 64, "fields": [], "agents": []},
    ),
    # B0.29: privacy, talks and the log of a project's AI.
    "GET /api/v1/projects/{project}/ai-privacy": lambda c, i: c(
        "GET", f"/projects/{i['project']}/ai-privacy"
    ),
    "PUT /api/v1/projects/{project}/ai-privacy": lambda c, i: c(
        "PUT", f"/projects/{i['project']}/ai-privacy", json={"off": True}
    ),
    "GET /api/v1/projects/{project}/ai-privacy/sent/{sent}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/ai-privacy/sent/{i.get('sent', NO_SUCH)}"
    ),
    "GET /api/v1/projects/{project}/talks": lambda c, i: c(
        "GET", f"/projects/{i['project']}/talks"
    ),
    "GET /api/v1/projects/{project}/talks/file": lambda c, i: c(
        "GET", f"/projects/{i['project']}/talks/file"
    ),
    "DELETE /api/v1/projects/{project}/talks/{talk}": lambda c, i: c(
        "DELETE", f"/projects/{i['project']}/talks/{i.get('run', NO_SUCH)}"
    ),
    "DELETE /api/v1/projects/{project}/talks": lambda c, i: c(
        "DELETE", f"/projects/{i['project']}/talks"
    ),
    "GET /api/v1/projects/{project}/ai-log": lambda c, i: c(
        "GET", f"/projects/{i['project']}/ai-log"
    ),
    "GET /api/v1/projects/{project}/ai-log/file": lambda c, i: c(
        "GET", f"/projects/{i['project']}/ai-log/file"
    ),
    "POST /api/v1/projects/{project}/agent-connections": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-connections", json={"label": "Leak case"}
    ),
    "POST /api/v1/projects/{project}/agent-runs/{run}/stop": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/stop"
    ),
    "POST /api/v1/projects/{project}/agent-runs/{run}/keep": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/keep", json={}
    ),
    "POST /api/v1/projects/{project}/agent-runs/{run}/back": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/back"
    ),
    "POST /api/v1/projects/{project}/agent-runs/{run}/discard": lambda c, i: c(
        "POST", f"/projects/{i['project']}/agent-runs/{i.get('run', NO_SUCH)}/discard"
    ),
    "GET /api/v1/projects/{project}/trace/{sequence}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/trace/1{_opt(i)}"
    ),
    "GET /api/v1/projects/{project}/agent/tools": lambda c, i: c(
        "GET", f"/projects/{i['project']}/agent/tools"
    ),
    "POST /api/v1/projects/{project}/agent/tools": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/agent/tools",
        json={"step": 1, "call": 1, "tool": "site_totals", "arguments": {}},
    ),
    # B0.9: the self-audit. The leak test offers an issue and a repair of A1.
    "GET /api/v1/projects/{project}/issues": lambda c, i: c(
        "GET", f"/projects/{i['project']}/issues"
    ),
    "GET /api/v1/projects/{project}/issues/counts": lambda c, i: c(
        "GET", f"/projects/{i['project']}/issues/counts"
    ),
    "GET /api/v1/projects/{project}/issues/{issue}": lambda c, i: c(
        "GET", f"/projects/{i['project']}/issues/{i.get('issue', NO_SUCH)}"
    ),
    "POST /api/v1/projects/{project}/issues/{issue}/fix": lambda c, i: c(
        "POST", f"/projects/{i['project']}/issues/{i.get('issue', NO_SUCH)}/fix"
    ),
    "POST /api/v1/projects/{project}/issues/{issue}/dismiss": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/issues/{i.get('issue', NO_SUCH)}/dismiss",
        json={"reason": "Probe"},
    ),
    "POST /api/v1/projects/{project}/issues/{issue}/reopen": lambda c, i: c(
        "POST", f"/projects/{i['project']}/issues/{i.get('issue', NO_SUCH)}/reopen"
    ),
    "POST /api/v1/projects/{project}/issues/{issue}/open-earlier": lambda c, i: c(
        "POST", f"/projects/{i['project']}/issues/{i.get('issue', NO_SUCH)}/open-earlier"
    ),
    "GET /api/v1/projects/{project}/repairs": lambda c, i: c(
        "GET", f"/projects/{i['project']}/repairs"
    ),
    "POST /api/v1/projects/{project}/repairs/{number}/keep": lambda c, i: c(
        "POST", f"/projects/{i['project']}/repairs/{i.get('repair', NO_SUCH)}/keep"
    ),
    "POST /api/v1/projects/{project}/repairs/{number}/refuse": lambda c, i: c(
        "POST", f"/projects/{i['project']}/repairs/{i.get('repair', NO_SUCH)}/refuse"
    ),
    "POST /api/v1/projects/{project}/audits": lambda c, i: c(
        "POST", f"/projects/{i['project']}/audits"
    ),
    "POST /api/v1/projects/{project}/faults": lambda c, i: c(
        "POST",
        f"/projects/{i['project']}/faults",
        json={"module": "web.rules", "code": "web.rules.panel_failed"},
    ),
    "GET /api/v1/projects/{project}/ready": lambda c, i: c(
        "GET", f"/projects/{i['project']}/ready{_opt(i)}"
    ),
    "GET /api/v1/audit/switch": lambda c, i: c("GET", "/audit/switch"),
    "PUT /api/v1/audit/switch": lambda c, i: c("PUT", "/audit/switch", json={"on": True}),
    "GET /api/v1/audit/health": lambda c, i: c("GET", "/audit/health"),
}


def route_keys(app: Any) -> set[str]:
    """`METHOD /path` for every route the server publishes, from its own route list: the
    OpenAPI description FastAPI builds from the routes, made afresh on each call. (The server
    does not serve that description; it is read here in the test only.)"""
    app.openapi_schema = None
    paths = app.openapi()["paths"]
    return {f"{method.upper()} {path}" for path, methods in paths.items() for method in methods}
