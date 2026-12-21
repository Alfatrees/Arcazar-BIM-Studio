"""B0.8 revision 2, module I (D-159): the architect's report, written by the core's PDF writer.
Checks V30, V32, V33, V34, V35 and V36. The figures and drawings come from the core through
`report_kit`, as the job asks for them; nothing here computes a figure.
"""

import importlib.util
import io
import json
import re
from typing import Any

import pytest
from api import core, documents
from openpyxl import load_workbook
from pypdf import PdfReader
from reports.report_kit import (
    AUTHOR as KIT_AUTHOR,
)
from reports.report_kit import (
    F2,
    F2_EDGES,
    TEMPLATE,
    build,
    inputs,
    p1,
    p3,
    reference_sites,
)
from reports.report_kit import (
    test_sheet as sheet_named,
)

AUTHOR = "Test Architect"
DATE = "21 December 2026"


def _template() -> documents.Template:
    return documents.load_template(TEMPLATE)


def _make(project: Any) -> tuple[dict[str, Any], dict[str, Any], documents.Report]:
    data, drawings = inputs(project)
    report = documents.build(data, drawings, _template(), author=AUTHOR, date=DATE)
    return data, drawings, report


def _pages(pdf: bytes) -> list[str]:
    return [page.extract_text() or "" for page in PdfReader(io.BytesIO(pdf)).pages]


def _item(data: dict[str, Any], item_id: str) -> str:
    return next(str(i["text"]) for s in data["sections"] for i in s["items"] if i["id"] == item_id)


NAME = "Riverside Housing"


def _named(project: Any) -> Any:
    """The project given a name, as the architect names it (the kit's projects have none)."""
    args = {
        "name": NAME,
        "units": "m",
        "number_format": {"decimals": 2, "grouping": "international"},
    }
    command = {"name": "project.set_info", "version": 1, "args": args}
    answer = json.loads(
        project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": 100}))
    )
    assert "ok" in answer, answer
    return project


def _cases() -> list[tuple[str, Any]]:
    return [("P1", p1()), ("P3", p3()), *reference_sites()]


