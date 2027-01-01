# Second reading of the Uttar Pradesh building bye-laws

Made without seeing the first reading. No first-reading value was seen.

## What was read

| Mark | Paper | State |
| --- | --- | --- |
| S1 | Building bye-laws 2025, 249 pages. Page of the PDF = printed page + 3 | Has readable text. The first two pages are a scanned Hindi order |
| S2 | Second amendment, 12 pages | Scan, read by eye |
| S3 | Third amendment, 8 pages | Read by eye |
| S4 | Clarification of 18 June 2026, 9 pages | Pictures only, Hindi, read by eye |

All four downloaded without refusal, and each file has the fingerprint that was given. They are in `sources`.

`values.json` holds 4577 rows for 59 uses: 3648 certain, 929 not. Read the count with care:

- One printed rule that serves many uses (basement, height exclusions, setbacks above 15 m) is written once for each use. There are about 1330 different printed values.
- Where `words` begins with `TABLE ROW`, it is the row put together from its cells, sometimes with a shortened use name. It is not a sentence of the law. All other English quotations from S1 were matched by a script against the text of the page.
- A range has `from`, `to` and whether each end is included. An empty range means no limit.
- Amended values carry S2, S3 or S4 as source.
- `not given` means the text prints nothing where a value is needed. It is not zero.

## What is clear

- Base ratios for plotted houses, by plot size, and the setbacks in new layouts.
- Group housing: least plot, base and largest ratio by road, setbacks to 15 m and above, no height limit.
- Ratios for most uses. Base + purchasable + premium adds up to the printed largest figure in every row where all three parts are printed, except the two cases below (small commercial units, nursery and primary schools).
- The setbacks for buildings above 15 m, and that the larger figure rules.
- Ground coverage is what is left inside the setbacks, except where a percentage is printed (petrol, gas, farm, dairy, sports, parks, utilities).
- Parking for each dwelling and for most uses.

## What the amendments change

- **S2.** Petrol pump without service station in a non-built-up area: road 18 m, was 24. Marriage halls: new setback row 750-1000 m² (6/3/3/0). Porch 8 x 4 m. Hotel parking 1.25. Industrial parking is counted on built-up area. The bar on purchasable floor area for non-bedded clinics below 12 m is struck out. In non-built-up areas the setback table applies to all residential plots in layouts. A built-up plot on a road under 4 m can be allowed if its front is 2 m from the road's centre line. Other commercial buildings take the setbacks of 3.2.4.3.
- **S3.** The agriculture rows also cover the highway facility zone. The 24 m road condition for shops above 100 m² goes. Warehouses in agriculture and highway zones need 7 m, not 18.
- **S4.** The office row "≥18 to <24 m" is a misprint and reads "≥12 to <24 m". The group housing road columns read "≥12<24" and "≥24<45". For a bazaar street or mixed use the applicant chooses the category and that category's setbacks apply. The city's population counts, not the development area's. The second road of a corner plot must be a public road.

## What contradicts itself

Most important first.

