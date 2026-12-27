---
id: DESIGN-SYSTEM
title: "Design system of the web application"
type: instructions
status: living
owner: Prakash
updated: 2026-12-28
summary: "Principles, tokens, components and rules of use for every screen of apps/web. Overrides the design skills."
read_when: "Before writing or changing any screen of the web application."
---
# Design system

This file is the contract for how every screen of Arcazar BIM Studio looks and behaves. The approved screens in `docs/design/workspace-reference/` (Main, Light, Wireframe, Settings) are the visual reference; this file states the rules behind them. Where a design skill in `.claude/skills/` says something different, this file wins.

## 1. Principles

1. **The model is the subject.** Chrome is quiet: neutral grey, no tint, no decoration. The plan and the 3D view take the screen.
2. **One accent.** Green marks what is chosen, on or lit. Orange is for rule warnings only. No other colour carries meaning.
3. **Panels stand in two columns over the model, and none covers another** (D-176, D-180). Left 280 px, right 320 px, the command line between them at the foot. Every panel is a glass sheet: a solid heading, a translucent body with an 8 px blur, no hard border. Each can be minimised, closed, reopened from its button and resized by its corner. There is no permanent sidebar. Under 1,240 px one side is open at a time.
4. **Nothing pretends.** A control that does not work yet is hidden until the person chooses "Show planned tools"; then it is shown greyed, says which phase brings it, on hover and on focus, and does nothing. A control that does nothing and says nothing is not shown.
5. **Everything by keyboard.** Every pointer action has a keyboard path, and focus is always visible as a green ring.
6. **TypeScript draws; the core calculates.** Screens never compute a length, an area or a rule result. Numbers come from the core and are formatted by the shared function.

## 2. Tokens

All tokens live in `apps/web/src/design/tokens.css` as CSS custom properties. No other file may hold a literal colour or a length in px, rem, em, vh or vw: the token lint (`apps/web/lint/`, run by `pnpm lint`) fails the build if one appears in a style sheet, a string in TypeScript, or a bare number in a `style` attribute.

| Group | Tokens | Notes |
| --- | --- | --- |
| Frame | `--bar-top` 40, `--bar-tabs` 32, `--bar-tools` 64, `--bar-status` 28, `--column-left` 280, `--column-right` 320, `--dock-gap` 8 | The heights of the approved layout (D-040) |
| Spacing | `--space-1` 2 px to `--space-12` 40 px | Use the scale; do not add steps for one place |
| Type | `--font-family` Geist Sans, `--font-xs` to `--font-xl`, weights regular, medium, strong | One family. Sentence case everywhere |
| Density | `--row`, `--row-field` | Compact 26/22, comfortable 30/26, chosen in Settings |
| Radius, shadow, blur | `--radius-*`, `--shadow`, `--blur` (8 px) | |
| Motion | `--motion-*` | Only when reduced motion is off |
| Greyed | `--later-opacity` 0.4 | For controls that arrive in a later phase |

### Themes

Three themes set the same colour tokens on `html[data-theme]`:

| Token | Dark | Light | Wireframe |
| --- | --- | --- | --- |
| `--bg` | `#1a1a1a` | `#e3e3e0` | `#1a1a1a` |
| `--head` (panel heading) | `#000` | `#1a1a1a` | `#000` |
| `--glass` (panel body) | 50% charcoal | 50% paper | 50% charcoal |
| `--sel` (accent) | `#3ccb8f` | `#1a7f56` | `#3ccb8f` |
| `--sel-ink` (text on accent) | dark ink `#0f1a14` | white | dark ink |
| `--sel-soft` (lit buttons, chosen rows) | green at 22% | green at 16% | green at 22% |

Wireframe is Dark with the model drawn as edges only; choosing it also sets both windows' visual style to wireframe. Every theme passes a text contrast of 4.5 to 1, checked by axe in the browser tests.

## 3. Components

Our own components, in `apps/web/src/design/`. No component kit is used. The gallery (`apps/web/gallery.html`) shows each one in all three themes.

