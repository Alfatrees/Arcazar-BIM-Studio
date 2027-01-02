"""The report's PDF, spreadsheet and manifest, from the core's report-data answer and its two
drawings, and the read-back that checks the files against the manifest.

The PDF is an architect's report (B0.8 revision 2, D-159): every page carries a title block,
sections are numbered and ruled, the drawings stand in frames with a north point and a scale
bar, and every item on a drawing is named in capitals above its figure. The pages are laid out
here as text, lines and shapes in millimetres; the core's writer makes the PDF from them. The
layout runs in two passes: the pages are laid out first, so the page count is known, then each
page gets its header and title block. Every figure is printed as one text run, its text exactly
as the core made it, so the read-back finds it whole.
"""

import io
import re
import zipfile
from collections import Counter
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlsplit

from openpyxl import Workbook, load_workbook

from api import core
from api.documents.errors import DocumentError
from api.documents.reader import pdf_pages
from api.documents.template import Template

MANIFEST_FORMAT = 1
SECTION_FAILED = "server.reports.section_failed"
READBACK_MISMATCH = "server.reports.readback_mismatch"

Colour = list[float]
INK: Colour = [0.1, 0.1, 0.1]
MUTED: Colour = [0.42, 0.42, 0.42]
RULE: Colour = [0.78, 0.78, 0.78]
WARNING: Colour = [0.72, 0.36, 0.0]
WHITE: Colour = [1.0, 1.0, 1.0]

# The spreadsheet's number format for each unit; the value stays at full precision.
CELL_FORMATS = {
    "m": "#,##0.00",
    "m2": "#,##0.00",
    "ratio": "0.00",
    "fraction": "0.0%",
    "INR": "₹#,##0.00",
}

# How much of a drawing's header band the north point takes: its box drawn at this size.
NORTH_SCALE = 0.7
# What a side of the plot is, on the plan.
SIDE_NAME = re.compile(r"^plot\.edge\.\d+\.name$")


@dataclass
class Report:
    """The three files of one report."""

    pdf: bytes
    xlsx: bytes
    manifest: dict[str, Any]
    pages: int


def _unprintable(error: core.CoreError) -> DocumentError:
    """The core's refusal to measure or print a text, such as a letter the report's font does
    not have, in plain words (review of module I, finding 1)."""
    return DocumentError(
        error.module or error.code,
        f"The report could not be printed: {error.message} Use letters the report's font has. "
        "Your model is not affected.",
    )


def _fonts(template: Template) -> dict[str, bytes]:
    """The template's two fonts, as the core's writer embeds them."""
    return {weight: template.font(weight).read_bytes() for weight in ("regular", "bold")}


# Layout ----------------------------------------------------------------------------------


@dataclass
class Layout:
    """Pages as lists of items for the core's writer, the scale of each page's drawing, and
    the page each figure is printed on."""

    template: Template
    fonts: dict[str, bytes]
    pages: list[list[dict[str, Any]]] = field(default_factory=list)
    scales: list[int | None] = field(default_factory=list)
    # Each page's sheet title, by its place in the template's page plan: a page the content
    # ran over to keeps the title of the sheet it continues.
    titles: list[int] = field(default_factory=list)
    sheet: int = 0
    printed: dict[str, int] = field(default_factory=dict)
    # Each figure's printed row: its parts in order, and which part is the figure's own text.
    lines: dict[str, dict[str, Any]] = field(default_factory=dict)
    y: float = 0.0

    @property
    def width(self) -> float:
        return float(self.template["page"]["size_mm"][0])

    @property
    def margin(self) -> float:
        return float(self.template["page"]["margin_mm"])

    @property
    def right(self) -> float:
        return self.width - self.margin

    @property
    def line(self) -> float:
        return float(self.template["line_mm"])

    def size(self, kind: str) -> float:
        return float(self.template["text_pt"][kind])

    @property
    def top(self) -> float:
        page = self.template["page"]
        return float(page["size_mm"][1]) - self.margin - float(page["header_mm"])

    @property
    def bottom(self) -> float:
        return self.margin + float(self.template["page"]["footer_mm"]) + 2.0

    def new_page(self) -> None:
        self.pages.append([])
        self.scales.append(None)
        self.titles.append(self.sheet)
        self.y = self.top

    def has_room(self, needed: float) -> bool:
        return self.y - needed >= self.bottom

    def room(self, needed: float) -> None:
        if not self.has_room(needed):
            self.new_page()

    def text(
        self,
        x: float,
        words: str,
        kind: str = "body",
        bold: bool = False,
        colour: Colour = INK,
        align: str = "start",
        y: float | None = None,
    ) -> None:
        self.pages[-1].append(
            {
                "kind": "text",
                "at": [x, self.y if y is None else y],
                "text": words,
                "font": "bold" if bold else "regular",
                "size_pt": self.size(kind),
                "align": align,
                "colour": colour,
            }
        )

    def rule(
        self, x0: float, x1: float, y: float, colour: Colour = RULE, width: float = 0.3
    ) -> None:
        self.pages[-1].append(
            {"kind": "line", "from": [x0, y], "to": [x1, y], "width_pt": width, "colour": colour}
        )

    def wrap(self, words: str, kind: str, width: float, bold: bool = False) -> list[str]:
        font = self.fonts["bold" if bold else "regular"]
        try:
            return core.wrap(font, self.size(kind), words, width) or [""]
        except core.CoreError as error:
            raise _unprintable(error) from None

    def fit(self, words: str, kind: str, width: float, bold: bool = False) -> list[str]:
        """The text wrapped to `width`, at most two lines; a third and later are left out, the
        second ending in an ellipsis, so a long name keeps to its cell (review of module I,
        finding 2)."""
        lines = self.wrap(words, kind, width, bold)
        if len(lines) <= 2:
            return lines
        rest = self.wrap(" ".join(lines[1:]), kind, width - self.measure("…", kind, bold), bold)
        return [lines[0], rest[0].rstrip() + "…"]

    def broken(self, words: str, kind: str, width: float) -> list[str]:
        """The text wrapped to `width`, a word longer than that broken where it must be."""
        lines = []
        widths = {letter: self.measure(letter, kind) for letter in set(words)}
        for line in self.wrap(words, kind, width):
            start, used = 0, 0.0
            # One pass over the letters, so a very long word costs no more than its length.
            for i, letter in enumerate(line):
                if i > start and used + widths[letter] > width:
                    lines.append(line[start:i])
                    start, used = i, 0.0
                used += widths[letter]
            lines.append(line[start:])
        return lines

    def printable(self, words: str) -> str:
        """The text with "?" for each letter the report's font does not have."""

        def known(letter: str) -> bool:
            try:
                self.measure(letter, "body")
            except DocumentError:
                return False
            return True

        return "".join(c if known(c) else "?" for c in words)

    def measure(self, words: str, kind: str, bold: bool = False) -> float:
        try:
            return core.text_width(
                self.fonts["bold" if bold else "regular"], self.size(kind), words
            )
        except core.CoreError as error:
            raise _unprintable(error) from None

    def wrapped(self, words: str, kind: str = "body", colour: Colour = INK) -> None:
        for part in self.wrap(words, kind, self.right - self.margin):
            self.room(self.line)
            self.text(self.margin, part, kind, colour=colour)
            self.y -= self.line


