"""A typed brief read into rows of a programme (B0.15 R21, R22; D-183 item 8). The model says
which words of the person's own text are a room and which figures in them are its count and its
size; this finds those words, reads the figures itself, and hands them to the core as the cells of
a table (`programme.read_table`), which knows the units. What a figure means is never taken from
the model: one that is not in the text refuses the row, one that cannot be read is left out and
said."""

import re
import unicodedata
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any

from api.agents import AgentError
from api.agents.figures import IN_WORDS, in_words

LONGEST = 20_000  # characters of a brief
WORDS = 300  # characters of one row's words
NOTES = 1000  # characters of a row's notes, as the core takes them
NOT_THERE = "agents.programme.not_in_brief"
NOT_READ = "agents.programme.not_read"
COLUMNS = ("name", "size", "total_area", "level", "department")

# The Hindi number words from 1 to 40, then the tens.
_HINDI = """एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस
इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस
सैंतीस अड़तीस उनतालीस चालीस"""


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


_HINDI_WORDS = {_nfc(w): n for n, w in enumerate(_HINDI.split(), 1)}
_HINDI_WORDS |= {
    _nfc(w): n
    for w, n in (
        *(("पांच", 5), ("छः", 6), ("छ", 6), ("पन्द्रह", 15), ("पचास", 50), ("साठ", 60)),
        *(("सत्तर", 70), ("अस्सी", 80), ("नब्बे", 90), ("सौ", 100)),
    )
}
_LETTER = r"[^\W\d_]"
# A Hindi vowel sign is a mark, not a letter: a word ends only where neither follows.
_MARK = "\u0900-\u0903\u093a-\u094f"
_HINDI_NUMBER = re.compile(
    rf"(?<![\w{_MARK}])(?:{'|'.join(sorted(_HINDI_WORDS, key=len, reverse=True))})(?![\w{_MARK}])"
)
_DIGITS = re.compile(r"(?<!\d)(?<!\d[.,])\d+(?:,\d+)*(?:\.\d+)?")

_AREA = (
    r"(?:sq(?:uare)?\.?\s*(?:ft|feet|foot|m(?:t|tr|etre|eter)?s?|yards?|yds?)\b|s\.?ft\b|sq?ft\b"
    r"|sqm\b|m2\b|m²|ft2\b|ft²|gaj\b|वर्ग\s*(?:फीट|फ़ीट|फुट|फ़ुट|मीटर|गज))"
)
_LENGTH = r"(?:ft\b|feet\b|foot\b|m(?:m|t|tr|etre|eter)?s?\b|cm\b|'|\"|फीट|फ़ीट|फुट|फ़ुट|मीटर)"
_SIDE = r"\d+(?:\.\d+)?(?:\s*'\s*\d+(?:\.\d+)?\s*\"|\s*-?" + _LENGTH + r")?"
_BY = re.compile(rf"(?<![\d.,]){_SIDE}\s*(?:x|×|\*|by|गुणा)\s*{_SIDE}", re.IGNORECASE)
_UNIT = re.compile(rf"\s*-?\s*{_AREA}", re.IGNORECASE)
_HINDI_UNITS = (
    (re.compile(r"वर्ग\s*(?:फीट|फ़ीट|फुट|फ़ुट)"), "sq ft"),
    (re.compile(r"वर्ग\s*मीटर"), "sq m"),
    (re.compile(r"वर्ग\s*गज"), "sq yd"),
    (re.compile(r"फीट|फ़ीट|फुट|फ़ुट"), "ft"),
    (re.compile(r"मीटर"), "m"),
    (re.compile(r"गुणा"), "x"),
)
# Two figures with only this between them are a range, and no one figure.
_RANGE = re.compile(r"\s*(?:-|–|—|to|or|से|या)\s*", re.IGNORECASE)
_BHK = re.compile(r"\s*-?\s*(?:bhk\b|b\.h\.k\.?|बीएचके)", re.IGNORECASE)
_OF_THEM = re.compile(
    r"\s*(?:nos?\.?|numbers?|units?|flats?|apartments?|homes?|x|×)?\s*(?:of\s+)?", re.IGNORECASE
)
_ORDINAL = re.compile(r"(?:st|nd|rd|th)\b", re.IGNORECASE)
_NONE = re.compile(
    r"\b(?:no|not|without|except|excluding|don'?t (?:need|want))\s+(?:(?:a|an|any|the)\s+)?$"
    r"|बिना\s+$",
    re.IGNORECASE,
)
_NONE_AFTER = re.compile(
    rf"\s*(?:(?:is |are )?not (?:needed|required|wanted)\b|नहीं(?![\w{_MARK}]))", re.IGNORECASE
)
_EACH = re.compile(rf"\b(?:each|apiece|per)\b|प्रत्येक|(?<![\w{_MARK}])हर(?![\w{_MARK}])", re.I)
_TOTAL = re.compile(r"\b(?:total(?:l?ing)?|in all|altogether|combined|overall)\b|कुल", re.I)
_CIRCULATION = re.compile(r"circulation|passage|corridor|सर्कुलेशन|गलियार", re.IGNORECASE)
_SHARE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:%|per\s?cent\b|प्रतिशत)", re.IGNORECASE)

