# Brief that all three design agents share

You design ONE working prototype of the new screen of Arcazar BIM Studio, a web application for architects: a site on a map, massing, rooms on a grid, bye-law checks, a feasibility report, and a team of AI agents in a chat. It is a drawing that can be clicked, not product code.

## Read first
- `study/01-our-screen.md` (every feature that must keep a place, the causes of the clutter, the ten common tasks), `study/sample-project.json` (the only source of figures), `study/02-other-tools.md` (principles 1 to 16 and the traps), `study/03-score-sheet.md` (how you are judged).
- `screenshots/current/`: look at 01, 02, 05, 09, 15, 18 and 23.

## What the owner asked for, in his words turned into rules
1. The model fills the screen. **No panel stands open by itself** when a project opens. Everything is one click away and folds back.
2. Small **named** boxes at an edge; a click brings out that box's options; it hides again when he clicks away.
3. A redesigned, slim top bar.
4. **The chat floats at the bottom middle**: one slim bar that grows into a conversation while in use and folds back with one button. Settings, attachments, agents and history are small icon buttons inside it. While folded it still shows a run at work, its Stop, and a proposal that waits.
5. Icons to save space, each with its name on hover and on focus. Words stay where an icon would be guessed at (setbacks, FAR, coverage, massing have no common sign).
6. Components, interaction and states at the level of Figma. Built to last, not a fashion.
7. The page always fills the window and **never moves or scrolls** as a page. Nothing overlaps, nothing is cut off, at 1440 × 900, 1280 × 800 and 1024 × 768.
8. Every present feature is kept.

## Rules of behaviour
- A panel opens by click, touch and key. It folds on a click outside **unless** it is pinned, holds typed text, or a tool has unfinished work (then it says so). Hover may preview; it is never the only way. Esc folds the top one.
- Selecting something shows its values in the least disturbing way; the drawing never jumps under the pointer.
- Broken rules and permitted or not stay visible when Rules is folded.
- "Planned tools" stay hidden until asked for.
- Light and dark, both complete. Dark is the first one seen.
- Lengths in imperial are written 12′-6 1/2″, never decimal feet. Areas in m² or sq ft with two decimals. The sample is metric with a switch.
- The words are items, elements, components. **Never "block".** Labels on the drawing are in CAPITALS, just below their item, never overlapping; annotations are off until one click. Empty tables say "No items yet".
- The application never says that a design "complies": it says permitted or not permitted by which rule, and marks unverified values.
- Real text and real figures from the sample only. No filler, no invented figure.

## What must work by clicking
1. Open the project: the plan and massing drawn from the sample (SVG for the plan; for 3D a clean isometric in SVG or plain canvas from the same coordinates). Pan, zoom, switch between Plan, 3D and both.
2. Every feature of the inventory is present in its place, as a real control. Those that would need the core may show a short, honest result state; none is a dead button without a word.
3. Choose an element: its values, edit one, undo.
4. A room tool with unfinished work, showing that its panel holds.
5. Rules, with one broken limit; Issues; the Programme table; Report; Settings; the command line.
6. The chat: type a request; a run works (steps by named agents), can be stopped; three options come back with figures from the sample; keep or discard; fold and unfold in every state. Attach, agents, history and settings open inside it.
7. A page of states: `states.html`, every component in every state, dark and light.

## Form
- A folder with `index.html` that opens by a double click with no network: plain HTML, CSS and JavaScript, no build, no framework, no outside request. Icons as inline SVG from one allowed set (Tabler MIT, Lucide ISC, Phosphor MIT) with its licence text in the folder. Fonts: files under the OFL, unchanged, with their licence, taken from the npm packages `@fontsource/*` or `@fontsource-variable/*`; or a good stack of system fonts.
- `design-systems/<A|B|C>/design-system.md`: principles; tokens in three layers (raw, meaning, component) for colour, type, spacing, radius, height, motion; the icon rules; every component with its states and its behaviour; the do and don't. The tokens are the ones the prototype really uses, in one `tokens.css`.
- `prototypes/<X>/where-everything-is.md`: a table with every feature of the inventory: feature, where it is now, where it goes, clicks to it.
- Its own character: do not make the three look alike. No stock look: no gradient cards, no glass over figures, no neon on black.
- Copy no design, icon arrangement or text of any product. Forma: never look at any source of it.

## Test your own work before you hand it over
With Playwright from the repository's `apps/web/node_modules` (script in your own folder of the scratch area, not in the repository, run headless): open `file:///…/index.html` at the three sizes, dark and light; click through all of the list above; assert that no element of the frame overlaps another or leaves the window, that no text is cut (`scrollWidth > clientWidth`), that the page does not scroll, and that the console is clean. **Look at your screenshots yourself** and repair what is ugly, not only what is wrong. Save the good ones to `screenshots/prototype-<X>/`.
Change nothing in the repository. Leave no process running.
