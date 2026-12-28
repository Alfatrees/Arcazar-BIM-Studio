"""B0.8 revision 2, module I (D-159): the architect's report, written by the core's PDF writer.
Checks V30, V32, V33, V34, V35 and V36. The figures and drawings come from the core through
`report_kit`, as the job asks for them; nothing here computes a figure.
"""

import asyncio
import importlib.util
import io
import json
import re
from typing import Any

import pytest
from api import core, documents
from api.documents.build import Layout, _fonts, _table
from api.reports import _make as _job
from openpyxl import load_workbook
from pypdf import PdfReader
from reports.report_kit import (
    AUTHOR as KIT_AUTHOR,
)
from reports.report_kit import (
    F2,
    F2_EDGES,
    OPTION,
    ROOT,
    TEMPLATE,
    ask,
    block,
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


def p4() -> Any:
    """P4 of the specification: plot F2, sheet TEST-A, element A4 over its limits. A4 is
    20 m × 24.5 m, 6 floors of 3 m: its footprint 490 m² is over the 480 m² coverage (40 % of
    1,200 m²), its height 18 m over 15 m, and its 2,940 m² over the 1,800 m² of FAR 1.5; it
    stands inside the envelope (24 m × 31 m)."""
    return build(F2, F2_EDGES, sheet_named("TEST-A"), [block(0xA4, (15.0, 21.5), (20.0, 24.5), 6)])


# P1 to P9 of the specification's cases, by name: F2 is P1, P2 and P4; F5 is P3.
CASES = {
    "P1": p1,
    "P2": lambda: p1("TEST-C"),
    "P3": p3,
    "P4": p4,
    **{f"P{n}": (lambda n=n: reference_sites()[n - 5][1]) for n in range(5, 10)},
}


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


@pytest.mark.parametrize("case", ["P1", "P3"])
def test_v32_title_block_on_every_page(case, written):
    # P1 is plot F2 (review of module I, finding 4: the specification names P1 and F2).
    data, drawings, report = _make(_named(CASES[case]()))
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
        assert f"Option {data['option'][:8]}" in text, (n, text)
    # The plan stands on page 1 and the axonometric view on page 3 (the template's page plan).
    assert f"Scale 1:{drawings['plan']['scale']}" in pages[0]
    assert f"Scale 1:{drawings['axonometric']['scale']}" in pages[2]
    # The title block's own scale cell: the page's drawing scale, or the template's word.
    scales = {
        1: f"1:{drawings['plan']['scale']}",
        2: "None",
        3: f"1:{drawings['axonometric']['scale']}",
    }
    for n, page in enumerate(written[-1]["pages"], start=1):
        cell = [t["text"] for t in _texts(page) if t["font"] == "bold" and t["text"] == scales[n]]
        assert cell, (n, scales[n])


# V33 ------------------------------------------------------------------------------------


def _texts(page: dict[str, Any]) -> list[dict[str, Any]]:
    return [i for i in page["items"] if i["kind"] == "text"]


@pytest.mark.parametrize("case", ["P1", "P3"])
def test_v33_drawing_frame_north_point_scale_bar_and_names_in_capitals(case, written):
    # The north point's direction, the round length of the scale bar and each name below its
    # item are checked in `crates/drawing/tests/labels.rs`; here, that the report prints them.
    data, drawings, report = _make(CASES[case]())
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


def _inside(x: float, y: float, ring: list[list[float]]) -> bool:
    """Whether a point is inside a ring, by counting crossings of a ray to the right."""
    hit = False
    for k in range(len(ring)):
        (x1, y1), (x2, y2) = ring[k][:2], ring[(k + 1) % len(ring)][:2]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


def _crosses(b: list[float], p: list[float], q: list[float]) -> bool:
    steps = 1000
    for i in range(steps + 1):
        t = i / steps
        x, y = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        if b[0] + 0.01 < x < b[1] - 0.01 and b[2] + 0.01 < y < b[3] - 0.01:
            return True
    return False


@pytest.mark.parametrize("case", list(CASES))
def test_v34_no_overlap_with_labels_measured_in_the_report_font(case):
    name, project = case, CASES[case]()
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
            # Covers no element: a label wholly inside a face crosses none of its edges
            # (review of module I, finding 3), so its middle is tested against each face.
            middle = ((b[0] + b[1]) / 2, (b[2] + b[3]) / 2)
            for f in d["faces"]:
                assert not _inside(*middle, f["points"]), f"{where} covers a face"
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


@pytest.mark.parametrize("case", list(CASES))
def test_v36_terms_element_and_item_never_block(case):
    name, project = case, CASES[case]()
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


# Review of module I --------------------------------------------------------------------


def _text_box(t: dict[str, Any], fonts: dict[str, bytes]) -> list[float]:
    """A text's box on the page, mm: its measured width placed by its alignment; from a fifth
    of its size below the baseline to three quarters above (1 pt = 25.4 / 72 mm)."""
    w = core.text_width(fonts[t["font"]], t["size_pt"], t["text"])
    x = t["at"][0]
    x0 = {"start": x, "middle": x - w / 2, "end": x - w}[t.get("align", "start")]
    size = t["size_pt"] * 25.4 / 72
    return [x0, x0 + w, t["at"][1] - 0.2 * size, t["at"][1] + 0.75 * size]


LONG = "Riverside Housing Phase Two Residential Towers and Shops"


def _none_overlap(document: dict[str, Any], what: str = "") -> None:
    """No two texts of a page share area."""
    template = _template()
    fonts = {w: template.font(w).read_bytes() for w in ("regular", "bold")}
    for n, page in enumerate(document["pages"], start=1):
        boxes = [(t["text"], _text_box(t, fonts)) for t in _texts(page)]
        for i, (a, b) in enumerate(boxes):
            for c_text, c in boxes[i + 1 :]:
                apart = b[1] <= c[0] + 1e-6 or c[1] <= b[0] + 1e-6
                apart = apart or b[3] <= c[2] + 1e-6 or c[3] <= b[2] + 1e-6
                assert apart, (what, n, a, c_text)


NO_RULE = "No rule in this bye-law for this site"


def test_b020_v11_the_report_of_every_building_use_is_legible(written):
    # Claude's try-out of 2026-12-22: on an office's report the address of the amendment was
    # printed over its label. Every Uttar Pradesh sheet, on a plot of 30 x 40 m, on a road of
    # 24 m, with every fact known. Every one has a report: a sheet with no floor area ratio or no
    # setback for such a plot names the gap (B0.22 R8, D-172).
    edges = [dict(e) for e in F2_EDGES]
    edges[0]["road_width"] = 24.0
    gaps = {}
    for path in sorted((ROOT / "packs/rule-sheets/up").glob("da-*.json")):
        use = path.stem.removeprefix("da-")
        sheet = json.loads(path.read_text(encoding="utf-8"))
        elements = [block(1, (15.0, 20.0), (10.0, 10.0), 2)]
        project = build(F2, edges, sheet, elements, "Lucknow")
        facts = {"facts": {"area_class": "built_up"}}
        command = {"name": "rules.set_facts", "version": 1, "args": facts}
        answer = project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": 9}))
        assert "ok" in json.loads(answer)
        data, _, _ = _make(project)
        said = {i["id"]: i["text"] for s in data["sections"] for i in s["items"]}
        for key, name in (("rules.setback.1", "front"), ("rules.setback.2", "side")):
            if said.get(key) == NO_RULE:
                gaps.setdefault(use, name)
                assert said["envelope.area"].startswith("Not worked out")
        if said.get("limit.built_up") == NO_RULE:
            gaps.setdefault(use, "ratio")
        _none_overlap(written[-1], use)
    side = {"commercial-bazaar-street", "commercial-petrol-pump-with-service"}
    side |= {"commercial-petrol-pump-without-service"}
    # Parking of several levels has its 3 m on every side since version 4 (B0.26); its floor
    # area ratio is still not in the bye-law.
    ratio = {"community-weigh-bridge", "transport-multi-level-parking"}
    front = {"community-auditorium", "community-guest-house-hostel", "community-other"}
    front |= {"community-religious", "community-utilities", "parks-open-spaces"}
    front |= {"recreational-amusement-park", "recreational-memorial", "recreational-stadium"}
    front |= {"transport-bus-terminal", "transport-hub"}
    assert gaps == {
        **dict.fromkeys(side, "side"),
        **dict.fromkeys(ratio, "ratio"),
        **dict.fromkeys(front, "front"),
    }


def test_review_i_long_names_never_run_into_the_next_text(written):
    # Review of module I, finding 2: a long project name ran over the next cell of the title
    # block, and a long element name over the next column. No two texts of a page share area.
    project = build(
        F2, F2_EDGES, sheet_named("TEST-A"), [block(0xA1, (15.0, 20.0), (10.0, 20.0), 4, LONG)]
    )
    args = {
        "name": LONG,
        "units": "m",
        "number_format": {"decimals": 2, "grouping": "international"},
    }
    command = {"name": "project.set_info", "version": 1, "args": args}
    assert "ok" in json.loads(
        project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": 100}))
    )
    _, _, report = _make(project)
    _none_overlap(written[-1])
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_review_i_a_letter_the_font_lacks_is_refused_in_plain_words():
    # Review of module I, finding 1: the measuring and the layout refuse a letter the report's
    # font has not as a document error with the writer's code, not an unexplained failure.
    project = build(
        F2, F2_EDGES, sheet_named("TEST-A"), [block(0xA1, (15.0, 20.0), (10.0, 20.0), 4, "आवास")]
    )
    data = ask(project, "report_data", {"option": "0193d000000070008000000000000002"})
    with pytest.raises(documents.DocumentError) as raised:
        documents.label_measures(data, _template())
    assert raised.value.code == "core.interop.pdf_glyph"
    assert "आ" in raised.value.message
    assert raised.value.message.endswith("Your model is not affected.")
    drawings = {
        view: ask(project, "drawing", {"view": view, "frame_mm": [170.0, 105.0]})
        for view in ("plan", "axonometric")
    }
    with pytest.raises(documents.DocumentError) as raised:
        documents.build(data, drawings, _template(), author=AUTHOR, date=DATE)
    assert raised.value.code == "core.interop.pdf_glyph"


# V14, run by Claude (D-161) -------------------------------------------------------------


def _with_rooms() -> Any:
    """Two elements both named "Box", 10 x 12 m of 2 floors and 4 x 4 m of 1, and on the
    first one's ground level a living room of 5 x 4 = 20 m2 and a bedroom of 3 x 4 = 12 m2."""
    project = _named(
        build(
            F2,
            F2_EDGES,
            sheet_named("TEST-A"),
            [
                block(0xA1, (15.0, 16.0), (10.0, 12.0), 2, "Box"),
                block(0xA2, (15.0, 30.0), (4.0, 4.0), 1, "Box"),
            ],
        )
    )
    a1 = "0193d0000000700080000000000000a1"
    children = json.loads(project.query(json.dumps({"name": "children", "args": {"id": a1}})))["ok"]
    ground = next(
        c["id"]
        for c in children
        if c["kind"] == "level"
        and '"Ground"' in project.query(json.dumps({"name": "object", "args": {"id": c["id"]}}))
    )
    for n, (kind, name, x, y, w, d) in enumerate(
        [
            ("living_room", "Living room", 11.0, 11.0, 5.0, 4.0),
            ("bedroom", "Bedroom", 11.0, 16.0, 3.0, 4.0),
        ]
    ):
        args = {
            "id": f"0193d000000070008000000000000c0{n}",
            "level": ground,
            "type": kind,
            "name": name,
            "outline": [[x, y, 0.0], [x + w, y, 0.0], [x + w, y + d, 0.0], [x, y + d, 0.0]],
        }
        command = {"name": "space.place", "version": 1, "args": args}
        answer = project.apply(
            json.dumps({"command": command, "author": KIT_AUTHOR, "time": 200 + n})
        )
        assert "ok" in json.loads(answer), answer
    return project


def test_v14_the_report_and_the_spreadsheet_list_every_room_and_element_in_its_own_row():
    _, _, report = _make(_with_rooms())
    text = "\n".join(_pages(report.pdf))
    assert re.search(r"(?m)^\s*Bedroom\s*Box 1, Ground\s*12\.00 m²", text), text
    assert re.search(r"(?m)^\s*Living room\s*Box 1, Ground\s*20\.00 m²", text), text
    assert "BOX 1" in text and "BOX 2" in text, "each drawing names them apart"
    book = load_workbook(io.BytesIO(report.xlsx))
    assert list(book["Elements"].iter_rows(values_only=True)) == [
        (
            *("Element", "Floors", "Footprint (m2)", "Height (m)", "Built-up area (m2)"),
            *("Footprint, as printed", "Height, as printed", "Built-up area, as printed"),
            "Note",
        ),
        ("Box 1", "2", 120, 6, 240, "120.00 m²", "6.00 m", "240.00 m²", None),
        ("Box 2", "1", 16, 3, 16, "16.00 m²", "3.00 m", "16.00 m²", None),
    ]
    assert list(book["Rooms"].iter_rows(values_only=True)) == [
        ("Room", "Level", "Area (m2)", "Area, as printed", "Note"),
        ("Bedroom", "Box 1, Ground", 12, "12.00 m²", None),
        ("Living room", "Box 1, Ground", 20, "20.00 m²", None),
    ]
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_v14_a_row_resting_on_an_unverified_value_is_marked_in_the_table():
    # Backlog item 114. No element figure rests on a rule today, so one is planted.
    project = _with_rooms()
    data, drawings = inputs(project)
    next(f for f in data["sections"][5]["figures"])["unverified"] = True
    report = documents.build(data, drawings, _template(), author="A", date="22 December 2026")
    text = "\n".join(_pages(report.pdf))
    assert re.search(r"(?m)^\s*Box 1\s*\(unverified\)\s*2\s*120\.00 m²", text), text
    assert not re.search(r"Box 2\s*\(unverified\)", text)
    book = load_workbook(io.BytesIO(report.xlsx))
    assert [r[-1] for r in book["Elements"].iter_rows(values_only=True)] == [
        "Note",
        "unverified",
        None,
    ]
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_review_208_a_table_that_runs_on_repeats_its_headings():
    # Finding 4: 90 rooms run over several pages; each page with a room's row has the headings.
    data, drawings = inputs(_with_rooms())
    rooms = data["sections"][6]
    items, figures = rooms["items"][:2], rooms["figures"][0]
    key = items[0]["id"].split(".")[1]
    rooms["items"], rooms["figures"] = [], []
    for n in range(90):
        rooms["items"] += [{**i, "id": i["id"].replace(key, f"r{n}")} for i in items]
        rooms["figures"].append({**figures, "id": figures["id"].replace(key, f"r{n}")})
    report = documents.build(data, drawings, _template(), author="A", date="22 December 2026")
    pages = [p for p in _pages(report.pdf) if "Box 1, Ground" in p]
    assert len(pages) > 1
    for page in pages:
        assert re.search(r"Room\s*Level\s*Area", page), page
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


# B0.15 V9 -------------------------------------------------------------------------------


def _with_programme(
    rows: list[dict[str, Any]], circulation: float = 0.2, project: Any = None
) -> Any:
    project = project or p1()
    args = {"programme": {"circulation": circulation, "rows": rows}}
    command = {"name": "programme.set", "version": 2, "args": args}
    answer = project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": 300}))
    assert "ok" in json.loads(answer), answer
    return project


def test_b015_v9_every_row_and_total_of_the_programme_is_in_the_pdf_and_the_spreadsheet():
    # By hand. Rows: 2 x 12 = 24; 3 x 3 = 9; 15 of a lift lobby, in gross only; 10 of a balcony,
    # excluded. Net 24 + 9 = 33, circulation 0.2 x 33 = 6.6, gross 33 + 15 + 6.6 = 54.6.
    # Clinical holds 24 and, inside it, OPD's 9: 33.
    rows = [
        {
            **{"name": "=Ward 1+1", "type": "bedroom", "count": 2, "size": {"area": 12}},
            **{"unit": "Clinical", "level": "first"},
        },
        {"type": "store", "count": 1, "size": [3, 3], "unit": "Clinical / OPD"},
        {
            **{"name": "Shared lobby", "type": "store", "count": 1, "size": {"area": 15}},
            "area_type": "gross",
        },
        {"name": "Terrace", "type": "balcony", "count": 1, "size": {"area": 10}},
    ]
    _, _, report = _make(_with_programme(rows))
    text = "\n".join(_pages(report.pdf))
    printed = [
        r"=Ward 1\+1\s*Bedroom\s*Clinical\s*first\s*2\s*24\.00 m²",
        r"Store\s*Store\s*Clinical / OPD\s*1\s*9\.00 m²",
        r"Shared lobby\s*Store\s*1\s*15\.00 m²",
        r"Terrace\s*Balcony\s*1\s*10\.00 m²",
        r"Total of Clinical\s*33\.00 m²",
        r"Net\s*33\.00 m²",
        r"In gross only\s*15\.00 m²",
        r"Circulation\s*6\.60 m²",
        r"Gross\s*54\.60 m²",
        r"Outdoor\s*10\.00 m²",
    ]
    for row in printed:
        assert re.search(rf"(?m)^\s*{row}", text), (row, text)
    book = load_workbook(io.BytesIO(report.xlsx))
    found = list(book["Programme"].iter_rows(values_only=True))
    assert found[0] == (
        *("Room", "Space type", "Department", "Storey", "Count", "Area (m2)"),
        *("Area, as printed", "Note"),
    )
    assert found[1:5] == [
        ("=Ward 1+1", "Bedroom", "Clinical", "first", "2", 24, "24.00 m²", None),
        ("Store", "Store", "Clinical / OPD", None, "1", 9, "9.00 m²", None),
        ("Shared lobby", "Store", None, None, "1", 15, "15.00 m²", None),
        ("Terrace", "Balcony", None, None, "1", 10, "10.00 m²", None),
    ]
    totals = {row[0]: row[5] for row in found[5:]}
    assert totals == {
        **{"Total of Clinical": 33, "Total of Clinical / OPD": 9, "Net": 33},
        **{"In gross only": 15, "Circulation": pytest.approx(6.6), "Outdoor": 10},
        "Gross": pytest.approx(54.6),
    }
    assert book["Programme"]["A2"].data_type == "s", "a name is never a formula"
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b015_v9_a_project_without_a_programme_has_the_section_and_says_so():
    data, _, report = _make(p1())
    section = data["sections"][7]
    assert (section["number"], section["name"]) == (8, "Programme")
    assert section["figures"] == [] and section["items"] == [] and section["error"] is None
    assert re.search(r"8\s*Programme\s*Room\s*Space type[^\d]*No items yet", _pages(report.pdf)[-1])
    assert 2 <= len(_pages(report.pdf)) <= 3


class _Model:
    """A project as the report's job asks it (`api.core.Model`)."""

    def __init__(self, project: Any) -> None:
        self.project = project

    async def report_data(self, option: str) -> dict[str, Any]:
        return ask(self.project, "report_data", {"option": option})

    async def drawing(self, view: str, frame: list[float], labels: Any) -> dict[str, Any]:
        args = {"view": view, "frame_mm": frame, "labels": labels}
        answer = json.loads(self.project.query(json.dumps({"name": "drawing", "args": args})))
        if "error" in answer:
            e = answer["error"]
            raise core.CoreError(e["code"], e["message"], e.get("module"))
        found: dict[str, Any] = answer["ok"]
        return found


def _as_the_job(project: Any) -> documents.Report:
    _, report = asyncio.run(_job(_Model(project), OPTION, _template(), AUTHOR, DATE))
    return report


def test_b026_f18_an_ordinary_house_with_its_programme_keeps_to_three_pages():
    # The house of the exit test (E7): 17 rows, the longest name on two lines.
    names = ["Foyer", "Living room", "Dining", "Kitchen", "Utility and wash area", "Bedroom"]
    names += ["Common toilet", "Puja room", "Staircase hall", "Staircase hall above"]
    names += ["Master bedroom", "Attached toilet", "Second bedroom", "Dressing", "Lounge"]
    # Two more stand for the three rooms drawn in it, where this project says "No items yet".
    names += ["Passage", "Balcony", "Store", "Terrace"]
    rows = [{"name": n, "type": "store", "count": 1, "size": {"area": 9}} for n in names]
    report = _as_the_job(_with_programme(rows))
    pages = _pages(report.pdf)
    assert len(pages) == 3
    assert "Massing from the south-west" in pages[2] and "Gross" in pages[2]
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b026_f18_a_report_that_needs_more_pages_keeps_its_large_drawing():
    rows = [
        {"name": f"Room {i}", "type": "store", "count": 1, "size": {"area": 9}} for i in range(60)
    ]
    project = _with_programme(rows)
    _, drawings, _ = _make(project)
    report = _as_the_job(project)
    pages = _pages(report.pdf)
    assert len(pages) > 3
    assert f"Scale 1:{drawings['axonometric']['scale']}" in pages[2]


def test_b026_f18_a_plot_too_large_for_the_low_drawing_still_has_its_report():
    # 100 m by 90 m: about 95 m high in the massing, and the low frame holds 92 m at 1:2000.
    outline = [[0.0, 0.0, 0.0], [100.0, 0.0, 0.0], [100.0, 90.0, 0.0], [0.0, 90.0, 0.0]]
    house = block(1, (50.0, 45.0), (20.0, 20.0), 4)
    project = build(outline, F2_EDGES, sheet_named("TEST-A"), [house])
    rows = [
        {"name": f"Room {i}", "type": "store", "count": 1, "size": {"area": 9}} for i in range(60)
    ]
    report = _as_the_job(_with_programme(rows, project=project))
    assert report.pages > 3
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b026_f19_the_names_of_the_sides_never_cost_a_page():
    # Six sides that fill the frame: two names go to the key, whose lines push the plan over.
    points = [(0, 0), (20, 0), (20, 30), (8, 30), (8, 24), (0, 24)]
    edges = [{"role": "front", "road_width": 9.0}]
    edges += [{"role": "rear" if i == 4 else "side", "road_width": None} for i in range(1, 6)]
    outline = [[float(x), float(y), 0.0] for x, y in points]
    house = block(1, (4.0, 10.0), (3.0, 3.0), 2)
    project = build(outline, edges, sheet_named("TEST-A"), [house])
    _, _, large = _make(project)
    assert large.pages == 4
    assert _as_the_job(project).pages == 3


def test_b026_f19_the_plot_plan_names_each_side_its_road_and_its_setback():
    report = _as_the_job(p1())
    plan = _pages(report.pdf)[0]
    # The sides of F2: the front on its road of 12 m, and the setbacks of sheet TEST-A.
    texts = {f["id"]: f["text"] for f in report.manifest["figures"]}
    for i, (letter, role) in enumerate(
        (("A", "FRONT"), ("B", "SIDE"), ("C", "REAR"), ("D", "SIDE"))
    ):
        road = ", ROAD 12.00 M" if role == "FRONT" else ""
        setback = str(texts[f"rules.setback.{i + 1}"]).upper()
        assert f"{letter}, {role}{road}, SETBACK {setback}" in plan, plan
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b015_v9_a_long_programme_runs_on_and_reads_back_whole():
    # 60 rows, two of them equal in every printed cell but their storey.
    rows = [
        {"name": f"Room {n}", "type": "store", "count": 1, "size": {"area": 5 + n}, "unit": "A"}
        for n in range(58)
    ]
    rows += [
        {"name": "Toilet", "type": "store", "count": 1, "size": {"area": 3}, "level": storey}
        for storey in ("ground", "first")
    ]
    _, _, report = _make(_with_programme(rows))
    pages = [p for p in _pages(report.pdf) if re.search(r"Room \d+\s*Store", p)]
    assert len(pages) > 1
    for page in pages:
        assert re.search(r"Room\s*Space type\s*Department", page), page
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b015_review_a_long_word_of_the_programme_keeps_to_its_column():
    # The review of step 5: long words printed over the next column. Every line of the section
    # ends before the next column's line begins, or stands on another height.
    rows = [
        {
            **{"name": "W" * 80, "type": "store", "count": 1, "size": {"area": 5}},
            **{"unit": "Administration/Correspondence", "level": "UpperMezzanineOfTheEastSide"},
        }
    ]
    data, drawings, report = _make(_with_programme(rows))
    template = _template()
    lay = Layout(template, _fonts(template))
    lay.new_page()
    _table(lay, data["sections"][7], "u")
    lines: dict[float, list[tuple[float, float, str]]] = {}
    for page in lay.pages:
        for mark in page:
            if mark["kind"] != "text":
                continue
            width = lay.measure(mark["text"], "body")
            x, y = mark["at"]
            x = x - width if mark["align"] == "end" else x
            lines.setdefault(round(y, 3), []).append((x, x + width, mark["text"]))
    for found in lines.values():
        found.sort()
        for a, b in zip(found, found[1:], strict=False):
            if "Room" not in a[2]:
                assert a[1] <= b[0], (a, b)
    printed = "".join(t for found in lines.values() for _, _, t in found)
    assert printed.count("W") == 80, "the whole name is printed"
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b015_review_a_name_the_font_cannot_print_does_not_stop_the_report():
    # "शयनकक्ष" is 7 characters the report's font does not have.
    rows = [{"name": "Room शयनकक्ष", "type": "bedroom", "count": 1, "size": {"area": 12}}]
    _, _, report = _make(_with_programme(rows))
    text = "\n".join(_pages(report.pdf))
    assert re.search(r"(?m)^\s*Room \?+\s*Bedroom\s*1\s*12\.00 m²", text), text
    assert "? stands for a letter that the report's font does not have" in " ".join(text.split())
    book = load_workbook(io.BytesIO(report.xlsx))
    assert book["Programme"]["A2"].value == "Room शयनकक्ष", "the spreadsheet keeps the name"
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []
