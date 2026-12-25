"""A typed brief read into rows of a programme (B0.15 R21, R22; D-183 items 8 and 27). The model
says which words of the person's own text are a room and which figures in them are its count and
its size; this finds those words, reads the figures itself, and hands them to the core as the cells
of a table (`programme.read_table`), which knows the units. What a figure means is never taken from
the model. Only what is understood whole is used: a figure that is not in the text refuses the row;
one that could mean something else is left out, and the row says so."""

import asyncio
import re
import unicodedata
from bisect import bisect_left
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any

from api.agents import AgentError

LONGEST = 20_000  # characters of a brief
WORDS = 300  # characters of one row's words
NOTES = 1000  # characters of a row's notes, as the core takes them
PLACES = 40  # how many times the same words are looked at
MOST = 10**9  # a longer number is a telephone or an account, not a size
NOT_THERE = "agents.programme.not_in_brief"
NOT_READ = "agents.programme.not_read"
COLUMNS = ("name", "size", "total_area", "level", "department")

_ENGLISH = """one two three four five six seven eight nine ten eleven twelve thirteen fourteen
fifteen sixteen seventeen eighteen nineteen"""
_TENS = "twenty thirty forty fifty sixty seventy eighty ninety"
# The Hindi number words from 1 to 40, then the tens.
_HINDI = """एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस
इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस
सैंतीस अड़तीस उनतालीस चालीस"""


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


_WORTH: dict[str, float] = {w: n for n, w in enumerate(_ENGLISH.split(), 1)}
_WORTH |= {w: n * 10 for n, w in enumerate(_TENS.split(), 2)}
_WORTH |= {_nfc(w): n for n, w in enumerate(_HINDI.split(), 1)}
_WORTH |= {
    _nfc(w): n
    for w, n in (
        *(("पांच", 5), ("छः", 6), ("छ", 6), ("पन्द्रह", 15), ("पचास", 50), ("साठ", 60)),
        *(("सत्तर", 70), ("अस्सी", 80), ("नब्बे", 90), ("डेढ़", 1.5), ("ढाई", 2.5)),
    )
}
_TIMES = {"hundred": 100, "thousand": 1000, "lakh": 100_000, "lakhs": 100_000, "lac": 100_000}
_TIMES |= {"crore": 10_000_000, "crores": 10_000_000}
_TIMES |= {
    _nfc(w): n
    for w, n in (
        *(("सौ", 100), ("हजार", 1000), ("हज़ार", 1000), ("लाख", 100_000)),
        ("करोड़", 10_000_000),
    )
}
# Words that change the number beside them in a way this does not read.
_PARTS = {"half", "quarter", "dozen", *(_nfc(w) for w in ("साढ़े", "सवा", "पौने", "आधा", "दर्जन"))}
# A Hindi vowel sign is a mark, not a letter: a word ends only where neither follows.
_MARK = "\u0900-\u0903\u093a-\u094f"
_ENDS = rf"(?![\w{_MARK}])"
_ALL = "|".join(sorted((re.escape(w) for w in {*_WORTH, *_TIMES, *_PARTS}), key=len, reverse=True))
_NUMBER = re.compile(
    rf"(?<!\d)(?<!\d[.,])\d+(?:,\d+)*(?:\.\d+)?|(?<![\w{_MARK}])(?:{_ALL}){_ENDS}", re.IGNORECASE
)

