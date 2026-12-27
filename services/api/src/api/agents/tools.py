"""The tools (B0.7 D5; R1, R2, R18): one for each command and question of the core, taken from
the core's own schema, and a few of the team's own. Every one has a label that says who may
have it; a command without a label is not offered, and a check names it.

No tool has a parameter for an account, a project or an option: the token names them. A command
that makes something has no parameter for the new identity either: the server gives it.
"""

import json
from dataclasses import dataclass, replace
from functools import cache
from importlib.resources import files
from typing import Any

PARAMETER = "parameter"  # any worker may have it
GEOMETRY = "geometry"  # takes coordinates or sizes of a shape: outside assistants only (D-166)
PERSON = "person"  # no agent: approvals, and the facts and rules the work is checked against
SCREEN = "screen"  # a question only a screen asks; not offered
TEAM = "team"  # a step of the supervisor's work
WORK = "work"  # a step of a worker's work

COMMANDS: dict[str, str] = {
    "adjacency.set": PARAMETER,
    "block.add": GEOMETRY,
    "grid.set": GEOMETRY,
    "level.add": GEOMETRY,
    "lod.set_target": PARAMETER,
    "object.delete": PARAMETER,
    "object.reparent": PARAMETER,
    "object.set_outline": GEOMETRY,
    "object.set_parameter": PARAMETER,
    "object.set_properties": GEOMETRY,  # a width or a depth is a property too
    "object.transform": GEOMETRY,
    "programme.set": PARAMETER,
    "project.set_info": PERSON,
    "project.set_stage": PERSON,
    "project.set_drawing_scale": PERSON,
    "project.upgrade_catalogue": PERSON,
    "property.confirm": PERSON,
    "property.define": PARAMETER,
    "property.retire": PARAMETER,
    "rules.answer": PERSON,
    "rules.attach": PERSON,
    "rules.confirm": PERSON,
    "rules.correct": PERSON,
    "rules.detach": PERSON,
    "rules.govern": PERSON,
    "rules.mark_unverified": PERSON,
    "rules.restore": PERSON,
    "rules.set_facts": PERSON,
    "rules.update": PERSON,
    "site.set_bend": PERSON,
    "site.set_edge": PERSON,
    "site.set_front": PERSON,
    "site.set_location": PERSON,
    "site.set_plot": PERSON,
    "site.set_side": PERSON,
    "sketch.add": GEOMETRY,
    "sketch.promote": PARAMETER,
    "space.add": PARAMETER,
    "space.link": PARAMETER,
    "space.place": GEOMETRY,
    "space.reshape": GEOMETRY,
    "zone.add": PARAMETER,
    "layer.keep_set": PERSON,
    "layer.lock": PERSON,
    "view.add_section": PARAMETER,
    "view.delete": PERSON,
    "view.set": PERSON,
}

# The commands that make something: the server gives the identity.
CREATES = (
    *("block.add", "level.add", "sketch.add", "space.add", "space.place", "zone.add"),
    "view.add_section",
)