OF_BHK = ("bedroom", "living_room", "kitchen")


def plain(text: str) -> str:
    """The text as it is searched: one blank for any run of them, one way of writing each letter,
    quotation mark and digit."""
    text = _nfc(text).translate({0x2019: "'", 0x2032: "'", 0x201D: '"', 0x2033: '"', 0x201C: '"'})
    text = "".join(
        c if c.isascii() or (n := unicodedata.decimal(c, None)) is None else str(n) for c in text
    )
    return " ".join(text.split())


def _low(text: str) -> str:
    # Letter by letter, so that a place in it is the same place in the text.
    return "".join(x if len(x := c.lower()) == 1 else c for c in text)


def _in_a_word(text: str, at: int) -> bool:
    """Whether `at` cuts a word or a figure in two."""
    if not 0 < at < len(text):
        return False
    before, after = text[at - 1], text[at]

    def part(c: str) -> bool:
        return c.isalnum() or unicodedata.category(c)[0] == "M"

    if part(before) and part(after):
        # "3BHK" and "150sqft" are a figure and a word.
        return before.isdigit() == after.isdigit()
    digit = at > 1 and before in ".," and text[at - 2].isdigit() and after.isdigit()
    return digit or (
        after in ".," and before.isdigit() and at + 1 < len(text) and text[at + 1].isdigit()
    )


def places(text: str, words: str) -> list[int]:
    """Where `words` stand in `text`, whole, in any case. Both are `plain`."""
    found, at = [], -1
    low, wanted = _low(text), _low(words)
    while wanted and (at := low.find(wanted, at + 1)) >= 0:
        if not _in_a_word(text, at) and not _in_a_word(text, at + len(wanted)):
            found.append(at)
    return found


@dataclass
class Figure:
    """A number written in the text: where, and what it is worth; none for a part of a range."""

    start: int
    end: int
    value: float | None
    measure: str | None = None  # the whole measure it belongs to, as the core reads it
    bhk: bool = False
    share: bool = False
    each: int = 1  # how many homes of so many BHK


def _numbers(text: str) -> list[Figure]:
    found = [
        Figure(m.start(), m.end(), float(m.group().replace(",", "")))
        for m in _DIGITS.finditer(text)
        if not _ORDINAL.match(text, m.end())
    ]
    found += [
        Figure(m.start(), m.end(), float(in_words(m.group()))) for m in IN_WORDS.finditer(text)
    ]
    found += [
        Figure(m.start(), m.end(), float(_HINDI_WORDS[m.group()]))
        for m in _HINDI_NUMBER.finditer(text)
    ]
    return sorted(found, key=lambda f: f.start)


def _cell(text: str, start: int, end: int, numbers: list[Figure]) -> str:
    """A measure as the core reads it: its number words in digits, its units in English."""
    out, at = "", start
    for f in numbers:
        if start <= f.start and f.end <= end and not text[f.start].isdigit():
            out += text[at : f.start] + f"{f.value:g}"
            at = f.end
    out += text[at:end]
    for form, unit in _HINDI_UNITS:
        out = form.sub(f" {unit} ", out)
    # "sq.ft" and "150-sqft" are written as the core writes them.
    return " ".join(re.sub(r"(?<=\d)-(?=\D)", " ", out).replace("s.ft", "sqft").split())