_FEET = _nfc("फीट|फ़ीट|फुट|फ़ुट|फिट")
_METRE = _nfc("मीटर")
_YARD = _nfc("गज")
_SQ = r"sq(?:uare|\.)?[ .-]*"
# Each unit of area, and how the core writes it. A blank here is a blank, never the end of a line.
_AREAS = (
    (rf"(?:{_SQ}(?:ft|feet|foot)|s\.?ft|ft2)\b\.?|ft²|वर्ग *(?:{_FEET}){_ENDS}", "sq ft"),
    (rf"(?:{_SQ}(?:met(?:re|er)s?|mtrs?|mts?|m)|m2)\b\.?|m²|वर्ग *{_METRE}{_ENDS}", "sq m"),
    (rf"(?:{_SQ}(?:yards?|yds?)|gaj)\b\.?|(?:वर्ग *)?{_YARD}{_ENDS}", "sq yd"),
)
_LENGTHS = (
    (rf"'(?!')|(?:ft|feet|foot)(?![a-z])\.?|(?:{_FEET}){_ENDS}", "ft"),
    (r"\"|''|inch(?:es)?\b\.?", "in"),
    (r"mm\b", "mm"),
    (r"cm\b", "cm"),
    (rf"(?:met(?:re|er)s?|mtrs?|mts?|m)\b\.?|{_METRE}{_ENDS}", "m"),
)
_AREA_AT = [(re.compile(rf" *-? *(?:{form})", re.IGNORECASE), unit) for form, unit in _AREAS]
_LENGTH_AT = [(re.compile(rf" *-? *(?:{form})", re.IGNORECASE), unit) for form, unit in _LENGTHS]
# After feet: a number with its mark, or written tight against the feet and before nothing it counts.
_INCHES = re.compile(
    r" *-? *(\d+(?:\.\d+)?) *(?:\"|''|inch(?:es)?\b\.?|in\b\.?(?= *(?:x|×|by\b|[,;)\n]|$)))"
    r"|-?(\d+(?:\.\d+)?)(?= *(?:x|×|\*|by\b|[,;)\n]|$)|\.(?!\d))(?! *x? *nos?\b)",
    re.IGNORECASE,
)
_BY = re.compile(rf" *(?:x|×|\*|by\b|गुणा{_ENDS}) *", re.IGNORECASE)
# Two figures with only this between them are a range or a choice, and no one figure.
_RANGE = re.compile(r" *(?:-|–|—|/|to|or|से|या) *", re.IGNORECASE)
_LIST = re.compile(r" *(?:,|/|&|and|और) *", re.IGNORECASE)
_BHK = re.compile(r" *-? *(?:bhk\b|b\.h\.k\.?|बीएचके)", re.IGNORECASE)
_HOMES = re.compile(
    r" *(?:x|×|(?:nos?\.?|numbers?|units?|flats?|apartments?|homes?|villas?|houses?)?(?: +of)?) *",
    re.IGNORECASE,
)
_TOWER = re.compile(
    r"\b(?:tower|block|wing|building|phase|type|plot|sector|ward|floor|level|no\.?|number) *-? *$",
    re.IGNORECASE,
)
_MANY_HOMES = re.compile(
    r"\b\d+ (?:nos\.? |more |such )?(?:flats|apartments|homes|villas|houses|units|dwelling units)\b"
    r"|\b(?:each|every|per|both|all|typical) (?:\w+ )?(?:floors?|flats?|apartments?|homes?|villas?"
    r"|units?|houses?)\b|(?:हर|प्रत्येक) (?:मंजिल|मंज़िल|फ्लैट)",
    re.IGNORECASE,
)
_ORDINAL = re.compile(r"(?:st|nd|rd|th)\b", re.IGNORECASE)
_HALF = re.compile(r" *(?:[½¼¾]|and a half\b)", re.IGNORECASE)
_SHARE = re.compile(r" *(?:%|per ?cent\b|प्रतिशत)", re.IGNORECASE)

# A wish against that is certain: it goes straight to the words, or stands straight after them.
_LINK = (
    r"is|are|be|was|were|should|must|having|has|have|had|need|needs|want|wants|give|so|but|and|we|i"
    r"|for|in|on|to|under|over|above|below|near|than|less|more|issue|problem|limit|budget|please"
    r"|only|because|add|include|provide|make|with|where|which|that|as|if|when|matter|objection|doubt"
)
_SMALL = r"(?:(?:need|requirement|provision) (?:of|for) )?"
_AGAINST = re.compile(
    r"(?:\b(?:no(?!t\b|w\b)|nor|neither|without|except|excluding|excludes?|avoid|skip|omit|bina"
    r"|remove|delete|drop|instead of|rather than|interested in)\b(?! *\.| of\b)|(?<![\d.,])0(?![\d.,])|(?:बिना|बगैर)(?!\w)"
    r"|(?:\b(?:do|does|did|would|will|shall) ?not|\b(?:do|does|did|would|will|wo)n'?t|\bnot)"
    r"(?: really| actually| wish to| want to)*"
    r" (?:need|want|require|like|include|add|provide|make|build|put|give|keep|have|construct|plan)\b)"
    rf" *{_SMALL}(?:(?!(?:{_LINK})\b)[^\W\d_]+[ ,/]+){{0,6}}$",
    re.IGNORECASE,
)
_AGAINST_AFTER = re.compile(
    r" *,?(?: (?:is|are|was|will|would|shall|be|should)|(?<=\w)n't)* *[-–:]? *"
    r"(?:not|isn'?t|aren'?t|won'?t be)(?: be)?(?: really)? (?:needed|required|wanted|necessary|desired)\b"
    r"| *[:=(|,–-]+ *(?:no|not|nil|none|na|0)\b(?! *(?:\.? *(?:\d|of\b)|nos?\b\.? *[1-9]|than|more|less|[a-z]))"
    r"| *[:=(|,–-]* *0 *nos?\b| (?:ke )?bina\b"
    r"|(?: [^\W\d_]+){0,2} (?:nahi|nahin|nai|mat)\b"
    rf"|(?: [\w{_MARK}]+){{0,4}} (?:नहीं|नही|मत){_ENDS}| (?:के )?(?:बिना|बगैर){_ENDS}",
    re.IGNORECASE,
)
# Any other sign of a wish against, near the words: the row is taken and says so.
_SOME_NO = re.compile(
    r"\b(?:no(?! *(?:\.|of\b|\d|less\b|more\b|later\b))|nor|neither|never|none|nil|without|except"
    r"|excluding|avoid|skip|omit|remove|delete|drop|instead|rather|dont|donot|doesnt|isnt|arent|wont"
    r"|cannot|bina|mat|nahi|nahin|nai|na|not(?! (?:be )?(?:less|more|smaller|bigger|below|exceeding)\b))\b"
    rf"|n't\b|(?<![\w{_MARK}])(?:नहीं|नही|न|ना|मत|बिना|बगैर){_ENDS}",
    re.IGNORECASE,
)
_ONE_NO = re.compile(r"(?:\d|\b(?:plot|flat|house|room|sr|s|serial|sector|survey|khasra)) *$", re.I)
_STOP = re.compile(r"[;!?\n।]|\.(?=(?: *[A-Z\u0904-\u0939\n]| +\d| *$))")