# Each question: its label, the definition of its arguments in the core's schema, and its words.
QUESTIONS: dict[str, tuple[str, str | None, str]] = {
    "object": (PARAMETER, "IdArgs", "One object: its parameters and its computed values."),
    "children": (PARAMETER, "IdArgs", "The objects inside one object, or inside `site`."),
    "site_totals": (PARAMETER, None, "Plot area, floor area, ground coverage and height."),
    "history": (
        PARAMETER,
        "HistoryArgs",
        "Changes of this option, from a sequence, at most `limit`.",
    ),
    "options": (SCREEN, None, ""),
    "site": (PARAMETER, None, "The plot, its edges and the location."),
    "site.sides": (
        PARAMETER,
        None,
        "The sides of the plot by letter, as the person sees them: length, role, road, and "
        "whether the role was worked out. Speak of a side by its letter.",
    ),
    "steps": (SCREEN, None, ""),
    "project": (PARAMETER, None, "The project's own settings."),
    "elements": (PARAMETER, "ElementsArgs", "The elements with their values and open questions."),
    "readiness": (PARAMETER, "ReadinessArgs", "The level each element has reached."),
    "definitions": (PARAMETER, None, "The project's own properties."),
    "show": (SCREEN, "ShowArgs", ""),
    "read": (SCREEN, "ReadArgs", ""),
    "element_properties": (PARAMETER, "ElementArgs", "The properties of one element."),
    "read_property": (SCREEN, "ReadPropertyArgs", ""),
    "space": (PARAMETER, "IdArgs", "One room: its area and its links."),
    "grid": (PARAMETER, "IdArgs", "The lines and bays of a grid."),
    "programme.from_template": (PARAMETER, "FromTemplateArgs", "A programme from a template."),
    "programme.totals": (PARAMETER, "TotalsArgs", "The areas a programme asks for."),
    "programme.comparison": (
        PARAMETER,
        "ComparisonArgs",
        "What the programme asks for beside what is drawn, by room, department and storey.",
    ),
    "programme.read_table": (SCREEN, "ReadTableArgs", ""),
    "programme.difference": (SCREEN, "DifferenceArgs", ""),
    "programme.table": (SCREEN, None, ""),
    "adjacency.score": (PARAMETER, "LayoutArgs", "How well a layout keeps rooms near each other."),
    "planning.conflicts": (SCREEN, "ConflictsArgs", ""),
    "grid.propose": (PARAMETER, "ProposeArgs", "Structural grids that suit the programme."),
    "planning.snap": (SCREEN, "SnapArgs", ""),
    "planning.snap_move": (SCREEN, "SnapMoveArgs", ""),
    "grid.start": (SCREEN, "GridStartArgs", ""),
    "layout.check": (PARAMETER, "LayoutArgs", "The checks of a layout of rooms."),
    "templates": (PARAMETER, None, "The programme templates."),
    "relations": (PARAMETER, None, "Which space types belong near each other."),
    "space_types": (PARAMETER, None, "The types of space."),
    "links": (SCREEN, None, ""),
    "fingerprints": (SCREEN, None, ""),
    "pin": (SCREEN, None, ""),
    "kind_definitions": (SCREEN, None, ""),
    "report_data": (SCREEN, "ReportArgs", ""),
    "drawing": (SCREEN, "DrawingArgs", ""),
    "rules.load": (SCREEN, "LoadArgs", ""),
    "rules.resolve": (SCREEN, "SheetArgs", ""),
    "rules.envelope": (PARAMETER, None, "The buildable shape after the setbacks, and its area."),
    "rules.permissible": (
        PARAMETER,
        None,
        "The floor area, coverage and height the bye-law allows.",
    ),
    "rules.room_minimum": (SCREEN, "SheetArgs", ""),
    "rules.check": (PARAMETER, None, "The model compared with the bye-law, rule by rule."),
    "rules.results": (PARAMETER, None, "Every rule result: what is allowed, what is used."),
    "rules.update_preview": (SCREEN, "SheetArgs", ""),
    "rules.governing": (PARAMETER, "IdArgs", "Which bye-law governs `site` or an object."),
    "rules.table": (PARAMETER, None, "The bye-law's values in words."),
    "annotations.plan": (SCREEN, "PlanLabelsArgs", ""),
    "annotations.sheet": (SCREEN, "SheetTextArgs", ""),
    "massing.propose": (
        PARAMETER,
        "MassingArgs",
        "Up to three massings inside the buildable shape: you choose how many equal elements,"
        " their floors and the share of the permitted floor area. Put one in the model with"
        " massing.apply and its number.",
    ),
    "massing.met": (PARAMETER, "MetArgs", "Whether the model gives what was asked for."),
    # `option.check` holds its answer already.
    "massing.look": (SCREEN, None, ""),
    "views": (PARAMETER, None, "The views of the project: plans, elevations, sections, 3D."),
    "layers": (
        PARAMETER,
        None,
        "The locked layers, which only a person unlocks, and the kept sets.",
    ),
    "view.drawing": (
        PARAMETER,
        "ViewDrawingArgs",
        "An elevation or a section by its key from `views`, or a section by its line: what is cut and seen,"
        " the levels, the rooms cut with their heights, and the height the bye-law allows.",
    ),
    "view.plan": (
        PARAMETER,
        "ViewPlanArgs",
        "What a plan of the list `views` shows, by its key: the height it is cut at, the rooms on it,"
        " and the elements that lie wholly below or above.",
    ),
    "proposal.shapes": (SCREEN, None, ""),
    "proposal.difference": (SCREEN, "ProposalDifferenceArgs", ""),
}