# Labels ----------------------------------------------------------------------------------


def _patterns(labels: dict[str, str]) -> list[tuple[re.Pattern[str], str]]:
    out = []
    for key, label in labels.items():
        if "{" not in key:
            continue
        rx = re.escape(key).replace(r"\{n\}", r"(?P<n>\d+)").replace(r"\{key\}", r"(?P<key>.+)")
        rx = rx.replace(r"\{side\}", r"(?P<side>\d+)")
        out.append((re.compile(f"^{rx}$"), label))
    return out


def _label(template: Template, item_id: str, names: dict[str, str]) -> str:
    labels: dict[str, str] = template["labels"]
    if item_id in labels:
        return labels[item_id]
    for rx, label in _patterns(labels):
        found = rx.match(item_id)
        if found:
            parts = found.groupdict()
            key = parts.get("key", "")
            edge = parts.get("side", "")
            side = names.get(f"side.{edge}", edge)
            return label.format(n=parts.get("n", ""), key=names.get(key, key), side=side)
    return item_id


def _block_names(data: dict[str, Any]) -> dict[str, str]:
    """Each element's identity and its name, from section 6, to name elements in checks."""
    out = {}
    for section in data["sections"]:
        for item in section["items"]:
            found = re.match(r"^block\.(.+)\.name$", item["id"])
            if found:
                out[found.group(1)] = item["text"]
    return out


def _label_names(data: dict[str, Any]) -> dict[str, str]:
    """The names a label may hold: each element's, and the letter of the side each edge of the
    plot belongs to, under `side.<edge>` (B0.27 R1)."""
    sides = {f"side.{i}": s for i, s in enumerate(data["plot_sides"], start=1)}
    return {**_block_names(data), **sides}


def _figure_texts(data: dict[str, Any]) -> dict[str, str]:
    return {f["id"]: str(f["text"]) for s in data["sections"] for f in s["figures"]}


def _name_texts(data: dict[str, Any], template: Template) -> dict[str, str]:
    """The words that name each item on a drawing, as printed: in capitals."""
    words: dict[str, str] = template["drawing_words"]
    out = {key: words[key].upper() for key in ("drawing.plot", "drawing.envelope")}
    for key, name in _block_names(data).items():
        out[f"block.{key}.name"] = str(name).upper()
    # Each side of the plot: its letter, what it is, its road, and the setback asked there.
    figures = {f["id"]: f for s in data["sections"] for f in s["figures"]}
    for i, name in enumerate(data["plot_names"], start=1):
        setback = figures.get(f"rules.setback.{i}")
        if setback is not None:
            # Without its mark, as the envelope's area here: section 3 marks it, and the page.
            name = f"{name}, {words['setback']} {setback['text']}"
        out[f"plot.edge.{i}.name"] = str(name).upper()
    return out


def label_measures(data: dict[str, Any], template: Template) -> dict[str, Any]:
    """The widths of every text a drawing may print, measured in the report's font by the
    core, for the drawing query to place labels clear of each other (R34): each figure's
    text in the small regular type, each name in capitals in the small bold type."""
    size = float(template["text_pt"]["small"])
    fonts = _fonts(template)
    try:
        widths = {
            key: core.text_width(fonts["regular"], size, text)
            for key, text in _figure_texts(data).items()
        }
        for key, text in _name_texts(data, template).items():
            widths[key] = core.text_width(fonts["bold"], size, text)
    except core.CoreError as error:
        raise _unprintable(error) from None
    return {"line_mm": float(template["label_line_mm"]), "widths": widths}


def without_side_names(measures: dict[str, Any] | None) -> dict[str, Any] | None:
    """The same widths without the names of the plot's sides, so a drawing leaves them out."""
    if measures is None:
        return None
    widths = {k: w for k, w in measures["widths"].items() if not SIDE_NAME.match(k)}
    return {**measures, "widths": widths}


# Sections --------------------------------------------------------------------------------


def _check_sections(data: dict[str, Any]) -> None:
    for section in data["sections"]:
        error = section.get("error")
        if error:
            prefix = f"Section {section['number']} could not be prepared: "
            reason = str(error["message"]).removeprefix(prefix).rstrip(".")
            raise DocumentError(
                SECTION_FAILED,
                f"The report stopped at section {section['number']}, {section['name']}: "
                f"{reason}. Your model is not affected.",
            )