| Component | Use |
| --- | --- |
| `Button` | Text actions. Tones: default, accent, quiet. `pressed` for toggles |
| `IconButton` | Icon-only actions. Kinds: `tool` (ribbon), `bar` (top bar), `head` (panel heading), `panel` (panel buttons, with the green underline while lit). Its name is the accessible name and shows on hover |
| `Tabs` | Ribbon tabs and panel-heading tabs. Arrow keys move, Enter chooses. A later tab is muted with its phase on hover |
| `Panel` | A panel of a column: heading, minimise, close, body, corner grip (pointer drag or arrow keys, in steps of 10 px) |
| `Field` | A labelled value in its own box, editable where the core allows |
| `Menu` | Pop-up lists: menu items or radio items, with a key hint or phase on the right. Escape closes and returns focus |
| `Tooltip` | One shared tooltip, on hover and on focus. `greyed()` gives a later control its `aria-disabled`, `data-phase` and tooltip |
| `SegmentedControl` | A choice of two to four, as a radio group |
| `PlainButton`, `ListItem` | A button with a look of its own (a handle on the plan, a name in a bar); a row of a list that opens or chooses |
| `TextInput`, `TextArea`, `Select` | Typed boxes. Looks: `box` under its label, `row` at the end of a row, `bare` where the surroundings draw the box |
| `FormRow`, `Checkbox`, `FileButton` | A label above its box; a tick with its words; a button that asks for a file |
| `Table` | First column left, the others right, a hairline between rows |
| `Notice` | One message, one look. Tones: plain, `good`, and `warn`, which is orange and only for a broken rule or an unverified value |
| `Question`, `Popup`, `Empty` | A question where the work is; a small window; what stands where nothing is yet |
| `Tree` | Indented rows with open arrows, the chosen row in light green, an optional eye, greyed rows with their phase |
| `StatusMessage`, `StatusReading`, `ViewTabs` | The parts of the status bar |
| Icons (`icons.ts`) | 20-unit stroked paths, from the reference screens; one per tool |

## 4. Rules of use

1. Use tokens only. If a value is missing, add a token to `tokens.css` and say why in the change.
2. Every control has an accessible name. Icon-only controls name themselves through `label`.
3. A greyed control uses `later={phase}` (or `greyed()`), never `disabled`: it must stay focusable so its phase can be read. The parts hide it by themselves while planned tools are hidden (`src/design/planned.ts`); a control drawn with `greyed()` alone asks `useOnScreen()`.
4. Panels and menus close with Escape and give focus back to what opened them.
5. Respect reduced motion: transitions run only when `html[data-reduced-motion="false"]`.
6. Every control appears in the command registry (`apps/web/src/shell/commands.ts`) with its tab, group, name, icon and phase, and has a browser test.
7. Every screen change is verified by looking at it: save a screenshot as evidence.
8. Libraries sit behind our own modules: MapLibre only in `src/map/`, Three.js only in `src/viewport3d/` and `src/concept-canvas/`, idb only in `src/state/`. React may be imported anywhere. ESLint enforces this.
9. No screen writes its own `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, dialog or message: only `src/design/` does. ESLint enforces this (`apps/web/lint/parts.js`, B0.23 R11).
10. On a touch screen everything that is pressed is at least 44 px on both sides (`--touch`). The sizes change in `tokens.css` alone.

## 5. The new screen (D-196)

Chosen by the owner on 2026-12-25, approved as prototype C2 with changes (D-198). It is being built behind the switch "New screen" in the settings (B0.24, points 9 to 15). These rules hold for every screen of the new layout; sections 1 to 4 hold for the present screen until the new one becomes the standard. Where section 5 says nothing, sections 1 to 4 hold for both. The drawing is prototype C2 in the owner's review folder; where these rules differ from it, they win.

1. **One accent, pink:** `#ea6a9f` in dark, `#b3245f` in light. It marks what is chosen, on or in hand, and nothing else. A broken rule is orange-red with a sign and words. Pink never means wrong, and orange-red never means chosen.
2. **States, always in this way.**

| State | Look |
| --- | --- |
| Tool in hand | Solid pink box, its sign and word in the ink for pink |
| Open panel | Soft pink box with a bright sign, and a bar at its edge; the other boxes slightly faded |
| Chosen tab | Bright words on a soft pink ground, with a bar; the other tabs faded |
| Open heading | A filled bar that stays in sight while its content scrolls; the content is indented |
| Switched on (snap, labels) | Soft pink ground and the word "on" |
| Planned | Grey, not selectable; its phase on hover and on focus |
| Not possible now | Faded, with the reason on hover and on focus |

