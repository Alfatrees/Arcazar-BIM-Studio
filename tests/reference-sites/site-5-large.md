# Reference site 5: A large plot, 40 m × 50 m, in the top band

Researched and worked out by Claude on 2026-12-21 for B0.6 (§ 8.5). **Not yet confirmed by the
owner**: not a fixture until he does.

1. **The plot.** Corners (0, 0), (40, 0), (40, 50), (0, 50). Area 40 × 50 = 2000.00 m².
2. **The edges.** Edge 1 (south, 40 m): front, road 18 m. Edge 3 (north): rear. Edge 2 (east): side 1. Edge 4 (west): side 2.
3. **Category and sheet.** Residential, plotted, single unit:
   `packs/rule-sheets/up/da-residential-plotted-single-unit.json`. Band: 1200 m² and above.
4. **The setbacks.** § 3.2.4.1, page 61, https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf: edge 1 6 m, edge 2 1.5 m, edge 3 6 m, edge 4 1.5 m.
5. **The working.**
   - Setbacks (§ 3.2.4.1, band 1200 m² and above): front 6 m, rear 6 m, side 1 1.5 m, side 2 1.5 m.
   - Envelope: (40 − 1.5 − 1.5) × (50 − 6 − 6) = 37 × 38 = 1406.00 m².
   - Base built-up area, telescopic: 150 × 2.0 + 150 × 1.8 + 200 × 1.75 + 700 × 1.5 + 800 × 1.25 = 300 + 270 + 350 + 1050 + 1000 = 2970.00 m².
   - Maximum built-up area: 2000 × 2.5 = 5000.00 m².
   - Ground coverage, "after setbacks": 1406.00 m².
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
        40,
        0,
        0
      ],
      [
        40,
        50,
        0
      ],
      [
        0,
        50,
        0
      ]
    ],
    "edges": [
      {
        "role": "front",
        "road_width": 18
      },
      {
        "role": "side"
      },
      {
        "role": "rear"
      },
      {
        "role": "side",
        "side_two": true
      }
    ]
  },
  "expected": {
    "setbacks": [
      6,
      1.5,
      6,
      1.5
    ],
    "envelope_area": 1406.0,
    "base_floor_area": 2970.0,
    "max_floor_area": 5000.0,
    "coverage_area": 1406.0,
    "height": 15.0
  },
  "confirmed_by_owner": null
}
```