def _mark(
    template: Template, *entries: dict[str, Any] | None, unverified: str | None = None
) -> str | None:
    """The mark a row carries: unverified where any value under it is, that it rests on a
    person's answer (B0.27 R13), both, or none."""
    held = [e for e in entries if e is not None]
    words = (
        (unverified or str(template["unverified_mark"]), "unverified"),
        (str(template["answer_mark"]), "by_answer"),
    )
    said = [word for word, of in words if any(e[of] for e in held)]
    return ", ".join(said) or None


def _mark_room(lay: Layout, mark: str | None) -> float:
    """The width kept for a mark beside a figure, in millimetres."""
    return 0.0 if mark is None else max(16.0, lay.measure(f"({mark})", "small") + 2.0)


def _any_unverified(data: dict[str, Any]) -> bool:
    return any(
        entry["unverified"]
        for section in data["sections"]
        for entry in [*section["figures"], *section["items"]]
    )


def _heading(lay: Layout, section: dict[str, Any], needed: float) -> None:
    """A section's number and name, ruled beneath in ink."""
    lay.room(needed)
    lay.text(lay.margin, str(section["number"]), "heading", bold=True)
    lay.text(lay.margin + 8.0, section["name"], "heading", bold=True)
    lay.y -= lay.line * 0.5
    lay.rule(lay.margin, lay.right, lay.y, INK, 0.6)
    lay.y -= lay.line


def _rows(lay: Layout, section: dict[str, Any], names: dict[str, str]) -> None:
    """A section's figures and items, one ruled row each: label, then the text as printed,
    set to the right. A rule value has what it is for under its label, and its clause between
    the two (B0.20 R8)."""
    entries = [*section["figures"], *section["items"]]
    cited = any(entry.get("clause") for entry in entries)
    _heading(lay, section, (4 if cited else 3) * lay.line)
    label_x = lay.margin + 8.0
    clause_x = label_x + (lay.right - label_x) * 0.45
    clause_w = (lay.right - label_x) * 0.25 if cited else 0.0

    def heading() -> None:
        lay.text(clause_x, f" {lay.template['clause_heading']}", "small", colour=MUTED)
        lay.rule(label_x, lay.right, lay.y - lay.line * 0.3, INK, 0.4)
        lay.y -= lay.line * 1.3

    if cited:
        heading()
    for entry in entries:
        label = _label(lay.template, entry["id"], names)
        text = str(entry["text"])
        clause = lay.broken(entry["clause"], "small", clause_w - 2.0) if entry.get("clause") else []
        beside = clause_w if clause else 0.0
        mark = _mark(lay.template, entry)
        column = (lay.right - label_x) * 0.55 - max(18.0, _mark_room(lay, mark) + 2.0) - beside
        parts = lay.wrap(text, "body", column)
        if any(lay.measure(part, "body") > column for part in parts):
            # A web address is one long word: it takes the row up to its label, and is broken
            # there, never run over it.
            # Beside a clause it keeps to its own column.
            taken = lay.measure(label, "body") + _mark_room(lay, mark) + 4.0
            free = column if clause else lay.right - label_x - taken
            parts = lay.broken(text, "body", max(free, column))
        # The label keeps to the rest of the row, wrapped under itself when long.
        labels = lay.wrap(label, "body", (lay.right - label_x) * 0.45 - 2.0)
        # What the value is for stands under the row's one line, across the whole width; beside
        # a longer row it keeps to the label's column.
        beneath = len(labels) >= max(len(parts), len(clause))
        applies_w = (lay.right - label_x) * (1.0 if beneath else 0.45) - 2.0
        applies = (
            lay.broken(entry["applies_to"], "small", applies_w) if entry.get("applies_to") else []
        )
        height = max(len(parts), len(labels) + len(applies), len(clause))
        page = len(lay.pages)
        lay.room(lay.line * height)
        if cited and len(lay.pages) > page:
            heading()
        top = lay.y
        for k, part in enumerate(labels):
            lay.text(label_x, part, y=top - k * lay.line)
        label = labels[0]
        if mark is not None:
            lay.text(lay.right, f"({mark})", "small", colour=WARNING, align="end")
            text_col = lay.right - _mark_room(lay, mark)
        else:
            text_col = lay.right
        if "value" in entry:
            lay.printed[entry["id"]] = len(lay.pages)
            lay.lines[entry["id"]] = {"parts": [label, text, *applies], "at": 1}
            lay.text(text_col, text, align="end")
            lay.y -= lay.line
        else:
            for part in parts:
                lay.text(text_col, part, align="end")
                lay.y -= lay.line
        # What the value is for is part of the row in the read-back: two rates of one table
        # differ only by it. It follows the row's text, and the clause comes last, a space apart
        # from the figure, so the row reads back whole and "15.00 m" is not run into "3.2.3".
        for k, part in enumerate(applies, start=len(labels)):
            lay.text(label_x, part, "small", colour=MUTED, y=top - k * lay.line)
        for k, part in enumerate(clause):
            lay.text(clause_x, f" {part}", "small", y=top - k * lay.line)
        lay.y = top - lay.line * height
        lay.rule(label_x, lay.right, lay.y + lay.line * 0.7)
    lay.y -= lay.line * 0.6


# The sections printed as tables: each one's entries are `<kind>.<key>.<column>`, and the
# template names its columns.
TABLES = {
    6: ("block", "block_columns"),
    7: ("room", "room_columns"),
    8: ("programme", "programme_columns"),
}


def _table_rows(
    section: dict[str, Any], template: Template
) -> tuple[list[str], list[list[dict[str, Any] | None]]]:
    """A table section's column headings and its rows, each row's entries in column order."""
    kind, setting = TABLES[section["number"]]
    columns: list[str] = template[setting]
    entries = {e["id"]: e for e in [*section["figures"], *section["items"]]}
    keys = [
        found.group(1)
        for e in section["items"]
        if (found := re.match(rf"^{kind}\.(.+)\.name$", e["id"]))
    ]
    headings = [_label(template, f"{kind}.k.{column}", {}) for column in columns]
    return headings, [[entries.get(f"{kind}.{key}.{c}") for c in columns] for key in keys]


