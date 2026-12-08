#!/usr/bin/env python3
"""Derive every expected value of the B0.2 fixture set from a formula.

    derive_expected.py           write tests/geometry/fixtures.json
    derive_expected.py --check   exit 1 if the file differs from what this script derives

Uses plain arithmetic and the `math` module only. No geometry library is used, so the
values are independent of the code under test. Each value carries the formula it comes
from, as in section 8 of `docs/specs/B0/B0.2-geometry-layer.md`.
"""

import json
import math
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
FIXTURES = HERE / "fixtures.json"
PI = math.pi

Point = tuple[float, float]


def square(x0: float, y0: float, x1: float, y1: float, clockwise: bool = False) -> list[list[Any]]:
    """An axis-aligned rectangle as an outline, counter-clockwise unless asked otherwise."""
    pts = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]
    return [pts[0], *reversed(pts[1:])] if clockwise else pts


def region(outer: list[list[Any]], *holes: list[list[Any]]) -> dict[str, Any]:
    return {"outer": outer, "holes": list(holes)}


def poly(points: list[Point]) -> list[list[Any]]:
    return [[x, y, 0] for x, y in points]


F5_POINTS: list[Point] = [(0, 0), (30, 0), (36, 18), (15, 32), (0, 24)]

SHAPES: dict[str, list[dict[str, Any]]] = {
    "F1": [region(square(0, 0, 10, 10))],
    "F2": [region(square(0, 0, 30, 40))],
    "F3": [region(poly([(0, 0), (10, 0), (10, 5), (5, 5), (5, 10), (0, 10)]))],
    "F4": [region(square(0, 0, 10, 10), square(4, 4, 6, 6, clockwise=True))],
    "F5": [region(poly(F5_POINTS))],
    # Two half circles. Bulge 1 is a counter-clockwise half circle.
    "F6": [region([[5, 0, 1], [-5, 0, 1]])],
    # The edge from (20,0) to (20,10) is a half circle about (20,5), bulging to x = 25.
    "F7": [region([[0, 0, 0], [20, 0, 1], [20, 10, 0], [0, 10, 0]])],
    "F8": [
        region(
            poly(
                [
                    (0, 0),
                    (10, 0),
                    (10, 4),
                    (20, 4),
                    (20, 0),
                    (30, 0),
                    (30, 10),
                    (20, 10),
                    (20, 6),
                    (10, 6),
                    (10, 10),
                    (0, 10),
                ]
            )
        )
    ],
    "A": [region(square(0, 0, 10, 10))],
    "B": [region(square(5, 0, 15, 10))],
    "C": [region(square(20, 20, 30, 30))],
    "D": [region(square(2, 2, 4, 4))],
    "SQ3": [region(square(-3, -3, 3, 3))],
    "SQ4": [region(square(-4, -4, 4, 4))],
    "SQ46": [region(square(4, 4, 6, 6))],
    "SQ13": [region(square(1, 1, 3, 3))],
}


def shoelace(points: list[Point]) -> float:
    n = len(points)
    return (
        sum(
            points[i][0] * points[(i + 1) % n][1] - points[(i + 1) % n][0] * points[i][1]
            for i in range(n)
        )
        / 2
    )


def poly_centroid(points: list[Point]) -> Point:
    n, a, cx, cy = len(points), 0.0, 0.0, 0.0
    for i in range(n):
        (x0, y0), (x1, y1) = points[i], points[(i + 1) % n]
        c = x0 * y1 - x1 * y0
        a, cx, cy = a + c, cx + (x0 + x1) * c, cy + (y0 + y1) * c
    a /= 2
    return cx / (6 * a), cy / (6 * a)


def sides(points: list[Point]) -> list[float]:
    n = len(points)
    return [math.dist(points[i], points[(i + 1) % n]) for i in range(n)]


