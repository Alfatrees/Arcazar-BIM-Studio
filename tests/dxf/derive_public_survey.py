"""The known dimension of `public-survey.dxf` (B0.5 check V6, D-043 item 3), computed
independently of the core from the registry's published coordinates.

Source: ČÚZK (Czech Office for Surveying, Mapping and Cadastre), cadastral map DXF of the
cadastral area Adamov u Českých Budějovic (code 600032), file `600032.dxf` inside
https://services.cuzk.gov.cz/dxf/ku/600032.zip, downloaded 2026-12-10. Licence: CC BY 4.0,
as stated in the dataset's metadata record
https://geoportal.gov.cz/php/micka/record/basic/CZ-00025712-CUZK_SERIES-MD_KM-KU-DXF?dlang=eng
("Dataset is provided as Open Data (licence CC-BY 4.0)"). Credit: ČÚZK.

The vertices are the end points of the five LINE entities on the parcel-boundary layer
(21900) that enclose the parcel number text "303/14", copied unchanged: S-JTSK / Krovak
East North (EPSG:5514), metres. The fixture keeps these original coordinates.

Run `uv run python tests/dxf/derive_public_survey.py` to print the edge lengths and the
area. `test_public_survey.py` checks the printed known dimension and that the fixture
holds exactly these vertices.
"""

import math

VERTICES = [
    (-749179.73, -1163838.01),
    (-749183.84, -1163823.98),
    (-749159.28, -1163804.37),
    (-749229.66, -1163753.40),
    (-749254.30, -1163783.08),
]

# The known dimension: edge 4, from vertex 4 back to vertex 0, the longest edge.
KNOWN_EDGE = 4
KNOWN_LENGTH = 92.6174  # m, to 0.1 mm


def edge_lengths() -> list[float]:
    n = len(VERTICES)
    return [
        math.hypot(VERTICES[(i + 1) % n][0] - x, VERTICES[(i + 1) % n][1] - y)
        for i, (x, y) in enumerate(VERTICES)
    ]


def shoelace_area() -> float:
    n = len(VERTICES)
    # Shifted to the first vertex first, so the products stay small and exact enough.
    x0, y0 = VERTICES[0]
    pts = [(x - x0, y - y0) for x, y in VERTICES]
    return (
        abs(
            sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
        )
        / 2
    )


def main() -> None:
    for i, length in enumerate(edge_lengths()):
        print(f"edge {i}: {length:.4f} m")
    print(f"area: {shoelace_area():.2f} m2")


if __name__ == "__main__":
    main()
