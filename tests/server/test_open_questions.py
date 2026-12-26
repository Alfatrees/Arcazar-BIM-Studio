"""B0.27 T4 (`server.library`, R12 to R15; V7): the open questions of the bye-law, a person's
answers to them, and an order in English beside its original. The order here is invented: the
wording of a real one stays outside the repository (D-111)."""

import hashlib
import json
from pathlib import Path

import pytest
from api import questions
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
SHEETS = ROOT / "packs" / "rule-sheets" / "up"
LISTED = json.loads((ROOT / "packs/rule-sheets/questions/up.json").read_text("utf-8"))
MULTI = "IN-UP-DA-2025-residential-plotted-multi-unit"


def answer(question="small-multi-unit-height", **more):
    args = {
        "question": question,
        "reading": "seventeen-and-half",
        "answer": "17.5 m is allowed.",
        "source": "Letter of the authority, page 2",
        "name": "A. Architect",
        "date": "2026-12-26",
        "figures": [{"sheet": MULTI, "key": "height.max", "plot_area": [None, 300], "value": 17.5}],
        **more,
    }
    return {"command": {"name": "rules.answer", "version": 1, "args": args}}


def kept(caller, project):
    entries = caller.ok("GET", f"/projects/{project}/history")["entries"]
    return [e["command"]["args"] for e in entries if e["command"]["name"] == "rules.answer"]


def test_the_ten_questions_are_listed_with_their_readings(person):
    seen = person("questions-a").ok("GET", "/bye-law-questions")
    assert [q["number"] for q in seen["questions"]] == list(range(1, 11))
    assert seen["questions"] == LISTED["questions"]
    asked = {q["order"] for q in seen["questions"] if q.get("order")}
    assert asked <= {o["id"] for o in seen["orders"]}


def test_every_figure_of_a_reading_is_a_place_in_a_shipped_sheet():
    conditions = ("plot_area", "road_width", "height", "area_class")
    sheets = {}
    for path in SHEETS.glob("*.json"):
        sheet = json.loads(path.read_text("utf-8"))
        sheets[sheet["header"]["id"]] = {v["key"]: v for v in sheet["values"]}
    figures = [
        f
        for q in LISTED["questions"]
        for part in q["parts"]
        for reading in part["readings"]
        for f in reading["figures"]
    ]
    assert len(figures) == 56
    for f in figures:
        value = sheets[f["sheet"]][f["key"]]
        if "method" in f:
            assert value["method"] == "telescopic", f
        elif value.get("rows"):
            named = [f.get(k) for k in conditions]
            rows = [r for r in value["rows"] if [r.get(k) for k in conditions] == named]
            assert len(rows) == 1, f
        else:
            assert not any(k in f for k in conditions), f


def test_the_reading_a_sheet_stands_on_has_the_figures_of_the_sheet():
    conditions = ("plot_area", "road_width", "height", "area_class")
    sheets = {}
    for path in SHEETS.glob("*.json"):
        sheet = json.loads(path.read_text("utf-8"))
        sheets[sheet["header"]["id"]] = {v["key"]: v for v in sheet["values"]}
    readings = [r for q in LISTED["questions"] for p in q["parts"] for r in p["readings"]]
    seen = 0
    for f in (f for r in readings if r.get("sheet_stands_on_it") for f in r["figures"]):
        if "method" in f:
            continue
        value = sheets[f["sheet"]][f["key"]]
        named = [f.get(k) for k in conditions]
        [row] = [r for r in value.get("rows") or [value] if [r.get(k) for k in conditions] == named]
        assert row["value"] == f["value"], f
        seen += 1
    assert seen > 8


def test_an_answer_is_kept_and_every_earlier_one_stays(person):
    a = person("questions-a")
    project = create_project(a, "Answers")
    a.ok("POST", f"/projects/{project}/commands", json=answer())
    a.ok("POST", f"/projects/{project}/commands", json=answer(answer="Only 15 m.", figures=[]))
    assert [k["answer"] for k in kept(a, project)] == ["17.5 m is allowed.", "Only 15 m."]