_TEXT = {"type": "string", "minLength": 1, "maxLength": 2000}
_ASKED: dict[str, Any] = {
    "type": "object",
    "description": "What the result must have. Leave out what was not asked for.",
    "properties": {
        "blocks": {"type": "integer", "minimum": 1, "maximum": 6, "description": "Elements."},
        "floors": {"type": "integer", "minimum": 1, "maximum": 100},
        "most_floors": {"type": "integer", "minimum": 1, "maximum": 100},
        "least_share": {
            "type": "number",
            "minimum": 0,
            "maximum": 1,
            "description": "The least share of the permitted floor area.",
        },
    },
    "additionalProperties": False,
}


def _object(required: list[str], **properties: Any) -> dict[str, Any]:
    return {
        "type": "object",
        "properties": properties,
        "required": required,
        "additionalProperties": False,
    }


TASK: dict[str, Any] = _object(
    ["agent", "title", "text"],
    agent={"type": "string", "description": "The worker's id.", "minLength": 1, "maxLength": 40},
    title={"type": "string", "minLength": 1, "maxLength": 120},
    text={**_TEXT, "description": "What to do, in words."},
    asked=_ASKED,
    after={
        "type": "integer",
        "minimum": 1,
        "maximum": 8,
        "description": "The number of an earlier task. This one begins when that one is done, and"
        " works on what it made. Tasks are numbered from 1, in the order you give them, through"
        " both rounds.",
    },
)


def _words(most: int, description: str) -> dict[str, Any]:
    return {"type": "string", "minLength": 1, "maxLength": most, "description": description}


# The one tool that turns the person's own words into rows (B0.15 R21): the code reads the words.
FROM_BRIEF = "programme.propose"
_BRIEF_ROW = _object(
    ["words", "type"],
    words=_words(300, "The piece of the brief that asks for this room, copied exactly."),
    type=_words(60, "The space type, from space_types."),
    name=_words(80, "The room's own name, as these words give it."),
    count=_words(60, "How many, copied from these words as written."),
    area=_words(60, "The area with its unit, copied from these words as written."),
    size=_words(60, "The width by the depth, copied from these words as written."),
    unit=_words(80, "The department, as the brief names it."),
    level=_words(40, "The storey, as the brief names it."),
)

