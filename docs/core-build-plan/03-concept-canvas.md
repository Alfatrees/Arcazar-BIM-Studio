---
id: PLAN-03
title: "Concept canvas"
type: plan
section: 3
status: approved
owner: Prakash
updated: 2026-12-23
summary: "The concept canvas: bubbles, boxes and free shapes, and how they are promoted to building elements"
read_when: "Building the sketch canvas (B0.5) or the full concept studio (B1)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 03; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179)"
editable_by_agent: false
---
# 03 Concept canvas

The first hours of a design are loose. This canvas is for thinking with shapes: put spaces down, push them around, stretch them, change their form, and watch areas and relationships update. Nothing here is a wall yet.

## 3.1 Try the idea

This is a working miniature, not the product. Drag a space to move it. Pull a handle to stretch it. Areas, the total and the adjacency links update as you go, and nothing stops you from placing a space anywhere.

> **Interactive demonstration (in the HTML plan only).** Six spaces on a five-sided site can be dragged and stretched. Areas, the total against a 90 m² programme, and adjacency links (touching, or within 3 m) update live. It shows the behaviour required of the sketch canvas: move, stretch by eight handles, keep area while stretching, switch box and bubble, add and remove, with live read-outs and no blocking.

*Solid green links are satisfied. Dashed orange links are not yet: thick links want the two spaces touching, thin links want them within 3 m. The dashed outline is a five-sided site. Keyboard: arrow keys move, Shift with arrows stretch, N selects the next space.*

## 3.2 What you can do on it

| Action | How | What follows |
| --- | --- | --- |
| **Add a space** | Click to drop a bubble or drag out a box. Type a name and an area, or ask the agent to lay out the whole programme. | The shape is sized from its area and coloured by use |
| **Move** | Click and drag one space or a selection. Arrow keys nudge. | Links stretch with it and the adjacency score updates. Snapping is optional. |
| **Stretch** | Pull an edge or a corner. Type a dimension to be exact. | The area reads live. With the area locked, the other side adjusts to hold it. |
| **Reshape** | Switch between bubble, box, L, T, U and free polygon. Drag any corner, add or remove corners, round a corner, curve an edge. | The area is held or recalculated, as you choose |
| **Join and divide** | Merge two spaces. Split one with a line. Cut a notch or a courtyard out of one. | Each part keeps its name and use |
| **Relate** | Draw a link between two spaces and set its strength: touching, near or apart | Links pull during automatic arrangement and are scored at all times |
| **Group** | Lasso spaces into a zone, a department or an element | The group moves as one and shows its own totals |
| **Stack** | Drag a space to another level in the stacking strip, or copy a floor upward | A stacking diagram with totals per level |
| **Sketch and note** | Freehand pen, arrows for vehicle and pedestrian routes, text, a photo, a traced underlay | A stroke can stay a sketch, or become a boundary, a road or a route |
| **Trace an underlay** | Put an imported drawing or image under the board at scale, with reference lines to snap to (the underlay tools of the interface plan) | Shapes can be traced over it; the underlay stays a reference and is never part of the model |
| **Place on the site** | Switch from loose to scale. The board sits on the site plan with the buildable envelope shown. | FAR, coverage and setbacks read live. A space outside the envelope gets a halo, not a stop. |
| **Push and pull a mass** | In 3D, pull an element's top to add floors or a face to widen it | Built-up area, height and shadow update |
| **Lock a height** | Lock an element's height or number of floors | Push and pull, arrangements and agent proposals keep it |
| **Detach a floor** | Take one floor out of a typical stack | It can be edited freely; the rest of the stack stays typical |
| **Ask** | "Give me three other arrangements", "tighten this", "swap these two", by chat or voice | Proposals appear as ghosts beside your arrangement. Yours is never overwritten. A solver may propose the arrangements; the core scores and checks every one before you see it (subject to the solver trial, FO-13 in `docs/core-build-plan/12-phases-and-packages.md` § 12.7). |
| **Keep alternatives** | Duplicate the board as an option at any moment | Options sit side by side as option cards, compared on the same measures computed by the core. Options are never merged in the first agent forms: you choose one |
| **Leave work unfinished** | Choose another tool, or press Escape once, with an outline still open | The outline is kept and the tool asked for waits. Escape pressed twice, or Discard, drops it (D-152, B0.19) |
| **Show annotations** | One switch beside Snap | Names and figures show on the plan, never one over another. Off by default (D-165, B0.21) |

## 3.3 From sketch to building

1. **Bubble**: A name, a use, an area and its links. No scale.
2. **Box at scale**: Real dimensions on a level, on the site
3. **Promote**: One action turns a box into a zone, an element (the command "Promote to element") or a room
4. **Plan**: Walls, openings and types around the room boundaries
5. **3D BIM**: Generated from the plan, measured

Promotion is a choice made per object, and it runs both ways: a room can be detached back into a sketch box to be rethought. Until an object is promoted, the read-outs beside it are information, not rule checks.

- **Two modes of one board**: Loose has no scale and no site, only relationships. To scale puts the same shapes on the site with real dimensions. Switch at any time. Areas carry over.
- **What does the work underneath**: The kernel's 2D geometry module: polygon editing, areas, offsets, joins and snapping. The plan editor uses the same module, so nothing is redrawn at promotion.
- **When it is built**: Boxes to drag and stretch arrived in the B0 web shell (B0.5; its try-out has passed, D-144). In B0 the agent team can also propose massing options for the plot, each on its own option: the agent chooses how many elements and floors, and the core works out places and sizes (B0.7, D-166). The full canvas, with reshaping, links, stacking, option cards and solver proposals, is part of B1.

### 3.3.1 Options and proposals on the canvas

- **Option cards**: Each option, yours or proposed, shows as a card with the same core-computed figures: area against the programme, FAR, coverage, adjacency score and sun hours. Choosing one is a person's decision (DP-OPTION in `docs/core-build-plan/02-design-workflow.md` § 2.5.1).
- **Ghosts never overwrite**: A proposal is a branch shown beside your arrangement. Keeping it is a Keep: that option becomes the current one, and Go back undoes the Keep until another option is current (D-166, D-175). Discarding it leaves nothing behind.
- **No blocking**: Read-outs on unpromoted objects are information. A space outside the envelope gets a halo, never a stop.