def figures(text: str) -> list[Figure]:
    """The figures of a text, each with the measure or the BHK it belongs to."""
    found = _numbers(text)
    sides = [(m.start(), m.end()) for m in _BY.finditer(text)]
    for i, f in enumerate(found):
        by = next((s for s in sides if s[0] <= f.start and f.end <= s[1]), None)
        unit = _UNIT.match(text, f.end)
        if by is not None:
            # "10 x 12 sq ft" says neither.
            f.start, f.end, f.measure = *by, _cell(text, *by, found)
            if after := _UNIT.match(text, by[1]):
                f.end, f.value, f.measure = after.end(), None, None
        elif unit is not None:
            f.measure, f.end = _cell(text, f.start, unit.end(), found), unit.end()
        elif bhk := _BHK.match(text, f.end):
            f.bhk, f.end = True, bhk.end()
            if i and (homes := found[i - 1]).measure is None and homes.value:
                gap = text[homes.end : f.start]
                if _OF_THEM.fullmatch(gap) and gap.strip(" ") != "":
                    f.each = _whole(homes) or 1
        elif _SHARE.match(text, f.start):
            f.share = True
    # The parts of a range are no figure, neither the first nor the last.
    for a, b in zip(found, found[1:], strict=False):
        if a.start < b.start and _RANGE.fullmatch(text, a.end, b.start):
            a.value = b.value = None
            a.measure = b.measure = None
            a.end = max(a.end, b.end)
            b.start = a.start
    return found


def _whole(f: Figure) -> int | None:
    v = f.value
    return int(v) if v is not None and v >= 1 and v == int(v) and v <= 10**6 else None


@dataclass
class Read:
    """What was read of the rows: the core's table, and what is said of each of its rows."""

    cells: list[list[str]] = field(default_factory=list)
    of: list[dict[str, Any]] = field(default_factory=list)
    refused: list[dict[str, Any]] = field(default_factory=list)
    used: list[list[Any]] = field(default_factory=list)


class _No(Exception):
    pass