_WITH_EACH = re.compile(
    rf" *,? *(?:each\b|apiece\b|per (?:room|bedroom|unit|piece)\b|का हर{_ENDS})", re.I
)
_EACH_WITH = re.compile(rf"(?:\beach\b|\bevery\b|प्रत्येक|हर{_ENDS})[^.;\d\n]{{0,25}}$", re.IGNORECASE)
_WITH_TOTAL = re.compile(
    r" *,? *(?:\(?(?:in )?total\b(?! *(?:built|carpet|plot|site|area|floor))|in all\b|altogether\b|combined\b|overall\b|together\b|कुल)",
    re.I,
)
_TOTAL_WITH = re.compile(
    r"(?:\btotal(?:l?ing)?\b(?! *(?:built|carpet|plot|site|floor))|\bcombined\b|\boverall\b|कुल)[^.;\d\n]{0,25}$",
    re.IGNORECASE,
)
# What a number before it is not a count of rooms of.
_NO_ROOM = re.compile(
    r"(?:people|persons?|pax|generations?|years?|months?|weeks?|days?|hours?|january|february|march"
    r"|april|may|june|july|august|september|october|november|december|rs|inr|rupees?|k|lakhs?|crores?"
    r"|floors?|stor(?:e?ys?|ies)|levels?|by|on|in|at|for|of|to|and|or|with|as|is|are|the|from|no|not"
    r"|only|total|each|per|hp|kw|kva|tons?|litres?|seats?|seaters?|capacity|phase|stars?|way|sided|beds?|bedded|burners?|wheelers?"
    r"|doors?|windows?|wardrobes?|sofas?|tables?|chairs?|लोग|सदस्य|साल|मंजिल)\b",
    re.IGNORECASE,
)
# These are the room's own words before a room, "2 guest bedrooms", and else something counted.
_WHOSE = re.compile(
    r"(?:members?|guests?|users?|children|kids|adults|staff|students?|famil(?:y|ies)|wide|long|deep"
    r"|high)\b",
    re.IGNORECASE,
)
_ROOMS = re.compile(
    r"(?:\w+[ -]){0,3}?(?:\w*(?:rooms?|baths?|toilets?|wcs?|kitchens?|halls?|stores?|parkings?"
    r"|balcon(?:y|ies)|terraces?|verandahs?|lobb(?:y|ies)|offices?|shops?|studios?|stud(?:y|ies)"
    r"|pantr(?:y|ies)|wards?|labs?|librar(?:y|ies)|cabins?|suites?|cars?|garages?|lifts?|stairs?"
    r"|staircases?|courts?|gardens?|lounges?|gyms?|temples?|utilit(?:y|ies)|spaces?|areas?)\b"
    r"|कमर|रसोई|शौचालय|दुकान|बेडरूम|बाथरूम)",
    re.IGNORECASE,
)
# Straight after its number, or in the plural, a room is counted. In "3 phase electrical room"
# and "2 car garage" the number may describe it.
_COUNTED = re.compile(
    r"(?:(?:more|small|big|large|master|guest|kids|children|staff|family|attached|common|separate"
    r"|car|wide|long)s?[ -]+)*(?:\w*(?:room|bath|toilet|wc|kitchen|hall|store|parking|balcony"
    r"|terrace|verandah|lobby|office|shop|studio|study|pantry|ward|lab|library|cabin|suite|lift"
    r"|stair|staircase|court|garden|lounge|gym|temple|utility)\b)"
    r"|(?:\w+[ -]+){0,3}?\w*(?:room|bath|toilet|wc|kitchen|hall|store|parking|terrace|verandah"
    r"|office|shop|studio|ward|lab|cabin|suite|car|garage|lift|stair|staircase|court|garden"
    r"|lounge|gym|temple|space|area|balconie|lobbie|studie|pantrie|librarie|utilitie)s\b"
    r"|कमर|रसोई|शौचालय|दुकान|बेडरूम|बाथरूम",
    re.IGNORECASE,
)
_NOT_COUNT_BEFORE = re.compile(
    r"(?:\brs\.?|\binr|₹|\bfloor|\blevel|\btower|\bblock|\bwing|\bplot|\bphase|\bsector|\bphone"
    r"|\bcall|\bmobile|\bpin(?: ?code)?|\bward|(?:\bflat|\broom|\bplot|\bhouse) no\.?|\btype|#) *$",
    re.IGNORECASE,
)
_LISTED = re.compile(r"(?:[:=(|]| [-–]| x) *$", re.IGNORECASE)
_NOS = re.compile(r" *(?:nos?\b\.?|numbers?\b|x\b|×|units?\b|pcs\b)", re.IGNORECASE)
_ABOUT = re.compile(
    r"\b(?:at ?least|minimum|min\.?|up ?to|maximum|max\.?|at most|not (?:more|less) than|no (?:more"
    r"|less) than|more than|less than|over|under|above|below) *(?:of *)?$",
    re.IGNORECASE,
)
_OR_MORE = re.compile(r" *(?:or|and) (?:more|above|less)\b|\+", re.IGNORECASE)
_SEVERAL = re.compile(r" *(?:dozen|couple|pair|few|number|set|lot|handful|group|row)\b", re.I)
_ROOM_WORD = re.compile(r"\b(?:bed ?)?rooms?\b|\bkitchens?\b|कमर|रसोई", re.IGNORECASE)
_LIBRARY_SIZE = re.compile(r"\bsize *[:=-]? *$", re.IGNORECASE)
_LEVEL = re.compile(
    r"\b(?:floors?|levels?|stor(?:e?ys?|ies)|ground|basement|terrace|roof|stilt|podium|mezzanine|attic"
    r"|upper|lower|first|second|third|fourth|fifth)\b|मंज़?िल|तल|भूतल|छत",
    re.IGNORECASE,
)
_CIRCULATION = re.compile(r"circulation|passages?|corridors?|सर्कुलेशन|गलियार\w*", re.IGNORECASE)
_TO_CIRCULATION = re.compile(
    r"(?:for|of|as|towards|extra|area|space|areas|is|at|be|to|should|about|around|approx|the"
    r"|maximum|minimum|only|max|min|keep|allow|[ :=()-])*",
    re.IGNORECASE,
)