def _table(lay: Layout, section: dict[str, Any], unverified: str) -> None:
    """A section as a ruled table: one row per element, room or row of the programme, the
    columns the template names, the name set from the left and the rest to the right of their
    columns. With no row the table keeps its columns and says so (owner, 2026-12-21). A row
    resting on an unverified value, or on an answer, carries the mark after its name."""
    headings, rows = _table_rows(section, lay.template)
    _heading(lay, section, 4 * lay.line)
    x0 = lay.margin + 8.0
    span = (lay.right - x0) / len(headings)

    def place(i: int) -> tuple[float, str]:
        return (x0, "start") if i == 0 else (x0 + span * (i + 1), "end")

    def head() -> None:
        for i, heading in enumerate(headings):
            x, align = place(i)
            lay.text(x, heading, "small", colour=MUTED, align=align)
        lay.rule(x0, lay.right, lay.y - lay.line * 0.3, INK, 0.4)
        lay.y -= lay.line * 1.3

    head()
    # A row of the programme is words a person typed or read from a list: a letter the font does
    # not have is shown as "?" and said, and never stops the report.
    typed = section["number"] == 8
    replaced = False

    def words(entry: dict[str, Any]) -> str:
        nonlocal replaced
        text = str(entry["text"])
        if not typed:
            return text
        shown = lay.printable(text)
        replaced = replaced or shown != text
        return shown

    if not rows:
        lay.text(x0, lay.template["no_items"], colour=MUTED)
        lay.y -= lay.line
        lay.rule(x0, lay.right, lay.y + lay.line * 0.7)
    for row in rows:
        mark = _mark(lay.template, *row, unverified=unverified)
        room = span - 3.0 - _mark_room(lay, mark)
        # A word, such as a name or a level, wraps within its column, broken where it is longer
        # than that; a figure never does.
        cells = [
            [""]
            if e is None
            else [str(e["text"])]
            if "value" in e
            else lay.broken(words(e), "body", room if i == 0 else span - 3.0)
            for i, e in enumerate(row)
        ]
        height = max(len(c) for c in cells)
        page = len(lay.pages)
        lay.room(lay.line * height)
        if len(lay.pages) > page:
            head()
        printed = [i for i, e in enumerate(row) if e is not None]
        parts = [cells[i][0] for i in printed]
        for i in printed:
            entry = row[i]
            x, align = place(i)
            lay.text(x, cells[i][0], align=align)
            if entry is not None and "value" in entry:
                lay.printed[entry["id"]] = len(lay.pages)
                lay.lines[entry["id"]] = {"parts": parts, "at": printed.index(i)}
            if i == 0 and mark is not None:
                after = x0 + lay.measure(cells[0][0], "body") + 1.5
                lay.text(after, f"({mark})", "small", colour=WARNING)
        # The further lines come after the row's figures, so the row reads back whole.
        for i in printed:
            x, align = place(i)
            for k, part in enumerate(cells[i][1:], start=1):
                lay.text(x, part, align=align, y=lay.y - k * lay.line)
        lay.y -= lay.line * height
        lay.rule(x0, lay.right, lay.y + lay.line * 0.7)
    if replaced:
        lay.wrapped(lay.template["no_letter"], "small", colour=MUTED)
    lay.y -= lay.line * 0.6


# Drawings --------------------------------------------------------------------------------

LINE_STYLE = {
    "plot": (0.8, INK, []),
    "envelope": (0.5, MUTED, [1.2, 0.8]),
    "block": (0.5, INK, []),
    "symbol": (0.4, INK, []),
}


def _line(x0: float, y0: float, ln: dict[str, Any], k: float = 1.0) -> dict[str, Any]:
    width, colour, dash = LINE_STYLE.get(ln["layer"], LINE_STYLE["block"])
    return {
        "kind": "line",
        "from": [x0 + ln["from"][0] * k, y0 + ln["from"][1] * k],
        "to": [x0 + ln["to"][0] * k, y0 + ln["to"][1] * k],
        "width_pt": width,
        "dash_mm": dash,
        "colour": colour,
    }


# The drawings by their part of the template's page plan, and the band above a drawing's frame, mm.
DRAWN = ("plan", "axonometric")
DRAWING_BAND = 13.0


def _key_lines(
    lay: Layout, entry: dict[str, Any], names: dict[str, str], figure_labels: dict[str, str]
) -> list[str]:
    """What an entry of a drawing's key says, wrapped short of its figure's place (review of
    module I, finding 2)."""
    name = names.get(entry["name"]) if entry.get("name") else None
    return lay.fit(name or figure_labels.get(entry["figure"], ""), "small", 62.0)


def _frame(lay: Layout, drawing: dict[str, Any]) -> tuple[float, float]:
    """The frame a drawing was made for: its own, or the template's."""
    width, height = drawing.get("frame_mm") or lay.template["drawing_frame_mm"]
    return float(width), float(height)


def _drawing_height(
    lay: Layout, drawing: dict[str, Any], names: dict[str, str], figure_labels: dict[str, str]
) -> float:
    """The room a drawing takes: its band, its frame and the lines of its key. A key too long
    for any page goes on over the next, so only its first lines are asked for."""
    _, frame_h = _frame(lay, drawing)
    key = sum(len(_key_lines(lay, e, names, figure_labels)) for e in drawing.get("key", []))
    whole = DRAWING_BAND + frame_h + lay.line * (key + 1.5)
    return whole if whole <= lay.top - lay.bottom else DRAWING_BAND + frame_h + lay.line * 3.5


