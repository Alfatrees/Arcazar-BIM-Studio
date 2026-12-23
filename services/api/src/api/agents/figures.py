"""Figures in an agent's words (B0.7; R7). An agent points to a figure an answer of the core gave,
`{option.check shares.coverage}`, and the core writes it in the project's units. A figure it types
itself must be one the core gave, of the same kind: 480 m² of coverage is not a height of 480 m."""

import re
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from api.core import Model

AREA, LENGTH, RATIO, PERCENT = "area", "length", "ratio", "percent"
COUNT = "count"  # of elements, floors or tasks: never a length or an area

# The kind of a figure by the last names on its way: `check.height.used` is a length.
_KINDS = {
    "coverage_share": PERCENT,
    "share": PERCENT,
    "least_share": PERCENT,
    "floor_area_ratio": RATIO,
    "ground_coverage": PERCENT,
    "far_achieved": RATIO,
    "coverage": AREA,
    "far": AREA,
    "height": LENGTH,
    "floor_height": LENGTH,
    "base_level": LENGTH,
    "road_width": LENGTH,
    "greatest_height": LENGTH,
    "plot_perimeter": LENGTH,
    "width": LENGTH,
    "depth": LENGTH,
    "gap": LENGTH,
    "setbacks": LENGTH,
    "elements": COUNT,
    "blocks": COUNT,
    "floors": COUNT,
    "most_floors": COUNT,
    "tasks": COUNT,
    "number": COUNT,
}
# The kind of a figure that an answer names by its rule or its key: a finding, a value used.
_RULES = {"coverage": AREA, "far": AREA, "envelope": AREA, "height": LENGTH}
_KEYS = (
    (("coverage.", "far.purchasable.share"), PERCENT),
    (("far.purchasable.min_road", "road.", "setback.", "height."), LENGTH),
    (("high_rise.",), LENGTH),
    (("far.",), RATIO),
    (("plot.",), AREA),
)
_NAMED = ("value", "limit", "actual")

# A number wherever it stands, also stuck to a word: "approx.9999".
_NUMBER = re.compile(r"(?<!\d)(?<!\d[.,])\d[\d,]*(?:\.\d+)?")
# What holds a digit and is no figure: a unit (m2, sq.m3) and a short label (A1, T12).
_POWER = re.compile(r"(?<![A-Za-z])([cdkm]?m)([23])(?!\w)")
_LABEL = re.compile(r"(?<![A-Za-z0-9])[A-Z]\d{1,2}(?!\w)")
# A clause may be named by its number.
_CLAUSE = re.compile(r"(?:clause|table|rule|part|section|chapter)s?\s*$", re.IGNORECASE)
_POINTER = re.compile(r"\{(task \d+|[a-z_]+(?:\.[a-z_]+)*) ([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)\}")
# Anything written like a pointer, also when it is none.
_BRACES = re.compile(r"\{([^{}]*)\}?")
_FEET, _SQUARE_FEET = Decimal(1) / Decimal("0.3048"), Decimal(1) / Decimal("0.3048") ** 2
# The unit written after a number: its kind, and how many of it one metre or square metre is.
_UNITS = (
    (re.compile(r"[\s-]*(?:ft²|ft2|sq\.?\s?ft|square f)", re.IGNORECASE), AREA, _SQUARE_FEET),
    (re.compile(r"[\s-]*(?:m²|sq\.?\s?m|square m)", re.IGNORECASE), AREA, Decimal(1)),
    (re.compile(r"[\s-]*(?:ft|feet|foot)\b", re.IGNORECASE), LENGTH, _FEET),
    (re.compile(r"[\s-]*(?:m|metres?|meters?)\b"), LENGTH, Decimal(1)),
    (re.compile(r"[\s-]*(?:%|per ?cent)", re.IGNORECASE), PERCENT, Decimal(100)),
)

Known = set[tuple[Decimal, str | None]]


def kind_of(way: tuple[str, ...], holder: Any = None) -> str | None:
    """The kind of the figure at the end of `way`, or none when its names do not say. `holder`
    is what it stands in, which may say it by its rule or its key."""
    if way and way[-1] in _NAMED and isinstance(holder, dict):
        if isinstance(rule := holder.get("rule"), str):
            return _RULES.get(rule)
        if isinstance(key := holder.get("key"), str):
            if key.startswith("room."):
                return AREA if key.endswith(".area") else LENGTH
            return next((kind for starts, kind in _KEYS if key.startswith(starts)), None)
    if "shares" in way:
        return RATIO if way[-1] == "floor_area_ratio" else PERCENT
    for name in reversed(way):
        if name in _KINDS:
            return _KINDS[name]
        if name.endswith("area") or name == "area_outside":
            return AREA
    return None


