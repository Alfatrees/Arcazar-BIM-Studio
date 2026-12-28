"""The report template: headings, labels, notices and page sizes, in
`packs/report-templates/<id>/template.json`. A faulty file is refused naming the file and the
line, and the last good template stays in use (R20)."""

import json
import string
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from api import core
from api.documents.errors import DocumentError

TEMPLATE_INVALID = "server.reports.template_invalid"

REQUIRED = (
    "format",
    "id",
    "version",
    "title",
    "author_line",
    "date_line",
    "notice",
    "unverified_banner",
    "unverified_mark",
    "answer_mark",
    "page_label",
    "fonts",
    "page",
    "text_pt",
    "line_mm",
    "drawing_frame_mm",
    "low_frame_mm",
    "most_pages",
    "pages",
    "drawing_titles",
    "scale_line",
    "labels",
    "block_columns",
    "room_columns",
    "programme_columns",
    "sheets",
    "page_titles",
    "title_block",
    "drawing_words",
    "label_line_mm",
    "no_items",
    "no_letter",
    "clause_heading",
)
TITLE_BLOCK = ("project", "sheet", "date", "scale", "number", "no_scale", "record")
DRAWING_WORDS = ("drawing.plot", "drawing.envelope", "north", "key", "setback")


@dataclass(frozen=True)
class Template:
    """A loaded template: its settings and the folder its fonts are read from."""

    settings: dict[str, Any]
    folder: Path

    def __getitem__(self, key: str) -> Any:
        return self.settings[key]

    def font(self, weight: str) -> Path:
        return self.folder / str(self.settings["fonts"][weight])


TEXT_SIZES = ("title", "heading", "body", "small")
PAGE_KEYS = ("size_mm", "margin_mm", "header_mm", "footer_mm")
PARTS = ("title", "plan", "axonometric", "notice", 1, 2, 3, 4, 5, 6, 7, 8)
VIEWS = ("plan", "axonometric")


def _fault(path: Path, line: int, what: str) -> DocumentError:
    """The card's refusal; `what` is kept on the error for the server's log, not shown."""
    error = DocumentError(
        TEMPLATE_INVALID,
        f"The report template {path.parent.name}/{path.name} has a fault at line {line}. "
        "The last good version is used.",
    )
    error.detail = what
    return error


def _line(text: str, key: str) -> int:
    """The line where the top-level `key` is written, or 1 when it is not there."""
    for number, line in enumerate(text.splitlines(), start=1):
        if line.lstrip().startswith(f'"{key}"'):
            return number
    return 1


def _numbers(value: object, count: int | None = None) -> bool:
    return (
        isinstance(value, list)
        and (count is None or len(value) == count)
        and all(isinstance(v, int | float) and not isinstance(v, bool) and v > 0 for v in value)
    )


# The placeholders each line of text may use; any other, or a format of its own, is refused.
PLACEHOLDERS: dict[str, set[str]] = {
    "title": set(),
    "author_line": {"name"},
    "date_line": {"date"},
    "notice": set(),
    "unverified_banner": set(),
    "unverified_mark": set(),
    "answer_mark": set(),
    "page_label": {"page", "pages"},
    "scale_line": {"scale"},
    "id": set(),
    "version": set(),
    "no_items": set(),
    "no_letter": set(),
    "clause_heading": set(),
}
SHEET_TITLE_BAD = set("[]:*?/\\")


def _fields(text: str) -> set[str] | None:
    """The placeholders of `text`, or None when it is not a plain format string (a format
    spec or conversion such as `{scale:.0f}`, or a stray brace)."""
    try:
        parts = list(string.Formatter().parse(text))
    except ValueError:
        return None
    out = set()
    for _, name, spec, conversion in parts:
        if name is None:
            continue
        if spec or conversion or not name.isidentifier():
            return None
        out.add(name)
    return out


def _fits(text: object, allowed: set[str]) -> bool:
    if not isinstance(text, str):
        return False
    fields = _fields(text)
    return fields is not None and fields <= allowed