OF_BHK = ("bedroom", "living_room", "kitchen")


def plain(text: str) -> str:
    """The text as it is searched: one blank for any run of them, one way of writing each letter,
    quotation mark and digit."""
    text = _nfc(text).translate(
        {0x2019: "'", 0x2032: "'", 0x60: "'", 0x201D: '"', 0x2033: '"', 0x201C: '"'}
    )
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


def _places(low: str, words: str) -> list[int]:
    found: list[int] = []
    at, wanted = -1, _low(words)
    while wanted and len(found) < PLACES and (at := low.find(wanted, at + 1)) >= 0:
        if not _in_a_word(low, at) and not _in_a_word(low, at + len(wanted)):
            found.append(at)
    return found


@dataclass
class Figure:
    """What is written as a number, with its unit: where, and what it is worth; no value where it
    could mean several things."""

    start: int
    end: int
    value: float | None
    text: str = ""  # the number as the core reads it
    measure: str | None = None  # the whole measure, as the core reads it
    unit: bool = False  # it is a measure, read or not
    bare: bool = False  # a measure without a unit
    bhk: bool = False
    share: bool = False
    homes: Figure | None = None  # how many homes of so many BHK


def _worth(tokens: list[str]) -> float | None:
    """What a run of number words is worth, "one hundred and twenty" or "1.5 lakh"; none when it is
    not one number."""
    whole = part = 0.0
    last = 0.0  # the smallest that may still be added to
    for at, token in enumerate(tokens):
        if token[0].isdigit():
            if at or len(token) > 20:
                return None
            part = last = float(token.replace(",", ""))
            last = 1 if len(tokens) == 1 else 0
        elif token in _TIMES:
            times = _TIMES[token]
            if at and tokens[at - 1] in _TIMES and times <= _TIMES[tokens[at - 1]]:
                return None
            if times == 100:
                if part >= 100:
                    return None
                part = (part or 1) * 100
                last = 100
            else:
                if whole and whole < times:
                    return None
                whole, part, last = whole + (part or 1) * times, 0.0, times
        elif token in _WORTH:
            n = _WORTH[token]
            fits = not at or (last >= 100 and n < last) or (last == 10 and n < 10)
            if not fits or (at and n != int(n)):
                return None
            part += n
            # "twenty" takes a unit after it, "seven" and a Hindi word take nothing.
            last = 10 if n in range(20, 100, 10) and token.isascii() else 0
        else:
            return None
    found = whole + part
    return found if 0 < found <= MOST else None


def _written(value: float) -> str:
    return str(int(value)) if value == int(value) else repr(value)


def _numbers(text: str) -> list[Figure]:
    """The numbers of a text. Number words that stand together are one number, or none."""
    runs: list[list[re.Match[str]]] = []
    for m in _NUMBER.finditer(text):
        if _ORDINAL.match(text, m.end()):
            continue
        if runs:
            before = runs[-1][-1]
            gap = text[before.end() : m.start()].lower()
            digits = m.group()[0].isdigit()
            times = before.group().lower() in _TIMES
            joined = gap == " " or (gap == "-" and not digits) or (gap == " and " and times)
            # "four 2 BHK flats" is a number of homes and then their size.
            if joined and not (digits and _BHK.match(text, m.end())):
                runs[-1].append(m)
                continue
        runs.append([m])
    found: list[Figure] = []
    for run in runs:
        start, end = run[0].start(), run[-1].end()
        value = _worth([m.group().lower() for m in run])
        if (half := _HALF.match(text, end)) or text[max(0, start - 1) : start] in ("½", "¼", "¾"):
            end, value = half.end() if half else end, None
        said = text[start:end]
        if value is not None and not (len(run) == 1 and said[0].isdigit()):
            said = _written(value)
        found.append(Figure(start, end, value, said))
    return found


def _unit(text: str, at: int, units: list[tuple[re.Pattern[str], str]]) -> tuple[int, str] | None:
    return next(((m.end(), unit) for form, unit in units if (m := form.match(text, at))), None)


