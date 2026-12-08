"""Writes tests/model/measures.json: the measure cases of B0.3 (specification 8.2), each as
the commands that build it and the values expected, derived here from formulas.

M1 to M6 are the specification's table. M4 uses the owner's answer 3 (D-030): built-up area
and floor area ratio count the whole block. M7 and M8 add the counting rules of section 5
and the owner's answer 4 (D-030). Nothing here calls the model it tests.

Run: uv run python tests/model/derive_measures.py
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
OUT = HERE / "measures.json"
PLOT_AREA = 30.0 * 40.0  # plot F2 of B0.2
PLOT_PERIMETER = 2 * (30.0 + 40.0)


def ident(n: int) -> str:
    return f"0193b000000070008000{n:012x}"


def cmd(command_name: str, /, **args: Any) -> dict[str, Any]:
    return {"op": "apply", "command": {"name": command_name, "version": 1, "args": args}}


PLOT = cmd(
    "site.set_plot",
    outline=[[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
    edges=[{"role": r, "road_width": None} for r in ("front", "side", "rear", "side")],
)


def block(
    n: int,
    cx: float,
    cy: float,
    w: float,
    d: float,
    rot: float,
    floors: int,
    fh: float,
    parent: str = "site",
    base: float = 0.0,
) -> dict[str, Any]:
    return cmd(
        "block.add",
        id=ident(n),
        parent=parent,
        name=f"Block {n}",
        footprint={"box": {"centre": [cx, cy], "width": w, "depth": d, "rotation": rot}},
        floors=floors,
        floor_height=fh,
        base_level=base,
    )


def site(built: float, union_inside: float, height: float) -> dict[str, Any]:
    return {
        "plot_area": PLOT_AREA,
        "plot_perimeter": PLOT_PERIMETER,
        "built_up_area": built,
        "ground_coverage": union_inside / PLOT_AREA,
        "far_achieved": built / PLOT_AREA,
        "greatest_height": height,
    }


def cases() -> list[dict[str, Any]]:
    m1_block = block(1, 10.0, 15.0, 10.0, 20.0, 0.0, 4, 3.0)  # x 5..15, y 5..25
    m1_values = {"footprint_area": 10.0 * 20.0, "built_up_area": 10.0 * 20.0 * 4, "height": 4 * 3.0}
    out = [
        {
            "id": "M1",
            "model": "One block, box 10 x 20 m, 4 floors, floor height 3 m",
            "derivation": "footprint 10 x 20 = 200; built-up 200 x 4 = 800; height 4 x 3 = 12; coverage 200 / 1200; FAR 800 / 1200",
            "steps": [PLOT, m1_block],
            "site": site(800.0, 200.0, 12.0),
            "objects": {ident(1): m1_values},
        },
        {
            "id": "M2",
            "model": "M1 plus a block 10 x 10 m, 2 floors, floor height 3.5 m, apart from the first",
            "derivation": "built-up 800 + 100 x 2 = 1000; coverage (200 + 100) / 1200 = 0.25; FAR 1000 / 1200; greatest height max(12, 2 x 3.5) = 12",
            "steps": [PLOT, m1_block, block(2, 24.0, 34.0, 10.0, 10.0, 0.0, 2, 3.5)],
            "site": site(1000.0, 300.0, 12.0),
            "objects": {
                ident(1): m1_values,
                ident(2): {"footprint_area": 100.0, "built_up_area": 200.0, "height": 7.0},
            },
        },
        {
            "id": "M3",
            "model": "M1 plus a block 10 x 20 m, 1 floor, overlapping the first over 5 x 20 m",
            "derivation": "second block x 10..20 overlaps x 10..15: union 200 + 200 - 100 = 300; coverage 300 / 1200 = 0.25; built-up 800 + 200 = 1000",
            "steps": [PLOT, m1_block, block(2, 15.0, 15.0, 10.0, 20.0, 0.0, 1, 3.0)],
            "site": site(1000.0, 300.0, 12.0),
            "objects": {ident(2): {"footprint_area": 200.0, "built_up_area": 200.0, "height": 3.0}},
        },
        {
            "id": "M4",
            "model": "A block 10 x 20 m, 1 floor, extending 5 x 20 m beyond the plot",
            "derivation": "x 25..35 on a plot x 0..30: inside 5 x 20 = 100; coverage 100 / 1200; built-up counts the whole block, 200 (owner, D-030); FAR 200 / 1200",
            "steps": [PLOT, block(1, 30.0, 15.0, 10.0, 20.0, 0.0, 1, 3.0)],
            "site": site(200.0, 100.0, 3.0),
            "objects": {ident(1): {"footprint_area": 200.0, "built_up_area": 200.0, "height": 3.0}},
        },
        {
            "id": "M5",
            "model": "A bubble of area 50 m2",
            "derivation": "radius = sqrt(50 / pi); bubbles never count in site totals",
            "steps": [
                PLOT,
                cmd(
                    "sketch.add",
                    id=ident(1),
                    parent="site",
                    label="Bubble",
                    target_area=None,
                    shape={"bubble": {"centre": [15.0, 20.0], "area": 50.0}},
                ),
            ],
            "site": site(0.0, 0.0, 0.0),
            "objects": {ident(1): {"area": 50.0, "radius": math.sqrt(50.0 / math.pi)}},
        },
        {
            "id": "M6",
            "model": "A box rotated 30 degrees, 10 x 20 m, 1 floor",
            "derivation": "rotation does not change area: 10 x 20 = 200; the box spans x 5.67..24.33, y 8.84..31.16, inside the plot; coverage 200 / 1200",
            "steps": [PLOT, block(1, 15.0, 20.0, 10.0, 20.0, math.pi / 6, 1, 3.0)],
            "site": site(200.0, 200.0, 3.0),
            "objects": {ident(1): {"footprint_area": 200.0, "built_up_area": 200.0, "height": 3.0}},
        },
        {
            "id": "M7",
            "model": "A sketch box 10 x 10 m with 3 floors of 3 m, a sketch box without floors, and a bubble",
            "derivation": "only the box with floors counts (section 5): built-up 100 x 3 = 300; coverage 100 / 1200; height 3 x 3 = 9",
            "steps": [
                PLOT,
                cmd(
                    "sketch.add",
                    id=ident(1),
                    parent="site",
                    label="Counted",
                    target_area=None,
                    shape={
                        "box": {
                            "centre": [10.0, 10.0],
                            "width": 10.0,
                            "depth": 10.0,
                            "rotation": 0.0,
                            "floors": 3,
                            "floor_height": 3.0,
                        }
                    },
                ),
                cmd(
                    "sketch.add",
                    id=ident(2),
                    parent="site",
                    label="No floors",
                    target_area=None,
                    shape={
                        "box": {
                            "centre": [22.0, 30.0],
                            "width": 6.0,
                            "depth": 6.0,
                            "rotation": 0.0,
                            "floors": None,
                            "floor_height": None,
                        }
                    },
                ),
                cmd(
                    "sketch.add",
                    id=ident(3),
                    parent="site",
                    label="Bubble",
                    target_area=None,
                    shape={"bubble": {"centre": [20.0, 10.0], "area": 30.0}},
                ),
            ],
            "site": site(300.0, 100.0, 9.0),
            "objects": {ident(1): {"area": 100.0}, ident(2): {"area": 36.0}},
        },
        {
            "id": "M8",
            "model": "A zone with two blocks, base levels 1.5 m and 0 m",
            "derivation": "zone total is the built-up area of its blocks (owner, D-030): 6 x 8 x 2 + 5 x 5 x 3 = 96 + 75 = 171; height is floors x floor height without the base level: 2 x 4 = 8 and 3 x 3 = 9, greatest 9",
            "steps": [
                PLOT,
                cmd("zone.add", id=ident(9), parent="site", name="Zone", use="residential"),
                block(1, 6.0, 6.0, 6.0, 8.0, 0.0, 2, 4.0, parent=ident(9), base=1.5),
                block(2, 20.0, 20.0, 5.0, 5.0, 0.0, 3, 3.0, parent=ident(9)),
            ],
            "site": site(171.0, 48.0 + 25.0, 9.0),
            "objects": {ident(9): {"area_total": 171.0}, ident(1): {"height": 8.0}},
        },
    ]
    return out


def render() -> str:
    doc = {
        "source": "tests/model/derive_measures.py, from specification B0.3 table 8.2 and owner answers 3 and 4 (D-030)",
        "tolerance": 1e-6,
        "cases": cases(),
    }
    return json.dumps(doc, indent=1) + "\n"


def main() -> int:
    OUT.write_text(render(), encoding="utf-8", newline="\n")
    print(f"wrote {OUT.relative_to(HERE.parent.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
