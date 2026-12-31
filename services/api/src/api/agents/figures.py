"""Figures in an agent's words (B0.7; R7). An agent points to a figure an answer of the core gave,
`{option.check shares.coverage}`, and the core writes it in the project's units. A figure it types
itself must be one the core gave, of the same kind: 480 m² of coverage is not a height of 480 m."""

import re
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from api.core import Model

AREA, LENGTH, RATIO, PERCENT = "area", "length", "ratio", "percent"
COUNT = "count"  # of elements, rooms or tasks: never a length or an area
FLOORS = "floors"  # nor is a number of floors a number of elements

# The kind of a figure by the last names on its way: `check.height.used` is a length.
_KINDS = {
    "coverage_share": PERCENT,
    "share": PERCENT,
    "least_share": PERCENT,
    "floor_area_ratio": RATIO,
    # A floor area ratio is a number and never an area (B0.26 F59).
    "used_ratio": RATIO,
    "base_ratio": RATIO,
    "max_ratio": RATIO,
    "ratio_used": RATIO,
    "ratio_allowed": RATIO,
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
    "rooms": COUNT,
    "count": COUNT,
    "floors": FLOORS,
    "most_floors": FLOORS,
    "tasks": COUNT,
    "number": COUNT,
}
# The kind of a figure that an answer names by its rule or its key: a finding, a value used.
_RULES = {"coverage": AREA, "far": AREA, "envelope": AREA, "height": LENGTH, "storeys": FLOORS}
_KEYS = (
    (("coverage.", "far.purchasable.share"), PERCENT),
    (("far.purchasable.min_road", "road.", "setback.", "height."), LENGTH),
    (("high_rise.",), LENGTH),
    (("far.",), RATIO),
    (("plot.",), AREA),
)
_NAMED = ("value", "limit", "actual")
# The areas of a programme: its totals, and what it asks for beside what is drawn. In a
# programme itself `circulation` is a share.
_AREAS = {
    "totals": {"carpet", "outdoor", "gross_only", "excluded", "circulation", "gross"},
    "comparison": {"target", "drawn", "difference"},
}

# A number wherever it stands, also stuck to a word: "approx.9999".
_NUMBER = re.compile(r"(?<!\d)(?<!\d[.,])\d[\d,]*(?:\.\d+)?")
# What holds a digit and is no figure: a unit (m2, sq.m3) and a short label (A1, T12).
_POWER = re.compile(r"(?<![A-Za-z])([cdkm]?m)([23])(?!\w)")
_LABEL = re.compile(r"(?<![A-Za-z0-9])[A-Z]\d{1,2}(?!\w)")
# A clause may be named by its number.
_LONG_CLAUSE = re.compile(r"(?<![\d.])\d{1,2}(?:\.\d{1,2}){2,5}(?![\d.]*\d)")
_CLAUSE = re.compile(r"(?:clause|table|rule|part|section|chapter)s? ?$", re.IGNORECASE)
_POINTER = re.compile(r"\{(task \d+|[a-z_]+(?:\.[a-z_]+)*) ([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)\}")
# Anything written like a pointer, also when it is none.
_BRACES = re.compile(r"\{([^{}]*)\}?")
# Names of tools and fields, and places in a list of at most two digits: never a figure.
_FIELD = r"(?:[a-z_]+|\d{1,2})"
_NAMES = re.compile(rf"(?:task \d|[a-z_]+(?:\.[a-z_]+)+)(?: [a-z_]+(?:\.{_FIELD})*)?")
_FEET, _SQUARE_FEET = Decimal(1) / Decimal("0.3048"), Decimal(1) / Decimal("0.3048") ** 2


def _counted(things: str, but: str = "") -> re.Pattern[str]:
    """A thing that is counted, up to two words after its number, and not across a joining word."""
    between = r"(?:(?!(?:of|on|in|and|or|over|for|per|with|the|to)\b)[a-z]+ ){0,2}"
    return re.compile(rf"[ -]?{between}(?:{things})\b{but}", re.IGNORECASE)