def _side(text: str, f: Figure) -> tuple[int, str, bool] | None:
    """One side of a size: where it ends, as the core reads it, and whether it has a unit."""
    unit = _unit(text, f.end, _LENGTH_AT)
    if unit is None:
        return f.end, f.text, False
    end, name = unit
    if name == "ft" and (inches := _INCHES.match(text, end)):
        more = inches[1] or inches[2]
        if float(more) >= 12 or not f.text.replace(",", "").isdigit():
            return None
        return inches.end(), f"{f.text}'" + (f'{more}"' if float(more) else ""), True
    return end, f"{f.text} {name}", True


def figures(text: str) -> list[Figure]:
    """The figures of a text, each with the measure or the BHK it belongs to, in their order."""
    out: list[Figure] = []
    found = _numbers(text)
    at = 0
    while at < len(found):
        f = found[at]
        at += 1
        if out and f.start < out[-1].end:
            continue
        out.append(f)
        if bhk := _BHK.match(text, f.end):
            f.bhk, f.end = True, bhk.end()
            before = out[-2] if len(out) > 1 else None
            if before and not before.unit and not before.bhk:
                gap = text[before.end : f.start]
                if _HOMES.fullmatch(gap) and not _TOWER.search(text[: before.start][-20:]):
                    f.homes = before
                    if before.value is None:
                        f.value = None
                elif _LIST.fullmatch(gap) or _RANGE.fullmatch(gap):
                    # "2 & 3 BHK": two kinds of home, and no one says how many of which.
                    f.value = before.value = None
            elif before and before.bhk and _LIST.fullmatch(text, before.end, f.start):
                pass
            continue
        if area := _unit(text, f.end, _AREA_AT):
            f.end, f.unit = area[0], True
            f.measure = f"{f.text} {area[1]}" if f.value is not None else None
            continue
        if share := _SHARE.match(text, f.end):
            f.end, f.share = share.end(), True
            continue
        side = _side(text, f)
        parts, end, units = [side], side[0] if side else f.end, side[2] if side else True
        if side and side[2]:
            f.unit = True
        while by := _BY.match(text, end):
            # The inches of a side are no side of their own.
            while at < len(found) and found[at].start < by.end():
                at += 1
            if at == len(found) or found[at].start != by.end():
                break
            other = found[at]
            if _BHK.match(text, other.end):
                break
            side = _side(text, other)
            parts.append(side if other.value is not None else None)
            end, units = side[0] if side else other.end, units or side is None or side[2]
            at += 1
        f.end = end
        if len(parts) > 1:
            after = _unit(text, end, _AREA_AT)
            # "10 x 12 sq ft" says neither, and three sides are no floor.
            if after:
                f.end = after[0]
            read = [p[1] for p in parts if p is not None]
            f.unit, f.bare = True, not units
            if len(parts) == 2 and len(read) == 2 and f.value is not None and not after:
                f.measure = " x ".join(read)
            f.value = None
    # The parts of a range are no figure, neither the first nor the last.
    for a, b in zip(out, out[1:], strict=False):
        if a.bhk or b.bhk:
            continue
        between = (
            text[a.end : b.start].lower() == " and " and text[: a.start][-8:].lower() == "between "
        )
        # "Bedroom 2 - 10x12 ft" is a room's number and then its size.
        # And "12 x 14 - 2 nos" is a size and then a count.
        sizes = " x " in (a.measure or "") or " x " in (b.measure or "")
        apart = sizes and a.unit != b.unit and text[a.end : b.start].startswith(" ")
        if (_RANGE.fullmatch(text, a.end, b.start) and not apart) or between:
            a.value = b.value = a.measure = b.measure = None
            a.unit = b.unit = a.unit or b.unit
            a.share = b.share = a.share or b.share
            a.end, b.start = b.end, a.start
    return out


def _whole(f: Figure) -> int | None:
    v = f.value
    return int(v) if v is not None and 1 <= v <= 10**6 and v == int(v) else None


@dataclass
class Read:
    """What was read of the rows: the core's table, and what is said of each of its rows."""

    cells: list[list[str]] = field(default_factory=list)
    of: list[dict[str, Any]] = field(default_factory=list)
    refused: list[dict[str, Any]] = field(default_factory=list)
    used: list[str] = field(default_factory=list)


class _No(Exception):
    pass


# What "each" speaks of a storey in, and one more room between a count and "each".
_EACH_STOREY = re.compile(r"(?:(?!\beach\b).)*\beach\s+(?:floor|stor(?:e?y|ies)|level)\b", re.I)
_ONE_MORE = re.compile(r"(?:,|\band)\s+(?:an?|one)\s", re.I)


