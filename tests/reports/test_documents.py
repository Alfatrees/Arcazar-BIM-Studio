"""B0.8 module D1, the documents interface (`server.reports`): V1, V2, V3, V4, V10, V13, V15,
V20 and V21. The figures and drawings come from the core through `report_kit`; these tests
check that the documents print and store exactly what the core gave, page by page and cell by
cell. Nothing here computes a figure.
"""

import ast
import io
import json
import re

import pytest
from api import documents
from api.documents.build import Layout, _mark
from openpyxl import load_workbook
from pypdf import PdfReader
from reports.report_kit import (
    AUTHOR as KIT_AUTHOR,
)
from reports.report_kit import (
    F2,
    F2_EDGES,
    ROOT,
    TEMPLATE,
    ask,
    block,
    build,
    figures,
    inputs,
    p1,
    p3,
    reference_sites,
    up_sheet,
)
from reports.report_kit import (
    test_sheet as sheet_named,
)

AUTHOR = "Test Architect"
DATE = "21 December 2026"


def _make(project, change=lambda data: None):
    data, drawings = inputs(project)
    change(data)
    template = documents.load_template(TEMPLATE)
    report = documents.build(data, drawings, template, author=AUTHOR, date=DATE)
    return data, report


def _pages(pdf: bytes) -> list[str]:
    return [page.extract_text() or "" for page in PdfReader(io.BytesIO(pdf)).pages]


def test_v1_pdf_every_figure_is_printed_on_its_page_as_the_core_gave_it():
    data, report = _make(p1())
    pages = _pages(report.pdf)
    by_id = {f["id"]: f for f in report.manifest["figures"]}
    for f in figures(data):
        m = by_id[f["id"]]
        assert m["text"] == f["text"], f["id"]
        assert f["text"] in pages[m["page"] - 1], (f["id"], f["text"], m["page"])
    # The read-back of the documents interface finds no difference either.
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_v1_a_figure_changed_in_the_pdf_is_found_by_the_read_back():
    data, report = _make(p1())
    manifest = json.loads(json.dumps(report.manifest))
    plot = next(f for f in manifest["figures"] if f["id"] == "plot.area")
    plot["text"] = "1,300.00 m²"
    faults = documents.read_back(report.pdf, report.xlsx, manifest)
    assert any(
        f.code == "server.reports.readback_mismatch" and "plot.area" in f.message for f in faults
    )


def test_v2_xlsx_every_value_is_a_number_at_full_precision():
    data, report = _make(p1())
    book = load_workbook(io.BytesIO(report.xlsx))
    # D-160 item 1: the owner's term, Elements (was Blocks). D-161 item 4: Rooms added.
    # D-183 item 23: Programme added.
    assert book.sheetnames == ["Summary", "Plot", "Rules", "Elements", "Rooms", "Programme"]
    by_id = {f["id"]: f for f in figures(data)}
    for m in report.manifest["figures"]:
        sheet, cell = m["cell"].split("!")
        value = book[sheet][cell].value
        assert isinstance(value, float | int) and not isinstance(value, bool), m["id"]
        assert value == by_id[m["id"]]["value"], (m["id"], value)
    # Sources are links.
    rules = book["Rules"]
    links = [c.hyperlink.target for row in rules.iter_rows() for c in row if c.hyperlink]
    assert "https://example.invalid/test" in links


def _cases():
    yield "P1", p1()
    yield "P2", p1("TEST-C")
    yield "P3", p3()
    yield from reference_sites()


@pytest.mark.parametrize(
    "case",
    [
        "P1",
        "P2",
        "P3",
        "site-1-regular",
        "site-2-corner",
        "site-3-irregular",
        "site-4-narrow",
        "site-5-large",
    ],
)
def test_v3_each_report_is_two_or_three_pages(case):
    project = dict(_cases())[case]
    _, report = _make(project)
    assert 2 <= len(_pages(report.pdf)) <= 3


SMALL = {
    # use: width and depth of the plot, its road, the element's middle, size and floors (B0.17
    # section 8.3). The office is the one whose report had four pages in the rehearsal of E7.
    "residential-plotted-single-unit": ((6.0, 15.0), 6.0, (3.0, 8.0), (6.0, 14.0), 2),
    "commercial-retail-shop": ((5.0, 10.0), 12.0, (2.5, 5.75), (5.0, 8.5), 2),
    "commercial-office": ((12.0, 20.0), 12.0, (6.0, 10.0), (12.0, 14.0), 4),
}


