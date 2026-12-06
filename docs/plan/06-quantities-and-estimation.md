---
id: PLAN-06
title: "Quantities and estimation"
type: plan
section: 6
status: approved
owner: Prakash
updated: 2026-12-06
summary: "How quantities, bills of quantities and cost come from the model, with a worked wall take-off"
read_when: "Building the composition schema, measurement rules or the bill of quantities (B2 onward)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 06"
editable_by_agent: false
---
# 06 Quantities and estimation

Because every component measures itself, a bill of quantities is a view of the model, not a separate exercise. Change a wall type and the estimate changes with it.

1. **Geometry**: Lengths, areas and volumes from the kernel, exact
2. **Component quantities**: Each component's formula applied to its element
3. **Measurement rules**: Deductions and additions under the chosen standard
4. **Bill of quantities**: Items grouped by trade, level, block or phase
5. **Rates**: Schedule of rates, market rates or your own rate book
6. **Cost plan**: Totals, cost per square metre, comparison with budget, cash flow against the programme

- **Measurement and rates** (India): IS 1200 for the method of measurement. CPWD and state schedules of rates for prices. Carpet, built-up and super built-up areas for housing.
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

