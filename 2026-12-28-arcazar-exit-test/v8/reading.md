# Independent reading of the 46 values

Case: plotted house of one dwelling, plot 200 m², road 9 m wide. Read only from the texts in this folder. Line numbers are lines of the text files.

Result: 46 values. 38 RIGHT, 8 RIGHT BUT INCOMPLETE, 0 WRONG (no figure is misread). One INCOMPLETE value, Chennai height 14 m, is **misleading as a general limit**: the ordinary limit for this case is 12 m.

| City | Values | Right | Incomplete | Wrong |
| --- | --- | --- | --- | --- |
| Pune | 9 | 6 | 3 | 0 |
| Chennai | 17 | 15 | 2 | 0 |
| Gurugram | 16 | 15 | 1 | 0 |
| Ahmedabad | 4 | 2 | 2 | 0 |

## Pune (Pune-S1.txt)

| Key | Value | Verdict | What the text gives |
| --- | --- | --- | --- |
| setback.front | 3.0 m | RIGHT | Table 6-D row 5 "less than 15.0 m." (line 6298 on). Applies "irrespective of its height" (6.2.3(a)). Row housing is a different row, 2.25 m. |
| setback.rear | 1.5 m | INCOMPLETE | Same row, but only for "G + 2 or stilt + 3 structure". Higher: "minimum H / 5" (6.2.3(b)). |
| setback.side | 1.5 m | INCOMPLETE | Same height condition; also a semi-detached house needs it on "only one side". |
| far.base | 1.1 | RIGHT | Table 6-G row 2, "9.0 m. and above but below 12.0 m.", basic FSI 1.10. It is the basic figure, not the most that can be built (see missed values). |
| height.max | 24.0 m | INCOMPLETE | 6.10(ii) says "upto 24.0 m. shall be allowed on roads less than 12.0 m". Not named: for Pune 6.10.1(i) also makes height "as per approval from Fire Department", and that table excludes a parking floor up to 6 m. Koregaon Park has its own rules (10.1.2). |
| room.min.bath.width | 1.0 m | RIGHT | "1.00 m. x 1.20 m." |
| room.min.wc.width | 0.9 m | RIGHT | "0.9 m. x 0.9 m." |
| room.min.bath_wc.area | 1.5 m² | RIGHT | "1.50 sq.m." |
| room.min.bath_wc.width | 1.0 m | RIGHT | "minimum width or 1.00 m." ("or" is a slip for "of" in the text) |

Missed: maximum potential 2.00 (premium 0.50 + TDR 0.40, municipal corporations, col. 4 to 6), plus ancillary FSI up to 60% on payment; the H/5 rule. No ground coverage percentage found for an ordinary non-congested residential plot.

## Chennai (Chennai-S1.txt, Chennai-S2.txt)

| Key | Value | Verdict | What the text gives |
| --- | --- | --- | --- |
| setback.front | 1.5 m | RIGHT | Rule 35(1)(a) E(i) "Upto 9.0m. 1.5m", other areas. Measured from the street alignment where one is prescribed. |
| far.base | 2.0 | RIGHT | Row D "Normally Permissible FSI 2.0" |
| height.max | 14.0 m | INCOMPLETE, misleading | 14 m is in the definition of a "Third Party Certified Building" (S2, 105-E): FSI area up to 750 m², up to 8 dwellings, approved plot, certification scheme. The ordinary rule for this case, Rule 35(1)(a) row B, is "maximum of 12m height" (GF+2F or stilt+3F). The clause text mentions certification, but the value stands as the general limit. |
| room.min.habitable_main.area | 7.5 m² | RIGHT | "not be less than 7.5sq.m" |
| room.min.habitable_main.width | 2.4 m | RIGHT | "minimum width of 2.4m" |
| room.min.habitable_other.area | 7.5 m² | RIGHT | One rule for every habitable room |
| room.min.habitable_other.width | 2.4 m | RIGHT | Same |
| room.min.kitchen.area | 5.0 m² | INCOMPLETE | With a separate store it "may be reduced to 4.5sq.m" |
| room.min.kitchen.width | 1.8 m | RIGHT | "minimum width of 1.8m" |
| room.min.kitchen_dining.area | 7.5 m² | RIGHT | "not less than 7.5 sq.m." |
| room.min.kitchen_dining.width | 2.1 m | RIGHT | "minimum width of 2.1m" |
| room.min.bath.area | 1.4 m² | RIGHT | "not be less than 1.4 sq.m." |
| room.min.bath.width | 1.0 m | RIGHT | "minimum width of 1.0m" |
| room.min.wc.area | 1.0 m² | RIGHT | "shall be 1.0 sq.m." |
| room.min.wc.width | 0.9 m | RIGHT | "minimum width of 0.9m" |
| room.min.bath_wc.area | 2.4 m² | RIGHT | "not be less than 2.4sq.m." |
| room.min.bath_wc.width | 1.2 m | RIGHT | "minimum width of 1.2m" |