@pytest.mark.parametrize("use", list(SMALL))
def test_b017_the_report_of_a_small_plot_with_rooms_is_two_or_three_pages(use):
    (w, d), road, middle, size, floors = SMALL[use]
    outline = [[0.0, 0.0, 0.0], [w, 0.0, 0.0], [w, d, 0.0], [0.0, d, 0.0]]
    edges = [
        {"role": "front", "road_width": road},
        {"role": "side"},
        {"role": "rear"},
        {"role": "side"},
    ]
    element = block(0xA1, middle, size, floors, "Box")
    element["args"]["floor_height"] = 2.9
    project = build(outline, edges, up_sheet(use), [element], "Lucknow")
    levels = ask(project, "children", {"id": element["args"]["id"]})
    ground = next(
        c["id"]
        for c in levels
        if c["kind"] == "level"
        and '"Ground"' in json.dumps(ask(project, "object", {"id": c["id"]}))
    )
    y = middle[1] - size[1] / 2
    commands = [
        ("rules.set_facts", 1, {"facts": {"area_class": "built_up", "circle_rate": 30000}}),
        *(
            (
                "space.place",
                1,
                {
                    "id": f"0193d000000070008000000000000c0{n}",
                    "level": ground,
                    "type": "bedroom",
                    "name": f"Room {n}",
                    "outline": [[0, y + n * 4, 0], [4, y + n * 4, 0], [4, y + n * 4 + 4, 0]],
                },
            )
            for n in range(2)
        ),
        (
            "programme.set",
            2,
            {
                "programme": {
                    "circulation": 0.2,
                    "rows": [
                        {"name": "Office", "type": "bedroom", "count": 1, "size": {"area": 120}},
                        {"name": "Meeting", "type": "bedroom", "count": 2, "size": {"area": 20}},
                    ],
                }
            },
        ),
    ]
    for n, (name, version, args) in enumerate(commands, start=100):
        command = {"name": name, "version": version, "args": args}
        answer = project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": n}))
        assert "ok" in json.loads(answer), answer
    _, report = _make(project)
    pages = _pages(report.pdf)
    assert 2 <= len(pages) <= 3
    # The sheet that carries the massing is named after it, whatever stands above.
    drawn = next(t for t in pages if "Massing from the south-west" in t)
    assert "Massing and elements" in drawn
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