def _drawing(
    lay: Layout,
    view: str,
    drawing: dict[str, Any],
    texts: dict[str, str],
    names: dict[str, str],
    figure_labels: dict[str, str],
) -> None:
    """A drawing: a header band with its title and scale, the north point and the scale bar;
    the frame with the lines, faces back to front and labels (each name in capitals above its
    figure, or the label's number); the key beneath when a label had no room."""
    t = lay.template
    frame_w, frame_h = _frame(lay, drawing)
    band = DRAWING_BAND
    key = drawing.get("key", [])
    lay.room(_drawing_height(lay, drawing, names, figure_labels))
    lay.scales[-1] = int(drawing["scale"])
    top = lay.y + lay.line * 0.8
    lay.text(lay.margin, t["drawing_titles"][view], "heading", bold=True)
    lay.text(
        lay.margin,
        t["scale_line"].format(scale=drawing["scale"]),
        "small",
        colour=MUTED,
        y=lay.y - lay.line,
    )
    page = lay.pages[-1]
    bottom = top - band
    north = drawing.get("north")
    bar_right = lay.right
    if north:
        nx = lay.right - 12.0 * NORTH_SCALE
        page.extend(_line(nx, bottom, ln, NORTH_SCALE) for ln in north["lines"])
        at = north["letter_at"]
        lay.text(
            nx + at[0] * NORTH_SCALE,
            t["drawing_words"]["north"],
            "small",
            bold=True,
            align="middle",
            y=bottom + at[1] * NORTH_SCALE - 1.0,
        )
        bar_right = nx - 6.0
    bar = drawing.get("scale_bar")
    if bar:
        bx = bar_right - float(bar["width_mm"])
        page.extend(_line(bx, bottom + 2.0, ln) for ln in bar["lines"])
        small = "small"
        lay.text(bx, "0", small, colour=MUTED, align="middle", y=bottom + 5.0)
        length = drawing.get("texts", {}).get("drawing.scale_bar.length", "")
        lay.text(bar_right, length, small, colour=MUTED, align="middle", y=bottom + 5.0)
    x0 = lay.margin + (lay.right - lay.margin - frame_w) / 2
    y0 = bottom - 1.0 - frame_h
    page.append(
        {
            "kind": "shape",
            "points": [
                [x0, y0],
                [x0 + frame_w, y0],
                [x0 + frame_w, y0 + frame_h],
                [x0, y0 + frame_h],
            ],
            "stroke": MUTED,
            "width_pt": 0.4,
        }
    )
    page.extend(_line(x0, y0, ln) for ln in drawing["lines"])
    for face in drawing["faces"]:
        page.append(
            {
                "kind": "shape",
                "points": [[x0 + p[0], y0 + p[1]] for p in face["points"]],
                "fill": WHITE,
                "stroke": INK,
                "width_pt": 0.5,
            }
        )
    label_line = float(t["label_line_mm"])
    for lab in drawing["labels"]:
        x, y = x0 + lab["at"][0], y0 + lab["at"][1]
        if lab.get("marker") is not None:
            lay.text(x, str(lab["marker"]), "small", bold=True, align=lab["align"], y=y)
            continue
        figure = texts.get(lab["figure"])
        if lab.get("name"):
            name = names.get(lab["name"])
            if name:
                lay.text(x, name, "small", bold=True, align=lab["align"], y=y)
            if figure is not None:
                lay.text(x, figure, "small", align=lab["align"], y=y - label_line)
        elif figure is not None:
            lay.text(x, figure, "small", align=lab["align"], y=y)
        elif lab["figure"] in names:
            lay.text(x, names[lab["figure"]], "small", bold=True, align=lab["align"], y=y)
    lay.y = y0 - lay.line
    if key:
        lay.text(lay.margin, t["drawing_words"]["key"], "small", bold=True)
        lay.y -= lay.line * 0.9
        for entry in key:
            whats = _key_lines(lay, entry, names, figure_labels)
            # A key longer than its page goes on over the next.
            lay.room(lay.line * len(whats))
            lay.text(lay.margin, str(entry["marker"]), "small", bold=True)
            for k, part in enumerate(whats):
                lay.text(lay.margin + 6.0, part, "small", y=lay.y - k * lay.line * 0.9)
            figure = texts.get(entry["figure"])
            if figure is not None:
                lay.text(lay.margin + 70.0, figure, "small")
            lay.y -= lay.line * 0.9 * len(whats)
        lay.y -= lay.line * 0.5


# Header and title block ------------------------------------------------------------------


def _header(lay: Layout, page: list[dict[str, Any]], banner: str | None) -> None:
    t = lay.template
    height = float(t["page"]["size_mm"][1])
    y = height - lay.margin
    page.append(
        {
            "kind": "text",
            "at": [lay.margin, y],
            "text": t["title"],
            "font": "bold",
            "size_pt": lay.size("small"),
            "colour": MUTED,
        }
    )
    if banner:
        page.append(
            {
                "kind": "text",
                "at": [lay.right, y],
                "text": banner,
                "font": "regular",
                "size_pt": lay.size("small"),
                "align": "end",
                "colour": WARNING,
            }
        )