class Reader:
    """Reads rows out of one brief. `used` are the places earlier calls took."""

    def __init__(self, brief: str, used: list[list[Any]]) -> None:
        self.text = plain(brief[:LONGEST])
        self.figures = figures(self.text)
        self.used = {tuple(u) for u in used}
        self.out = Read()

    def _given(self, start: int, end: int, said: str, what: str) -> tuple[int, int]:
        """Where a figure the model gives stands in the row's own words."""
        found = [
            start + at for at in places(self.text[start:end], said) if start + at + len(said) <= end
        ]
        if not found:
            raise _No(f"The {what} “{said[:60]}” is not in these words")
        return found[0], found[0] + len(said)

    def _at(self, span: tuple[int, int]) -> list[Figure]:
        return [f for f in self.figures if f.start < span[1] and span[0] < f.end]

    def _count(self, row: dict[str, Any], start: int, end: int, notes: list[str]) -> Any:
        """The count as the code reads it, and the figure it came from."""
        said = plain(str(row.get("count") or ""))
        bhk = next((f for f in self.figures if f.bhk and start <= f.start and f.end <= end), None)
        if bhk is not None and row["type"] in OF_BHK and (n := _whole(bhk)) is not None:
            if said:
                self._given(start, end, said, "count")
            return (n if row["type"] == "bedroom" else 1) * bhk.each, bhk
        if not said:
            notes.append("No count was given: 1 is taken.")
            return 1, None
        span = self._given(start, end, said, "count")
        if _low(said) in ("a", "an", "single"):
            notes.append("One room is named: 1 is taken.")
            return 1, None
        counts = [f for f in self._at(span) if not f.measure and not f.share and not f.bhk]
        n = _whole(counts[0]) if len(counts) == 1 else None
        if n is None:
            notes.append(f"The count “{said[:60]}” could not be read: 1 is taken.")
            return 1, None
        return n, counts[0]

    def _size(
        self, row: dict[str, Any], start: int, end: int, count: int, notes: list[str]
    ) -> tuple[str, str, Figure | None]:
        """The size of one, or the total of all of them, as the core's cells."""
        said = plain(str(row.get("area") or row.get("size") or ""))
        if not said:
            notes.append("No size was given: the library's size M is taken.")
            return "M", "", None
        span = self._given(start, end, said, "size")
        if said in ("S", "M", "L"):
            return said, "", None
        found = [f for f in self._at(span) if f.measure]
        if not found or len({f.measure for f in found}) > 1:
            notes.append(
                f"The size “{said[:60]}” could not be read: the library's size M is taken."
            )
            return "M", "", None
        measure = found[0].measure or ""
        own = self.text[start:end]
        if count > 1 and _TOTAL.search(own) and not _EACH.search(own) and "x" not in measure:
            return "", measure, found[0]
        if count > 1 and not _EACH.search(own):
            notes.append("The size is taken as that of each.")
        return measure, "", found[0]

    def _said(self, row: dict[str, Any], key: str, what: str, notes: list[str]) -> str:
        """A word of the row that must stand somewhere in the brief: else it is left out."""
        said = plain(str(row.get(key) or ""))
        parts = [p.strip() for p in said.split("/")] if key == "unit" else [said]
        kept = [p for p in parts if p and places(self.text, p)]
        if len(kept) != len([p for p in parts if p]):
            notes.append(f"The {what} given is not in the brief: it is left out.")
        return " / ".join(kept)

    def row(self, row: dict[str, Any]) -> None:
        words = plain(str(row["words"]))
        try:
            self._row(row, words)
        except _No as why:
            self.out.refused.append({"words": words[:WORDS], "code": NOT_THERE, "why": str(why)})

    def _row(self, row: dict[str, Any], words: str) -> None:
        found = places(self.text, words)
        if not found:
            raise _No("This row is not in the brief")
        why = _No("Another row already has these words")
        for start in found:
            end = start + len(words)
            if _NONE.search(self.text[max(0, start - 30) : start]) or _NONE_AFTER.match(
                self.text, end
            ):
                why = _No("The brief says that this is not wanted")
                continue
            notes: list[str] = []
            count, of = self._count(row, start, end, notes)
            name = plain(str(row.get("name") or ""))
            if name and not places(self.text[start:end], name):
                notes.append("The name given is not in these words: it has the name of its type.")
                name = ""
            # One figure counts one row; "2 BHK" counts one of each of its three.
            if of is None:
                key = [start, row["type"], _low(name)]
            else:
                key = [of.start, row["type"] if of.bhk else "", ""]
            if tuple(key) in self.used:
                continue
            size, total, measured = self._size(row, start, end, count, notes)
            for f in self.figures:
                if start <= f.start and f.end <= end and f is not of and f is not measured:
                    if measured is not None and f.start == measured.start:
                        continue
                    if of is not None and (f.start == of.start or of.each > 1):
                        continue
                    if not any(self.text[f.start : f.end] in n for n in notes):
                        notes.append(f"“{self.text[f.start : f.end]}” was not used.")
            level = self._said(row, "level", "storey", notes)
            unit = self._said(row, "unit", "department", notes)
            self.used.add(tuple(key))
            self.out.used.append(key)
            self.out.cells.append([name, size, total, level, unit])
            self.out.of.append(
                {
                    **{"words": self.text[start:end], "notes": notes},
                    **{"type": row["type"], "count": count, "level": level, "unit": unit},
                }
            )
            return
        raise why

    def circulation(self, said: str) -> str | None:
        """The share of circulation the brief states, such as "20%"."""
        words = plain(said)
        why = None
        if not places(self.text, words):
            why = "This is not in the brief"
        elif not _CIRCULATION.search(words):
            why = "These words do not speak of circulation"
        elif len(found := _SHARE.findall(words)) != 1 or any(
            f.value is None for f in figures(words)
        ):
            why = "No single share could be read in these words"
        else:
            return f"{found[0]}%"
        self.out.refused.append({"words": words[:WORDS], "code": NOT_THERE, "why": why})
        return None


def _parts(unit: Any) -> list[str]:
    # "A/B" and "A / B" are one department, as the core reads them.
    return [p for p in (x.strip() for x in str(unit or "").split("/")) if p]


