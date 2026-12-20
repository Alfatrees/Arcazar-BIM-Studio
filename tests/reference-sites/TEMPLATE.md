# Reference site template (B0.6 D10, § 8.5)

Each reference site is one file, `site-<n>-<kind>.md`, in this folder. Claude researches it and
works it out by hand; the owner checks the working. **A site is used as a test fixture only after
the owner confirms it**: until then `confirmed_by_owner` is `null`, and the test `reference_sites`
(in `crates/core-rules/tests/reference_sites.rs`) only prints how the core compares with it.
Once confirmed, the core must agree within 0.01 m² on every area and exactly on every setback and
the height limit (R4, R34, V4, V36). A session never edits a confirmed site (tests rule).

A file has, in this order:

1. **The plot.** Its boundary as coordinates (metres, counter-clockwise; edge 1 runs from corner 1
   to corner 2) or as sides and bearings; its area by the shoelace formula.
2. **The edges.** For each edge: its role (front, rear, side; a corner plot has two fronts) and,
   for a front, the road width.
3. **The building category and the sheet.** The rule sheet used (from `packs/rule-sheets/up/`).
4. **The setbacks.** For each edge: the clause, the band of the table it falls in, the value and
   the source link.
5. **The working.** Setbacks, envelope area, permissible built-up area (base, telescopic, and
   maximum), permissible ground coverage and height limit, each with its arithmetic.
6. **The data block.** One fenced `json` block the test reads, with `site` in the core's site
   format, `expected` (setbacks per edge in edge order, `envelope_area`, `base_floor_area`,
   `max_floor_area`, `coverage_area`, `height`) and `confirmed_by_owner`: `null`, or
   `{"by": "<name>", "date": "<YYYY-MM-DD>", "note": "<what he checked>"}`.

Source for every value below: Uttar Pradesh Development Authority Building Construction and
Development Byelaws 2025 (PRF3), GO 1323/2025,
<https://invest.up.gov.in/wp-content/uploads/2026/08/Model_Building_Byla_250826.pdf>.
Tables of the bye-law read in the sheet: § 3.2.4.1 setbacks by plot area (p. 61), § 3.2.2.1
floor area ratio (pp. 48 to 49, telescopic by § 3.2.2), § 3.2.2.1 ground coverage "after
setbacks", § 3.2.3 height 15 m for a single unit (p. 59). A band includes its lower bound and
excludes its upper one (the sheet's reading; see the owner question on a plot exactly on a bound).
