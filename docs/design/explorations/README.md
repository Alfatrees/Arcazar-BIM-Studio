---
id: DESIGN-EXPLORATIONS
title: "Three explorations of the screen layout"
type: instructions
status: living
owner: Prakash
updated: 2026-12-24
summary: "Three clickable prototypes of a new screen layout, how they compare, and the recommendation. Proposals only: nothing here is approved or built."
read_when: "When choosing or discussing a new layout for the application's screens."
---
# Three explorations of the screen layout

**State: waiting for Prakash's choice.** These are proposals. The approved rules are still in `docs/design/design-system.md` and `docs/design/screens/`.

Each file opens in a browser by itself, on a computer, tablet or phone.

| File | Idea |
| --- | --- |
| `a-bottom-band.html` | One slim band at the foot. Its boxes open upward and fold back. |
| `b-toolbar-sidebar.html` | A slim toolbar under the name, and one left sidebar that slides out. |
| `c-model-first.html` | Tools at the left hand, parameters on the right only when a part is selected, and one line at the foot to ask, find a tool or set a value. **Recommended.** |

`pictures/` holds each layout at desktop, tablet and phone size.

## What all three share

- The fourteen ribbon tabs become eight workspaces: Site, Concept, Architecture, Structure, Services, Documents, Analyze, Render. File, Manage, View and Home are always at hand.
- All 280 controls of the present command list are there. Planned ones show their phase and can be hidden.
- Every value of the sample building is a parameter: type it, drag it, write a formula, lock it, or ask the assistant.
- The assistant only proposes changes to parameters. The proposal is drawn as a ghost and waits for Keep or Discard.
- Every panel has its own place, so panels cannot overlap each other. The model re-centres itself in the space left.

## Comparison

Measured in a browser with `src/check.mjs`. "Room" is the share of the screen left for the drawing with every panel closed. "Presses" is the average number needed to reach one of the 280 controls through menus, starting in Concept, with every control counted equally.

| | A | B | C |
| --- | --- | --- | --- |
| Room, desktop 1440 x 900 | 94% | 84% | 86% |
| Room, tablet 1180 x 820 | 93% | 77% | 82% |
| Room, phone as desktop site | 94% | 76% | 79% |
| Presses, desktop | 2.15 | 1.93 | 2.54 |
| Presses, phone as desktop site | 2.77 | 2.79 | 2.88 |
| Presses to go to a level | 3 | 2 | 1 |
| Presses to ask the assistant | 2 | 2 | 1 |
| Presses to show the plan | 2 | 1 | 1 |
| Rule figures always in sight | FAR | FAR, height | FAR, coverage, height (FAR only on a small screen) |
| Parameters and views open together | No, one box at a time | No, one sidebar | Yes, on a wide screen |

## Recommendation

**C.** The most frequent acts of a parametric tool are selecting a part, changing its values and seeing the effect. C keeps those three in sight together: the part, its parameters beside it, and the rule figures at the foot. Its weakness is a higher average number of presses by menu, which the search line is meant to offset. A leaves the most room but hides levels, views and figures behind boxes that rise over the lower part of the model. B is the most familiar and the quickest by menu, but uses the most room for bars, and parameters, rules and the assistant queue for one sidebar.

A's folding band is worth borrowing for the phone.

This is a judgement from measurements and from the plan. No architect has tried the three yet.

## If one is chosen, these rules change

- Eight workspaces in place of fourteen ribbon tabs.
- Parameters on the right, views and levels on the left.
- Light theme first, dark as a choice.

Each needs a decision record before it is built.

## What is only a sample

The building, its rule sheet, rates and costs are samples. The page does its own arithmetic; in the application the Rust core does it. The assistant recognises a small set of sentences and is not a language model. Planned tools open a note and do nothing.

## Build and check

The source is in `src/`. It reads the command list and icons from `apps/web/src/shell/` and changes nothing there. It uses React, Zustand, Three.js and the Geist typeface, as the application does, and esbuild to pack the page.

    node docs/design/explorations/src/build.mjs
    node docs/design/explorations/src/check.mjs A
    node docs/design/explorations/src/interact.mjs

`NODE_PATH` must point to a folder holding those packages and Playwright. `check.mjs` opens every box at eight screen sizes and fails if anything overlaps, is cut off or cannot be reached. `interact.mjs` works each layout with a pointer and keyboard.