class Reader:
    """Reads rows out of one brief. `used` are the places earlier calls took."""

    def __init__(self, brief: str, used: list[str]) -> None:
        lines = [x for x in (plain(line) for line in brief[:LONGEST].splitlines()) if x]
        self.text = " ".join(lines)
        self.low = _low(self.text)
        # The same text, letter for letter, with the ends of its lines.
        self.lines = "\n".join(lines)
        self.figures = figures(self.lines)
        self.ends = [f.end for f in self.figures]
        # What was found before each word, so that no place is searched twice.
        self.no_at: dict[int, bool] = {}
        self.some_no: dict[tuple[int, int], bool] = {}
        # Words an earlier row stands on; for a BHK figure, the type that took it.
        self.used = [self._span(u) for u in used]
        self.out = Read()

    @staticmethod
    def _span(place: str) -> tuple[int, int, str]:
        start, end, kind = place.split(":")
        return int(start), int(end), kind

    def _in(self, start: int, end: int) -> list[Figure]:
        """The figures that touch a piece of the text."""
        found: list[Figure] = []
        for f in self.figures[bisect_left(self.ends, start + 1) :]:
            if f.start >= end:
                break
            found.append(f)
        return found

    def _sentence(self, start: int, end: int) -> tuple[int, int]:
        """The sentence, or the line, that a piece of the text stands in."""
        low, high = max(0, start - 300), min(len(self.lines), end + 300)
        stops = [low, *(m.end() for m in _STOP.finditer(self.lines, low, start))]
        after = _STOP.search(self.lines, end, high)
        return stops[-1], after.start() if after else high

    def _against(self, start: int, end: int) -> str | None:
        """What the brief says against the words: "no" where it is certain, "near" where any other
        sign of it stands in the same sentence, or in the heading of the list."""
        first, last = self._sentence(start, end)
        inside = self.lines[start:end]
        # "no kitchen" given as the words themselves.
        for m in re.finditer(r"[^ ]+", inside):
            at = start + m.start()
            if at not in self.no_at:
                self.no_at[at] = bool(_AGAINST.search(self.lines[max(first, at - 100) : at]))
            if self.no_at[at]:
                return "no"
        if _AGAINST_AFTER.match(self.lines[end:last]):
            return "no"
        heading = self.lines.rfind(":\n", max(0, start - 1500), start)
        beside = [(first, last)]
        if heading >= 0:
            # The end of a long line is its heading, as a sentence is bounded.
            beside.append((max(self.lines.rfind("\n", 0, heading) + 1, heading - 300), heading))
        return "near" if any(self._some_no(a, b) for a, b in beside) else None

    def _some_no(self, a: int, b: int) -> bool:
        """Whether any sign of a wish against stands between two places; each is searched once."""
        if (a, b) not in self.some_no:
            self.some_no[a, b] = any(
                no.group().lower() != "no"
                or not _ONE_NO.search(self.lines[max(a, no.start() - 20) : no.start()])
                for no in _SOME_NO.finditer(self.lines, a, b)
            )
        return self.some_no[a, b]

    def _given(self, start: int, end: int, said: str, what: str) -> tuple[int, int]:
        """Where a figure the model gives stands in the row's own words."""
        for at in _places(self.low[start:end], said):
            if not _in_a_word(self.text, start + at) and not _in_a_word(
                self.text, start + at + len(said)
            ):
                return start + at, start + at + len(said)
        raise _No(f"The {what} “{said[:60]}” is not in these words")

    def _counts(self, f: Figure) -> bool:
        """Whether a number counts what it stands beside: "3 bedrooms", "Bedrooms: 3"."""
        before, after = self.lines[max(0, f.start - 20) : f.start], self.lines[f.end : f.end + 30]
        if _NOT_COUNT_BEFORE.search(before):
            return False
        if nos := _NOS.match(after):
            after = after[nos.end() :]
            if not re.match(r" *[^\W\d_]", after) or after.lstrip().lower().startswith("of "):
                return True
        after = re.sub(r"^ *\(\d+\)", "", after)
        follows = after.lstrip(" -")
        # "a 2 car garage" is one garage.
        if f.text != "1" and re.search(r"\b(?:an?|one) *$", before, re.IGNORECASE):
            return False
        if follows[:1].isalpha():
            whose = _WHOSE.match(follows)
            return not _NO_ROOM.match(follows) and (whose is None or bool(_ROOMS.match(follows)))
        return bool(_LISTED.search(before)) and not follows[:1].isdigit()

    def _count(
        self, row: dict[str, Any], start: int, end: int, notes: list[str]
    ) -> tuple[int, Figure | None]:
        """The count as the code reads it, and the figure it came from."""
        said = plain(str(row.get("count") or ""))
        here = self._in(start, end)
        homes = [f for f in here if f.bhk and start <= f.start and f.end <= end]
        span = self._given(start, end, said, "count") if said else None
        if homes and row["type"] in OF_BHK:
            f = homes[0]
            mine = span is None or (f.homes or f).start <= span[0] and span[1] <= f.end
            if mine and not _ROOM_WORD.search(self.text, start, end):
                n, each = _whole(f), _whole(f.homes) if f.homes else 1
                if len(homes) > 1 or n is None or each is None or n > 20:
                    said = self.text[(f.homes or f).start : f.end]
                    notes.append(f"“{said}” could not be read: 1 is taken.")
                    return 1, f
                if each > 1:
                    said = self.text[f.homes.start if f.homes else f.start : f.end]
                    notes.append(f"“{said}” is taken as {each} homes of {n} BHK.")
                return (n if row["type"] == "bedroom" else 1) * each, f
        if span is None:
            notes.append("No count was given: 1 is taken.")
            return 1, None
        if _low(said) in ("a", "an", "single"):
            if _SEVERAL.match(self.text, span[1]):
                notes.append(f"“{self.text[span[0] : end][:60]}” gives no count: 1 is taken.")
            else:
                notes.append("One room is named: 1 is taken.")
            return 1, None
        if _low(said) == "each" and (many := self._of_each(start)) is not None:
            n, whose = many
            notes.append(f"“each” is taken as {n}, from “{whose}”: look at it.")
            return n, None
        found = [f for f in self._in(*span) if not f.unit and not f.share and not f.bhk]
        n = _whole(found[0]) if len(found) == 1 else None
        if n is None or not self._counts(found[0]):
            notes.append(f"The count “{said[:60]}” could not be read: 1 is taken.")
            return 1, None
        self._bounds(found[0], notes)
        follows = self.lines[found[0].end : found[0].end + 60].lstrip(" -")
        kind = row["type"].split("_")[0]
        known = _COUNTED.match(follows) or follows.lower().startswith(kind)
        if n > 1 and follows[:1].isalpha() and not known:
            notes.append(f"“{said[:60]}” is taken as the count of these rooms: look at it.")
        return n, found[0]

    def _of_each(self, start: int) -> tuple[int, str] | None:
        """How many "each" speaks of: the only rooms counted before it in its sentence, as in "two
        bedrooms, each with a toilet". Not where another room stands between, and not in "on each
        floor"."""
        if _EACH_STOREY.match(self.lines[start : start + 80]):
            return None
        first, _ = self._sentence(start, start)
        before = [f for f in self._in(first, start) if not (f.unit or f.share or f.bhk)]
        counted = [f for f in before if self._counts(f)]
        n = _whole(counted[0]) if len(counted) == 1 else None
        if n is None or _ONE_MORE.search(self.lines[counted[0].end : start]):
            return None
        said = " ".join(self.text[counted[0].start : start].split()[:4])
        return n, said.rstrip(" ,;")

    def _bounds(self, f: Figure, notes: list[str]) -> None:
        """Says that the brief gives a least or a most, where the row has a figure."""
        before = _ABOUT.search(self.lines[max(0, f.start - 20) : f.start])
        after = _OR_MORE.match(self.lines, f.end)
        if before or after:
            start = f.start - len(before.group()) if before else f.start
            said = self.text[start : after.end() if after else f.end]
            notes.append(f"“{said}” is taken as it stands.")

    def _size(
        self, row: dict[str, Any], start: int, end: int, count: int, notes: list[str]
    ) -> tuple[str, str, Figure | None]:
        """The size of one, or the total of all of them, as the core's cells."""
        medium = "the library's size M is taken."
        said = plain(str(row.get("area") or row.get("size") or ""))
        if not said:
            notes.append(f"No size was given: {medium}")
            return "M", "", None
        span = self._given(start, end, said, "size")
        if said in ("S", "M", "L") and _LIBRARY_SIZE.search(self.text[start : span[0]]):
            return said, "", None
        found = [f for f in self._in(*span) if f.unit]
        measure = found[0].measure if len(found) == 1 else None
        if measure is None or ("x" not in measure and " sq " not in measure):
            notes.append(f"The size “{said[:60]}” could not be read: {medium}")
            return "M", "", None
        f = found[0]
        if any(x.bhk for x in self._in(start, end)):
            notes.append(f"“{said[:60]}” is of the whole home: {medium}")
            return "M", "", f
        if f.bare:
            notes.append("No unit was given: the project's own is taken.")
        self._bounds(f, notes)
        if count == 1:
            return measure, "", f
        before, sides = self.lines[max(0, f.start - 60) : f.start], "x" in measure
        each = _WITH_EACH.match(self.lines, f.end) or _EACH_WITH.search(before)
        total = _WITH_TOTAL.match(self.lines, f.end) or _TOTAL_WITH.search(before)
        if total and (each or sides):
            notes.append(f"“{said[:60]}” may be of each or of all: {medium}")
            return "M", "", f
        if total:
            return "", measure, f
        if not each:
            notes.append("The size is taken as that of each.")
        return measure, "", f

    def _level(self, row: dict[str, Any], start: int, end: int, notes: list[str]) -> str:
        """The storey, when the row's own sentence gives it, or a heading before it."""
        said = plain(str(row.get("level") or ""))
        if not said:
            return ""
        first, last = self._sentence(start, end)
        if _LEVEL.search(said) and _places(self.low[start:end], said):
            return said
        heads = [m for m in _LEVEL.finditer(self.lines, max(0, start - 2000), first)]
        near = _places(self.low[first:last], said)
        head = heads and _places(
            self.low[max(0, heads[-1].start() - 25) : heads[-1].end() + 10], said
        )
        if not _LEVEL.search(said) or not (near or head):
            notes.append("The storey given is not in the brief for this room: it is left out.")
            return ""
        notes.append(f"The storey “{said}” stands beside these words, not in them.")
        return said

    def _unit(self, row: dict[str, Any], start: int, end: int, notes: list[str]) -> str:
        """The department, each part of it in the brief."""
        parts = _parts(plain(str(row.get("unit") or "")))[:4]
        kept = [p for p in parts if any(c.isalpha() for c in p) and _places(self.low, p)]
        if len(kept) != len(parts):
            notes.append("The department given is not in the brief: it is left out.")
        elif kept and not all(_places(self.low[start:end], p) for p in kept):
            notes.append(f"The department “{' / '.join(kept)}” stands elsewhere in the brief.")
        return " / ".join(kept)

    def row(self, row: dict[str, Any]) -> None:
        words = plain(str(row["words"]))
        try:
            self._row(row, words)
        except _No as why:
            self.out.refused.append({"words": words[:WORDS], "code": NOT_THERE, "why": str(why)})

    def _taken(self, start: int, end: int, of: Figure | None, kind: str) -> bool:
        """Whether another row stands on these words. The three rooms of one BHK may share it."""
        for a, b, by in self.used:
            if start < b and a < end:
                shared = of is not None and of.bhk and by not in ("", kind) and a <= of.start < b
                if not shared:
                    return True
        return False

    def _row(self, row: dict[str, Any], words: str) -> None:
        found = _places(self.low, words)
        if not found or not any(c.isalpha() for c in words):
            raise _No("This row is not in the brief")
        why = _No("Another row already has these words, or some of them")
        for start in found:
            end = start + len(words)
            against = self._against(start, end)
            if against == "no":
                why = _No("The brief says that this is not wanted")
                continue
            notes: list[str] = []
            count, of = self._count(row, start, end, notes)
            if self._taken(start, end, of, row["type"]):
                continue
            name = plain(str(row.get("name") or ""))
            if name and not _places(self.low[start:end], name):
                notes.append("The name given is not in these words: it has the name of its type.")
                name = ""
            size, total, measured = self._size(row, start, end, count, notes)
            for f in self._in(start, end):
                said = self.text[f.start : f.end]
                if f in (of, measured) or (of is not None and f is of.homes):
                    continue
                if not any(said in n for n in notes):
                    notes.append(f"“{said}” was not used.")
            if against == "near":
                notes.append("The brief says “no” to something beside this: look at it.")
            first, last = self._sentence(start, end)
            many = [m for m in _MANY_HOMES.finditer(self.lines, first, last)]
            homes = of.homes if of is not None else None
            many = [m for m in many if homes is None or m.start() != homes.start]
            if many:
                notes.append(
                    f"“{many[0].group()}” stands beside this: the rooms are not multiplied."
                )
            level = self._level(row, start, end, notes)
            unit = self._unit(row, start, end, notes)
            place = f"{start}:{end}:{row['type'] if of is not None and of.bhk else ''}"
            self.used.append(self._span(place))
            self.out.used.append(place)
            self.out.cells.append([name, size, total, level, unit])
            self.out.of.append(
                {
                    **{"words": self.text[start:end], "notes": notes},
                    **{"type": row["type"], "count": count, "unit": unit},
                }
            )
            return
        raise why

    def circulation(self, said: str) -> str | None:
        """The share of circulation the brief states, such as "20%"."""
        words = plain(said)
        why = "This is not in the brief"
        for start in _places(self.low, words):
            shares = [f for f in self._in(start, start + len(words)) if f.share]
            why = "No single share of circulation could be read in these words"
            if len(shares) != 1 or (f := shares[0]).value is None or f.value > 100:
                continue
            beside = any(
                _TO_CIRCULATION.fullmatch(self.lines, *gap)
                for m in _CIRCULATION.finditer(self.lines, max(0, f.start - 60), f.end + 60)
                for gap in [(f.end, m.start()) if m.start() >= f.end else (m.end(), f.start)]
            )
            if not beside:
                why = "These words do not speak of a share of circulation"
            elif self._against(start, start + len(words)) == "no":
                why = "The brief says that this is not wanted"
            else:
                return f"{f.text}%"
        self.out.refused.append({"words": words[:WORDS], "code": NOT_THERE, "why": why})
        return None


