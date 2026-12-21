"""The report's PDF, spreadsheet and manifest, from the core's report-data answer and its two
drawings, and the read-back that checks the files against the manifest.

The layout runs in two passes: the pages are laid out as lists of drawing steps, so the page
count is known, then each page is drawn with its header and footer. Every figure is printed as
one text run, its text exactly as the core made it, so the read-back finds it whole.
"""

import hashlib
import io
import re
import zipfile
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlsplit

from openpyxl import Workbook, load_workbook
from reportlab.lib.colors import Color, white
from reportlab.lib.units import mm
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

from api.documents.errors import DocumentError
from api.documents.reader import pdf_pages
from api.documents.template import Template

MANIFEST_FORMAT = 1
SECTION_FAILED = "server.reports.section_failed"
READBACK_MISMATCH = "server.reports.readback_mismatch"

INK = Color(0.1, 0.1, 0.1)
MUTED = Color(0.42, 0.42, 0.42)
WARNING = Color(0.72, 0.36, 0.0)

# The spreadsheet's number format for each unit; the value stays at full precision.
CELL_FORMATS = {
    "m": "#,##0.00",
    "m2": "#,##0.00",
    "ratio": "0.00",
    "fraction": "0.0%",
    "INR": "₹#,##0.00",
}


@dataclass
class Report:
    """The three files of one report."""

    pdf: bytes
    xlsx: bytes
    manifest: dict[str, Any]


# Layout ----------------------------------------------------------------------------------

Step = Callable[[Canvas], None]


@dataclass
class Layout:
    """Pages as drawing steps, and the page each figure is printed on."""

    template: Template
    fonts: tuple[str, str]
    pages: list[list[Step]] = field(default_factory=list)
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
    def line(self) -> float:
        return float(self.template["line_mm"])

    def size(self, kind: str) -> float:
        return float(self.template["text_pt"][kind])

    def new_page(self) -> None:
        self.pages.append([])
        page = self.template["page"]
        self.y = float(page["size_mm"][1]) - self.margin - float(page["header_mm"])

    def room(self, needed: float) -> None:
        bottom = self.margin + float(self.template["page"]["footer_mm"])
        if self.y - needed < bottom:
            self.new_page()

    def text(
        self,
        x: float,
        words: str,
        kind: str = "body",
        bold: bool = False,
        colour: Color = INK,
        right: bool = False,
    ) -> None:
        font = self.fonts[1] if bold else self.fonts[0]
        size, y = self.size(kind), self.y

        def step(c: Canvas) -> None:
            c.setFont(font, size)
            c.setFillColor(colour)
            if right:
                c.drawRightString(x * mm, y * mm, words)
            else:
                c.drawString(x * mm, y * mm, words)

        self.pages[-1].append(step)

    def wrapped(self, words: str, kind: str = "body", colour: Color = INK) -> None:
        width = (self.width - 2 * self.margin) * mm
        for part in simpleSplit(words, self.fonts[0], self.size(kind), width):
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
            return label.format(n=parts.get("n", ""), key=names.get(key, key))
    return item_id


def _block_names(data: dict[str, Any]) -> dict[str, str]:
    """Each block's identity and its name, from section 6, to name blocks in checks."""
    out = {}
    for section in data["sections"]:
        for item in section["items"]:
            found = re.match(r"^block\.(.+)\.name$", item["id"])
            if found:
                out[found.group(1)] = item["text"]
    return out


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


def _any_unverified(data: dict[str, Any]) -> bool:
    return any(
        entry["unverified"]
        for section in data["sections"]
        for entry in [*section["figures"], *section["items"]]
    )


def _rows(lay: Layout, section: dict[str, Any], names: dict[str, str], mark: str) -> None:
    """A section's figures and items, one row each: label, then the text as printed."""
    col = lay.width - lay.margin
    lay.room(2 * lay.line)
    lay.text(lay.margin, section["name"], "heading", bold=True)
    lay.y -= lay.line * 1.2
    for entry in [*section["figures"], *section["items"]]:
        label = _label(lay.template, entry["id"], names)
        text = str(entry["text"])
        width = (col - lay.margin) * mm * 0.55
        parts = simpleSplit(text, lay.fonts[0], lay.size("body"), width) or [""]
        lay.room(lay.line * len(parts))
        lay.text(lay.margin, label)
        if entry["unverified"]:
            lay.text(col - 0.0, f"({mark})", "small", colour=WARNING, right=True)
            text_col = col - 16.0
        else:
            text_col = col
        if "value" in entry:
            lay.printed[entry["id"]] = len(lay.pages)
            lay.lines[entry["id"]] = {"parts": [label, text], "at": 1}
            lay.text(text_col, text, right=True)
            lay.y -= lay.line
        else:
            for part in parts:
                lay.text(text_col, part, right=True)
                lay.y -= lay.line
    lay.y -= lay.line * 0.5