3. **Colour is never the only sign:** each state also has a shape, a bar, a weight or a word. Contrast is measured, dark and light: 4.5 to 1 for text, 3 to 1 for signs and edges of controls. Planned tools reach 3 to 1, so that they can be read.
4. **A planned tool is always in sight,** in its place in its group. It has `aria-disabled`, keeps its focus so that its phase can be read, and does nothing.
5. **Four homes.** The two rows at the top do, the left panel knows, the right side shows the chosen thing, the chat talks. A new thing goes into one of them; no fifth is made.
6. **Nothing opens by itself, and nothing moves.** One panel at a time at the left. An open panel, Parameters and the open chat lie over the drawing, which stays where it is.
7. **A verdict always says "unverified"** while a value behind it is not verified, and never "complies".
8. **On the drawing:** the dimmed reference grid, which changes its spacing with the zoom and says it; text at 2.5, 3.5, 5 or 7 mm on the sheet at the drawing scale of the project, so that it has a height in metres and zooms with the building, never with the screen (D-198); a room's name in capitals and below it length × width; plot sides in square flags with a letter and a length, both lying along the side, grid lines in round bubbles. A label with no room is left out and counted, never laid over another.
9. **Signs are our own set** (`icons.ts`) and the typeface is Geist.
10. **Light opens first;** dark is one press away.
11. **Controls keep their size on the screen, drawing text does not.** Handles, boxes for typing and warning signs are controls.
12. **The chat** grows upwards with what is typed, to 40% of the page, then scrolls inside. It is translucent; its text keeps 4.5 to 1 over any drawing. Its buttons stand at the right, and at the top right when it is open.
13. **A choice of one from many is one drop-down** whose button names the choice, as with the views. Long groups open a list of their own.
14. **Every setting** has a plain name, one line that says what it does, its present value and a way back. No setting is vague, and none is without effect. A changed setting says "Changed" and has "Put back"; below a part stands the way back for all of it. A setting is found by everyday words, and its address leads to it (B0.29).
15. **The chat never pretends.** It says whether an AI can answer, in one of the states of B0.24 section 2. With nothing connected, one line on its upper edge invites until it is answered; afterwards a quiet sign stays. The line belongs to the chat's edge: it is no panel, opens nothing and moves nothing. The drawing and every tool work without an AI, and the words say so.

**Its parts,** each in one place, for every panel and list that is still to come:

| Part | File | What it is |
| --- | --- | --- |
| A setting, and the way back for its part | `apps/web/src/shell/Setting.tsx` | One card for every setting; the names and everyday words of all stand in `settingsList.ts` |
| Tool with its word, box at the left edge, switch that says "on", heading that opens | `apps/web/src/design/boxes.tsx` | The states of rule 2, in `apps/web/src/design/new-look.css` |
| One panel at the left edge, with its heading, its edge to pull and Escape | `apps/web/src/design/SidePanel.tsx` | Over the drawing, never beside it; on a phone over the lower part, as wide as the page. With `side="right"` it stands at the right edge: Parameters |
| Row of something planned | `PlannedRow` in `apps/web/src/design/boxes.tsx` | Grey, with its phase at the right |
| List beside its button | `apps/web/src/shell/frame/Drop.tsx`, `apps/web/src/design/Placed.tsx` | Below its button or above it, always inside the window; entries may stand under headings |
| Row of tools, and what fits in it | `apps/web/src/shell/frame/ToolsRow.tsx`, `apps/web/src/shell/fit.ts` | Planned tools give way first: a small sign, then behind the arrow of the group; a working tool last |
| Sizes of the frame | `apps/web/src/shell/frame/measure.ts` | Below 700 px the form for a phone; below 1000 px, or 1300 px on touch, the foot keeps the rest in one list |
| Small box of the 3D view | `apps/web/src/viewport3d/ViewBox.tsx` | 42 by 44 px |

The words shown on hover stay inside the window, and beside an entry of a list, so that they never cover the next one.