1. **How the slices work** (S1 3.2.2, p. 51). "Beginning from one level below" may mean all slices from zero, or one row below only. For 600 m²: 1070 or 1025 m². Both printed examples are under 300 m² and cannot settle it. In Appendix-16 case 1 the 200 m² plot has 390 m² beside a printed ratio of 1.8; 390/200 is 1.95.
2. **Height and storeys of houses.** 3.2.3 and 4.1.4 go by single unit (15 m) or multi-unit (17.5 m). 3.2.4.1 (p. 64) goes by plot size: three floors and 15 m under 300 m², four and 17.5 m from 300 m². They clash for a single unit on 300 m² or more and for multi-units on 150 to 300 m². Whether the stilt is one of the storeys is not said.
3. **Largest ratio for houses.** 9.2.3 Note-3 (p. 120) says 2.0 in words; its own table says 2.25 and 2.50. It also says road width does not matter, while 9.2.1(ii) asks 9 m. For low-cost plotted housing 4.3.5 and 4.4.3 say 2.0.
4. **Which house plots the setback table binds.** After S2: new layouts, and layout plots in non-built-up areas. Plots in old parts of a built-up area are not named.
5. **Corner plots.** The other side of a semi-detached corner plot (1.5 or 0) is not stated. In old layouts above 500 m², "as per the table" does not say which side is which.
6. **Offices.** No setback table and no height row names them. The way through is S2's note on other commercial buildings (3.2.4.3). In a residential zone the zoning table still asks 24 m for most offices; S4 was asked about this and corrected only the ratio row.
7. **Built-up commercial units on 24-45 m:** 5.00 on p. 53, 5.25 on p. 93. 5.25 fits the arithmetic.
8. **Purchasable floor area below 12 m.** 9.2.1(ii) forbids it except for housing. The tables print it for small shops, other commercial, clinics, nursery and primary schools and guest houses.
9. **Group housing open space.** 4.2.6 takes 10 or 15 % of the plot from 3000 m². 3.1.2.2 takes it only of the part above 3000. For 6000 m² at 15 %: 900 or 450 m².
10. **Basements.** 2 m from every boundary (3.3.3.1), but also "equal to the building envelope" (3.3.3.3), where the envelope of a row house touches its side boundaries.
11. **Malls.** Setbacks 9/6/6/6 or 12/6/6/6. Largest ratio 10.50 in the tables, 9.00 in Appendix-16 case 4.
12. **Guest houses and hostels.** S2 sends them to table 3.2.4.4, which has no row for them.
13. **Nursery and primary schools, non-built-up, below 12 m.** 1.20 + 0.20 + 0.20 is 1.60, but 1.40 is printed.
14. **Petrol pumps, non-built-up.** 18 m in 5.5.3, the zoning table and S2; 24 m still in 3.2.1 and for pumps with a service station.
15. **Industry on a road of exactly 12 m:** base 2.50 on p. 58, 2.00 on p. 109.
16. **Smaller ones.** Dairy plot 2000 or 1000 m². Multi-level parking 800 or 750 m², ratio 1.5 or 3.0. Gas godown 6 m as largest or as least height. Farm and dairy road 7 or 9 m. Warehouse road 12 or 18 m. Stadium road 12 or 18 m. Multi-unit road in a built-up area 9 or 4 m. Balconies between blocks: 3.3.1.8 and 4.2.8 differ.
17. **Ends of ranges.** Exactly 15 m high, 100, 500 and 1000 m² for basements, 300 m² for rain-water in new schemes, 12 m of road in 9.2.3 and the bazaar table, and 2000 m² for hotels fall in two rows or in none. The use chapters head their first road column "Upto12m" where the main tables (p. 52-58) print "<12m"; `values.json` follows the main tables, so 12 m belongs to the higher band.

Words the text uses but does not define: "metros" (parking of offices, bazaar streets, other commercial) and "new layout" (setbacks). No parking figure is printed for a plotted dwelling of 50 m² or less, or for MSME units.

## What could not be read, or was read less surely

- Nothing was unreadable in the parts used.
- Read mainly from the machine text, not the picture: S1 pages 60, 61, 63, 67-74, 80-84, 86-88, 90-108, 110-122 and 138-146 (pages 93, 103 and 105 were then checked by eye). The ratios there agree in sum with those on pages 51-59, which were read from pictures.
- Room sizes (p. 68-69) come from that machine text; look at the page before using them.
- S4 and parts of S2 are Hindi scans; the translations are mine. S1 says its English text prevails; the amendments were read in the language in which they are printed.
- Not turned into rows: fees, fire and lift rules, disabled access, staircases, light and ventilation shafts, electric-vehicle charging, waste water, the full zoning matrix, most of Appendices 1-18. Some were read but hold no planning value. The National Building Code, to which the bye-laws send the reader, was not read.
