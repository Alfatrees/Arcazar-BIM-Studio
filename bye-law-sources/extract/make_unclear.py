import bisect, json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
SP = sys.argv[1]
C = re.sub(r"\s+", " ", open(SP + "/dl1/pages.txt", encoding="utf-8").read())
MK = [(m.start(), int(m.group(1))) for m in re.finditer(r"=====PAGE (\d+)=====", C)]
f = C.find("3.2 Development Standards (Plot Size, FAR")
START = C.find("3.2 Development Standards (Plot Size, FAR", f + 10)

U = [
 ("9.2.3 Note-3", "the maximum permissible (purchasable) FAR is 2.0 irrespective of the width of the approach road",
  "CONTRADICTION: Note-3 says plotted max FAR is 2.0 irrespective of road width, but the table directly under it (and 3.2.2.1, 4.1.6) gives max 2.25 (35-150 sqm) and 2.50 (>=150 sqm)."),
 ("9.2.3 table", "≥12 to <24m B2 Up to 50% of B2 Up to 50% of B2 200% of B1",
  "MFAR column printed '200% of B1' (B2 row) and '350% of B1' (B3 row); column (5)=(2)+(3)+(4) implies 200% of B2 / 350% of B3. Likely typo; recorded as printed."),
 ("3.2.2.3 vs 5.2.5", "Comm. Units >100 sqm 1.50 NA NA NA 0.75 0.75 3.00 1.50 2.25 5.25",
  "Commercial units (<=100 and >100 sqm), built-up, road >=24 to <45 m: 3.2.2.3 max FAR 5.00, Chapter-5 table 5.25 (PFAR 1.50 + PPFAR 2.25 + base 1.50). 9.2.3 Note-1 says chapter figures prevail. JSON values carry 3.2.2.3 figures."),
 ("5.1.4 vs 3.2.2.3", "Bazaar Street 1.50 NA NA 1.50",
  "Bazaar street: Chapter-5 adds a road 'Upto12m' band (base=max 1.50 BU / 1.75 NBU) that 3.2.2.3 lacks (3.2.2.3 starts at >=12 m, and 5.1.2 requires min 12 m ROW). Front-setback first band '>12 and <18' in 3.2.4.3 Note-3 vs '≥12 and <18' in 5.1.5."),
 ("6.1.4 Note-2", "No purchasable or premium purchasable FAR shall be allowed for non-bedded medical establishments",
  "Non-bedded medical: Note-2 says no PFAR on roads up to 12 m (base=max), yet 3.2.2.4 and the 6.1.4 table give max 2.10 for <12 m."),
 ("3.2.1 vs 5.5.3", "a minimum 18-meter-wide road in the non-built-up area",
  "Petrol pump non-built-up road: 24 m in 3.2.1 and 3.2.2.3 (8(b),8(d) '≥24m'), 18 m in 5.5.3; 9 m for 2w/3w-only only in 5.5.3. 3.2.2.3 max-FAR cell is '-' for 8(a)/8(c) and blank for 8(b)/8(d)."),
 ("5.6.4 vs 3.2.3", "Minimum height of the gas godown shall be 6-meters",
  "LPG godown: 3.2.3 lists 6 as MAX height; 5.6.4 says MINIMUM height 6 m (no construction above). Row id in 3.2.3 OCR'd as 't7'."),
 ("7.3.2 vs 3.2.1", "The minimum plot size for dairy farm/ gaushala shall be 1000 square meters.",
  "Dairy farm min plot: 2000 sqm in 3.2.1, 1000 sqm in 7.3.2 (7.3.6 setback table also starts at 1000). Both values recorded."),
 ("3.2.1 vs 4.1.2/4.1.3", "For single units, the minimum width of the road shall be 4.0 meters in built-up areas and 9-meters in non-built-up areas",
  "Plotted residential: 3.2.1 gives 35 sqm for 'Row Housing – Single Unit' while 4.1.2 gives 35 sqm for all single units in non-built-up (no restriction built-up). Roads: 3.2.1 '7.5 (plots on one side) / 9 (both sides)' without area class; 4.1.3 says 9 m non-built-up with 6.0 m (<=150 m length) / 7.5 m (<=300 m length) for one-sided or park-facing roads."),
 ("3.2.4.1", "(a) Row-housing Up to <150 1 0 0 0",
  "Plotted setbacks are grouped under typology headings (row-housing <500, semi-detached 500-1200, detached >=1200); unclear whether a plot uses the plot-area band or its actual typology (e.g. a 600 sqm row house). JSON stores plot band + 'condition' typology."),
 ("3.2.4.1 intro", "for all single/multi-units less than 300 square meters plot size, three floors with stilts up to 15 meter is allowed",
  "Height by plot size here (<300 sqm: 15 m; >=300 sqm: 17.5 m) vs by unit type in 3.2.3/4.1.4 (single 15 m, multi 17.5 m). Multi-units need >=150 sqm, so a 150-300 sqm multi-unit plot is 15 m by this text but 17.5 m by 3.2.3."),
 ("4.3.5/4.4.3", "The maximum permissible FAR for Affordable housing in plotted development shall be 2.0",
  "EWS/LIG and affordable plotted max FAR 2.0 (4.3.5(ii), 4.4.3(ii)) vs 3.2.2.1, titled 'including EWS/ LIG/ Affordable Housing', giving 2.25/2.50. Plotted EWS/LIG/affordable height 17.5 m 'stilts and three floors'."),
 ("4.3.7/4.4.5 vs 3.2.3", "For affordable housing in group housing scheme, there shall be no restriction on building height in non-built-up area",
  "EWS/LIG and affordable group housing in built-up areas: max height 17.5 m (4.3.7(ii), 4.4.5(ii)) vs 3.2.3 'Group Housing No Restriction' for built-up and non-built-up."),
 ("4.4.4", "The minimum setbacks for Affordable housing in plotted development and affordable group housing shall be as per paragraph 3.2.4",
  "Affordable group housing setbacks: no own table; the 3.2.4.2 group housing row (5 m all sides up to 15 m) was applied by inference (flag 'applied_by_inference')."),
 ("3.2.4.3/3.2.4.4", "3.2.4.4 Other Commercial – building height up to 15-meters Building Height (m)",
  "No up-to-15 m setback table names: service apartment, cold storage, warehousing, wholesale, fruit & vegetable market, office buildings, other commercial, religious, guest house/hostel, utilities, other community facilities, stadium, amusement park, memorial, bus terminal, transport hub. These carry no setback values (3.2.4.9 applies only above 15 m). 3.2.4.4 is titled 'Other Commercial' but lists only cinema/miniplex, multiplex/malls, petrol, LPG; its first column header says 'Building Height (m)' though rows are use names. Commercial complex mapped to 3.2.4.3 (shops/commercial units) by inference."),
 ("3.2.3", "B Educational Buildings No Restriction 1 Nursery",
  "3.2.3 has no height row for service apartment, cold storage, warehousing, wholesale, office, other commercial, religious, guest house/hostel, utilities, weigh-bridge, other community facilities (no height.max recorded for them)."),
 ("3.2.4.9", "For use occupancies with building height more than 15m",
  "Title says 'more than 15 m' but first band is '≥15 to <17.5'; the plot/use tables are 'up to 15-meters' - which table governs exactly 15.0 m is ambiguous. Multi-units up to 17.5 m are excluded from 3.2.4.9."),
 ("3.2.1 hotels / 5.3.3", "9 (plot area < 2000 sqm) 12 (plot area >2000 sqm)",
  "Hotel roads: '< 2000' / '> 2000' leaves exactly 2000 sqm undefined (5.3.3 says 9 m 'up to 2000'); stored as [null,2000] and [2000,null]. Hotels <20 rooms list '6 (Built-up)' but 5.3.3 says 9 m in residential areas."),
 ("3.2.1 vs 3.2.2.3", "15(a) Office Buildings (Built up)",
  "Office buildings: min road 12 m (3.2.1) but FAR rows start at '≥18 to <24m' - no FAR given for 12-18 m roads."),
 ("3.2.1 / 6.3", "1000 - 3000 (Non-built up area) 12 >3000 24",
  "Marriage hall row in 3.2.1 mixes plot size and road (750 BU; '1000 - 3000 (Non-built up area) 12'; '>3000 24'); read with 6.3.2/6.3.3 as min plot 750 BU / 1000 NBU and road 12 m (750-3000 sqm) / 24 m (>3000). The 3.2.4.7 setback table starts at ≥1000 sqm: no row for 750-1000 sqm built-up plots."),
 ("3.2.2.6 rows 2(a)/2(b)", "Centre (≥4Ha and min. 4000 seating capacity) (Non-Built up)",
  "Auditorium: built-up FAR row is '<4 Ha', non-built-up row is '≥4 Ha and min. 4000 seating' - non-built-up sites under 4 Ha are not covered. 3.2.1 '1500 18 / 2000 24' read via 6.4.3 as min plot by road width. 3.2.4.7 table starts at ≥1500."),
 ("3.2.1 vs 5.2.2", "Retails Shops ≥10 to 100",
  "Retail shop plot: '≥10 to <100' (3.2.1) vs '≥10 to 100' (5.2.2); 5.2.2 numbers two rows '2'."),
 ("3.2.1 vs 3.3.4.12", "In case of built-up area, the facility may be provided in 750 square meters.",
  "Multi-level parking: min plot 800 BU (3.2.1) vs 750 BU (3.3.4.12); FAR 'of 3.0' (3.3.4.12) vs 3.2.2.7 table (base 1.50, max 3.00/5.25/Unrestricted by road); 3 m setback up to 15 m only in 3.3.4.12."),
 ("3.2.1 vs 3.2.2.7", "1 Stadium/ Sports Complex 20% ≥12m 0.4 0.4",
  "Stadium and amusement park: min road 18 m in 3.2.1 but FAR rows printed '≥12m'."),
 ("3.2.1 / 8.1.3", "Means of Access 9m (plots upto 100 sqm); 12m (other plots) 18/24m 12m 18/24m =>12m",
  "Mixed use: 3.2.1 road '18/24' (by city population) but 8.1.3 varies by location (9/12 m in master-plan MU zones, 18/24 m layout plots, 12 m bazaar, >=12 m TOD). 8.1.3.1 FAR applies only to 8.1.2(a)/(b); setbacks 'as applicable for higher use' while 3.2.4.3's title includes mixed use (3.2.4.3 values attached)."),
 ("7.1.5 vs 3.2.2.7", "2.00 (≤12m) 2.50 (>12m)",
  "Industrial (other than MSME) base FAR boundary: '2.00 (≤12m) 2.50 (>12m)' in 7.1.5 vs '<12m 2.00' / '≥12 to <24m 2.50' in 3.2.2.7 (exactly 12 m differs)."),
 ("3.2.2.6 rows 4-5", "4 Utilities & Services 10% 0.10",
  "Utilities & Services: road and max-FAR cells blank; 'Other institutional/ PSP' coverage cell blank (mapped to 'Other community facilities')."),
 ("3.2.2.7 / 7.2.4", "however non-farm activities shall be restricted to 20 percent of plot area",
  "Farmhouse coverage '20% for non-farm activities' (3.2.2.7) vs 7.2.4 'max coverage after setbacks, non-farm restricted to 20% of plot area'. The 9 m setback (7.2.6) is for the non-farm building only."),
 ("3.3.1.1 table", "d) Hostels 1) Single bedded room",
  "Room table: 'd) Hostels' sits under 'ii) Two rooms'; (ii) list items a-c precede the table and item 'd.' follows it on the next page. Commercial kitchen '50 sqm or 25 percent of floor area whichever is minimum' - which floor area is not stated."),
 ("9.2.1(ii)", "Purchasable FAR shall be allowed on minimum 9-m for residential plotted development",
  "Plotted max FAR (2.25/2.50) is gated by 9.2.1(ii) min 9 m road, yet built-up single units are allowed on 4.0 m roads; tables 3.2.2.1/4.1.6 do not repeat this road condition."),
 ("4.2.8 table", "Road Width (<12m) Road Width (≥12 -24m) Road Width (≥24 - 45m) Road Width (≥45m) BFAR",
  "Group housing chapter table labels the first band '<12m' while 3.2.2.2 says '≥9 to <12m'; chapter tables also merge 3.2.2.2's 12-18 and 18-24 bands into '≥12-24m' (same values)."),
 ("3.2.2.4 naming", "4(a) Nursing college (Built up)",
  "Name mapping by inference: 3.2.1 'Nursing Institutes' = 3.2.2.4 'Nursing college'; 3.2.3 'High School'/'Technical Institution' = secondary / degree-college rows; 3.2.2.4 Medical College rows numbered 6(a)/6(b) (no row 5)."),
]
out = []
for cl, loc, issue in U:
    p = C.find(loc, START)
    assert p >= 0, loc
    pg = MK[bisect.bisect_right([a for a, _ in MK], p) - 1][1]
    out.append({"clause": cl, "pdf_page": pg, "printed_page": pg - 3, "quote": loc, "issue": issue})
json.dump(out, open(SP + "/unclear.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out))
