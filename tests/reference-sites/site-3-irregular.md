# Reference site 3: An irregular plot of five sides

Researched and worked out by Claude on 2026-12-21 for B0.6 (§ 8.5). **Not yet confirmed by the
owner**: not a fixture until he does.

1. **The plot.** Corners (0, 0), (20, 0), (20, 15), (10, 25), (0, 20). Area by the shoelace formula: ½ × (0 + 300 + 350 + 200 + 0) = 425.00 m².
2. **The edges.** Edge 1 (south, 20 m): front, road 9 m. Edge 4 (from (10, 25) to (0, 20), 11.18 m): rear, the edge most nearly opposite the front (26.6° from its reverse direction, against 45° for edge 3). Edges 2, 3 and 5: sides.
3. **Category and sheet.** Residential, plotted, single unit:
   `packs/rule-sheets/up/da-residential-plotted-single-unit.json`. Band: 300 to below 500 m².
4. **The setbacks.** § 3.2.4.1, page 61, https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf: edge 1 3 m, edge 2 0 m, edge 3 0 m, edge 4 3 m, edge 5 0 m.
5. **The working.**
   - Setbacks (§ 3.2.4.1, band 300 to below 500 m²): front 3 m, rear 3 m, sides 0 m.
   - Front line moved in: y = 3. Rear line y = 20 + x/2 moved in by 3 m measured square to it: y = 20 + x/2 − 3 × √(1 + ¼) = 20 + x/2 − 1.5√5.
   - Envelope corners: (0, 3), (20, 3), (20, 15), where the rear line meets x + y = 35: (10 + √5, 25 − √5) = (12.2361, 22.7639), and (0, 20 − 1.5√5) = (0, 16.6459).
   - Envelope area: the part from y = 3 to y = 15 is 20 × 12 = 240; the part above, by the shoelace formula, is 121.25 − 15√5 = 87.7090; total 327.71 m².
   - Base built-up area, telescopic: 150 × 2.0 + 150 × 1.8 + (425 − 300) × 1.75 = 300 + 270 + 218.75 = 788.75 m².
   - Maximum built-up area: 425 × 2.5 = 1062.50 m².
   - Ground coverage, "after setbacks": 327.71 m².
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
        20,
        0,
        0
      ],
      [
        20,
        15,
        0
      ],
      [
        10,
        25,
        0
      ],
      [
        0,
        20,
        0
      ]
    ],
    "edges": [
      {
        "role": "front",
        "road_width": 9
      },
      {
        "role": "side"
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
      3,
      0,
      0,
      3,
      0
    ],
    "envelope_area": 327.7089803375,
    "base_floor_area": 788.75,
    "max_floor_area": 1062.5,
    "coverage_area": 327.7089803375,
    "height": 15.0
  },
  "confirmed_by_owner": null
}
```