def _title_block(
    lay: Layout,
    page: list[dict[str, Any]],
    number: int,
    count: int,
    values: dict[str, str],
) -> None:
    """The ruled title block across the foot of the page: project, sheet title, date, scale
    and sheet number in cells, and beneath them the option, sequence and state the report was
    made from."""
    t = lay.template
    words = t["title_block"]
    x0, x1 = lay.margin, lay.right
    y0 = lay.margin
    record_h = 5.5
    top = y0 + float(t["page"]["footer_mm"])
    mid = y0 + record_h
    page.append(
        {
            "kind": "shape",
            "points": [[x0, y0], [x1, y0], [x1, top], [x0, top]],
            "stroke": INK,
            "width_pt": 0.6,
        }
    )
    page.append(
        {"kind": "line", "from": [x0, mid], "to": [x1, mid], "width_pt": 0.3, "colour": INK}
    )
    scale = lay.scales[number - 1]
    cells = [
        (0.31, words["project"], values["project"]),
        (0.23, words["sheet"], t["page_titles"][lay.titles[number - 1]]),
        (0.20, words["date"], values["date"]),
        (0.11, words["scale"], f"1:{scale}" if scale else words["no_scale"]),
        (0.15, words["number"], t["page_label"].format(page=number, pages=count)),
    ]
    x = x0
    for share, label, value in cells:
        w = (x1 - x0) * share
        if x > x0:
            page.append(
                {"kind": "line", "from": [x, mid], "to": [x, top], "width_pt": 0.3, "colour": INK}
            )
        # The value keeps to its cell, on two lines when long (review of module I, finding 2).
        values_ = lay.fit(value, "body", w - 4.0, bold=True)
        rows = [(top - 3.6, label, "regular", lay.size("small") - 1.0, MUTED)]
        if len(values_) == 1:
            rows.append((mid + 3.2, value, "bold", lay.size("body"), INK))
        else:
            rows += [
                (mid + 6.3, values_[0], "bold", lay.size("body"), INK),
                (mid + 2.4, values_[1], "bold", lay.size("body"), INK),
            ]
        for at_y, words_, font, size, colour in rows:
            page.append(
                {
                    "kind": "text",
                    "at": [x + 2.0, at_y],
                    "text": words_,
                    "font": font,
                    "size_pt": size,
                    "colour": colour,
                }
            )
        x += w
    page.append(
        {
            "kind": "text",
            "at": [x0 + 2.0, y0 + 1.8],
            "text": values["record"],
            "font": "regular",
            "size_pt": lay.size("small") - 1.0,
            "colour": MUTED,
        }
    )
    page.append(
        {
            "kind": "text",
            "at": [x1 - 2.0, y0 + 1.8],
            "text": values["author"],
            "font": "regular",
            "size_pt": lay.size("small") - 1.0,
            "align": "end",
            "colour": MUTED,
        }
    )


def _pdf(
    data: dict[str, Any],
    drawings: dict[str, dict[str, Any]],
    template: Template,
    author: str,
    date: str,
) -> tuple[bytes, dict[str, int], dict[str, dict[str, Any]], int]:
    fonts = _fonts(template)
    lay = Layout(template, fonts)
    # A name in a script that the report's font does not have is left out, and stops no report
    # (B1.22 R9: a person's name may be in any script).
    shown = lay.printable(author) == author
    line = template["author_line"] if shown else template["author_line"].replace("by {name} ", "")
    by = line.format(name=author if shown else "")
    names = _label_names(data)
    sections = {s["number"]: s for s in data["sections"]}
    texts = _figure_texts(data)
    drawn_names = _name_texts(data, template)
    figure_labels = {key: _label(template, key, names) for key in texts}
    project = next(
        (i["text"] for s in data["sections"] for i in s["items"] if i["id"] == "project.name"), ""
    )
    for sheet, parts in enumerate(template["pages"]):
        lay.sheet = sheet
        # A sheet that ran over leaves a page nearly empty: the next one, when its drawing has
        # room there, begins on it and names it, so the report keeps to three pages (B0.8 R4).
        ran_over = lay.titles[-2:] == [sheet - 1, sheet - 1]
        if (
            ran_over
            and parts[0] in DRAWN
            and lay.has_room(_drawing_height(lay, drawings[parts[0]], drawn_names, figure_labels))
        ):
            lay.titles[-1] = sheet
        else:
            lay.new_page()
        for part in parts:
            if part == "title":
                lay.text(lay.margin, template["title"], "title", bold=True)
                lay.y -= lay.line * 1.5
                for part in lay.wrap(str(project), "heading", lay.right - lay.margin):
                    lay.text(lay.margin, part, "heading")
                    lay.y -= lay.line
                lay.text(lay.margin, by, colour=MUTED)
                lay.text(
                    lay.right, template["date_line"].format(date=date), colour=MUTED, align="end"
                )
                lay.y -= lay.line * 1.6
            elif part in DRAWN:
                _drawing(lay, part, drawings[part], texts, drawn_names, figure_labels)
            elif part == "notice":
                lay.y -= lay.line * 0.5
                lay.wrapped(template["notice"], "small", MUTED)
            elif part in TABLES:
                _table(lay, sections[part], str(template["unverified_mark"]))
            else:
                _rows(lay, sections[int(part)], names)
    banner = template["unverified_banner"] if _any_unverified(data) else None
    record = template["title_block"]["record"].format(
        option=str(data["option"])[:8],
        sequence=data["sequence"],
        state=str(data["state_hash"])[:8],
        template=template["id"],
        version=template["version"],
    )
    values = {
        "project": str(project),
        "date": date,
        "record": record,
        "author": by,
    }
    count = len(lay.pages)
    pages = []
    size = [float(v) for v in template["page"]["size_mm"]]
    for number, items in enumerate(lay.pages, start=1):
        page: list[dict[str, Any]] = []
        _header(lay, page, banner)
        page.extend(items)
        _title_block(lay, page, number, count, values)
        pages.append({"size_mm": size, "items": page})
    document = {
        "title": f"{template['title']} {project}".strip(),
        "author": by,
        "pages": pages,
    }
    try:
        pdf = core.pdf_write(document, fonts)
    except core.CoreError as error:
        raise _unprintable(error) from None
    return pdf, lay.printed, lay.lines, count


# Spreadsheet -----------------------------------------------------------------------------


