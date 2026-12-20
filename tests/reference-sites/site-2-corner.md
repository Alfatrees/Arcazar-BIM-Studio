# Reference site 2: A corner plot, 18 m × 25 m, roads on two sides

Researched and worked out by Claude on 2026-12-21 for B0.6 (§ 8.5). **Not yet confirmed by the
owner**: not a fixture until he does.

1. **The plot.** Corners (0, 0), (18, 0), (18, 25), (0, 25). Area 18 × 25 = 450.00 m².
2. **The edges.** Edge 1 (south, 18 m): front, road 12 m. Edge 4 (west, 25 m): front, road 9 m (a corner plot has two fronts). Edge 2 (east): rear, the edge most nearly opposite the longest front (edge 4). Edge 3 (north): side.
3. **Category and sheet.** Residential, plotted, single unit:
   `packs/rule-sheets/up/da-residential-plotted-single-unit.json`. Band: 300 to below 500 m².
4. **The setbacks.** § 3.2.4.1, page 61, https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf: edge 1 3 m, edge 2 3 m, edge 3 0 m, edge 4 3 m.
5. **The working.**
   - Setbacks (§ 3.2.4.1, band 300 to below 500 m²): front 3 m on both road edges, rear 3 m, side 0 m.
   - Note-2 of § 3.2.4.1 (corner plot side setback equal to the front) is "not checked" by the sheet; here both road edges are fronts, so it changes nothing.
   - Envelope: (18 − 3 − 3) × (25 − 3 − 0) = 12 × 22 = 264.00 m².
   - Base built-up area, telescopic: 150 × 2.0 + 150 × 1.8 + (450 − 300) × 1.75 = 300 + 270 + 262.5 = 832.50 m².
   - Maximum built-up area: 450 × 2.5 = 1125.00 m².
   - Ground coverage, "after setbacks": 264.00 m².
   - Height limit: 15 m.
6. **The data block.**

```json
{
  "sheet": "residential-plotted-single-unit",
  "site": {
    "outline": [
      [
        0,
        0,
        0
      ],
      [
        18,
        0,
        0
      ],
      [
        18,
        25,
        0
      ],
      [
        0,
        25,
        0
      ]
    ],
    "edges": [
      {
        "role": "front",
        "road_width": 12
      },
      {
        "role": "rear"
      },
      {
        "role": "side"
      },
      {
        "role": "front",
        "road_width": 9
      }
    ]
  },
  "expected": {
    "setbacks": [
      3,
      3,
      0,
      3
    ],
    "envelope_area": 264.0,
    "base_floor_area": 832.5,
    "max_floor_area": 1125.0,
    "coverage_area": 264.0,
    "height": 15.0
  },
  "confirmed_by_owner": null
}
```
