"""The three register tools B0.7 gives agents (B0.11 module E; R29, V31; D-099).

Each tool is a definition, meaning a name, words for the model and the JSON schema of its
arguments, and the one `server.register` route it reaches. `request` checks the arguments and
builds that route's request for the project the agent run is bound to. A tool has no parameter
for a project or an account (`python-services` rule): B0.7's runtime supplies the project
from the run and calls the route with the run's own token. So an agent's edit is an ordinary
`object.set_properties` command, checked by the core and kept in the history. There is no
tool for the rebuild or the health check: a rebuild waits for a person (D-079).
"""

from dataclasses import dataclass
from typing import Any
from urllib.parse import urlencode

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from api.routes.elements import Line


class ToolError(ValueError):
    """Arguments a tool refuses, or a tool that does not exist. The message is safe to give
    back to the model: it names the fault, never a value."""


class _Filter(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Only the elements with a question open.
    needs_input: bool = False


class _Find(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: str | None = Field(None, min_length=1, max_length=64)
    filter: _Filter = Field(default_factory=_Filter)


class _Readiness(BaseModel):
    model_config = ConfigDict(extra="forbid")
    element: str | None = Field(None, min_length=1, max_length=64)


class _Set(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lines: list[Line] = Field(min_length=1, max_length=1000)


@dataclass(frozen=True)
class Tool:
    """One tool: its name, its words for the model, its arguments' schema, and its route."""

    name: str
    description: str
    parameters: dict[str, Any]
    method: str
    # The route under `/projects/<project>`.
    path: str


_ARGS: dict[str, type[BaseModel]] = {
    "elements.find": _Find,
    "elements.readiness": _Readiness,
    "elements.set": _Set,
}

TOOLS: tuple[Tool, ...] = (
    Tool(
        "elements.find",
        "List the open option's elements from the register: name, kind, the level reached and "
        "the target, values and open questions. Give a kind such as 'block' to list only that "
        "kind, and filter.needs_input to list only elements with a question open.",
        _Find.model_json_schema(),
        "GET",
        "/elements",
    ),
    Tool(
        "elements.readiness",
        "The level each element has reached and the questions that stand before its target, "
        "worked out by the core. Give an element to ask about that one alone.",
        _Readiness.model_json_schema(),
        "GET",
        "/elements/readiness",
    ),
    Tool(
        "elements.set",
        "Set property values, as one change. Each line names the element, the property, the "
        "value in SI units (arc.grid.rotation in radians) and the element's changed_at as read "
        "from elements.find. Your values are marked proposed until a person "
        "confirms them; a refused line refuses all.",
        _Set.model_json_schema(),
        "PATCH",
        "/elements",
    ),
)

_BY_NAME = {t.name: t for t in TOOLS}


def request(name: str, args: dict[str, Any], project: str) -> tuple[str, str, Any]:
    """The route request for tool `name` with `args`, on `project` (the run's, never the
    model's): method, path under the server's prefix, and JSON body or None. Raises
    `ToolError` for an unknown tool or arguments its schema refuses."""
    tool = _BY_NAME.get(name)
    if tool is None:
        raise ToolError(f"There is no tool called {name}.")
    try:
        parsed = _ARGS[name].model_validate(args)
    except ValidationError as error:
        where = ", ".join(".".join(str(p) for p in e["loc"]) or "arguments" for e in error.errors())
        raise ToolError(f"{name}: these arguments are not accepted: {where}.") from None
    path = f"/projects/{project}{tool.path}"
    if isinstance(parsed, _Find):
        query = {"kind": parsed.kind} if parsed.kind is not None else {}
        if parsed.filter.needs_input:
            query["needs_input"] = "true"
        return tool.method, path + (f"?{urlencode(query)}" if query else ""), None
    if isinstance(parsed, _Readiness):
        query = {"element": parsed.element} if parsed.element is not None else {}
        return tool.method, path + (f"?{urlencode(query)}" if query else ""), None
    assert isinstance(parsed, _Set)
    return tool.method, path, {"lines": [line.model_dump() for line in parsed.lines]}
