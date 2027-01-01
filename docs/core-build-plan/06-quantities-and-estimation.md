---
id: PLAN-06
title: "Quantities and estimation"
type: plan
section: 6
status: approved
owner: Prakash
updated: 2027-01-02
summary: "How quantities, bills of quantities, estimates and cost come from the model, what a tender BOQ carries, with a worked wall take-off"
read_when: "Building the composition schema, measurement rules, the area-rate estimate (B1) or the bill of quantities (B2 onward)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 06; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 06 Quantities and estimation

Because every component measures itself, a bill of quantities is a view of the model, not a separate exercise. Change a wall type and the estimate changes with it.

1. **Geometry**: Lengths, areas and volumes from the kernel, exact
2. **Component quantities**: Each component's formula applied to its element
3. **Measurement rules**: Deductions and additions under the chosen standard
4. **Bill of quantities**: Items grouped by trade, level, block or phase
5. **Rates**: Schedule of rates, market rates or your own rate book, through a rate build-up (6.3)
6. **Cost plan**: Totals, cost per square metre, comparison with budget, cash flow against the programme

- **Measurement and rates** (India): IS 1200 for the method of measurement. CPWD and state schedules of rates for prices. Carpet and built-up areas, and the RERA carpet area with its companion areas, for housing. "Super built-up" is not a legal area; shown only if an office asks, labelled "marketing figure, not a legal area".
- **Measurement and classification** (Western): The RICS New Rules of Measurement in the UK. CSI MasterFormat and UniFormat classification in North America.
- **Traceability** (Both): Select any line in the bill and the elements behind it light up in the model. Select any element and see every line it feeds.

## 6.1 Worked example: one wall, measured

This runs the same logic the application will use. Change the wall type or its size and watch each component re-measure itself. The opening rules follow the pattern of IS 1200 and are illustrative: each rule pack must be checked against the code text before use.

**Default case in the HTML calculator:** 230 mm brick wall, plastered both faces (India), 6 m long, 3 m high, one window 1.5 × 1.2 m and one door 1.0 × 2.1 m.

| Component | Quantity | Unit | Formula |
| --- | --- | --- | --- |
| **Brick masonry** | 3.243 | m³ | (length × height − openings over 0.1 m²) × thickness |
| **Plaster, face A** | 14.10 | m² | face area − openings over 0.5 m² |
| **Plaster, face B** | 18.00 | m² | face area − openings over 3 m² only |
| **Putty, primer and paint** | 32.10 | m² | sum of plastered areas |
| **Damp-proof course** | 1.38 | m² | length × thickness |
| **Lintels, 150 mm deep** | 0.107 | m³ | (width + 2 × 150 mm bearing) × thickness × depth, per opening |
| **Window sill** | 1.50 | m | window width |

*Openings between 0.5 and 3 m² are deducted on one face only, with no jambs measured. Larger openings are deducted on both faces and their jambs added. Rates and material consumption come from the rate library and are not shown here.*

## 6.2 Principles

The detail is in `docs/core-build-plan/15-architecture.md` section 11.

1. **The core computes every quantity**, from geometry and types, under a measurement pack. Quantities are never typed into a spreadsheet and never produced by a language model.
2. **Measurement rules are data.** Each measurement pack encodes one method: IS 1200, one pack per part (earthwork, concrete, masonry, plastering, flooring and so on), or an office method. Packs are versioned and pinned per project, like rule packs.
3. **Precision is stated.** Rounding for measurement is set per item by the pack and is separate from rounding for display.
4. **Every quantity line shows its working**: formula, deductions, and the elements it came from.
5. **Take-off is a core function, not an agent workflow.** It runs when the model changes, with no model call. Only issuing a BOQ is a step with an approval.
6. **No bare numbers in an issued report.** A sentence of prose that holds a number not tied to a core result is dropped from an issued report.
7. **Agents explain, never compute.** An agent may assemble a report and explain a cost difference from the working. It never produces a number.

## 6.3 What a tender BOQ carries

A tender BOQ is more than a take-off of what is modelled.

| Part | What it is | How "the core computes" is kept | Phase |
| --- | --- | --- | --- |
| **Measured items** | Quantities taken off modelled elements under the measurement pack | As in 6.1 | B2, second part |
| **Derived and declared items** | Items never modelled: excavation with working space, plain concrete under footings, anti-termite treatment, damp-proof course, waterproofing, curing, painting coats, provisional sums | A formula over model results, written in the pack or by the office (for example footing plan area × thickness), evaluated by the core. Marked "allowance" with its basis. A lump sum is a declared item with quantity 1 and a stated basis | B2, second part |
| **Formwork** | Area of formwork in contact with concrete | Taken off the faces of concrete elements, by member type | B2, second part |
| **Steel allowance** | Reinforcement by weight before any bar schedule exists | Concrete volume × a ratio per member type, from office data with its source. Marked "allowance, not a design". Replaced and compared once an engineer's bar data exists | B2, second part |
| **Level-dependent items** | Schedule items that change with floor level or height | Each element carries its level; the pack maps element and level to the item | B2, second part |
| **Rate build-up** | Schedule edition, cost index, lead and lift, contractor's profit and overheads, labour cess, taxes | Each is office data with date and source. The core multiplies; the working shows every factor | B2, second part |
| **Waste** | Ordering allowance per component, kept separate from the net quantity | From the rate library | B2, second part |

## 6.4 Estimates through the stages

| Estimate | When | How |
| --- | --- | --- |
| **Rough estimate** | Layout options (P3), B1 | Core areas × office area rates by use, shown as a range with the rates named |
| **Preliminary estimate** | Plans (P4), B1, part of the preliminary design set | As above, on the plan areas |
| **Purchasable-FAR charge** | Wherever an option uses purchasable FAR | A rule result with a money unit, shown as its own line. Above the share that can be bought no charge is shown, and the reason is (D-173 item 16) |
| **Tender BOQ** | B2, second part, for a house or small building; B3 for a consultant-led building | 6.3 |
| **Cost plan, cash flow and cost over time** | B5 | BOQ × rates with contingencies and escalation; rates carry their dates; cash flow against the 4D programme |

The Council of Architecture fee stages ask for a rough estimate at stage 2 and a preliminary estimate at stage 3, so both are part of Release 1 (B1.9, B1.10). Cost scenarios are option branches, each with its own BOQ, compared side by side.

Embodied carbon is not built in phases B0 to B6: it waits for a measured trigger, listed in `docs/core-build-plan/12-phases-and-packages.md`. Materials keep a field for it (`docs/core-build-plan/05-model-and-library.md` § 5.1).

## 6.5 Issue and reconciliation

- **Issuing a BOQ** follows the one issue pattern: checks, a draft export and its check, a seal, approval with the file's fingerprint on the card, the final export, and an archived copy with a row in the issue register. An item with no rate is listed before export; it does not stop a draft.
- **Reconciliation.** Tender quantities reconcile with the preliminary stage within stated tolerances. Quantities from imported consultant models are kept separate and labelled "from consultant model". The steel allowance is compared with the engineer's bar data when it exists, as a note, never a refusal. No bar schedule total appears in any report before a BBS draft exists.
- **Rates.** Rate and index dates are shown; old ones are highlighted. An office's rate books are its own data, never public.
- **Still open.** The current IS 1200 editions and items, and the current schedule of rates, are to be confirmed (`docs/core-build-plan/13-sources.md`). The B2 exit test stands: quantities match a hand take-off.
