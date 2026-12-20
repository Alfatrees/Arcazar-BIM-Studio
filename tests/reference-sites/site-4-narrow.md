# Reference site 4: A narrow plot, 6 m × 22 m

Researched and worked out by Claude on 2026-12-21 for B0.6 (§ 8.5). **Not yet confirmed by the
owner**: not a fixture until he does.

1. **The plot.** Corners (0, 0), (6, 0), (6, 22), (0, 22). Area 6 × 22 = 132.00 m².
2. **The edges.** Edge 1 (south, 6 m): front, road 6 m. Edge 3 (north): rear. Edges 2 and 4: sides.
3. **Category and sheet.** Residential, plotted, single unit:
   `packs/rule-sheets/up/da-residential-plotted-single-unit.json`. Band: below 150 m² (setbacks); 35 to below 150 m² (floor area ratio).
4. **The setbacks.** § 3.2.4.1, page 61, https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf: edge 1 1 m, edge 2 0 m, edge 3 0 m, edge 4 0 m.
5. **The working.**
   - Setbacks (§ 3.2.4.1, band below 150 m²): front 1 m, rear 0 m, sides 0 m.
   - Envelope: 6 × (22 − 1) = 126.00 m².
   - Base built-up area: 132 × 2.0 = 264.00 m² (all in the first slab).
   - Maximum built-up area: 132 × 2.25 = 297.00 m².
   - Ground coverage, "after setbacks": 126.00 m².
   - Height limit: 15 m. The road is 6 m, under the 9 m that purchasable floor area needs (§ 9.2.1(ii)).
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
        6,
        0,
        0
      ],
      [
        6,
        22,
        0
      ],
      [
        0,
        22,
        0
      ]
    ],
    "edges": [
      {
        "role": "front",
        "road_width": 6
      },
      {
        "role": "side"
      },
      {
        "role": "rear"
      },
      {
        "role": "side"
      }
    ]
  },
  "expected": {
    "setbacks": [
      1,
      0,
      0,
      0
    ],
    "envelope_area": 126.0,
    "base_floor_area": 264.0,
    "max_floor_area": 297.0,
    "coverage_area": 126.0,
    "height": 15.0
  },
  "confirmed_by_owner": null
}
```