# The unit written after a number: its kind, and how many of it one metre or square metre is.
_UNITS = (
    (re.compile(r"[ -]?(?:ft²|ft2|sq\.?\s?ft|square f)", re.IGNORECASE), AREA, _SQUARE_FEET),
    (re.compile(r"[ -]?(?:m²|sq\.?\s?m|square m)", re.IGNORECASE), AREA, Decimal(1)),
    (re.compile(r"[ -]?(?:ft|feet|foot)\b", re.IGNORECASE), LENGTH, _FEET),
    (re.compile(r"[ -]?(?:[mM]|metres?|meters?)\b"), LENGTH, Decimal(1)),
    (re.compile(r"[ -]?(?:%|per ?cent)", re.IGNORECASE), PERCENT, Decimal(100)),
    # What is counted, with up to two words between: "4 upper floors". A floor area is an area.
    (
        _counted(r"floors?|levels?|stor(?:e?ys?|ies)", r"(?!\s(?:area|space|height|plan)s?\b)"),
        FLOORS,
        Decimal(1),
    ),
    (
        _counted(
            r"elements?|buildings?|blocks?|(?:bed|bath)?rooms?|flats?|homes?|houses?|apartments?"
            r"|units?|tasks?|options?"
        ),
        COUNT,
        Decimal(1),
    ),
)
# Before a number: one more floor than it says, a change of the floors, a name.
_GROUND = re.compile(r"(?:\bground(?: floor)?|\bG) ?(?:plus|\+) ?$", re.IGNORECASE)
_CHANGE = re.compile(r"\b(?:remove|take off|take away|drop|add) ?$", re.IGNORECASE)
_NAMED_BY = re.compile(r"\b(?:option|scheme|task|variant|massing|design) ?$", re.IGNORECASE)
# A word after a bare number that is not the thing it counts.
_JOINS = r"(?:of|to|by|or|and|is|are|was|on|in|at|with|from|for|than|over|under|against|per|as|but|which|that|the|above|below|out|high|wide|deep|long|total|floors?|ratio|times)\b"
# A joining word that is no name of what a number counts.
_SMALL = "of|to|by|or|and|is|are|was|on|in|at|with|from|for|than|per|as|but|which|that|the"
_THING = re.compile(rf"[ -](?!{_JOINS})[a-z]{{3,}}", re.IGNORECASE)
_COUNTED = (None, COUNT, FLOORS)
# Numbers in words, with what each is worth.
_ONES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen"
_ONES += " sixteen seventeen eighteen nineteen"
_WORDS = {w: n for n, w in enumerate(_ONES.split(), 1)}
_WORDS |= {
    w: n * 10
    for n, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split(), 2)
}
_TIMES = {"hundred": 100, "thousand": 1000, "lakh": 100_000, "crore": 10_000_000}
_ANY = "|".join(sorted([*_WORDS, *_TIMES], key=len, reverse=True))
_IN_WORDS = re.compile(rf"\b(?:{_ANY})(?:(?:[ -]and)?[ -](?:{_ANY}))*\b", re.IGNORECASE)

# One number, in digits or as a word: for a count beside the thing it counts (B0.9).
COUNTED_WORDS = _ANY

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
    if any(way[-1] in names for part, names in _AREAS.items() if part in way[:-1]):
        return AREA
    if way and way[-1] == "ratio":
        return PERCENT if "coverage" in way else RATIO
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


def _clauses(node: Any) -> set[str]:
    """Every clause a result names, as it is written."""
    if isinstance(node, dict):
        mine = node.get("clause")
        own = set(_LONG_CLAUSE.findall(mine)) if isinstance(mine, str) else set()
        return own.union(*(_clauses(v) for v in node.values()))
    if isinstance(node, list):
        return set().union(*(_clauses(v) for v in node))
    return set()


def _in_words(phrase: str) -> Decimal:
    """What a number in words is worth: "four hundred and eighty" is 480."""
    whole = part = 0
    for word in re.findall(r"[a-z]+", phrase.lower()):
        if word == "hundred":
            part = (part or 1) * 100
        elif word in _TIMES:
            whole, part = whole + (part or 1) * _TIMES[word], 0
        else:
            part += _WORDS.get(word, 0)
    return Decimal(whole + part)


def number_in(written: str) -> Decimal:
    """What a count is worth, in digits or in words."""
    return Decimal(written) if written.isdecimal() else _in_words(written)


def _unit(after: str) -> tuple[str, Decimal] | None:
    return next(((kind, by) for form, kind, by in _UNITS if form.match(after)), None)


def _written(text: str) -> list[tuple[Decimal, str, str, str]]:
    """The numbers written in a text, in digits or in words: each with its own words, what
    stands before it and what follows it. What a pointer stands for is not written by the agent. A
    number in words counts only with what it measures or counts: "one of them" is no figure."""
    # Squeezed first: no pattern below meets a long run of blanks, which it would search slowly.
    text = " ".join(_BRACES.sub(" ", text).split())
    text = _POWER.sub(lambda m: m.group(1) + "²³"[int(m.group(2)) - 2], text)
    text = _LABEL.sub(lambda m: " " * len(m.group()), text)
    found = []
    both = [*_NUMBER.finditer(text), *_IN_WORDS.finditer(text)]
    for match in sorted(both, key=lambda m: m.start()):
        after = text[match.end() : match.end() + 30]
        if match.group()[0].isdigit():
            try:
                value = Decimal(match.group().replace(",", ""))
            except InvalidOperation:
                continue
        elif _unit(after) or _OTHER.match(after):
            value = _in_words(match.group())
        else:
            continue
        before = text[max(0, match.start() - 40) : match.start()]
        if _GROUND.search(before):
            # Ground plus three is four floors.
            value, after = value + 1, " floors"
        found.append((value, match.group(), before, after))
    return found