def _place(row: dict[str, Any]) -> tuple[Any, ...]:
    """What tells two rows of a programme apart."""
    return (row.get("name"), row["type"], tuple(_parts(row.get("unit"))), row.get("level"))


def _shorter(text: str, most: int) -> str:
    return text if len(text) <= most else text[: most - 1].rstrip() + "…"


async def propose(
    ask: Callable[[str, Any], Awaitable[Any]],
    brief: str,
    wanted: dict[str, Any],
    used: list[list[Any]],
    done: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """The arguments of `programme.set` for the rows `wanted` of a brief, beside those the
    programme has, and what is said of them. Refused when nothing is left to add. `done`: the
    command is stored already, so the programme has these rows."""
    reader = Reader(brief, used)
    for row in wanted.get("rows") or []:
        reader.row(row)
    said = wanted.get("circulation")
    share = reader.circulation(said) if said else None
    out = reader.out
    present = (await ask("project", None)).get("programme") or {"circulation": 0, "rows": []}
    labels = {t["type"]: t["label"] for t in await ask("space_types", None)}
    taken = set() if done else {_place(r) for r in present["rows"]}
    answers = []
    for at, (cells, of) in enumerate(zip(out.cells, out.of, strict=True)):
        answer = {"at": at, "read_as": "room", "count": of["count"], "type": of["type"]}
        if not cells[0]:
            # A room without a name of its own has its type's, and a number where there are more.
            label = labels.get(of["type"], "")
            name, n = label, 1
            while any(
                (name, of["type"], tuple(_parts(of["unit"]))) == (x[0], x[1], x[2]) for x in taken
            ):
                n += 1
                name = f"{label} {n}"
            cells[0] = name
        taken.add((cells[0], of["type"], tuple(_parts(of["unit"])), None))
        answers.append(answer)
    settings = {"rows": [["circulation", share]]} if share else None
    rows: list[dict[str, Any]] = []
    added = []
    if out.cells or share:
        table = {"rows": out.cells or [[""]]}
        args = {"table": table, "columns": list(COLUMNS), "answers": answers}
        found = await ask("programme.read_table", {**args, "settings": settings})
        have = set() if done else {_place(r) for r in present["rows"]}
        for of, read in zip(out.of, found["rows"], strict=False):
            told = [n["text"].rstrip(".") + "." for n in read.get("notes") or []]
            row = read.get("row")
            if of["type"] not in labels:
                why = f"There is no space type {of['type'][:40]!r}"
            elif row is None:
                why = " ".join(told) or "This row could not be read"
            elif _place(row) in have:
                why = "The programme has this row already"
            else:
                notes = [*of["notes"], *told]
                row["notes"] = note(of["words"], notes)
                rows.append(row)
                added.append({"row": row, "words": of["words"], "notes": notes})
                continue
            out.refused.append({"words": of["words"][:WORDS], "code": NOT_READ, "why": why})
    if not rows and not share:
        why = "; ".join(dict.fromkeys(r["why"].rstrip(".") for r in out.refused))
        code = out.refused[0]["code"] if out.refused else NOT_THERE
        raise AgentError(422, code, f"{why or 'No row was given'}.", {"refused": out.refused})
    circulation = found["programme"]["circulation"] if share else present["circulation"]
    programme = {**present, "circulation": circulation, "rows": [*present["rows"], *rows]}
    old: list[int | None] = list(range(len(present["rows"])))
    totals = (await ask("programme.totals", {"programme": {**programme, "rows": rows}}))["totals"]
    result = {
        "added": [
            {
                **{"name": t["label"] if a["row"].get("name") is None else a["row"]["name"]},
                **{"type": t["label"], "count": t["count"], "area": t["area"]},
                **{"words": a["words"], "notes": a["notes"]},
            }
            for a, t in zip(added, totals["rows"], strict=True)
        ],
        "refused": out.refused,
        "circulation": circulation if share else None,
        "taken": out.used,
    }
    return {"programme": programme, "continues": old + [None] * len(rows)}, result


def note(words: str, notes: list[str]) -> str:
    """What a row says of where it came from."""
    return _shorter(" ".join([f"From the brief: “{words}”.", *notes]), NOTES)