@pytest.mark.parametrize("count", [5, 9, 16])
def test_b017_a_long_key_never_runs_into_the_title_block(count):
    # Review of B0.17, point 1: long names take two lines of the key each.
    outline = [[0.0, 0.0, 0.0], [12.0, 0.0, 0.0], [12.0, 20.0, 0.0], [0.0, 20.0, 0.0]]
    edges = [
        {"role": "front", "road_width": 12.0},
        {"role": "side"},
        {"role": "rear"},
        {"role": "side"},
    ]
    long = "a store and workshop with a name of some seventy letters beside the garden"
    elements = [
        block(0xA1 + n, (2.0 + n % 3 * 4, 4.0 + n // 3 * 3), (3.0, 2.0), 2, f"Keyed {n} {long}")
        for n in range(count)
    ]
    project = build(outline, edges, up_sheet("commercial-office"), elements, "Lucknow")
    facts = {"facts": {"area_class": "built_up", "circle_rate": 30000}}
    command = {"name": "rules.set_facts", "version": 1, "args": facts}
    answer = project.apply(json.dumps({"command": command, "author": KIT_AUTHOR, "time": 100}))
    assert "ok" in json.loads(answer), answer
    _, report = _make(project)
    page = json.loads(TEMPLATE.read_text(encoding="utf-8"))["page"]
    foot = (page["margin_mm"] + page["footer_mm"]) * 72 / 25.4
    heights = []
    # Second round of the review: a key longer than a page left an empty sheet before it.
    assert all(len(words) > 400 for words in _pages(report.pdf))
    for sheet in PdfReader(io.BytesIO(report.pdf)).pages:
        lines: list[tuple[str, float]] = []
        sheet.extract_text(visitor_text=lambda t, cm, tm, *_, to=lines: to.append((t, tm[5])))
        heights += [
            y for words, y in lines if "KEYED" in words.upper() or "GARDEN" in words.upper()
        ]
    assert heights
    assert min(heights) >= foot


def test_v4_unverified_marks_on_every_page_and_beside_coverage_only():
    template = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    banner, mark = template["unverified_banner"], template["unverified_mark"]
    # TEST-C: coverage is unverified.
    _, report = _make(p1("TEST-C"))
    for text in _pages(report.pdf):
        assert banner in text
    # The coverage figures: the two limits and the unverified value itself.
    marked = {f["id"] for f in report.manifest["figures"] if f["marked"]}
    assert marked == {"limit.coverage", "limit.coverage_percent", "rules.value.coverage.max"}, (
        marked
    )
    # TEST-A: no mark anywhere.
    _, report = _make(p1())
    for text in _pages(report.pdf):
        assert banner not in text and f"({mark})" not in text
    assert not any(f["marked"] for f in report.manifest["figures"])


def test_b027_a_figure_that_rests_on_an_answer_says_so_and_never_verified():
    template = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    project = p1("TEST-C")
    sheet = sheet_named("TEST-C")
    answer = {
        "question": "test-coverage",
        "answer": "Half of the plot.",
        "source": "Letter 7 of the test authority",
        "name": AUTHOR,
        "date": "2026-12-26",
        "figures": [{"sheet": sheet["header"]["id"], "key": "coverage.max", "value": 0.5}],
    }
    command = {"name": "rules.answer", "version": 1, "args": answer}
    told = {"command": command, "author": KIT_AUTHOR, "time": 9}
    assert "ok" in json.loads(project.apply(json.dumps(told)))
    data, report = _make(project)
    text = "\n".join(_pages(report.pdf))
    assert f"({template['answer_mark']})" in text
    assert "Letter 7 of the test authority" in " ".join(text.split())
    # It was the only open value: nothing is unverified, and nothing calls it verified.
    assert template["unverified_banner"] not in text
    [coverage] = [f for f in figures(data) if f["id"] == "limit.coverage"]
    assert (coverage["by_answer"], coverage["unverified"]) == (True, False)
    held = {f["id"]: f for f in report.manifest["figures"]}
    assert (held["limit.coverage"]["by_answer"], held["limit.coverage"]["marked"]) == (True, False)
    assert not held["limit.built_up"]["by_answer"]
    assert documents.marks(report.pdf, report.xlsx, template["answer_mark"])["xlsx"] > 0
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b027_a_row_of_both_kinds_says_both():
    template = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    open_one = {"unverified": True, "by_answer": False}
    answered = {"unverified": False, "by_answer": True}
    both = f"{template['unverified_mark']}, {template['answer_mark']}"
    assert _mark(template, open_one, None, answered) == both
    assert _mark(template, answered) == template["answer_mark"]
    assert _mark(template, None) is None


@pytest.mark.parametrize(("unverified", "by_answer"), [(False, True), (True, True)])
def test_b027_a_long_word_beside_a_mark_stays_off_the_clause(monkeypatch, unverified, by_answer):
    """The row "Floor area ratio check" of a house above its base ratio, with no circle rate."""
    laid = []
    text = Layout.text
    words = "Not checked: Enter the circle rate to apply far.purchasable.factor"

    def spy(lay, x, said, kind="body", bold=False, colour=None, align="start", y=None):
        width = lay.measure(said, kind)
        start = x - width if align == "end" else x
        laid.append((len(lay.pages), lay.y if y is None else y, start, start + width, said))
        more = {} if colour is None else {"colour": colour}
        text(lay, x, said, kind, bold=bold, align=align, y=y, **more)

    def change(data):
        rules = next(s for s in data["sections"] if any(i.get("clause") for i in s["items"]))
        entry = next(i for i in rules["items"] if i.get("clause"))
        entry.update(text=words, clause="3.2.3", unverified=unverified, by_answer=by_answer)

    monkeypatch.setattr(Layout, "text", spy)
    _make(p1(), change)
    clause = next(t for t in laid if t[4] == " 3.2.3")
    row = [t for t in laid if t[0] == clause[0] and len(t[4]) > 2 and t[4] in words]
    assert len(row) > 2, "the words take several lines"
    assert min(t[2] for t in row) >= clause[3], row


def test_v13_the_same_state_gives_the_same_report():
    _, a = _make(p1())
    _, b = _make(p1())
    assert a.manifest == b.manifest
    assert _pages(a.pdf) == _pages(b.pdf)
    assert a.pdf == b.pdf, "byte for byte, as the generation time is the given date"


def test_v15_every_figure_names_the_core_and_sheet_versions():
    _, report = _make(p1())
    m = report.manifest
    assert m["format"] == 1
    # D-160 item 2: the architect's report, version 2 (was 1). D-161 item 4: with rooms, 3.
    # B0.26: who verified the values that are not marked, 7 (was 6).
    # D-173: with the permission and what is not checked, 5. D-183 item 23: with the programme, 6.
    # B0.26 F18, F19: the sides named on the plot plan and a lower massing, 8 (was 7; D-207).
    assert m["template"] == {"id": "feasibility-1", "version": "8"}
    for key in ("option", "sequence", "state_hash"):
        assert m[key] not in (None, ""), key
    for f in m["figures"]:
        assert f["core_version"], f["id"]
        if f["id"].startswith(("rules.", "limit.", "envelope.")):
            assert f["sheet"] == {"id": "TEST-A", "version": "1"}, f["id"]


def test_v20_a_faulty_template_is_refused_naming_file_and_line_and_the_good_one_stays(tmp_path):
    good = documents.Templates()
    first = good.use(TEMPLATE)
    broken = tmp_path / "template.json"
    lines = TEMPLATE.read_text(encoding="utf-8").splitlines()
    lines[5] = lines[5].replace('",', '"')  # a missing comma at line 6
    broken.write_text("\n".join(lines), encoding="utf-8")
    with pytest.raises(documents.DocumentError) as e:
        good.use(broken)
    assert e.value.code == "server.reports.template_invalid"
    # The file is named by its folder and name, not the server's whole path (review 2).
    named = f"{broken.parent.name}/{broken.name}"
    assert named in e.value.message and "line 7" in e.value.message, e.value.message
    assert str(broken.parent.parent) not in e.value.message
    assert good.current() is first
    # A file that reads but lacks a key is refused the same way.
    missing = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    del missing["notice"]
    broken.write_text(json.dumps(missing, indent=2), encoding="utf-8")
    with pytest.raises(documents.DocumentError) as e:
        good.use(broken)
    assert e.value.code == "server.reports.template_invalid" and "line 1" in e.value.message
    assert good.current() is first


def test_a_section_that_failed_stops_the_report_naming_it():
    data, drawings = inputs(p1())
    data["sections"][3]["error"] = {
        "code": "core.api.report_section",
        "message": "Section 4 could not be prepared: the permissible built-up area: no rule.",
    }
    data["sections"][3]["figures"] = []
    with pytest.raises(documents.DocumentError) as e:
        documents.build(data, drawings, documents.load_template(TEMPLATE), author=AUTHOR, date=DATE)
    assert e.value.code == "server.reports.section_failed"
    assert e.value.message.startswith("The report stopped at section 4, Permissible: ")
    assert e.value.message.endswith("Your model is not affected.")


@pytest.mark.parametrize(
    "use, without",
    [
        ("commercial-office", {"limit.height"}),
        ("mixed-use", {"limit.coverage"}),
    ],
)
def test_b020_v11_a_bye_law_without_a_height_or_a_coverage_rule_still_gives_a_report(use, without):
    # Claude's try-out of 2026-12-22: no office could have a report, because its bye-law has no
    # rule on height. The report now says that there is none, and gives every other figure.
    sheet = up_sheet(use)
    project = build(F2, F2_EDGES, sheet, [block(1, (15.0, 20.0), (10.0, 10.0), 2)], "Lucknow")
    facts = {"facts": {"area_class": "built_up"}}
    answer = json.loads(
        project.apply(
            json.dumps(
                {
                    "command": {"name": "rules.set_facts", "version": 1, "args": facts},
                    "author": {"person": "0193d000000070008000000000000003"},
                    "time": 9,
                }
            )
        )
    )
    assert "ok" in answer, answer
    data, report = _make(project)
    section = next(s for s in data["sections"] if s["number"] == 4)
    said = {i["id"]: i["text"] for i in section["items"]}
    assert {k for k, v in said.items() if v == "No rule in this bye-law for this site"} == without
    assert {f["id"] for f in section["figures"]}.isdisjoint(without)
    pdf = re.sub(r"\s+", " ", " ".join(_pages(report.pdf)))
    assert pdf.count("No rule in this bye-law for this site") == len(without)
    assert pdf.count("Not checked: no rule in this bye-law for this site") == len(without)
    # No name of the program's own.
    assert "height.max" not in pdf and "coverage.max" not in pdf


def _facts(project, facts):
    command = {"name": "rules.set_facts", "version": 1, "args": {"facts": facts}}
    author = {"person": "0193d000000070008000000000000003"}
    applied = {"command": command, "author": author, "time": 9}
    assert "ok" in json.loads(project.apply(json.dumps(applied)))


def test_b022_v3_v9_the_report_says_if_the_use_is_permitted_and_what_is_not_checked():
    """A retail shop in a built-up area on 1,200 m²: clause 3.2.1 wants a plot below 100 m²."""
    sheet = up_sheet("commercial-retail-shop")
    project = build(F2, F2_EDGES, sheet, [block(1, (15.0, 20.0), (10.0, 10.0), 2)], "Lucknow")
    _facts(project, {"area_class": "built_up"})
    data, report = _make(project)
    said = {i["id"]: i for s in data["sections"] for i in s["items"]}
    words = "Not permitted here: the plot is 1,200.00 m² and must be below 100.00 m²"
    assert said["permission"]["text"] == words
    # Its clause stands with the others, on the page of the rules (B0.20 V8).
    assert said["permission.clause"]["clause"] == "3.2.1 (S1)"
    pdf = re.sub(r"\s+", " ", " ".join(_pages(report.pdf)))
    assert "This use on this plot (unverified)Not permitted here" in pdf
    subjects = "Parking, Basement, Distance between buildings, Fire safety certificate"
    assert f"Not checked by this application {subjects}" in pdf


def test_b022_v9_the_report_of_group_housing_names_its_open_space_as_not_checked():
    sheet = up_sheet("residential-group-housing")
    project = build(F2, F2_EDGES, sheet, [block(1, (15.0, 20.0), (10.0, 10.0), 2)], "Lucknow")
    _facts(project, {"area_class": "built_up"})
    _, report = _make(project)
    pdf = re.sub(r"\s+", " ", " ".join(_pages(report.pdf)))
    assert "Fire safety certificate, Open space of group housing" in pdf


def test_b022_v10_premium_floor_area_has_its_reason_and_no_charge():
    """An office on 1,200 m² (12 m road, base 2.0 = 2,400 m²), six floors of 780 m²: 4,680 m²,
    2,280 above the base. Clause 9.2.3 lets half the base, 1,200 m², be bought at the lower rate."""
    sheet = up_sheet("commercial-office")
    project = build(F2, F2_EDGES, sheet, [block(1, (15.0, 20.0), (26.0, 30.0), 6)], "Lucknow")
    _facts(project, {"area_class": "built_up", "circle_rate": 50000.0})
    data, report = _make(project)
    pdf = re.sub(r"\s+", " ", " ".join(_pages(report.pdf)))
    assert "only 1200.00 m² of it can be bought at the purchasable rate" in pdf
    assert "Floor area above the base, to be bought" in pdf
    figures = {f["id"]: f for s in data["sections"] for f in s["figures"]}
    assert figures["purchasable.area"]["text"] == "2,280.00 m²"
    assert "purchasable.charge" not in figures and "₹" not in pdf
    # Every value has a name for people.
    assert "far.purchasable" not in pdf


DOCS = ROOT / "services/api/src/api/documents"
# R21 as D-159 changes it: the core writes the PDF, so ReportLab is gone; openpyxl and pypdf
# stay inside the documents interface, and the writer's crates inside `interop`'s `pdf` module.
LIBRARIES = ("openpyxl", "pypdf")
PDF_CRATES = ("pdf_writer", "subsetter", "ttf_parser")


def test_v21_the_pdf_crates_are_used_only_in_the_core_writer():
    found = []
    writer = ROOT / "crates/interop/src/pdf.rs"
    for path in (ROOT / "crates").rglob("*.rs"):
        if "target" in path.parts or path == writer or "tests" in path.parts:
            continue
        text = path.read_text(encoding="utf-8")
        found += [f"{path}: {c}" for c in PDF_CRATES if f"{c}::" in text or f"use {c}" in text]
    # Nor does another crate declare them (review of module I, finding 7); the workspace's
    # own list pins their versions for `interop`.
    for path in (ROOT / "crates").glob("*/Cargo.toml"):
        if path.parent.name == "interop":
            continue
        text = path.read_text(encoding="utf-8")
        found += [f"{path}: {c}" for c in PDF_CRATES if c.replace("_", "-") in text]
    assert found == []


def test_b122_a_name_in_another_script_is_left_out_and_stops_no_report():
    data, drawings = inputs(p1())
    template = documents.load_template(TEMPLATE)
    report = documents.build(data, drawings, template, author="प्रकाश", date=DATE)
    words = " ".join(_pages(report.pdf))
    assert "Prepared with Arcazar BIM Studio" in words and "?" not in words.split(DATE)[0]


def test_b122_the_crate_that_reads_letters_is_used_only_in_the_core_writer():
    # B1.22 R39: read-fonts stands where ttf-parser stood, under the same rule as the crates above.
    writer = ROOT / "crates/interop/src/pdf.rs"
    assert "read_fonts::" in writer.read_text(encoding="utf-8")
    for path in (ROOT / "crates").rglob("*.rs"):
        if "target" not in path.parts and path != writer and "tests" not in path.parts:
            assert "read_fonts" not in path.read_text(encoding="utf-8"), path
    declared = [
        path.parent.name
        for path in (ROOT / "crates").glob("*/Cargo.toml")
        if "read-fonts" in path.read_text(encoding="utf-8")
    ]
    assert declared == ["interop"]


def test_v21_the_libraries_are_imported_only_inside_the_documents_interface():
    found = []
    for path in (ROOT / "services").rglob("*.py"):
        if ".venv" in path.parts or DOCS in path.parents:
            continue
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            names = []
            if isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            elif isinstance(node, ast.ImportFrom) and node.module:
                names = [node.module]
            found += [f"{path}: {n}" for n in names if n.split(".")[0] in LIBRARIES]
    assert found == []


def _arithmetic_on_figures(tree: ast.AST) -> list[int]:
    """Lines where a figure's value enters arithmetic: `["value"]` or `.value` under a
    binary or unary operator, an augmented assignment, or round/sum/abs/min/max."""

    def touches_value(node: ast.AST) -> bool:
        for n in ast.walk(node):
            if (
                isinstance(n, ast.Subscript)
                and isinstance(n.slice, ast.Constant)
                and n.slice.value == "value"
            ):
                return True
            if isinstance(n, ast.Attribute) and n.attr == "value":
                return True
        return False

    lines = []
    for n in ast.walk(tree):
        if isinstance(n, ast.BinOp | ast.UnaryOp | ast.AugAssign) and touches_value(n):
            lines.append(n.lineno)
        if (
            isinstance(n, ast.Call)
            and isinstance(n.func, ast.Name)
            and n.func.id in {"round", "sum", "abs", "min", "max"}
            and touches_value(n)
        ):
            lines.append(n.lineno)
    return lines


def test_v10_the_documents_do_no_arithmetic_on_figures():
    faults = {}
    for path in DOCS.rglob("*.py"):
        lines = _arithmetic_on_figures(ast.parse(path.read_text(encoding="utf-8")))
        if lines:
            faults[path.name] = lines
    assert faults == {}


def test_v10_the_lint_finds_arithmetic_on_a_figure():
    planted = ast.parse('total = figure["value"] * 2\nshare = round(f.value, 2)\n')
    assert _arithmetic_on_figures(planted) == [1, 2]


# Review of module D1 (fresh reviewer, round 1): each finding has its test.


@pytest.mark.parametrize(
    "case",
    [
        "P1",
        "P2",
        "P3",
        "site-1-regular",
        "site-2-corner",
        "site-3-irregular",
        "site-4-narrow",
        "site-5-large",
    ],
)
def test_review_read_back_passes_on_every_case_and_every_figure_has_one_identity(case):
    # Finding 1: the banded sheets of the reference sites gave five figures one identity.
    _, report = _make(dict(_cases())[case])
    ids = [f["id"] for f in report.manifest["figures"]]
    assert len(ids) == len(set(ids))
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []


def test_b020_v8_each_rule_value_has_its_clause_and_what_it_is_for():
    """B0.20 V8: on an Uttar Pradesh site and on P1. The words are typed from § 3.2.2.1 and
    § 3.2.4.1; no drawing names a clause or a source."""
    built = dict(_cases())["site-1-regular"]
    data, report = _make(built)
    pdf = re.sub(r"\s+", " ", " ".join(_pages(report.pdf)))
    assert "band" not in pdf
    assert "first 150 m² of the plot" in pdf
    assert "3.2.2.1 (S1)" in pdf and "3.2.4.1 (S1)" in pdf
    assert "GO 1323/2025" in pdf
    for case in (data, _make(p1())[0]):
        rules = next(s for s in case["sections"] if s["number"] == 3)
        values = [
            e
            for e in [*rules["figures"], *rules["items"]]
            if not e["id"].startswith("rules.source.")
        ]
        assert values and all(e["clause"] for e in values), [e["id"] for e in values]
    book = load_workbook(io.BytesIO(report.xlsx))
    rows = {r[0]: r for r in book["Rules"].iter_rows(values_only=True)}
    assert list(book["Rules"].iter_rows(values_only=True))[0][5:7] == ("Clause", "For")
    assert rows["Setback from side A"][5] == "3.2.4.1 (S1)"
    # Every clause is on the rules' page: none is on a page with a drawing.
    for number in (1, 3):
        page = _pages(report.pdf)[number - 1]
        assert "3.2." not in page and "(S1)" not in page, number


def _rules(data):
    return next(s for s in data["sections"] if s["number"] == 3)


def test_review_c_a_rate_printed_against_the_wrong_part_of_the_plot_is_caught():
    # The first 150 m² has 2.00 and the next slice 1.80 (§ 3.2.2.1), swapped on the page.
    ids = [f"rules.value.far.base.band.{n}" for n in (1, 2)]

    def swap(data):
        one, two = (next(f for f in _rules(data)["figures"] if f["id"] == i) for i in ids)
        assert (one["text"], two["text"]) == ("2.00", "1.80")
        one["text"], two["text"] = two["text"], one["text"]

    project = dict(_cases())["site-1-regular"]
    _, right = _make(project)
    _, wrong = _make(project, swap)
    faults = documents.read_back(wrong.pdf, right.xlsx, right.manifest)
    assert [f.message.split()[1] for f in faults] == ids


def test_review_c_a_long_clause_keeps_to_its_column_and_its_heading_follows_the_page(monkeypatch):
    def lengthen(data):
        for f in _rules(data)["figures"]:
            if f.get("clause"):
                f["clause"] = "9" * 400

    asked = []
    measure = Layout.measure
    monkeypatch.setattr(Layout, "measure", lambda *a, **k: asked.append(1) or measure(*a, **k))
    _, report = _make(p1(), lengthen)
    # Breaking a word costs its length, not its cube (security note on pull request 211): the
    # first way measured some 2,400 times for each clause of 400 digits in lines of 29.
    assert len(asked) < 3000
    assert documents.read_back(report.pdf, report.xlsx, report.manifest) == []
    pages = [p for p in _pages(report.pdf) if "9" * 20 in p]
    assert len(pages) > 1
    assert all("Clause" in p for p in pages)
    assert "9" * 60 not in " ".join(pages)


def test_review_read_back_refuses_a_text_found_only_inside_another():
    # Finding 2: "200.00 m²" is the end of "1,200.00 m²" and must not count as printed.
    _, report = _make(p1())
    manifest = json.loads(json.dumps(report.manifest))
    plot = next(f for f in manifest["figures"] if f["id"] == "plot.area")
    assert plot["text"] == "1,200.00 m²"  # F2 is 30 m by 40 m: 30 × 40 = 1,200 m²
    plot["text"] = "200.00 m²"
    faults = documents.read_back(report.pdf, report.xlsx, manifest)
    assert [f.code for f in faults] == ["server.reports.readback_mismatch"]


def test_review_a_text_printed_once_cannot_stand_for_two_figures():
    # Finding 2: two figures with the same text need it printed twice on their page.
    _, report = _make(p1())
    manifest = json.loads(json.dumps(report.manifest))
    area = next(f for f in manifest["figures"] if f["id"] == "plot.area")
    twin = dict(area, id="plot.area.twin")
    manifest["figures"].append(twin)
    faults = documents.read_back(report.pdf, report.xlsx, manifest)
    # Neither claim can be told apart from the other, so both are reported.
    assert [f.message for f in faults] == [
        "Figure plot.area on page 1 does not match the model.",
        "Figure plot.area.twin on page 1 does not match the model.",
    ]


def test_review_text_in_the_spreadsheet_is_never_a_formula():
    # Finding 3: a block named "=1+2" is text, not a live formula.
    project = build(
        F2, F2_EDGES, sheet_named("TEST-A"), [block(0xA1, (15.0, 20.0), (10.0, 20.0), 4, "=1+2")]
    )
    _, report = _make(project)
    book = load_workbook(io.BytesIO(report.xlsx))
    cells = [c for ws in book for row in ws.iter_rows() for c in row if c.value == "=1+2"]
    assert cells and all(c.data_type == "s" for c in cells)


@pytest.mark.parametrize(
    ("key", "value"),
    [("text_pt", {}), ("pages", [["title", 9]]), ("drawing_titles", {}), ("page", {})],
)
def test_review_a_template_with_a_bad_value_is_refused_at_its_line(tmp_path, key, value):
    # Finding 4: a template that reads but cannot be laid out is refused when loaded, naming
    # the line of the bad key, and the good template stays in use.
    good = documents.Templates()
    first = good.use(TEMPLATE)
    settings = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    settings[key] = value
    text = json.dumps(settings, indent=2, ensure_ascii=False)
    line = next(i for i, ln in enumerate(text.splitlines(), 1) if ln.startswith(f'  "{key}"'))
    broken = tmp_path / "template.json"
    broken.write_text(text, encoding="utf-8")
    with pytest.raises(documents.DocumentError) as e:
        good.use(broken)
    assert e.value.code == "server.reports.template_invalid"
    assert e.value.message == (
        f"The report template {broken.parent.name}/{broken.name} has a fault at line {line}."
        " The last good version is used."
    )
    assert good.current() is first


def _embedded_fonts(pdf: bytes) -> set[str]:
    """The base names of the fonts embedded in a PDF, read by the PDF reader."""
    names = set()
    for page in PdfReader(io.BytesIO(pdf)).pages:
        for font in page["/Resources"]["/Font"].values():
            names.add(str(font.get_object()["/BaseFont"]))
    return names


def test_review_a_new_template_version_prints_with_its_own_fonts(tmp_path):
    # Finding 5: a new template version prints with its own fonts. D-159 item 5: read from the
    # fonts embedded in the PDF (the core's writer has no registry of names to look at).
    import shutil

    folder = tmp_path / "feasibility-1"
    shutil.copytree(TEMPLATE.parent, folder)
    settings = json.loads(TEMPLATE.read_text(encoding="utf-8"))
    settings["version"] = "never shipped"
    settings["fonts"]["regular"] = settings["fonts"]["bold"]
    (folder / "template.json").write_text(json.dumps(settings), encoding="utf-8")
    data, drawings = inputs(p1())
    old = documents.build(
        data, drawings, documents.load_template(TEMPLATE), author=AUTHOR, date=DATE
    )
    new = documents.build(
        data, drawings, documents.load_template(folder / "template.json"), author=AUTHOR, date=DATE
    )
    assert any("Geist-Regular" in n for n in _embedded_fonts(old.pdf))
    assert not any("Geist-Regular" in n for n in _embedded_fonts(new.pdf))


def test_review_the_spreadsheet_is_the_same_bytes_a_second_later():
    # Finding 7: the file carries no time of its own (R14).
    import time

    _, first = _make(p1())
    time.sleep(2.1)
    _, second = _make(p1())
    assert first.xlsx == second.xlsx


# Review of module D1, round 2.


def _edited(settings, change):
    change(settings)
    return settings


@pytest.mark.parametrize(
    "change",
    [
        lambda s: s.update(sheets={}),
        lambda s: s.update(sheets={"Rules/Values": [1]}),
        lambda s: s.update(page_label="Page {page} of {total}"),
        lambda s: s.update(author_line="By {author}"),
        lambda s: s.update(scale_line="1:{ratio}"),
        lambda s: s["labels"].update({"plot.edge.{n}.length": "Side {m}"}),
        lambda s: s["labels"].update({"plot.area": 5}),
        lambda s: s["fonts"].update(regular="template.json"),
    ],
    ids=[
        "no-sheet",
        "bad-sheet-title",
        "page-label",
        "author-line",
        "scale-line",
        "label-placeholder",
        "label-number",
        "font-not-a-font",
    ],
)
def test_review_2_a_template_that_would_fail_the_build_is_refused_when_loaded(tmp_path, change):
    # Finding A: each of these loaded and then failed in `build` with a bare error.
    import shutil

    folder = tmp_path / "feasibility-1"
    shutil.copytree(TEMPLATE.parent, folder)
    settings = _edited(json.loads(TEMPLATE.read_text(encoding="utf-8")), change)
    (folder / "template.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")
    good = documents.Templates()
    first = good.use(TEMPLATE)
    with pytest.raises(documents.DocumentError) as e:
        good.use(folder / "template.json")
    assert e.value.code == "server.reports.template_invalid"
    assert good.current() is first


def test_review_2_a_drawing_label_does_not_stand_for_a_missing_row():
    # Finding B: on P1's first page "30.00 m" is two rows (sides 1 and 3) and two plan labels.
    # A third figure claiming it must be refused: the labels are counted as their own prints.
    _, report = _make(p1())
    manifest = json.loads(json.dumps(report.manifest))
    side = next(f for f in manifest["figures"] if f["id"] == "plot.edge.1.length")
    assert side["text"] == "30.00 m" and side["page"] == 1  # F2's south side, 30 m
    manifest["figures"].append(dict(side, id="planted"))
    faults = documents.read_back(report.pdf, report.xlsx, manifest)
    assert faults and all(f.code == "server.reports.readback_mismatch" for f in faults)


@pytest.mark.parametrize(
    "url", ["file://server/share/x", "javascript:alert(1)", "\\\\server\\share", "https://"]
)
def test_security_review_a_source_address_becomes_a_link_only_for_a_web_address(url):
    # Automated security review of D1: a sheet's source address is data from the sheet (which
    # research or an upload may have filled), so it is a link only when it is http or https
    # with a host; otherwise its text is kept with no link.
    sheet = sheet_named("TEST-A")
    sheet["header"]["sources"][0]["url"] = url
    project = build(F2, F2_EDGES, sheet, [block(0xA1, (15.0, 20.0), (10.0, 20.0), 4, "A1")])
    _, report = _make(project)
    book = load_workbook(io.BytesIO(report.xlsx))
    cells = [c for ws in book for row in ws.iter_rows() for c in row if c.value == url]
    assert cells and all(c.hyperlink is None for c in cells)


def test_tryout_each_side_length_is_set_as_the_core_aligns_it(monkeypatch):
    # The try-out of 2026-12-21: on P1's plan the west side's "40.00 m" ran over the plot line.
    # The core now says how each label sits (`crates/drawing/tests/drawing.rs`); the PDF must
    # follow it. "40.00 m" is printed four times: the rows Side 2 and Side 4, right-aligned like
    # every value, and the east and west sides of the plan. So: the west side ending at its
    # place (right-aligned, 3 in all), the east side starting at its place (1), none centred.
    # D-159 item 5: each text's alignment read from the pages the server hands the core's
    # writer, in place of ReportLab's drawing calls.
    from api import core

    handed: list[dict] = []
    real = core.pdf_write

    def record(document, fonts):
        handed.append(document)
        return real(document, fonts)

    monkeypatch.setattr(core, "pdf_write", record)
    data, drawings = inputs(p1())
    documents.build(data, drawings, documents.load_template(TEMPLATE), author=AUTHOR, date=DATE)
    forty = [
        item.get("align", "start")
        for page in handed[-1]["pages"]
        for item in page["items"]
        if item["kind"] == "text" and item["text"] == "40.00 m"
    ]
    assert sorted(forty) == ["end"] * 3 + ["start"], forty