def _sheet(data: dict[str, Any], template: Template) -> tuple[bytes, dict[str, str]]:
    book = Workbook()
    book.remove(book.active)
    names = _label_names(data)
    sections = {s["number"]: s for s in data["sections"]}
    cells: dict[str, str] = {}
    for title, numbers in template["sheets"].items():
        sheet = book.create_sheet(title)
        if not any(int(number) in TABLES for number in numbers):
            sheet.append(["Item", "Value", "Unit", "As printed", "Note", "Clause", "For"])
        for number in numbers:
            section = sections[int(number)]
            if section["number"] in TABLES:
                _table_cells(sheet, section, template, cells)
                continue
            sheet.append([section["name"]])
            _as_text(sheet, (1,))
            for entry in [*section["figures"], *section["items"]]:
                label = _label(template, entry["id"], names)
                note = _mark(template, entry)
                rule = [entry.get("clause"), entry.get("applies_to")]
                if "value" in entry:
                    row = [label, entry["value"], entry["unit"], entry["text"], note, *rule]
                    sheet.append(row)
                    _as_text(sheet, (1, 3, 4, 5, 6, 7))
                    cell = sheet.cell(row=sheet.max_row, column=2)
                    cell.number_format = CELL_FORMATS.get(str(entry["unit"]), "General")
                    cells[entry["id"]] = f"{title}!{cell.coordinate}"
                else:
                    sheet.append([label, None, None, entry["text"], note, *rule])
                    _as_text(sheet, (1, 4, 5, 6, 7))
                    if entry["id"].endswith(".url") and _web_address(str(entry["text"])):
                        link = sheet.cell(row=sheet.max_row, column=4)
                        link.hyperlink = str(entry["text"])
        sheet.column_dimensions["A"].width = 44
        if not any(int(number) in TABLES for number in numbers):
            sheet.column_dimensions["D"].width = 28
            sheet.column_dimensions["F"].width = 24
            sheet.column_dimensions["G"].width = 44
    out = io.BytesIO()
    book.save(out)
    return _exact(out.getvalue(), list(template["sheets"]), cells, data), cells


def _table_cells(
    sheet: Any, section: dict[str, Any], template: Template, cells: dict[str, str]
) -> None:
    """A table section as a table of the spreadsheet: one row per element or room, its columns
    as in the report, each figure a number in its own cell with its unit in the heading, then
    each figure as the report prints it, in the project's units, and the unverified note."""
    headings, rows = _table_rows(section, template)
    found = {
        i: str(e["unit"])
        for row in rows
        for i, e in enumerate(row)
        if e is not None and "value" in e
    }
    units = dict(sorted(found.items()))
    titles = [
        *(f"{h} ({units[i]})" if i in units else h for i, h in enumerate(headings)),
        *(f"{h}, as printed" for i, h in enumerate(headings) if i in units),
        "Note",
    ]
    columns = tuple(range(1, len(titles) + 1))
    sheet.append(titles)
    _as_text(sheet, columns)
    if not rows:
        sheet.append([template["no_items"]])
    for row in rows:
        note = _mark(template, *row)
        shown = [None if e is None else e["value"] if "value" in e else e["text"] for e in row]
        printed = [e["text"] if (e := row[i]) is not None else None for i in units]
        sheet.append([*shown, *printed, note])
        _as_text(sheet, columns)
        for i, e in enumerate(row, start=1):
            if e is not None and "value" in e:
                cell = sheet.cell(row=sheet.max_row, column=i)
                cell.number_format = CELL_FORMATS.get(str(e["unit"]), "General")
                cells[e["id"]] = f"{sheet.title}!{cell.coordinate}"
    for i in columns[1:]:
        sheet.column_dimensions[chr(ord("A") + i - 1)].width = 24


def _web_address(text: str) -> bool:
    """True for an http or https address with a host: only such a source becomes a link. A
    sheet's address is data, so a `file:`, `javascript:` or network-share one stays text."""
    try:
        parts = urlsplit(text)
    except ValueError:
        return False
    return parts.scheme in ("http", "https") and bool(parts.hostname)


def _as_text(sheet: Any, columns: tuple[int, ...]) -> None:
    """The last row's text cells kept as text: a name such as "=1+2" is never a formula."""
    for column in columns:
        cell = sheet.cell(row=sheet.max_row, column=column)
        if isinstance(cell.value, str):
            cell.data_type = "s"


# The fixed time written in the file, so the same state gives the same bytes (R14).
FIXED_TIME = (1980, 1, 1, 0, 0, 0)
FIXED_STAMP = "1980-01-01T00:00:00Z"


def _exact(xlsx: bytes, titles: list[str], cells: dict[str, str], data: dict[str, Any]) -> bytes:
    """The file with each figure's cell holding its value's exact round-trip text. openpyxl
    writes numbers to 16 significant digits, and a few values need 17 to come back exactly
    (V2: full precision)."""
    values = {f["id"]: f["value"] for s in data["sections"] for f in s["figures"]}
    wanted: dict[str, dict[str, str]] = {}
    for item_id, ref in cells.items():
        title, coordinate = ref.split("!")
        sheet = f"xl/worksheets/sheet{titles.index(title) + 1}.xml"
        wanted.setdefault(sheet, {})[coordinate] = repr(values[item_id])
    source = zipfile.ZipFile(io.BytesIO(xlsx))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as target:
        for info in source.infolist():
            body = source.read(info.filename)
            if info.filename in wanted:
                exact = wanted[info.filename]

                def swap(found: re.Match[str], exact: dict[str, str] = exact) -> str:
                    text = exact.get(found.group(1))
                    return found.group(0) if text is None else f"{found.group(2)}<v>{text}</v>"

                body = re.sub(
                    r'(?s)(?=<c r="([A-Z]+\d+)")(<c r="[A-Z]+\d+"[^>]*>)<v>[^<]*</v>',
                    swap,
                    body.decode("utf-8"),
                ).encode("utf-8")
            if info.filename == "docProps/core.xml":
                body = re.sub(
                    r"(<dcterms:(?:created|modified)[^>]*>)[^<]*(</dcterms:)",
                    rf"\g<1>{FIXED_STAMP}\g<2>",
                    body.decode("utf-8"),
                ).encode("utf-8")
            info.date_time = FIXED_TIME
            target.writestr(info, body)
    return out.getvalue()