def interior_angles(points: list[Point]) -> list[float]:
    """Interior angle at each vertex of a convex counter-clockwise polygon, in degrees."""
    n, out = len(points), []
    for i in range(n):
        p, q, r = points[i - 1], points[i], points[(i + 1) % n]
        a = math.atan2(p[1] - q[1], p[0] - q[0]) - math.atan2(r[1] - q[1], r[0] - q[0])
        out.append(math.degrees(a % (2 * math.pi)))
    return out


def moved_edges(points: list[Point], distances: list[float]) -> list[Point]:
    """Each edge moved inward along its normal, neighbours intersected (convex plot)."""
    n = len(points)
    lines = []
    for i in range(n):
        (x0, y0), (x1, y1) = points[i], points[(i + 1) % n]
        length = math.dist(points[i], points[(i + 1) % n])
        nx, ny = -(y1 - y0) / length, (x1 - x0) / length  # inward normal, counter-clockwise
        # The moved line: nx x + ny y = c
        lines.append((nx, ny, nx * x0 + ny * y0 + distances[i]))
    out = []
    for i in range(n):
        a1, b1, c1 = lines[i - 1]
        a2, b2, c2 = lines[i]
        det = a1 * b2 - a2 * b1
        out.append(((c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det))
    return out


def lowest_first(points: list[Point]) -> list[Point]:
    """Start at the lowest vertex, then the leftmost, with y compared to 1e-6 m."""
    low = min(y for _, y in points)
    start = min(
        (i for i in range(len(points)) if points[i][1] - low <= 1e-6), key=lambda i: points[i][0]
    )
    return points[start:] + points[:start]


def derive() -> dict[str, Any]:
    f5_angles = interior_angles(F5_POINTS)
    f5_sides = sides(F5_POINTS)
    f5_perimeter = sum(f5_sides)
    cot_sum = sum(1 / math.tan(math.radians(a) / 2) for a in f5_angles)
    e3 = lowest_first(moved_edges(F5_POINTS, [6, 3, 3, 3, 3]))
    e4 = lowest_first(moved_edges(F5_POINTS, [9, 3, 3, 3, 3]))
    half_disc = 12.5 * PI
    f7_cx = (200 * 10 + half_disc * (20 + 20 / (3 * PI))) / (200 + half_disc)
    c4 = poly_centroid(F5_POINTS)

    def corners(x0: float, y0: float, x1: float, y1: float, r: float) -> list[dict[str, Any]]:
        return [
            {"centre": [x, y], "radius": r} for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))
        ]

    return {
        "source": (
            "Section 8 of docs/specs/B0/B0.2-geometry-layer.md. Written by "
            "tests/geometry/derive_expected.py from formulas only. Do not edit by hand."
        ),
        "tolerance": {"length": 1e-6, "area": 1e-6, "flattened_area": 1e-3},
        "shapes": SHAPES,
        "measures": [
            {"id": "F1", "area": 100.0, "perimeter": 40.0, "formula": "side squared"},
            {"id": "F2", "area": 1200.0, "perimeter": 140.0, "formula": "width times depth"},
            {"id": "F3", "area": 75.0, "perimeter": 40.0, "formula": "square less a 5 m square"},
            {"id": "F4", "area": 96.0, "perimeter": 48.0, "formula": "100 less 4"},
            {
                "id": "F5",
                "area": shoelace(F5_POINTS),
                "perimeter": f5_perimeter,
                "formula": "shoelace formula, sum of sides",
            },
            {"id": "F6", "area": PI * 25, "perimeter": 2 * PI * 5, "formula": "pi r^2, 2 pi r"},
            {
                "id": "F7",
                "area": 200 + PI * 25 / 2,
                "perimeter": 20 + 10 + 20 + PI * 5,
                "formula": "200 + pi 25 / 2; 20 + 10 + 20 + pi 5",
            },
            {
                "id": "F8",
                "area": 220.0,
                "perimeter": 96.0,
                "formula": "100 + 20 + 100; 38 + 38 + 20",
            },
        ],
        "f5_sides": f5_sides,
        "f5_angles_from_vertex_1": f5_angles[1:] + f5_angles[:1],
        "centroids": [
            {"id": "C1", "shape": "F1", "point": [5.0, 5.0], "formula": "symmetry"},
            {"id": "C2", "shape": "F3", "point": [25 / 6, 25 / 6], "formula": "(500 - 187.5) / 75"},
            {"id": "C3", "shape": "F4", "point": [5.0, 5.0], "formula": "symmetry"},
            {"id": "C4", "shape": "F5", "point": list(c4), "formula": "shoelace centroid"},
            {
                "id": "C5",
                "shape": "F7",
                "point": [f7_cx, 5.0],
                "formula": "rectangle at x = 10, half disc at x = 20 + 20 / (3 pi)",
            },
        ],
        "bounds": [
            {"id": "K1", "shape": "F5", "min": [0.0, 0.0], "max": [36.0, 32.0]},
            {"id": "K2", "shape": "F6", "min": [-5.0, -5.0], "max": [5.0, 5.0]},
            {"id": "K3", "shape": "F7", "min": [0.0, 0.0], "max": [25.0, 10.0]},
        ],
        "contains_point": [
            {"id": "P1", "shape": "F4", "point": [1, 1], "expected": "inside"},
            {"id": "P2", "shape": "F4", "point": [5, 5], "expected": "outside"},
            {"id": "P3", "shape": "F4", "point": [10, 5], "expected": "boundary"},
            {"id": "P4", "shape": "F4", "point": [4, 5], "expected": "boundary"},
            {"id": "P5", "shape": "F6", "point": [3, 4], "expected": "boundary"},
            {"id": "P6", "shape": "F6", "point": [4, 4], "expected": "outside"},
            {"id": "P7", "shape": "F7", "point": [24, 5], "expected": "inside"},
            {"id": "P8", "shape": "F7", "point": [24.9, 9], "expected": "outside"},
        ],
        "contains_shape": [
            {"id": "S1", "outer": "F1", "inner": "D", "expected": True},
            {"id": "S2", "outer": "F1", "inner": "B", "expected": False},
            {"id": "S3", "outer": "F1", "inner": "F1", "expected": True},
            {"id": "S4", "outer": "F6", "inner": "SQ3", "expected": True},
            {"id": "S5", "outer": "F6", "inner": "SQ4", "expected": False},
            {"id": "S6", "outer": "F4", "inner": "SQ46", "expected": False},
            {"id": "S7", "outer": "F4", "inner": "SQ13", "expected": True},
        ],
        "distance": [
            {"id": "G1", "shape": "F1", "point": [5, 5], "expected": 5.0},
            {"id": "G2", "shape": "F1", "point": [12, 5], "expected": 2.0},
            {"id": "G3", "shape": "F1", "point": [13, 14], "expected": math.sqrt(9 + 16)},
            {"id": "G4", "shape": "F4", "point": [5, 5], "expected": 1.0},
            {"id": "G5", "shape": "F6", "point": [0, 0], "expected": 5.0},
            {"id": "G6", "shape": "F6", "point": [8, 6], "expected": 10.0 - 5.0},
            {"id": "G7", "shape": "F7", "point": [30, 5], "expected": 30.0 - 25.0},
        ],
        "offsets": [
            {
                "id": "O1",
                "shape": "F1",
                "distance": -1,
                "join": "mitre",
                "area": 64.0,
                "regions": 1,
            },
            {
                "id": "O2",
                "shape": "F1",
                "distance": 1,
                "join": "mitre",
                "area": 144.0,
                "regions": 1,
            },
            {
                "id": "O3",
                "shape": "F1",
                "distance": 1,
                "join": "round",
                "area": 100 + 40 * 1 + PI,
                "regions": 1,
                "arcs": corners(0, 0, 10, 10, 1.0),
            },
            {
                "id": "O4",
                "shape": "F3",
                "distance": -1,
                "join": "mitre",
                "area": 8 * 3 + 3 * 5.0,
                "regions": 1,
            },
            {
                "id": "O5",
                "shape": "F4",
                "distance": -1,
                "join": "mitre",
                "area": 64.0 - 16,
                "regions": 1,
            },
            {
                "id": "O6",
                "shape": "F4",
                "distance": -1,
                "join": "round",
                "area": 64 - (4 + 8 + PI),
                "regions": 1,
                "arcs": corners(4, 4, 6, 6, 1.0),
            },
            {
                "id": "O7",
                "shape": "F5",
                "distance": -3,
                "join": "mitre",
                "area": shoelace(F5_POINTS) - f5_perimeter * 3 + 9 * cot_sum,
                "regions": 1,
            },
            {
                "id": "O8",
                "shape": "F6",
                "distance": -1,
                "join": "either",
                "area": PI * 16,
                "regions": 1,
                "arcs": [{"centre": [0.0, 0.0], "radius": 4.0}],
            },
            {
                "id": "O9",
                "shape": "F6",
                "distance": 1,
                "join": "either",
                "area": PI * 36,
                "regions": 1,
                "arcs": [{"centre": [0.0, 0.0], "radius": 6.0}],
            },
            {
                "id": "O10",
                "shape": "F7",
                "distance": -1,
                "join": "mitre",
                "area": 19 * 8 + PI * 16 / 2,
                "regions": 1,
                "arcs": [{"centre": [20.0, 5.0], "radius": 4.0}],
            },
            {
                "id": "O11",
                "shape": "F8",
                "distance": -1.5,
                "join": "mitre",
                "area": 98.0,
                "regions": 2,
                "region_areas": [49.0, 49.0],
            },
            {
                "id": "O12",
                "shape": "F1",
                "distance": -6,
                "join": "either",
                "area": 0.0,
                "regions": 0,
            },
        ],
        "per_edge": [
            {
                "id": "E1",
                "shape": "F2",
                "distances": [6, 3, 3, 3],
                "area": (30 - 3 - 3) * (40 - 6 - 3.0),
                "vertices": [[3.0, 6.0], [27.0, 6.0], [27.0, 37.0], [3.0, 37.0]],
            },
            {
                "id": "E2",
                "shape": "F2",
                "distances": [9, 3, 6, 3],
                "area": 24 * 25.0,
                "vertices": [[3.0, 9.0], [27.0, 9.0], [27.0, 34.0], [3.0, 34.0]],
            },
            {
                "id": "E3",
                "shape": "F5",
                "distances": [6, 3, 3, 3, 3],
                "area": shoelace(e3),
                "vertices": [list(p) for p in e3],
            },
            {
                "id": "E4",
                "shape": "F5",
                "distances": [9, 3, 3, 3, 3],
                "area": shoelace(e4),
                "vertices": [list(p) for p in e4],
            },
            {"id": "E5", "shape": "F2", "distances": [6, 3, 3], "error": "EdgeCountMismatch"},
        ],
        # Section 8.8 (D-027). Positive distances move a segment to the right of travel.
        # Each result is [x, y, bulge] per vertex; closed results may start at any vertex.
        "polylines": [
            {
                "id": "P1",
                "polyline": {"vertices": [[0, 0, 0], [10, 0, 0], [10, 10, 0]], "closed": False},
                "distances": [1, 1],
                # y = -1 and x = 11 extended to meet at (11, -1).
                "results": [
                    {
                        "closed": False,
                        "vertices": [[0.0, -1.0, 0.0], [11.0, -1.0, 0.0], [11.0, 10.0, 0.0]],
                        "length": 11 + 11.0,
                    }
                ],
            },
            {
                "id": "P2",
                "polyline": {"vertices": [[0, 0, 0], [10, 0, 0], [10, 10, 0]], "closed": False},
                "distances": [-1, -1],
                # y = 1 and x = 9 cut back to meet at (9, 1).
                "results": [
                    {
                        "closed": False,
                        "vertices": [[0.0, 1.0, 0.0], [9.0, 1.0, 0.0], [9.0, 10.0, 0.0]],
                        "length": 9 + 9.0,
                    }
                ],
            },
            {
                "id": "P3",
                "polyline": {"vertices": [[0, 0, 0], [10, 0, 0], [10, 10, 0]], "closed": False},
                "distances": [1, 3],
                # y = -1 and x = 13 meet at (13, -1).
                "results": [
                    {
                        "closed": False,
                        "vertices": [[0.0, -1.0, 0.0], [13.0, -1.0, 0.0], [13.0, 10.0, 0.0]],
                        "length": 13 + 11.0,
                    }
                ],
            },
            {
                "id": "P4",
                "polyline": {"vertices": [[0, 0, 0], [10, 0, 0], [10, 10, 0]], "closed": False},
                "distances": [-3, -1],
                # y = 3 and x = 9 meet at (9, 3).
                "results": [
                    {
                        "closed": False,
                        "vertices": [[0.0, 3.0, 0.0], [9.0, 3.0, 0.0], [9.0, 10.0, 0.0]],
                        "length": 9 + 7.0,
                    }
                ],
            },
            {
                "id": "P5",
                "shape": "F1",
                "distances": [1, 1, 1, 1],
                # 12 squared, 4 x 12.
                "results": [
                    {
                        "closed": True,
                        "vertices": [
                            [-1.0, -1.0, 0.0],
                            [11.0, -1.0, 0.0],
                            [11.0, 11.0, 0.0],
                            [-1.0, 11.0, 0.0],
                        ],
                        "length": 4 * 12.0,
                        "area": 12.0**2,
                    }
                ],
            },
            {
                "id": "P6",
                "shape": "F2",
                "distances": [-6, -3, -3, -3],
                # As E1.
                "results": [
                    {
                        "closed": True,
                        "vertices": [
                            [3.0, 6.0, 0.0],
                            [27.0, 6.0, 0.0],
                            [27.0, 37.0, 0.0],
                            [3.0, 37.0, 0.0],
                        ],
                        "length": 2 * (24 + 31.0),
                        "area": 24 * 31.0,
                    }
                ],
            },
            {
                "id": "P7",
                "shape": "F7",
                "distances": [1, 1, 1, 1],
                # 21 x 12 plus a half circle of radius 6 about (20, 5); perimeter
                # 21 + 12 + 21 + pi 6.
                "results": [
                    {
                        "closed": True,
                        "vertices": [
                            [-1.0, -1.0, 0.0],
                            [20.0, -1.0, 1.0],
                            [20.0, 11.0, 0.0],
                            [-1.0, 11.0, 0.0],
                        ],
                        "length": 21 + 12 + 21 + PI * 6,
                        "area": 21 * 12 + PI * 6**2 / 2,
                    }
                ],
            },
            {
                "id": "P8",
                "shape": "F8",
                "distances": [-1.5] * 12,
                # As O11: two 7 m squares, the neck gone.
                "results": [
                    {"closed": True, "area": 49.0, "length": 28.0},
                    {"closed": True, "area": 49.0, "length": 28.0},
                ],
            },
            {
                "id": "P9",
                "polyline": {"vertices": [[5, 0, 1], [-5, 0, 0]], "closed": False},
                "distances": [1],
                # Right of a counter-clockwise arc is away from its centre: radius 6.
                "results": [
                    {
                        "closed": False,
                        "vertices": [[6.0, 0.0, 1.0], [-6.0, 0.0, 0.0]],
                        "length": PI * 6,
                    }
                ],
            },
            {
                "id": "P10",
                "polyline": {"vertices": [[5, 0, 1], [-5, 0, 0]], "closed": False},
                "distances": [-1],
                "results": [
                    {
                        "closed": False,
                        "vertices": [[4.0, 0.0, 1.0], [-4.0, 0.0, 0.0]],
                        "length": PI * 4,
                    }
                ],
            },
            {"id": "P11", "shape": "F1", "distances": [-6, -6, -6, -6], "results": []},
            {"id": "P12", "shape": "F2", "distances": [1, 1], "error": "EdgeCountMismatch"},
        ],
        "booleans": [
            {
                "id": "B1",
                "op": "union",
                "a": "A",
                "b": "B",
                "area": 150.0,
                "regions": 1,
                "holes": 0,
            },
            {
                "id": "B2",
                "op": "intersection",
                "a": "A",
                "b": "B",
                "area": 50.0,
                "regions": 1,
                "holes": 0,
            },
            {
                "id": "B3",
                "op": "difference",
                "a": "A",
                "b": "B",
                "area": 50.0,
                "regions": 1,
                "holes": 0,
            },
            {
                "id": "B4",
                "op": "union",
                "a": "A",
                "b": "C",
                "area": 200.0,
                "regions": 2,
                "holes": 0,
            },
            {
                "id": "B5",
                "op": "intersection",
                "a": "A",
                "b": "C",
                "area": 0.0,
                "regions": 0,
                "holes": 0,
            },
            {
                "id": "B6",
                "op": "difference",
                "a": "A",
                "b": "D",
                "area": 96.0,
                "regions": 1,
                "holes": 1,
            },
            {
                "id": "B7",
                "op": "intersection",
                "a": "F6",
                "b": "F1",
                "area": PI * 25 / 4,
                "regions": 1,
                "holes": 0,
                "flattened": True,
            },
            {
                "id": "B8",
                "op": "union",
                "a": "A",
                "b": "A",
                "area": 100.0,
                "regions": 1,
                "holes": 0,
            },
        ],
        "invalid": [
            {"id": "X1", "region": region(poly([(0, 0), (10, 0)])), "error": "TooFewVertices"},
            {
                "id": "X2",
                "region": region(poly([(0, 0), (10, 10), (10, 0), (0, 10)])),
                "error": "SelfIntersecting",
            },
            {
                "id": "X3",
                "region": region(poly([(0, 0), (0, 0), (10, 0), (10, 10)])),
                "error": "ZeroLengthEdge",
            },
            {
                "id": "X4",
                "region": region(square(0, 0, 10, 10), square(12, 12, 14, 14, clockwise=True)),
                "error": "HoleOutside",
            },
            {
                "id": "X5",
                "region": region(
                    square(0, 0, 10, 10),
                    square(2, 2, 5, 5, clockwise=True),
                    square(4, 4, 7, 7, clockwise=True),
                ),
                "error": "HolesOverlap",
            },
            {
                "id": "X6",
                "region": region([[0, 0, 0], [10, 0, 0], ["NaN", 10, 0], [0, 10, 0]]),
                "error": "NotFinite",
            },
        ],
        "spatial": {
            "items": [{"id": 1, "shape": "F1"}, {"id": 2, "shape": "C"}],
            "nearest": [
                {
                    "id": "N1",
                    "point": [11, 4],
                    "radius": 5,
                    "vertex": {"item": 1, "point": [10.0, 0.0], "distance": math.sqrt(17)},
                    "midpoint": {"item": 1, "point": [10.0, 5.0], "distance": math.sqrt(2)},
                    "edge": {"item": 1, "edge": 1, "point": [10.0, 4.0], "distance": 1.0},
                },
            ],
            "within": [
                {"id": "N2", "min": [-1, -1], "max": [11, 11], "items": [1]},
                {"id": "N3", "min": [-1, -1], "max": [31, 31], "items": [1, 2]},
                {"id": "N4", "min": [0, 0], "max": [10, 10], "items": [1]},
            ],
            "after_remove": {"id": "N5", "remove": 1, "point": [11, 4], "radius": 5},
        },
    }


def render() -> str:
    return json.dumps(derive(), indent=1) + "\n"


def main() -> int:
    text = render()
    if "--check" in sys.argv[1:]:
        if FIXTURES.read_text(encoding="utf-8") != text:
            print("fixtures.json differs from what derive_expected.py derives", file=sys.stderr)
            return 1
        print("fixtures.json matches the derivation")
        return 0
    FIXTURES.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {FIXTURES.relative_to(HERE.parents[1])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