def _of(after: str) -> str:
    """The word a number is followed by: "5 floors" is not "5 towers"."""
    unit = _unit(after)
    if unit is not None and unit[0] == FLOORS:
        return FLOORS
    word = re.match(r"[\s-]*(\w+|%)", after)
    return word.group(1).lower().rstrip("s") if word else ""


_ASKED = re.compile(r"\b(?:asks?|asked|requests?|requested|wants?|wanted)\b", re.IGNORECASE)


def _asked_in(text: str, words: str) -> bool:
    """Whether a sentence with these words speaks of the request: "You asked for 5 floors"."""
    return any(words in s and _ASKED.search(s) for s in re.split(r"(?<=[.;!?])\s+", text))


def wrong_figures(
    text: str, sources: list[Any], answers: dict[str, Any] | None = None, request: str = ""
) -> list[str]:
    """The figures of `text` that are in none of the sources, to the decimals written. A share
    may be written in per cent, and a length or an area in feet. A clause may also be one that a
    sentence of the rules names, in `answers`. What the person's own `request` says may be said
    again, of the same thing and as what was asked."""
    asked = {(value, _of(after)) for value, _, _, after in _written(request)}
    known: Known = set()
    clauses: set[Decimal] = set()
    for source in sources:
        _numbers(source, known, clauses)
    # A number with two points or more can only be a clause's: "(3.2.2.1)".
    named = {c for source in sources for c in _clauses(source)}
    named |= {c for s in _sentences(answers or {}) for c in _LONG_CLAUSE.findall(s)}
    text = _LONG_CLAUSE.sub(lambda m: "§" if m.group() in named else m.group(), text)
    return [
        words
        for value, words, before, after in _written(text)
        if not (_CLAUSE.search(before) and value in clauses)
        and not _known(value, after, known)
        and not ((value, _of(after)) in asked and _asked_in(text, words))
        and not _advised(value, before, after, known)
    ]


def _advised(value: Decimal, before: str, after: str, known: Known) -> bool:
    """ "Remove one floor" claims nothing, as long as there are that many."""
    unit = _unit(after)
    return (
        _CHANGE.search(before) is not None
        and unit is not None
        and unit[0] == FLOORS
        and any(kind == FLOORS and value < k for k, kind in known)
    )


def _known(value: Decimal, after: str, known: Known) -> bool:
    exponent = value.as_tuple().exponent
    if not isinstance(exponent, int) or exponent < -6 or value > 10**12:
        return False
    step = Decimal(1).scaleb(exponent)
    unit = _unit(after)

    def same(k: Decimal) -> bool:
        return abs(k) <= 10**12 and k.quantize(step, ROUND_HALF_UP) == value

    # "12 bays" are not 12 m, whatever a bay is.
    thing = unit is None and _THING.match(after) is not None
    for k, kind in known:
        if unit is None:
            if thing and kind in (LENGTH, AREA):
                continue
            if same(k) or (k <= 1 and kind not in (COUNT, FLOORS) and same(k * 100)):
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


# The answers whose sentences the core and the bye-law wrote, and the fields these stand in. The
# notes of a programme may hold a client's own words: they are never quoted.
_RULE_ANSWERS = ("rules.results", "rules.permissible", "option.check")
_SENTENCE = re.compile(r"(?:.+\.)?(?:clause|condition|notes\.\d{1,2})")
# How a sheet names a clause: it begins with a number, "3.2.1 Note 2; 4.1.3".
_A_CLAUSE = re.compile(r"\d.{0,79}")
_TASK_NOTE = re.compile(r"notes\.\d{1,2}")
_CLAUSE_NUMBER = re.compile(r"\d{1,2}(?:\.\d{1,2}){1,5}(?:\([a-z0-9]{1,4}\))*")


def _sentences(answers: dict[str, Any]) -> list[str]:
    """The conditions and notes of the rules in these answers."""

    def within(node: Any) -> list[str]:
        if isinstance(node, list):
            return [s for v in node for s in within(v)]
        if not isinstance(node, dict):
            return []
        notes = node.get("notes")
        said = [node.get("condition"), *(notes if isinstance(notes, list) else [])]
        return [s for s in said if isinstance(s, str)] + [
            s for v in node.values() for s in within(v)
        ]

    return [
        s
        for tool, answer in answers.items()
        for s in within(
            answer
            if tool in _RULE_ANSWERS
            else {"notes": answer.get("notes")}
            if tool.startswith("task ") and isinstance(answer, dict)
            else None
        )
    ]