# Report ----------------------------------------------------------------------------------


def builders() -> dict[str, bool]:
    """Whether the PDF and spreadsheet builders work: each makes a one-line file in memory
    (R23, the health check)."""
    status = {}
    try:
        page = {"size_mm": [10, 10], "items": [{"kind": "line", "from": [1, 1], "to": [9, 9]}]}
        made = core.pdf_write({"title": "check", "author": "check", "pages": [page]}, {})
        status["pdf"] = made.startswith(b"%PDF")
    except Exception:
        status["pdf"] = False
    try:
        book = Workbook()
        book.active.append(["check"])
        out = io.BytesIO()
        book.save(out)
        status["sheet"] = out.getvalue().startswith(b"PK")
    except Exception:
        status["sheet"] = False
    return status


def build(
    data: dict[str, Any],
    drawings: dict[str, dict[str, Any]],
    template: Template,
    *,
    author: str,
    date: str,
) -> Report:
    """The PDF, the spreadsheet and the manifest of one report.

    Raises `DocumentError` with `server.reports.section_failed` naming the first section the
    core could not prepare.
    """
    _check_sections(data)
    pdf, printed, lines, pages = _pdf(data, drawings, template, author, date)
    xlsx, cells = _sheet(data, template)
    figures = []
    for section in data["sections"]:
        for f in section["figures"]:
            figures.append(
                {
                    "id": f["id"],
                    "value": f["value"],
                    "unit": f["unit"],
                    "text": f["text"],
                    "page": printed.get(f["id"]),
                    "line": lines.get(f["id"]),
                    "cell": cells.get(f["id"]),
                    "marked": bool(f["unverified"]),
                    "by_answer": bool(f["by_answer"]),
                    "core_version": f["core_version"],
                    "sheet": f["sheet"],
                }
            )
    manifest = {
        "format": MANIFEST_FORMAT,
        "template": {"id": template["id"], "version": template["version"]},
        "option": data["option"],
        "sequence": data["sequence"],
        "state_hash": data["state_hash"],
        "author": author,
        "date": date,
        "figures": figures,
    }
    return Report(pdf, xlsx, manifest, pages)


def read_back(pdf: bytes, xlsx: bytes, manifest: dict[str, Any]) -> list[DocumentError]:
    """Every figure's text on its page of the PDF, and its value in its cell of the
    spreadsheet; one `server.reports.readback_mismatch` per figure that differs."""
    page = {f["id"]: f["page"] for f in manifest["figures"]}
    return [
        DocumentError(READBACK_MISMATCH, f"Figure {i} on page {page[i]} does not match the model.")
        for i in differing(pdf, xlsx, manifest)
    ]


def differing(pdf: bytes, xlsx: bytes, manifest: dict[str, Any]) -> list[str]:
    """The identities of the figures that a file does not hold as the manifest gives them."""
    pages = pdf_pages(pdf)
    book = load_workbook(io.BytesIO(xlsx))

    # A figure counts as printed only in its own row, read from the start of a line: its label
    # (or the cells before it in a table row) then its text, with nothing but a mark such as
    # "(unverified)" or spaces between them, and no digit, letter, comma or point after. So
    # "200.00 m²" is not found inside "1,200.00 m²", and a drawing label, which pypdf may join
    # to the next text on its line, is never taken for a row. A page must print a row at least
    # as many times as the figures that claim it there.
    # The key is the page, the row's pattern and the figure's own place in the row: figures in
    # different cells of one table row share the row, and two claims of one place do not.
    def row(f: dict[str, Any]) -> tuple[Any, str, int] | None:
        line = f.get("line")
        if not isinstance(line, dict):
            return None
        parts = [str(p) for p in line["parts"]]
        parts[int(line["at"])] = str(f["text"])
        between = r"\s*(?:\([^()\n]*\)\s*)?"
        rx = r"(?m)^\s*" + between.join(map(re.escape, parts)) + r"(?![\w.,])"
        return f["page"], rx, int(line["at"])

    rows = {f["id"]: row(f) for f in manifest["figures"]}
    wanted = Counter(r for r in rows.values() if r is not None)
    found = {
        (page, rx, at): (
            len(re.findall(rx, pages[page - 1]))
            if isinstance(page, int) and 1 <= page <= len(pages)
            else 0
        )
        for page, rx, at in wanted
    }
    faults = []
    for f in manifest["figures"]:
        key = rows[f["id"]]
        on_page = key is not None and found[key] >= wanted[key]
        cell_ok = False
        if f["cell"]:
            title, ref = str(f["cell"]).split("!")
            cell_ok = book[title][ref].value == f["value"]
        if not on_page or not cell_ok:
            faults.append(str(f["id"]))
    return faults


def unreadable(pdf: bytes, xlsx: bytes) -> list[str]:
    """Which of a report's two files will not open: `pdf`, `xlsx` (B0.9)."""
    found = []
    for name, opens in (
        ("pdf", lambda: pdf_pages(pdf)),
        ("xlsx", lambda: load_workbook(io.BytesIO(xlsx))),
    ):
        try:
            opens()
        except Exception:  # whatever a damaged file makes the reader raise
            found.append(name)
    return found


def marks(pdf: bytes, xlsx: bytes, mark: str) -> dict[str, int]:
    """How often figures carry a mark in each file: `(mark)` on the pages, and the mark alone in
    a cell (B0.9)."""
    book = load_workbook(io.BytesIO(xlsx))
    return {
        "pdf": sum(page.count(f"({mark})") for page in pdf_pages(pdf)),
        "xlsx": sum(
            cell == mark
            for sheet in book
            for row in sheet.iter_rows(values_only=True)
            for cell in row
        ),
    }
