"""The test cases of B0.8 § 8, built through the core: each case's report data and its two
drawings, as the report job will ask for them. P1 is plot F2 with sheet TEST-A and block A1;
P2 the same with TEST-C; P3 plot F5 with three blocks; P5 to P9 the five reference sites of
`tests/reference-sites/` with the Uttar Pradesh plotted single-unit sheet.
"""

import json
import re
from pathlib import Path
from typing import Any

import core_py

ROOT = Path(__file__).resolve().parents[2]
PROJECT = "0193d000000070008000000000000001"
OPTION = "0193d000000070008000000000000002"
AUTHOR = {"person": "0193d000000070008000000000000003"}
FRAME = [170.0, 105.0]
TEMPLATE = ROOT / "packs/report-templates/feasibility-1/template.json"

F2 = [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]]
F2_EDGES = [
    {"role": "front", "road_width": 12.0},
    {"role": "side", "road_width": None},
    {"role": "rear", "road_width": None},
    {"role": "side", "road_width": None},
]
F5 = [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [36.0, 18.0, 0.0], [15.0, 32.0, 0.0], [0.0, 24.0, 0.0]]
F5_EDGES = [
    {"role": "front", "road_width": 12.0},
    {"role": "side", "road_width": None},
    {"role": "rear", "road_width": None},
    {"role": "rear", "road_width": None},
    {"role": "side", "road_width": None},
]


def test_sheet(name: str) -> dict[str, Any]:
    sheet: dict[str, Any] = json.loads(
        (ROOT / f"tests/rules/sheets/{name}.json").read_text(encoding="utf-8")
    )
    return sheet


def up_sheet(use_type: str) -> dict[str, Any]:
    path = ROOT / f"packs/rule-sheets/up/da-{use_type}.json"
    sheet: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return sheet


def block(
    n: int, centre: tuple[float, float], size: tuple[float, float], floors: int, name: str = ""
) -> dict[str, Any]:
    return {
        "name": "block.add",
        "version": 2,
        "args": {
            "id": f"0193d0000000700080000000000000{n:02x}",
            "parent": "site",
            "name": name or f"A{n}",
            "footprint": {
                "box": {"centre": list(centre), "width": size[0], "depth": size[1], "rotation": 0.0}
            },
            "floors": floors,
            "floor_height": 3.0,
            "base_level": 0.0,
        },
    }


def build(
    outline: list[list[float]],
    edges: list[dict[str, Any]],
    sheet: dict[str, Any],
    blocks: list[dict[str, Any]],
    authority: str | None = None,
) -> Any:
    project = core_py.Project.open(json.dumps({"project": PROJECT, "option": OPTION}))
    commands = [
        {"name": "site.set_plot", "version": 1, "args": {"outline": outline, "edges": edges}},
        {"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": authority}},
        *blocks,
    ]
    for time, command in enumerate(commands, start=1):
        answer = json.loads(
            project.apply(json.dumps({"command": command, "author": AUTHOR, "time": time}))
        )
        assert "ok" in answer, (command["name"], answer)
    return project


def ask(project: Any, name: str, args: dict[str, Any]) -> dict[str, Any]:
    answer = json.loads(project.query(json.dumps({"name": name, "args": args})))
    assert "ok" in answer, (name, answer)
    result: dict[str, Any] = answer["ok"]
    return result


def inputs(project: Any) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    """The report data and the two drawings, as the job asks for them."""
    from api import documents

    data = ask(project, "report_data", {"option": OPTION})
    # The labels measured in the report's font, as the job measures them (revision 2).
    labels = documents.label_measures(data, documents.load_template(TEMPLATE))
    drawings = {
        view: ask(project, "drawing", {"view": view, "frame_mm": FRAME, "labels": labels})
        for view in ("plan", "axonometric")
    }
    return data, drawings


def p1(sheet: str = "TEST-A") -> Any:
    return build(
        F2, F2_EDGES, test_sheet(sheet), [block(0xA1, (15.0, 20.0), (10.0, 20.0), 4, "A1")]
    )


def p3() -> Any:
    blocks = [
        block(1, (8.0, 10.0), (6.0, 6.0), 3),
        block(2, (22.0, 10.0), (6.0, 4.0), 2),
        block(3, (12.0, 19.0), (6.0, 6.0), 3),
    ]
    return build(F5, F5_EDGES, test_sheet("TEST-A"), blocks)


def reference_sites() -> list[tuple[str, Any]]:
    """P5 to P9: each reference site with its sheet and one block of 10 m × 8 m, 2 floors, at
    the middle of the plot's bounding box."""
    out = []
    for path in sorted((ROOT / "tests/reference-sites").glob("site-*.md")):
        text = path.read_text(encoding="utf-8")
        found = re.search(r"```json\n(.*?)\n```", text, re.S)
        assert found, path
        data = json.loads(found.group(1))
        site = data["site"]
        outline = [[float(v[0]), float(v[1]), float(v[2])] for v in site["outline"]]
        edges = [{"role": e["role"], "road_width": e.get("road_width")} for e in site["edges"]]
        xs = [v[0] for v in outline]
        ys = [v[1] for v in outline]
        middle = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
        sheet = up_sheet(data["sheet"])
        project = build(
            outline, edges, sheet, [block(0xB1, middle, (10.0, 8.0), 2, "B1")], "Test authority"
        )
        out.append((path.stem, project))
    return out


def figures(data: dict[str, Any]) -> list[dict[str, Any]]:
    return [f for s in data["sections"] for f in s["figures"]]
