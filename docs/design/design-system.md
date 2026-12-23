---
id: DESIGN-SYSTEM
title: "Design system of the web application"
type: instructions
status: living
owner: Prakash
updated: 2026-12-23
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