def _bad_value(s: dict[str, Any]) -> str | None:
    """The first top-level key whose value cannot be laid out, or None."""
    sizes = s["text_pt"]
    if not isinstance(sizes, dict) or not _numbers([sizes.get(k) for k in TEXT_SIZES]):
        return "text_pt"
    page = s["page"]
    if (
        not isinstance(page, dict)
        or not _numbers(page.get("size_mm"), 2)
        or not _numbers([page.get(k) for k in PAGE_KEYS[1:]])
    ):
        return "page"
    if not _numbers([s["line_mm"]]):
        return "line_mm"
    if not _numbers(s["drawing_frame_mm"], 2):
        return "drawing_frame_mm"
    if not _numbers(s["low_frame_mm"], 2):
        return "low_frame_mm"
    if not _numbers([s["most_pages"]]):
        return "most_pages"
    pages = s["pages"]
    if (
        not isinstance(pages, list)
        or not pages
        or not all(isinstance(p, list) and p and all(x in PARTS for x in p) for p in pages)
    ):
        return "pages"
    titles = s["drawing_titles"]
    if not isinstance(titles, dict) or not all(isinstance(titles.get(v), str) for v in VIEWS):
        return "drawing_titles"
    fonts = s["fonts"]
    if not isinstance(fonts, dict) or not all(
        isinstance(fonts.get(w), str) for w in ("regular", "bold")
    ):
        return "fonts"
    labels = s["labels"]
    if not isinstance(labels, dict) or not all(
        _fits(label, _fields(key) or set()) for key, label in labels.items()
    ):
        return "labels"
    for key in ("block_columns", "room_columns", "programme_columns"):
        columns = s[key]
        if (
            not isinstance(columns, list)
            or not columns
            or not all(isinstance(c, str) for c in columns)
        ):
            return key
    sheets = s["sheets"]
    if (
        not isinstance(sheets, dict)
        or not sheets
        or not all(
            isinstance(t, str) and 1 <= len(t) <= 31 and not set(t) & SHEET_TITLE_BAD
            for t in sheets
        )
        or not all(isinstance(n, list) and all(x in PARTS[4:] for x in n) for n in sheets.values())
    ):
        return "sheets"
    titles = s["page_titles"]
    if (
        not isinstance(titles, list)
        or len(titles) != len(s["pages"])
        or not all(_fits(t, set()) for t in titles)
    ):
        return "page_titles"
    block = s["title_block"]
    record = {"option", "sequence", "state", "template", "version"}
    if (
        not isinstance(block, dict)
        or not all(_fits(block.get(k), set()) for k in TITLE_BLOCK if k != "record")
        or not _fits(block.get("record"), record)
    ):
        return "title_block"
    words = s["drawing_words"]
    if not isinstance(words, dict) or not all(_fits(words.get(k), set()) for k in DRAWING_WORDS):
        return "drawing_words"
    if not _numbers([s["label_line_mm"]]):
        return "label_line_mm"
    for key, allowed in PLACEHOLDERS.items():
        if not _fits(s[key], allowed):
            return key
    return None


def load_template(path: Path) -> Template:
    """The template at `path`.

    Raises `DocumentError` with `server.reports.template_invalid` naming the file and the line
    when it cannot be read, lacks a key, or names a font file that is not there.
    """
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as error:
        raise _fault(path, 1, f"it cannot be read ({type(error).__name__})") from None
    try:
        settings = json.loads(text)
    except json.JSONDecodeError as error:
        raise _fault(path, error.lineno, error.msg) from None
    if not isinstance(settings, dict):
        raise _fault(path, 1, "it is not an object")
    for key in REQUIRED:
        if key not in settings:
            raise _fault(path, 1, f'the key "{key}" is missing')
    if settings["format"] != 1:
        raise _fault(path, _line(text, "format"), f"format {settings['format']} is not format 1")
    bad = _bad_value(settings)
    if bad is not None:
        raise _fault(path, _line(text, bad), f'the value of "{bad}" cannot be laid out')
    template = Template(settings, path.parent)
    for weight in ("regular", "bold"):
        if not template.font(weight).is_file():
            raise _fault(path, _line(text, "fonts"), f"the {weight} font is missing")
        try:
            # The core reads the font as it will when it writes the PDF.
            core.text_width(template.font(weight).read_bytes(), 9.0, "A")
        except core.CoreError, OSError:
            raise _fault(path, _line(text, "fonts"), f"the {weight} font cannot be read") from None
    return template


class Templates:
    """The template in use. A new one replaces it only when it loads (R20)."""

    def __init__(self) -> None:
        self._current: Template | None = None

    def use(self, path: Path) -> Template:
        """Loads `path`; on a fault the template in use stays and the fault is raised."""
        template = load_template(path)
        self._current = template
        return template

    def current(self) -> Template | None:
        return self._current