Missed: ordinary height 12 m; side setback (building up to 7 m high: 1 m on one side for plot width up to 9 m, 1 m on either side above 9 m; building 7 to 12 m high: 1 m one side up to 6 m plot width, 1.5 m one side 6 to 9 m, 1.5 m either side above 9 m); rear setback (nil up to 7 m high, 1.5 m from 7 to 12 m); premium FSI 30% on roads 9 to below 12 m (Rule 49). These need plot width and height, which the case does not state. No ground coverage limit in the Rule 35 table.

## Gurugram (Gurugram-S1.txt)

| Key | Value | Verdict | What the text gives |
| --- | --- | --- | --- |
| setback.rear | 2.0 m | RIGHT | Note VII row 3 "Above 150 upto 250", rear 2.0. Core area table also gives 2.0 for this plot. |
| height.max | 16.5 m | RIGHT | "shall be read as 16.5 meters"; also directly in table 6.3(3)(i)(a). |
| room.min.habitable_main.area | 9.5 m² | RIGHT | 7.4(1) row 1 |
| room.min.habitable_main.width | 2.4 m | RIGHT | 7.4(1) row 1 |
| room.min.habitable_other.area | 9.5 m² | RIGHT | 7.4(1) row 1; the 7.5 m² relief is for group housing only |
| room.min.habitable_other.width | 2.4 m | RIGHT | 7.4(1) row 1 |
| room.min.kitchen.area | 5.5 m² | INCOMPLETE | With a separate store the area "shall be reduced to 4.5" (7.4(3)(i)) |
| room.min.kitchen.width | 1.8 m | RIGHT | "minimum width of 1.8" |
| room.min.kitchen_dining.area | 9.5 m² | RIGHT | "not less than 9.5 square metres" |
| room.min.kitchen_dining.width | 2.45 m | RIGHT | "minimum width of 2.45 metres" |
| room.min.bath.area | 1.8 m² | RIGHT | Row 4, 1.80 (smaller sizes only for EWS units) |
| room.min.bath.width | 1.2 m | RIGHT | Row 4, 1.20 |
| room.min.wc.area | 1.1 m² | RIGHT | Row 5, 1.1 |
| room.min.wc.width | 0.9 m | RIGHT | Row 5, 0.90 |
| room.min.bath_wc.area | 2.8 m² | RIGHT | Row 6, 2.8 |
| room.min.bath_wc.width | 1.2 m | RIGHT | Row 6, 1.2 |

Not found by the program, but in the text, 6.3(3)(i)(a) row 2, "Above 100 to 250 square metres" (areas other than core):

- **far.base**: 145%, so 1.45. The heading is "Plot area slabs", and the Code's worked example (under Core Areas, with older percentages) adds up slab by slab. Done that way, 200 m² gives (100 × 165% + 100 × 145%) / 200 = 155%, so 1.55. The text does not say here which reading applies; this must be asked. More FAR is allowed "on payment of charges". Core area: 180%.
- **coverage.max**: 75% (same by either method, since both slabs are 75%). Core area: 70%.

Missed: front setback 2.0 m (Note VII row 3; core area 2.5 m). The setback tables give no side setback. The zoning plan and architectural control sheets also bind (Note II).

## Ahmedabad (Ahmedabad-S1.txt)

| Key | Value | Verdict | What the text gives |
| --- | --- | --- | --- |
| setback.front | 2.5 m | RIGHT | Table 6.24, D1, ">7.5 & ≤9.0": 2.5 |
| setback.rear | 2.0 m | RIGHT | Table 6.26 row 1, "PS>150 & ≤300": 2.00 |
| setback.side | 1.5 m | INCOMPLETE | "1.5 (Any one side)": one side only, not both |
| height.max | 16.5 m | INCOMPLETE | D1, "9 mts and less than 12.0 mts": 16.5. Depends on the road being a full 9 m: below that the entry is 10, with a note giving 12.0 m for DW1 and DW2 houses. That note's wording is not limited to narrow roads, but its ** mark is only on the below-9 m figure. Also subject to airport clearance. |

Missed: FSI, and the program did not list it as not found. Table 6.5 (AUDA) depends on the zone: Residential Zone I base 1.8, maximum 2.7; Zone II 1.2 and 1.8; Zone III 0.3. Core walled city and gamtal 2.0. No ground coverage percentage found for an ordinary residential plot outside the core walled city (100% up to 500 m²) and gamtal (75%).