@pytest.fixture
def written(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """Each document the server hands the core's writer, as it hands it."""
    documents_seen: list[dict[str, Any]] = []
    real = core.pdf_write

    def record(document: dict[str, Any], fonts: dict[str, bytes]) -> bytes:
        documents_seen.append(json.loads(json.dumps(document)))
        return real(document, fonts)

    monkeypatch.setattr(core, "pdf_write", record)
    return documents_seen


# V30 ------------------------------------------------------------------------------------


def test_v30_the_core_writes_the_pdf_and_reportlab_and_pillow_are_gone():
    assert importlib.util.find_spec("reportlab") is None, "ReportLab is still installed"
    assert importlib.util.find_spec("PIL") is None, "Pillow is still installed"
    _, _, report = _make(p1())
    reader = PdfReader(io.BytesIO(report.pdf))
    assert reader.metadata.producer == "Arcazar BIM Studio core"
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


# V32 ------------------------------------------------------------------------------------


@pytest.mark.parametrize("make", [p1, p3], ids=["P1", "P3"])
def test_v32_title_block_on_every_page(make):
    data, drawings, report = _make(_named(make()))
    template = _template()
    pages = _pages(report.pdf)
    project = _item(data, "project.name")
    assert project == NAME
    for n, text in enumerate(pages, start=1):
        assert project in text, (n, text)
        assert template["page_titles"][n - 1] in text, (n, text)
        assert f"Sheet {n} of {len(pages)}" in text, (n, text)
        assert DATE in text, (n, text)
        assert f"sequence {data['sequence']}" in text, (n, text)
        assert data["state_hash"][:8] in text, (n, text)
    # The plan stands on page 1 and the axonometric view on page 3 (the template's page plan).
    assert f"Scale 1:{drawings['plan']['scale']}" in pages[0]
    assert f"Scale 1:{drawings['axonometric']['scale']}" in pages[2]


# V33 ------------------------------------------------------------------------------------


def _texts(page: dict[str, Any]) -> list[dict[str, Any]]:
    return [i for i in page["items"] if i["kind"] == "text"]


def test_v33_drawing_frame_north_point_scale_bar_and_names_in_capitals(written):
    data, drawings, report = _make(p1())
    assert report.pdf
    first = written[-1]["pages"][0]
    frame_w, frame_h = _template()["drawing_frame_mm"]
    # The frame: a shape whose sides are the frame's width and height.
    frames = [
        i
        for i in first["items"]
        if i["kind"] == "shape"
        and len(i["points"]) == 4
        and abs(abs(i["points"][1][0] - i["points"][0][0]) - frame_w) < 1e-6
        and abs(abs(i["points"][2][1] - i["points"][1][1]) - frame_h) < 1e-6
    ]
    assert len(frames) == 1, "one frame around the plan"
    words = [t["text"] for t in _texts(first)]
    assert "N" in words, "the north point's letter"
    assert drawings["plan"]["texts"]["drawing.scale_bar.length"] in words, "the scale bar"
    assert "0" in words
    # Each name in capitals, its figure beneath it by one label line.
    texts = {f["id"]: f["text"] for s in data["sections"] for f in s["figures"]}
    names = {"drawing.plot": "PLOT", "drawing.envelope": "BUILDABLE ENVELOPE"}
    for s in data["sections"]:
        for i in s["items"]:
            if re.match(r"^block\..+\.name$", i["id"]):
                names[i["id"]] = str(i["text"]).upper()
    for label in drawings["plan"]["labels"]:
        if label.get("name") is None or label.get("marker") is not None:
            continue
        name = names[label["name"]]
        top = next(t for t in _texts(first) if t["text"] == name and t["font"] == "bold")
        below = [
            t
            for t in _texts(first)
            if t["text"] == texts[label["figure"]] and abs(t["at"][0] - top["at"][0]) < 1e-6
        ]
        assert below and below[0]["at"][1] < top["at"][1], (name, below)


# V34 ------------------------------------------------------------------------------------


def _box(label: dict[str, Any], widths: dict[str, float], line: float) -> list[float]:
    """The label's box, worked by hand as `crates/drawing/tests/labels.rs` says: a number is
    2 mm a digit and 1 mm more on one line; a name stands above its figure, two lines as wide
    as the wider; a figure alone is one line; from 1 mm below the first baseline, less the
    lines beneath it, to a line less 1 mm above it."""
    if label.get("marker") is not None:
        w, n = 2.0 * len(str(label["marker"])) + 1.0, 1
    elif label.get("name"):
        w, n = max(widths[label["name"]], widths[label["figure"]]), 2
    else:
        w, n = widths[label["figure"]], 1
    x = label["at"][0]
    x0 = {"start": x, "middle": x - w / 2, "end": x - w}[label["align"]]
    y = label["at"][1]
    return [x0, x0 + w, y - 1.0 - (n - 1) * line, y - 1.0 + line]


def _crosses(b: list[float], p: list[float], q: list[float]) -> bool:
    steps = 1000
    for i in range(steps + 1):
        t = i / steps
        x, y = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        if b[0] + 0.01 < x < b[1] - 0.01 and b[2] + 0.01 < y < b[3] - 0.01:
            return True
    return False


@pytest.mark.parametrize("case", range(7), ids=["P1", "P3", "P5", "P6", "P7", "P8", "P9"])
def test_v34_no_overlap_with_labels_measured_in_the_report_font(case):
    name, project = _cases()[case]
    data, drawings = inputs(project)
    measures = documents.label_measures(data, _template())
    widths, line = measures["widths"], measures["line_mm"]
    frame = _template()["drawing_frame_mm"]
    for view, d in drawings.items():
        boxes = [_box(lab, widths, line) for lab in d["labels"]]
        for i, b in enumerate(boxes):
            where = f"{name} {view} {d['labels'][i]}"
            assert b[0] >= -1e-9 and b[1] <= frame[0] + 1e-9, where
            assert b[2] >= -1e-9 and b[3] <= frame[1] + 1e-9, where
            for c in boxes[i + 1 :]:
                # At least 1.5 mm apart, so each label reads as its own.
                apart = b[1] + 1.5 <= c[0] + 1e-6 or c[1] + 1.5 <= b[0] + 1e-6
                apart = apart or b[3] + 1.5 <= c[2] + 1e-6 or c[3] + 1.5 <= b[2] + 1e-6
                assert apart, f"{where} overlaps {c}"
            edges = [(ln["from"], ln["to"]) for ln in d["lines"]]
            for f in d["faces"]:
                pts = f["points"]
                edges += [(pts[k], pts[(k + 1) % len(pts)]) for k in range(len(pts))]
            for p, q in edges:
                assert not _crosses(b, p, q), f"{where} crosses {p}-{q}"
        markers = [lab["marker"] for lab in d["labels"] if lab.get("marker") is not None]
        assert markers == [k["marker"] for k in d["key"]], name


# V35 ------------------------------------------------------------------------------------


def test_v35_a_plot_with_no_element_keeps_the_table_and_says_no_items_yet():
    project = _named(build(F2, F2_EDGES, sheet_named("TEST-A"), []))
    data, _, report = _make(project)
    pages = _pages(report.pdf)
    template = _template()
    table = next(t for t in pages if "No items yet" in t)
    for column in template["block_columns"]:
        heading = template["labels"][f"block.{{key}}.{column}"]
        assert heading in table, (heading, table)
    assert _item(data, "project.name") in pages[0]
    assert "Plot area" in pages[0]


# V36 ------------------------------------------------------------------------------------


@pytest.mark.parametrize("case", range(7), ids=["P1", "P3", "P5", "P6", "P7", "P8", "P9"])
def test_v36_terms_element_and_item_never_block(case):
    name, project = _cases()[case]
    _, _, report = _make(project)
    for n, text in enumerate(_pages(report.pdf), start=1):
        assert not re.search(r"(?i)\bblocks?\b", text), (name, n, text)
    book = load_workbook(io.BytesIO(report.xlsx))
    for sheet in book:
        assert not re.search(r"(?i)\bblocks?\b", sheet.title), sheet.title
        for row in sheet.iter_rows(values_only=True):
            for value in row:
                if isinstance(value, str):
                    assert not re.search(r"(?i)\bblocks?\b", value), (name, sheet.title, value)
