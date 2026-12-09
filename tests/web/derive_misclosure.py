"""Expected values for B0.5 check V5 (table 8.2), derived independently of the core.

The rectangle F2 (30 m by 40 m, from B0.2) is typed as a traverse from (0, 0): 30 m due
east, 40 m due north, 30 m due west, then 39.90 m due south instead of 40.00 m. The legs
run along the axes, so each leg is added as a whole-metre step along x or y: no
trigonometry, and nothing here calls the Rust core.

- Misclosure: the last leg ends at (0, 0.1), so the misclosure vector, from the start to
  that end point, is (0, 0.1) and its length 0.1 m.
- Straight edge: the outline is the five points reached, (0,0) (30,0) (30,40) (0,40)
  (0,0.1); the added edge from (0, 0.1) back to (0, 0) lies along the last side.
- Compass (Bowditch) rule: each point reached after a travelled length L of the total
  length T = 139.9 m moves by −(misclosure) × L / T. The last point moves by the whole
  misclosure, onto the start, and is dropped. The outline is the corrected first four.

Run `uv run python tests/web/derive_misclosure.py` to rewrite `tests/core/misclosure.json`.
The Rust test `crates/geom2d/tests/survey.rs` reads that file;
`tests/web/test_derive_misclosure.py` checks it is what this script derives today.
"""

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "core" / "misclosure.json"

# (step east, step north) of each unit leg direction, and the typed length.
LEGS = [((1.0, 0.0), 30.0), ((0.0, 1.0), 40.0), ((-1.0, 0.0), 30.0), ((0.0, -1.0), 39.9)]


def derive() -> dict[str, object]:
    points = [(0.0, 0.0)]
    travelled = [0.0]
    for (ux, uy), length in LEGS:
        x, y = points[-1]
        points.append((x + ux * length, y + uy * length))
        travelled.append(travelled[-1] + length)
    dx = points[-1][0] - points[0][0]
    dy = points[-1][1] - points[0][1]
    misclosure = (dx * dx + dy * dy) ** 0.5
    total = travelled[-1]
    compass = [
        (x - dx * run / total, y - dy * run / total)
        for (x, y), run in zip(points, travelled, strict=True)
    ]
    return {
        "source": "Written by tests/web/derive_misclosure.py (B0.5 table 8.2). Do not edit by hand.",
        "legs": [{"direction": list(u), "length": length} for u, length in LEGS],
        "points": [list(p) for p in points],
        "misclosure_vector": [dx, dy],
        "misclosure": misclosure,
        "straight_edge": [list(p) for p in points],
        "compass": [list(p) for p in compass[:-1]],
    }


def render(data: dict[str, object]) -> str:
    return json.dumps(data, indent=1) + "\n"


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(render(derive()), encoding="utf-8", newline="\n")
    print(f"wrote {OUT.name}")


if __name__ == "__main__":
    main()
