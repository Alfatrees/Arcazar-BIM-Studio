# Design system A: The Left Wall

For the prototype in `prototypes/A`. The tokens named here are the ones the prototype uses, in `prototypes/A/tokens.css`; a copy stands beside this file. Every component in every state is drawn in `prototypes/A/states.html`.

## The idea

The screen is a drawing sheet. The model has the sheet; the tools stand on its margins, flush with the edge.

- Top left: the branding line, and one toolbar under it.
- Left: the wall, nine named boxes. A panel is drawn out of the wall like a drawer.
- Bottom right: the title panel, where an architect looks for the facts of a sheet.
- Bottom middle: the chat.
- Right: empty until something is chosen.

**Line weight says the state.** This is the one bold rule, taken from the drawing office. A thin line divides. A thick line cuts. What is open or chosen gets the thick line; nothing gets a shadow. When a panel opens, one thick line runs round the panel and its box, so the two read as one thing.

## Principles

1. One home for each thing. A second door needs a reason (today: names, theme and units have a quick switch and a full setting).
2. The answer first. Each panel opens with its three figures. What is set once is folded below.
3. Say caution once. "Unverified" stands in the title panel and at the top of Rules, not beside each limit.
4. Red pencil is for broken rules only. A kept rule has no colour.
5. The next step is written beside the pointer.
6. Nothing opens by itself. The one exception is the values at the right, when a thing is chosen.
7. The fixed tools never move. Only the part after the thick ink line changes with the work.

## Tokens

Three layers. Components read layers 2 and 3, never layer 1.

### Colour: raw to meaning

| Meaning | Dark | Light | Used for |
| --- | --- | --- | --- |
| `--sheet` | graphite 900 #191b1d | paper 200 #e9e1cd | road, own pages |
| `--plate` | graphite 800 #202326 | paper 100 #f3edde | ground of the drawing |
| `--frame` | graphite 750 #272b2e | paper 50 #fcf9f0 | every bar, box and panel |
| `--field` | graphite 900 | white | fields |
| `--hover` | graphite 700 #31363a | paper 200 | under the pointer |
| `--rule` | graphite 600 #454b50 | paper 300 #d2c8af | thin dividing line |
| `--edge` | graphite 500 #7d8489 | paper 500 #8b826c | outline of a control |
| `--cut` | chalk 300 #b9b6aa | ink 900 #1c2533 | thick line round what is open |
| `--text`, `--text-2`, `--text-off` | chalk 100, 300, 400 | ink 900, 600, 500 | words; second words; hints in fields |
| `--ink`, `--ink-wash`, `--on-ink` | #a9bdf2, #2d3547, graphite 900 | #243f8f, #dfe2ea, paper 50 | the accent, its tint, words on it |
| `--broken`, `--broken-wash` | #ff9080, #45282a | #ad2418, #f6dcd2 | a broken rule, an error, Stop |
| `--look` | #e4ba68 | #7d5200 | "Look at this", and Required in Issues |

The drawing has its own set: `--draw-line`, `--draw-thin`, `--draw-ground`, `--draw-floor`, `--draw-hatch`, `--solid-top`, `--solid-a`, `--solid-b`.

### Type

One family, Archivo Variable (OFL, files unchanged). Its width does the work a second family would do.

| Token | Size | Width | For |
| --- | --- | --- | --- |
| `--type-title` | 600, 15/20 | 100 | panel names, the verdict |
| `--type-body`, `--type-strong` | 400 or 600, 13/18 | 100 | everything |
| `--type-small` | 400, 12/16 | 100 | second lines, clauses |
| `--type-box` | 500, 11/13 | 94 | names on the wall. 11 is the smallest size used |
| `--type-answer` | 500, 19/24 | 88 or 80 | the figures at the top |
| `.fig` | as its place | `--width-figures` 88 | every figure: even digits, columns to the right |
| on the drawing | 500, 11 to 14 | `--width-label` 78 | names in capitals |
| the brand name | 650, 14 | `--width-name` 112 | only there |

Capitals are for the drawing alone. Panels use sentence case.

### Space, line, corner, height, motion

| Group | Tokens |
| --- | --- |
| Space | 4, 8, 12, 16, 24 px (`--gap-1` to `--gap-6`) |
| Line | `--line-rest` 1 px, `--line-cut` 2 px |
| Corner | frame 0, controls `--corner-field` 2 px |
| Heights | branding 32, toolbar 36, box 48, control 28, chat 44, title panel row 28 |
| Widths | wall 68, panel 304, values 264, title panel 336 (314 when narrow), chat 440, 400 or 372 folded, up to 660 open |
| Motion | `--move-fast` 110 ms for colour, `--move-slide` 190 ms for a panel. Both are 0 with Reduce motion or the system's own setting |
| Comfortable | control 32, body 14/20 |
| Touch | control and title panel 44, branding and toolbar 46, box and chat 52 |