def _numbers(
    node: Any, found: Known, clauses: set[Decimal], way: tuple[str, ...] = (), holder: Any = None
) -> None:
    """Every number a result gives as a number. A number inside a sentence proves nothing: it may
    be what somebody asked for, or what an agent wrote. A clause's number is a clause's only."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "clause" and isinstance(value, str):
                clauses.update(n for n, _, _, _ in _written(value))
            elif key not in ("sequence", "sequences", "epoch"):
                _numbers(value, found, clauses, (*way, key), node)
    elif isinstance(node, list):
        for value in node:
            _numbers(value, found, clauses, way, holder)
    elif isinstance(node, int | float) and not isinstance(node, bool):
        found.add((Decimal(repr(node)), kind_of(way, holder)))


def _written(text: str) -> list[tuple[Decimal, str, bool, str]]:
    """The numbers written in a text: each with its own words, whether it names a clause, and
    what follows it. What a pointer stands for is not written by the agent."""
    text = _BRACES.sub(lambda m: " " * len(m.group()), text)
    text = _POWER.sub(lambda m: m.group(1) + "²³"[int(m.group(2)) - 2], text)
    text = _LABEL.sub(lambda m: " " * len(m.group()), text)
    found = []
    for match in _NUMBER.finditer(text):
        try:
            value = Decimal(match.group().replace(",", ""))
        except InvalidOperation:
            continue
        clause = _CLAUSE.search(text[: match.start()]) is not None
        found.append((value, match.group(), clause, text[match.end() : match.end() + 12]))
    return found


def wrong_figures(text: str, sources: list[Any]) -> list[str]:
    """The figures of `text` that are in none of the sources, to the decimals written. A share
    may be written in per cent, and a length or an area in feet."""
    known: Known = set()
    clauses: set[Decimal] = set()
    for source in sources:
        _numbers(source, known, clauses)
    return [
        words
        for value, words, clause, after in _written(text)
        if not (clause and value in clauses) and not _known(value, after, known)
    ]


def _known(value: Decimal, after: str, known: Known) -> bool:
    exponent = value.as_tuple().exponent
    if not isinstance(exponent, int) or exponent < -6 or value > 10**12:
        return False
    step = Decimal(1).scaleb(exponent)
    unit = next(((kind, by) for form, kind, by in _UNITS if form.match(after)), None)

    def same(k: Decimal) -> bool:
        return abs(k) <= 10**12 and k.quantize(step, ROUND_HALF_UP) == value

    for k, kind in known:
        if unit is None:
            if same(k) or (k <= 1 and kind != COUNT and same(k * 100)):
                return True
        elif kind is None:
            # Its names do not say what it is: it counts as it stands.
            if same(k) or (unit[0] == PERCENT and k <= 1 and same(k * 100)):
                return True
        elif kind == unit[0] and same(k * unit[1]):
            return True
    return False


def _at(node: Any, way: str) -> tuple[int | float | None, str | None]:
    """The figure at the end of `way`, and its kind."""
    names, holder = tuple(way.split(".")), None
    for name in names:
        holder = node
        if isinstance(node, dict):
            node = node.get(name)
        elif isinstance(node, list) and name.isdigit() and int(name) < len(node):
            node = node[int(name)]
        else:
            return None, None
    if not isinstance(node, int | float) or isinstance(node, bool):
        return None, None
    return node, kind_of(names, holder)


async def written_out(model: Model, text: str, answers: dict[str, Any]) -> tuple[str, list[str]]:
    """The text with each pointer replaced by the figure it names, as the core writes it in the
    project's units; and the pointers that name nothing. `answers` holds the newest answer of
    each tool, and `task 1` for a task's figures."""
    ways = [(m.group(1), m.group(2)) for m in _POINTER.finditer(text)]
    found = [_at(answers.get(tool), way) for tool, way in ways]
    values, kinds = [v for v, _ in found], [None if k == COUNT else k for _, k in found]
    missing = [f"{t} {w}" for (t, w), v in zip(ways, values, strict=True) if v is None]
    # What is written like a pointer and is none would be shown as it stands.
    missing += [m.group(1).strip() for m in _BRACES.finditer(_POINTER.sub("", text))]
    if missing or not ways:
        return text, missing
    asked = [
        {"value": v, "quantity": k, "context": "drawing"}
        for v, k in zip(values, kinds, strict=True)
        if k is not None
    ]
    shown = iter((await model.ask("show", {"values": asked}))["texts"] if asked else [])
    said = iter([next(shown) if k else f"{v:,}" for v, k in zip(values, kinds, strict=True)])
    return _POINTER.sub(lambda _: next(said), text), []


# What a number may count that no check of a massing looks at.
_OTHER = re.compile(
    r"[\s-]*(?:[cmk]m\b|yards?|yd|gaj|acres?|bigha|bhk|bed|bath|rooms?\b|cars?\b|people|famil"
    r"|years?|days?|lakh|crore|rs\b|rupees?)",
    re.IGNORECASE,
)


def not_covered(request: str, asked: list[dict[str, Any]]) -> list[str]:
    """The numbers of a person's request that no check looked at: neither asked of a task, nor
    the number of tasks. A count covers a count only: 3 floors say nothing about 3 m."""
    counts, shares = {Decimal(len(asked))}, set()
    for a in asked:
        for name, value in a.items():
            number = Decimal(repr(value))
            if name == "least_share":
                shares |= {number, number * 100}
            else:
                counts.add(number)
    found = []
    for value, words, _, after in _written(request):
        kind = next((kind for form, kind, _ in _UNITS if form.match(after)), None)
        if kind is None and not _OTHER.match(after):
            covered = value in counts or value in shares
        else:
            covered = kind == PERCENT and value in shares
        if not covered:
            unit = re.match(r"[\s-]*(?:[A-Za-z²%]+)", after)
            found.append(
                f'You wrote "{words}{unit.group() if unit else ""}", and no check covers it'
            )
    return list(dict.fromkeys(found))