def _blocks(lay: Layout, section: dict[str, Any]) -> None:
    """Section 6 as a table: one row per block, the columns the template names."""
    columns: list[str] = lay.template["block_columns"]
    entries = {e["id"]: e for e in [*section["figures"], *section["items"]]}
    keys = []
    for e in section["items"]:
        found = re.match(r"^block\.(.+)\.name$", e["id"])
        if found:
            keys.append(found.group(1))
    lay.room(3 * lay.line)
    lay.text(lay.margin, section["name"], "heading", bold=True)
    lay.y -= lay.line * 1.2
    span = (lay.width - 2 * lay.margin) / len(columns)
    for i, column in enumerate(columns):
        label = _label(lay.template, f"block.k.{column}", {})
        lay.text(lay.margin + span * (i + 1), label, "small", colour=MUTED, right=True)
    lay.y -= lay.line
    for key in keys:
        lay.room(lay.line)
        row = [entries.get(f"block.{key}.{column}") for column in columns]
        parts = [str(e["text"]) for e in row if e is not None]
        for i, entry in enumerate(row):
            if entry is None:
                continue
            if "value" in entry:
                lay.printed[entry["id"]] = len(lay.pages)
                at = [e["id"] for e in row if e is not None].index(entry["id"])
                lay.lines[entry["id"]] = {"parts": parts, "at": at}
            lay.text(lay.margin + span * (i + 1), str(entry["text"]), right=True)
        lay.y -= lay.line


def _drawing(lay: Layout, view: str, drawing: dict[str, Any], texts: dict[str, str]) -> None:
    """A drawing in the template's frame: its title and scale, lines, faces back to front, and
    each label printed with its figure's text."""
    frame_w, frame_h = (float(v) for v in lay.template["drawing_frame_mm"])
    lay.room(frame_h + 2 * lay.line)
    lay.text(lay.margin, lay.template["drawing_titles"][view], "heading", bold=True)
    lay.text(
        lay.width - lay.margin,
        lay.template["scale_line"].format(scale=drawing["scale"]),
        "small",
        colour=MUTED,
        right=True,
    )
    lay.y -= lay.line * 0.5
    x0, y0 = lay.margin + (lay.width - 2 * lay.margin - frame_w) / 2, lay.y - frame_h
    lines, faces = drawing["lines"], drawing["faces"]
    labels = [
        (lab["at"], lab["align"], texts[lab["figure"]])
        for lab in drawing["labels"]
        if lab["figure"] in texts
    ]
    font, size = lay.fonts[0], lay.size("small")

    def step(c: Canvas) -> None:
        for ln in lines:
            c.setStrokeColor(INK if ln["layer"] != "envelope" else MUTED)
            c.setLineWidth(0.8 if ln["layer"] == "plot" else 0.5)
            c.setDash([2, 1.5] if ln["layer"] == "envelope" else [])
            c.line(
                (x0 + ln["from"][0]) * mm,
                (y0 + ln["from"][1]) * mm,
                (x0 + ln["to"][0]) * mm,
                (y0 + ln["to"][1]) * mm,
            )
        c.setDash([])
        c.setStrokeColor(INK)
        c.setFillColor(white)
        c.setLineWidth(0.5)
        for face in faces:
            path = c.beginPath()
            first, *rest = face["points"]
            path.moveTo((x0 + first[0]) * mm, (y0 + first[1]) * mm)
            for p in rest:
                path.lineTo((x0 + p[0]) * mm, (y0 + p[1]) * mm)
            path.close()
            c.drawPath(path, stroke=1, fill=1)
        c.setFillColor(INK)
        c.setFont(font, size)
        # Each text set from its place as the core says: starting, centred or ending there.
        draw = {"start": c.drawString, "end": c.drawRightString}
        for at, align, words in labels:
            draw.get(align, c.drawCentredString)((x0 + at[0]) * mm, (y0 + at[1]) * mm, words)

    lay.pages[-1].append(step)
    lay.y = y0 - lay.line


def _fonts(template: Template) -> tuple[str, str]:
    names = []
    for weight in ("regular", "bold"):
        path = template.font(weight)
        # One name per template version and font file, so a new version prints with its own.
        tag = hashlib.sha256(f"{template['version']}|{path.resolve()}".encode()).hexdigest()[:12]
        name = f"report-{template['id']}-{weight}-{tag}"
        if name not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont(name, str(path)))
        names.append(name)
    return names[0], names[1]