def _read(brief: str, wanted: dict[str, Any], used: list[str]) -> tuple[Read, str | None]:
    reader = Reader(brief, used)
    for row in wanted.get("rows") or []:
        reader.row(row)
    said = wanted.get("circulation")
    return reader.out, reader.circulation(said) if said else None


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
    used: list[str],
    done: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """The arguments of `programme.set` for the rows `wanted` of a brief, beside those the
    programme has, and what is said of them. Refused when nothing is left to add. `done`: the
    command is stored already, so the programme has these rows."""
    # Beside the server's other work, which a long text must not hold up.
    out, share = await asyncio.to_thread(_read, brief, wanted, used)
    present = (await ask("project", None)).get("programme") or {"circulation": 0, "rows": []}
    labels = {t["type"]: t["label"] for t in await ask("space_types", None)}
    # Sent again after a restart, the rows of this very call are there already: they are not others.
    mine = {f"From the brief: “{of['words']}”." for of in out.of} if done else set()
    others = [
        r for r in present["rows"] if (r.get("notes") or "").split("”.")[0] + "”." not in mine
    ]
    have = {_place(r) for r in others}
    taken = set(have)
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
        for of, read in zip(out.of, found["rows"], strict=False):
            told = [n["text"].rstrip(".") + "." for n in read.get("notes") or []]
            row = read.get("row")
            if of["type"] not in labels:
                why = f"There is no space type {of['type'][:40]!r}"
            elif row is None:
                another = "another" in (read.get("asks") or [])
                why = "Another row has the same name" if another else " ".join(told)
                why = why or "This row could not be read"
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