OWN: dict[str, tuple[str, str, dict[str, Any]]] = {
    FROM_BRIEF: (
        PARAMETER,
        "Adds rows to the programme from the person's brief. Give for each room the words of the"
        " brief it stands in; the figures are read there. Answers what was added and what was"
        " refused, with the reason.",
        _object(
            [],
            rows={"type": "array", "minItems": 1, "maxItems": 60, "items": _BRIEF_ROW},
            circulation=_words(120, "The words of the brief that give a share of circulation."),
        ),
    ),
    "massing.apply": (
        PARAMETER,
        "Puts one candidate of your last massing.propose in the model, by its number.",
        _object(["candidate"], candidate={"type": "integer", "minimum": 1, "maximum": 3}),
    ),
    "option.check": (
        PARAMETER,
        "What the verifier will find: each broken rule with its clause, limit and value.",
        _object([]),
    ),
    "report.generate": (
        PARAMETER,
        "Makes the feasibility report of the model as it is now, and answers when it is ready.",
        _object([]),
    ),
    "submission.check": (
        PARAMETER,
        "What is missing, broken or not checked before the design is handed in, each with its"
        " source. `counts` says how long each list is; the first twelve entries of each are given,"
        " and the panel Issues shows them all. Advice: it never says that a design may be handed in.",
        _object([]),
    ),
    "task.finish": (
        WORK,
        "Says your task is finished, in a few plain sentences. Name only figures a tool gave you.",
        _object(["summary"], summary=_TEXT),
    ),
    "team.assign": (
        TEAM,
        "Gives tasks to workers. They work side by side, or after another task, and report back.",
        _object(["tasks"], tasks={"type": "array", "minItems": 1, "maxItems": 8, "items": TASK}),
    ),
    "team.finish": (
        TEAM,
        "Ends the run: the number of the task you recommend, if any, and why.",
        _object(
            ["summary"],
            recommended={"type": ["integer", "null"], "minimum": 1},
            summary=_TEXT,
        ),
    ),
    "team.propose_agent": (
        TEAM,
        "Proposes a new worker. A person must switch it on before it can work.",
        _object(
            ["name", "purpose", "method", "tools"],
            name={"type": "string", "minLength": 2, "maxLength": 60},
            purpose={"type": "string", "minLength": 1, "maxLength": 300},
            method={"type": "string", "minLength": 1, "maxLength": 4000},
            tools={
                "type": "array",
                "minItems": 1,
                "maxItems": 40,
                "items": {"type": "string", "maxLength": 100},
            },
        ),
    ),
}

COMMAND, QUESTION, TEAM_OWN = "command", "question", "own"


@dataclass(frozen=True)
class Tool:
    """One tool: its name, label, words for the model, arguments, and what it is in the core."""

    name: str
    label: str
    description: str
    parameters: dict[str, Any]
    kind: str

    @property
    def writes(self) -> bool:
        return self.kind == COMMAND or self.name in ("massing.apply", FROM_BRIEF)

    def shown(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "parameters": self.parameters,
            "label": self.label,
            "writes": self.writes,
        }


@cache
def core_schema() -> dict[str, Any]:
    text = (files("api.agents") / "core_tools.json").read_text(encoding="utf-8")
    found: dict[str, Any] = json.loads(text)
    return found


def _used(node: Any, defs: dict[str, Any], found: dict[str, Any]) -> None:
    """Collects the definitions `node` refers to, and those they refer to."""
    if isinstance(node, dict):
        ref = node.get("$ref")
        if isinstance(ref, str):
            name = ref.removeprefix("#/$defs/")
            if name not in found:
                found[name] = defs[name]
                _used(defs[name], defs, found)
        for value in node.values():
            _used(value, defs, found)
    elif isinstance(node, list):
        for value in node:
            _used(value, defs, found)


def _parameters(definition: str | None, without: tuple[str, ...] = ()) -> dict[str, Any]:
    if definition is None:
        return _object([])
    defs = core_schema()["$defs"]
    shape = dict(defs[definition])
    shape.pop("description", None)
    shape["properties"] = {k: v for k, v in shape.get("properties", {}).items() if k not in without}
    if "required" in shape:
        shape["required"] = [k for k in shape["required"] if k not in without]
    shape["additionalProperties"] = False
    found: dict[str, Any] = {}
    _used(shape["properties"], defs, found)
    if found:
        shape["$defs"] = found
    return shape


def unlabelled() -> list[str]:
    """The commands and questions of the core that no label names (R18)."""
    core = core_schema()
    return sorted(
        [n for n in core["commands"] if n not in COMMANDS]
        + [n for n in core["queries"] if n not in QUESTIONS]
    )


def _command(name: str) -> Tool:
    definition = core_schema()["commands"][name]["$ref"].removeprefix("#/$defs/")
    words = str(core_schema()["$defs"][definition].get("description", name))
    return Tool(
        name,
        COMMANDS[name],
        " ".join(words.split()).replace("`", ""),
        _parameters(definition, ("id",) if name in CREATES else ()),
        COMMAND,
    )