def _quoted(tool: str, node: Any, way: str) -> str | None:
    """A clause, a condition or a note of the rules, which an answer gives as words. Never a name
    or a text that a person or an agent wrote: of any other answer, only a clause's number."""
    whole = (
        _SENTENCE.fullmatch(way)
        if tool in _RULE_ANSWERS
        else _TASK_NOTE.fullmatch(way)
        if tool.startswith("task ")
        else None
    )
    if not whole and way.rpartition(".")[2] != "clause":
        return None
    for name in way.split("."):
        if isinstance(node, list) and name.isdigit() and int(name) < len(node):
            node = node[int(name)]
        else:
            node = node.get(name) if isinstance(node, dict) else None
    if not isinstance(node, str):
        return None
    if way.rpartition(".")[2] == "clause":
        form = _A_CLAUSE if whole else _CLAUSE_NUMBER
        return node if form.fullmatch(node) else None
    return node.rstrip(".") if 0 < len(node) <= 400 else None


async def written_out(model: Model, text: str, answers: dict[str, Any]) -> tuple[str, list[str]]:
    """The text with each pointer replaced by the figure it names, as the core writes it in the
    project's units; and the pointers that name nothing. `answers` holds the newest answer of
    each tool, and `task 1` for a task's figures."""
    ways = [(m.group(1), m.group(2)) for m in _POINTER.finditer(text)]
    found = [_at(answers.get(tool), way) for tool, way in ways]
    values: list[Any] = [v for v, _ in found]
    kinds = [None if k in _COUNTED else k for _, k in found]
    for i, (tool, way) in enumerate(ways):
        if value := _quoted(tool, answers.get(tool), way):
            values[i] = value
    missing = [
        f"{t} {w}" if _NAMES.fullmatch(f"{t} {w}") else "something in braces"
        for (t, w), v in zip(ways, values, strict=True)
        if v is None
    ]
    # What is written like a pointer and is none would be shown as it stands.
    # Only names are repeated: anything else in it may be a figure or a claim.
    missing += [
        inside if _NAMES.fullmatch(inside) else "something in braces"
        for m in _BRACES.finditer(_POINTER.sub("", text))
        for inside in [m.group(1).strip()]
    ]
    if missing or not ways:
        return text, missing
    asked = [
        {"value": v, "quantity": k, "context": "drawing"}
        for v, k in zip(values, kinds, strict=True)
        if k is not None
    ]
    shown = iter((await model.ask("show", {"values": asked}))["texts"] if asked else [])
    said = iter(
        [
            next(shown) if k else v if isinstance(v, str) else f"{v:,}"
            for v, k in zip(values, kinds, strict=True)
        ]
    )
    return _POINTER.sub(lambda _: next(said), text), []


# What a number may count that no check of a massing looks at.
_OTHER = re.compile(
    r"[ -]?(?:[cmk]m\b|yards?|yd|gaj|acres?|bigha|bhk|bed|bath|rooms?\b|cars?\b|people|famil"
    r"|flats?|homes?|units?|apartments?|years?|days?|lakh|crore|rs\b|rupees?)",
    re.IGNORECASE,
)


def not_covered(request: str, asked: list[dict[str, Any]]) -> list[str]:
    """The numbers of a person's request that no check looked at: neither asked of a task, nor
    the number of tasks. A count covers a count only: 3 floors say nothing about 3 m."""
    return [
        f'You wrote "{words}", and no check covers it'
        for words in _uncovered(request, asked, {Decimal(len(asked))})
    ]


def not_asked(title: str, asked: dict[str, Any]) -> str | None:
    """The first figure of a task's title that is not among the figures asked of it. A name such
    as "Option 2" is none, and one element is what is made when no number is asked."""
    one = set() if "blocks" in asked else {Decimal(1)}
    return next(iter(_uncovered(title, [asked], one, named=True)), None)


def _uncovered(
    text: str, asked: list[dict[str, Any]], counts: set[Decimal], named: bool = False
) -> list[str]:
    floors: set[Decimal] = set()
    shares: set[Decimal] = set()
    counts = set(counts)
    for a in asked:
        for name, value in a.items():
            number = Decimal(repr(value))
            if name == "least_share":
                shares |= {number, number * 100}
            else:
                (floors if "floors" in name else counts).add(number)
    covers = {PERCENT: shares, FLOORS: floors, COUNT: counts, None: counts | floors | shares}
    found = []
    for value, words, before, after in _written(text):
        if named and _NAMED_BY.search(before):
            continue
        of = _unit(after)
        other = _OTHER.match(after) is not None
        if other or value not in covers.get(of[0] if of else None, set()):
            unit = re.match(rf"[ -]?(?!(?:{_SMALL})\b)(?:[A-Za-z²%]+)", after)
            found.append(f"{words}{unit.group() if unit else ''}")
    return list(dict.fromkeys(found))