## Icons

- One set: Lucide (ISC; some from Feather, MIT). 18 px, line 1.5. North is drawn by us.
- A tool everybody knows may stand alone: undo, redo, select, measure, move, rotate, stretch, delete, close. Its name shows on hover and on keyboard focus.
- Box, Bubble, Shape, Room, Grid and all boxes of the wall carry their word always.
- Setbacks, coverage, floor area ratio and permitted are words, never icons.

## Components

| Component | States | Behaviour |
| --- | --- | --- |
| **Box on the wall** | normal, hover, focus, pressed, open, with a count, with a broken count | Click, touch or keys 1 to 9. A second press folds. Rules shows how many limits are broken, Issues how many things are open |
| **Panel** | folded, open, held, held by unfinished work, wider | Slides out from the wall, flush. One at a time. Folds on a press outside. Stays if it is held, if typed words are not applied, or while a shape is unfinished; the last two are said in its foot. While a drawing tool is on, clicks on the plan do not fold it. The right edge changes the width, 200 px and up. Covers the drawing, which never jumps; only Hold open refits the plan |
| **Toolbar** | tool normal, hover, focus, pressed, chosen, disabled | Undo, redo, select, measure and five drawing tools never move. After the thick ink line stand the exact fields of the tool, the actions of the chosen thing, or a waiting tool with Discard and Stay |
| **Values at the right** | none, element, room, sketch, with a broken limit, field error | Opens on a choice, folds with it. Name and figures on top, fields, then More. Enter applies, Undo takes back |
| **Title panel** | permitted, broken, not known, empty | The verdict line opens Rules. Until the area class and the road width are given it says which is missing, and no limit is shown; Rules asks for them there. Below it: level, zoom, scale, Fit, Snap, Names, units |
| **Limit** | kept, over | The figure in use, the figure allowed, a bar, what is left, the clause. Over: red figure, hatched bar, and words. Never colour alone |
| **Chat** | folded: at rest, working, a choice waits, stopped. Open: empty, working, stopping, choose, kept, discarded, finished, could not start, a request in line | Folded it still shows the step and Stop, or the choice that waits. Up to 55% of the height, then it scrolls. Attach, agents, earlier work and settings open inside it. The chosen thing goes along as a chip that can be removed |
| **Options** | shown, not shown | Side by side at once. The warning stands above the figures. Keep reads "Keep anyway" where a warning applies |
| **Issue** | normal, chosen | A press shows it on the drawing and brings out Fix and Dismiss |
| **Field** | normal, hover, focus, empty, disabled, error | The error says what to type. Lengths take 14.00 or 12′-6 1/2″ |
| **Main button, button, stop** | normal, hover, focus, pressed, chosen, disabled, loading | One main button in a panel at most |
| **Fold, row, tick, list, one of several** | as in `states.html` | Native elements underneath, so keys work without extra code |
| **Hint** | beside the pointer; under the toolbar when no pointer is on the plan | One short sentence. Read out by a screen reader |
| **Name on hover** | hover, focus | Can be pointed at, goes with Esc, shows the key |

## On the drawing

- Heavy line for walls, thin line for grid and sketches, long and two short dashes for the setback line.
- The strip between the plot and the setback line is hatched, so the setbacks are seen without a label.
- Rooms with water have a level hatch.
- Names are off until Names is pressed. Then capitals, below the item. A name that would touch another is left out, and Layers says how many.
- A press takes the element first; a second press takes the room under the pointer. Dragging a chosen element moves it with its rooms, wherever it is held. The name under the pointer is the thing a press would take.
- Edge numbers show only while Site is out, in squares; grid marks are circles.

## Keys

V M select, measure. B U P R G the five drawing tools. 1 to 9 the wall. / the chat. F fit. S snap. N names. F2 History. F4 folds everything and brings the last panel back. Esc folds the top thing.

## Do and do not

| Do | Do not |
| --- | --- |
| Put a new feature into the box that answers its question | Add a tenth box or a second toolbar |
| Start a panel with what is asked most | Start with the source or the settings |
| Use the thick line for what is open or chosen | Use shadow, glow or glass |
| Say "over by 1.00 m" | Use red for anything but broken, error and Stop |
| Write "permitted, unverified" | Write that a design "complies" |
| Keep the right side empty at rest | Open anything there without a choice |

## What the prototype only pretends

- The verdict, limits and layout checks use simple arithmetic written for this prototype, not the Rust core. The limits are known only for the sample plot of 572.00 m² with its front on edge 1.
- Agent runs are played back from the sample. The outlines of the massing options have the right area but were placed by hand. The sample holds two options; the third, "As it stands", is the present design.
- The map is not drawn, only the road.
- Files, DXF reading, address search and saving answer with one honest sentence and do nothing.