@cache
def registry() -> dict[str, Tool]:
    """Every tool, by name. A command or question of the core without a label is left out, and
    so is one the core no longer has."""
    core = core_schema()
    found = {n: _command(n) for n in COMMANDS if n in core["commands"]}
    for name, (label, definition, words) in QUESTIONS.items():
        if name in core["queries"]:
            parameters = _parameters(None if label == SCREEN else definition)
            found[name] = Tool(name, label, words, parameters, QUESTION)
    for name, (label, words, schema) in OWN.items():
        found[name] = Tool(name, label, words, schema, TEAM_OWN)
    return found


# What an agent of ours may not give, though the tool is its own (INV-09b): each argument below is
# read by the words here, and one with none is not offered. An outside assistant has the whole tool.
NARROW: dict[str, dict[str, dict[str, Any] | None]] = {
    "object.set_parameter": {
        "name": {
            "type": "string",
            "enum": ["name", "use", "label", "floors", "target_area"],
            "description": "Parameter name.",
        }
    },
    "adjacency.score": {"layout": {"type": "string", "description": "The level's identity."}},
    "layout.check": {"layout": {"type": "string", "description": "The level's identity."}},
    "grid.propose": {"footprint": None, "wall": None},
    # An agent names a view; where a section is cut by figures is a person's to say (B0.28).
    "view.drawing": {"section": None},
}


# The tools that take a programme. The clear height a row wants is a person's to give (B0.15): an
# agent of ours is not offered it, and the door carries it over (`keep_heights`).
WITH_ROWS = ("programme.set", "programme.totals", "grid.propose")


def _rows(arguments: dict[str, Any]) -> list[dict[str, Any]]:
    programme = arguments.get("programme")
    rows = programme.get("rows") if isinstance(programme, dict) else None
    return [r for r in rows if isinstance(r, dict)] if isinstance(rows, list) else []


def gives_height(name: str, arguments: dict[str, Any]) -> bool:
    """Whether a row gives a height, or is written so that it cannot be seen that none does: a
    question of the core would take a programme or a row without its field names."""
    if name not in WITH_ROWS or arguments.get("programme") is None:
        return False
    programme = arguments["programme"]
    rows = programme.get("rows") if isinstance(programme, dict) else None
    if not isinstance(rows, list):
        return True
    return any(not isinstance(r, dict) or "height" in r for r in rows)


def row_names(now: dict[str, Any]) -> frozenset[str]:
    """The names of the programme's rows in the project `now`."""
    return frozenset(r["name"] for r in _rows(now) if isinstance(r.get("name"), str))


def keep_heights(arguments: dict[str, Any], now: dict[str, Any]) -> dict[str, Any]:
    """The arguments of `programme.set` with the clear height each row has in the project
    `now`, for the rows that stay. A row takes the height of one old row, the one equal to it
    in all else first, then the next of the same name, type, department and storey."""

    def named(row: dict[str, Any]) -> str:
        # "A/B" and "A / B" are one department, as the core reads them.
        unit = row.get("unit")
        parts = [p.strip() for p in unit.split("/")] if isinstance(unit, str) else []
        rest = [row.get(k) for k in ("name", "type", "level")]
        return json.dumps([*rest, [p for p in parts if p]])

    def plain(value: Any) -> Any:
        # 5 and 5.0 are one figure.
        if isinstance(value, dict):
            return {k: plain(v) for k, v in value.items() if v is not None}
        if isinstance(value, list):
            return [plain(v) for v in value]
        # A longer whole number is no float; the core refuses it.
        return float(value) if type(value) is int and abs(value) <= 2**53 else value

    def whole(row: dict[str, Any]) -> str:
        return json.dumps(plain({**row, "height": None}), sort_keys=True)

    left = _rows(now)
    if not any("height" in r for r in left) or not _rows(arguments):
        return arguments
    programme = arguments["programme"]
    rows = list(programme["rows"])
    waiting = [i for i, r in enumerate(rows) if isinstance(r, dict)]
    for key in (whole, named):
        old: dict[str, list[dict[str, Any]]] = {}
        for r in left:
            old.setdefault(key(r), []).append(r)
        still = []
        for i in waiting:
            found = old.get(key(rows[i]))
            if not found:
                still.append(i)
                continue
            was = found.pop(0)
            if "height" in was:
                rows[i] = {**rows[i], "height": was["height"]}
        waiting, left = still, [r for rs in old.values() for r in rs]
    return {**arguments, "programme": {**programme, "rows": rows}}


