"""The expected outline and area of `spline-fit.dxf` (B0.5 review, finding 8), computed
independently of the core.

`spline-fit.dxf` is written by hand: one old-style POLYLINE on layer PLOT, closed and
spline-fit (group 70 = 1 + 4). Its VERTEX entities are of two kinds, as AutoCAD writes them
(DXF reference, VERTEX group 70): six spline-fit vertices (flag 8), which lie on the curve and
are the outline, and four spline frame control points (flag 16), which pull the curve and are
not on it. The reader must keep the six and skip the four.

The six fit vertices are a 20 by 10 m rectangle with its two right-hand corners cut by 2 by 2 m
chamfers. Area by the shoelace formula; by hand: 20 x 10 - 2 x (2 x 2 / 2) = 196 m2.

Run `uv run python tests/dxf/derive_spline_fit.py` to print the area.
"""

FIT = [(0.0, 0.0), (18.0, 0.0), (20.0, 2.0), (20.0, 8.0), (18.0, 10.0), (0.0, 10.0)]
FRAME = [(-2.0, -2.0), (22.0, -2.0), (22.0, 12.0), (-2.0, 12.0)]


def shoelace(points: list[tuple[float, float]]) -> float:
    twice = 0.0
    for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1], strict=True):
        twice += x0 * y1 - x1 * y0
    return abs(twice) / 2.0


if __name__ == "__main__":
    print(f"fit vertices: {len(FIT)}, area {shoelace(FIT):.6f} m2")