def _pdf(
    data: dict[str, Any],
    drawings: dict[str, dict[str, Any]],
    template: Template,
    author: str,
    date: str,
) -> tuple[bytes, dict[str, int], dict[str, dict[str, Any]]]:
    lay = Layout(template, _fonts(template))
    names = _block_names(data)
    sections = {s["number"]: s for s in data["sections"]}
    texts = {f["id"]: str(f["text"]) for s in data["sections"] for f in s["figures"]}
    mark = str(template["unverified_mark"])
    for blocks in template["pages"]:
        lay.new_page()
        for part in blocks:
            if part == "title":
                lay.text(lay.margin, template["title"], "title", bold=True)
                lay.y -= lay.line * 1.4
                lay.text(lay.margin, template["author_line"].format(name=author), colour=MUTED)
                lay.text(
                    lay.width - lay.margin,
                    template["date_line"].format(date=date),
                    colour=MUTED,
                    right=True,
                )
                lay.y -= lay.line * 1.6
            elif part in ("plan", "axonometric"):
                _drawing(lay, part, drawings[part], texts)
            elif part == "notice":
                lay.y -= lay.line * 0.5
                lay.wrapped(template["notice"], "small", MUTED)
            elif part == 6:
                _blocks(lay, sections[6])
            else:
                _rows(lay, sections[int(part)], names, mark)
    project = next(
        (i["text"] for s in data["sections"] for i in s["items"] if i["id"] == "project.name"), ""
    )
    banner = template["unverified_banner"] if _any_unverified(data) else None
    out = io.BytesIO()
    c = Canvas(out, pagesize=tuple(v * mm for v in template["page"]["size_mm"]), invariant=1)
    c.setTitle(f"{template['title']} {project}".strip())
    c.setAuthor(template["author_line"].format(name=author))
    width, height = (float(v) for v in template["page"]["size_mm"])
    margin = float(template["page"]["margin_mm"])
    count = len(lay.pages)
    for number, steps in enumerate(lay.pages, start=1):
        c.setFont(lay.fonts[1], lay.size("small"))
        c.setFillColor(MUTED)
        c.drawString(margin * mm, (height - margin) * mm, f"{template['title']} {project}".strip())
        if banner:
            c.setFillColor(WARNING)
            c.drawString(margin * mm, (height - margin - 5) * mm, banner)
        for step in steps:
            step(c)
        c.setFont(lay.fonts[0], lay.size("small"))
        c.setFillColor(MUTED)
        c.drawRightString(
            (width - margin) * mm,
            margin * mm,
            template["page_label"].format(page=number, pages=count),
        )
        c.drawString(margin * mm, margin * mm, f"{template['id']} v{template['version']}")
        c.showPage()
    c.save()
    return out.getvalue(), lay.printed, lay.lines


# Spreadsheet -----------------------------------------------------------------------------


def _sheet(data: dict[str, Any], template: Template) -> tuple[bytes, dict[str, str]]:
    book = Workbook()
    book.remove(book.active)
    names = _block_names(data)
    sections = {s["number"]: s for s in data["sections"]}
    cells: dict[str, str] = {}
    for title, numbers in template["sheets"].items():
        sheet = book.create_sheet(title)
        sheet.append(["Item", "Value", "Unit", "As printed", "Note"])
        for number in numbers:
            section = sections[int(number)]
            sheet.append([section["name"]])
            _as_text(sheet, (1,))
            for entry in [*section["figures"], *section["items"]]:
                label = _label(template, entry["id"], names)
                note = template["unverified_mark"] if entry["unverified"] else None
                if "value" in entry:
                    sheet.append([label, entry["value"], entry["unit"], entry["text"], note])
                    _as_text(sheet, (1, 3, 4, 5))
                    cell = sheet.cell(row=sheet.max_row, column=2)
                    cell.number_format = CELL_FORMATS.get(str(entry["unit"]), "General")
                    cells[entry["id"]] = f"{title}!{cell.coordinate}"
                else:
                    sheet.append([label, None, None, entry["text"], note])
                    _as_text(sheet, (1, 4, 5))
                    if entry["id"].endswith(".url") and _web_address(str(entry["text"])):
                        link = sheet.cell(row=sheet.max_row, column=4)
                        link.hyperlink = str(entry["text"])
        sheet.column_dimensions["A"].width = 44
        sheet.column_dimensions["D"].width = 28
    out = io.BytesIO()
    book.save(out)
    return _exact(out.getvalue(), list(template["sheets"]), cells, data), cells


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
        out = io.BytesIO()
        c = Canvas(out, invariant=1)
        c.drawString(10, 10, "check")
        c.save()
        status["pdf"] = out.getvalue().startswith(b"%PDF")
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
    pdf, printed, lines = _pdf(data, drawings, template, author, date)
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
    return Report(pdf, xlsx, manifest)


def read_back(pdf: bytes, xlsx: bytes, manifest: dict[str, Any]) -> list[DocumentError]:
    """Every figure's text on its page of the PDF, and its value in its cell of the
    spreadsheet; one `server.reports.readback_mismatch` per figure that differs."""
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
        page = f["page"]
        key = rows[f["id"]]
        on_page = key is not None and found[key] >= wanted[key]
        cell_ok = False
        if f["cell"]:
            title, ref = str(f["cell"]).split("!")
            cell_ok = book[title][ref].value == f["value"]
        if not on_page or not cell_ok:
            faults.append(
                DocumentError(
                    READBACK_MISMATCH, f"Figure {f['id']} on page {page} does not match the model."
                )
            )
    return faults