def narrowed(tool: Tool) -> Tool:
    """The tool as an agent of ours has it: no height, level, size or position."""
    if tool.name not in NARROW and tool.name not in WITH_ROWS:
        return tool
    properties = {**tool.parameters["properties"], **NARROW.get(tool.name, {})}
    shape = {k: v for k, v in tool.parameters.items() if k != "$defs"}
    shape["properties"] = {k: v for k, v in properties.items() if v is not None}
    found: dict[str, Any] = {}
    _used(shape["properties"], tool.parameters.get("$defs", {}), found)
    if tool.name in WITH_ROWS:
        for n, d in found.items():
            if "area_type" in d.get("properties", {}):
                kept = {k: v for k, v in d["properties"].items() if k != "height"}
                found[n] = {**d, "properties": kept}
    return replace(tool, parameters={**shape, **({"$defs": found} if found else {})})


def choices() -> list[Tool]:
    """The tools a person may tick for an agent."""
    return [t for t in registry().values() if t.label == PARAMETER]


def outside() -> list[Tool]:
    """The tools an outside assistant has: a worker's, and those that take coordinates. It has no
    brief of a person that the server could read its words in."""
    mine = (PARAMETER, GEOMETRY)
    return [t for t in registry().values() if t.label in mine and t.name != FROM_BRIEF]


def only_brief(names: list[str]) -> bool:
    """Whether an agent with these tools can change nothing but the programme, from a brief: such
    work needs no plot, and no bye-law has anything to say of it (B0.15 R23)."""
    known = registry()
    return [n for n in names if n in known and known[n].writes] == [FROM_BRIEF]


TYPES: dict[str, type | tuple[type, ...]] = {
    "object": dict,
    "array": list,
    "string": str,
    "integer": int,
    "number": (int, float),
    "boolean": bool,
    "null": type(None),
}


def fault(
    schema: dict[str, Any], value: Any, at: str = "arguments", deep: bool = True
) -> str | None:
    """The first thing wrong with `value` by `schema`, in words that never repeat the value; none
    when it is accepted. Reads what the tools' own schemas use. Without `deep`, only the names of
    the arguments are read: the core checks the rest of its own commands and questions."""
    kinds = schema.get("type", "object" if "properties" in schema else None)
    if kinds is not None:
        names = kinds if isinstance(kinds, list) else [kinds]
        right = any(
            isinstance(value, TYPES[n]) and (n == "boolean" or not isinstance(value, bool))
            for n in names
        )
        if not right:
            return f"{at} must be {' or '.join(names)}"
    if "enum" in schema and value not in schema["enum"]:
        return f"{at} must be one of {', '.join(map(str, schema['enum']))}"
    if isinstance(value, dict):
        properties = schema.get("properties", {})
        for name in schema.get("required", []):
            if name not in value:
                return f"{at}: {name} is missing"
        if schema.get("additionalProperties") is False:
            for name in value:
                if name not in properties:
                    return f"{at}: there is no argument {str(name)[:40]!r}"
        if deep:
            for name, inner in value.items():
                found = fault(properties.get(name, {}), inner, name)
                if found:
                    return found
    if isinstance(value, str) and not (
        schema.get("minLength", 0) <= len(value) <= schema.get("maxLength", len(value))
    ):
        return f"{at} is too long" if value else f"{at} is empty"
    if isinstance(value, list):
        if not schema.get("minItems", 0) <= len(value) <= schema.get("maxItems", len(value)):
            return f"{at} has too few or too many items"
        for item in value:
            found = fault(schema.get("items", {}), item, at)
            if found:
                return found
    if isinstance(value, int | float) and not isinstance(value, bool):
        low, high = schema.get("minimum", value), schema.get("maximum", value)
        if not low <= value <= high:
            return f"{at} must be {low} to {high}"
    return None