def test_an_answer_without_a_source_is_refused_and_nothing_is_kept(person):
    a = person("questions-a")
    project = create_project(a, "No source")
    for source in ("", "   "):
        refused = a("POST", f"/projects/{project}/commands", json=answer(source=source))
        assert refused.status_code in (400, 409, 422), refused.text
        assert "source" in refused.json()["error"]["message"]
    assert kept(a, project) == []


def test_another_account_reads_and_writes_no_answer(person):
    a, b = person("questions-a"), person("questions-b")
    project = create_project(a, "Mine")
    a.ok("POST", f"/projects/{project}/commands", json=answer())
    assert b("POST", f"/projects/{project}/commands", json=answer()).status_code == 404
    assert b("GET", f"/projects/{project}/history").status_code == 404
    other = create_project(a, "Another of mine")
    assert kept(a, other) == []


# The order ---


@pytest.fixture
def order(tmp_path, monkeypatch):
    """An invented order: its English text, two pages of the original, and its fingerprints."""
    pages = {"page-1.png": b"\x89PNG one", "page-2.png": b"\x89PNG two"}
    text = {
        "opening": "To all.",
        "items": [
            {
                "number": 1,
                "clause": "9.9.9",
                "pages": [1],
                "question": "May a kennel have a tower?",
                "answer": "It may.",
            }
        ],
        "closing": "Yours.",
        "translated_by": "Claude",
        "checked_by": None,
        "translated_on": "2026-12-26",
    }
    folder = tmp_path / "orders" / "kennels"
    folder.mkdir(parents=True)
    raw = json.dumps(text).encode()
    (folder / "order.json").write_bytes(raw)
    for name, data in pages.items():
        (folder / name).write_bytes(data)
    listed = {
        "orders": [
            {
                "id": "kennels",
                "order": "I/1/2026",
                "date": "2026-06-18",
                "title": "On kennels",
                "language": "Hindi",
                "url": "",
                "sha256": hashlib.sha256(raw).hexdigest(),
                "pages": [hashlib.sha256(d).hexdigest() for d in pages.values()],
            }
        ]
    }
    (tmp_path / "orders.json").write_text(json.dumps(listed), encoding="utf-8")
    monkeypatch.setattr(questions, "LISTED_ORDERS", tmp_path / "orders.json")
    monkeypatch.setattr(questions, "ORDERS", tmp_path / "orders")
    return folder


def test_an_order_is_given_in_english_beside_its_pages_and_says_who_translated(person, order):
    a = person("questions-a")
    seen = a.ok("GET", "/bye-law-orders/kennels")
    assert (seen["order"], seen["page_count"], seen["held"]) == ("I/1/2026", 2, True)
    assert seen["text"]["items"][0]["answer"] == "It may."
    assert (seen["text"]["translated_by"], seen["text"]["checked_by"]) == ("Claude", None)
    page = a("GET", "/bye-law-orders/kennels/pages/2")
    assert (page.status_code, page.content) == (200, b"\x89PNG two")
    assert page.headers["content-type"] == "image/png"
    assert page.headers["x-content-type-options"] == "nosniff"


def test_a_file_that_is_not_the_one_listed_is_never_shown(person, order):
    a = person("questions-a")
    (order / "page-1.png").write_bytes(b"\x89PNG changed")
    assert a("GET", "/bye-law-orders/kennels/pages/1").status_code == 404
    (order / "order.json").write_text('{"items": []}', encoding="utf-8")
    seen = a.ok("GET", "/bye-law-orders/kennels")
    assert (seen["held"], seen["text"]) == (False, None)


def test_a_server_without_the_order_says_so(person, order):
    a = person("questions-a")
    for path in order.iterdir():
        path.unlink()
    seen = a.ok("GET", "/bye-law-orders/kennels")
    assert (seen["held"], seen["text"], seen["title"]) == (False, None, "On kennels")
    assert a("GET", "/bye-law-orders/kennels/pages/1").status_code == 404


def test_an_order_or_a_page_that_is_not_listed_is_not_found(person, order):
    a = person("questions-a")
    (order.parent / "secret.json").write_text("{}", encoding="utf-8")
    for path in ("nothing", "..%2Fsecret", "kennels/pages/0", "kennels/pages/3"):
        assert a("GET", f"/bye-law-orders/{path}").status_code == 404, path
    assert a("GET", "/bye-law-orders/kennels/pages/one").status_code in (404, 422)
