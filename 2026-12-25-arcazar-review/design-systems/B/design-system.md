# Design system B: the bottom band

An instrument for reading and setting a building. The drawing has the page; everything else stands on one line at the foot of it.
Live reference: `../../prototypes/B/states.html` (each component in its states, dark and light). Tokens: `tokens.css`, the same file the prototype loads.

## 1. Principles

1. **The hand finds a box where it left it.** Ten boxes with fixed widths, fixed to the outer corners: making on the left, reading on the right. No window size, open box or chat moves them. Keys 1 to 0 follow the same order.
2. **Three columns that cannot meet.** Left box, chat, right box each have their own column. They are kept apart by their widths, not by one covering another.
3. **Answer first, detail folded.** A panel opens on at most four figures or tools. The rest is in named folds, and each fold shows its present value while closed.
4. **The accent means live.** It marks what is chosen, being drawn, running or waiting for a person. It never decorates and never marks the main button.
5. **Red means broken, and nothing else.** A caution is said once, in words, in the place where it can be acted on.
6. **The drawing keeps still.** Opening a box, opening the chat or choosing an item never changes its place or its scale: what opens covers a part of it. A press on Fit while the chat is open puts the drawing in the room above the chat.
7. **Unfinished work holds its box.** A click outside folds a box unless it is pinned, holds typed text, or has a drawing under way. The box says which.

## 2. Tokens

Three layers. A component uses only meaning and component tokens for colour, never a raw one.

### Colour

| Raw | Used for |
| --- | --- |
| `--slate-0` to `--slate-950` | The neutral scale: frame, panels, fields, page |
| `--sight-300, 400, 700, 800` | The accent. 300 and 400 on dark, 700 on light |
| `--fault-300, 500, 700` | Broken. 300 and 500 on dark, 700 on light |
| `--tone-…`, named by their value | Tones between the steps, for the drawing, lines and grounds |

| Meaning | Says |
| --- | --- |
| `--stage`, `--frame`, `--panel`, `--field`, `--raised` | Page, bars, open boxes, places to type, the chosen one of a few |
| `--hover`, `--pressed` | Answer to the pointer |
| `--line`, `--line-strong` | Division; edge of something to press |
| `--text`, `--text-2`, `--text-off` | Words; quieter words; not available |
| `--live`, `--live-text`, `--live-ground`, `--on-live` | Live edge, words, ground, and mark on a live ground |
| `--fault`, `--fault-text`, `--fault-ground` | Broken edge, words, ground |
| `--act`, `--on-act` | The one main button of a panel: the strongest neutral |
| `--ink`, `--ink-2`, `--ink-3`, `--plot`, `--road`, `--mass`, `--sketch` | Line weights and grounds of the plan |
| `--room-live`, `--room-sleep`, `--room-wet`, `--room-serve` | Rooms by kind, by tone and not by hue |
| `--face-top`, `--face-a`, `--face-b` | The three faces of the 3D view |

### Type, spacing, shape, motion

| Tokens | Value | Rule |
| --- | --- | --- |
| `--font` | Sofia Sans Semi Condensed, variable | One family. Narrow enough for figures in a 328 px panel. Figures are always even in width |
| `--t-12, 13, 14, 16, 20` | px | 14 is the text, 13 is help, 12 the smallest, 20 the title of a full page |
| Weight | 400, 600, 650 | 600 for figures and what is chosen, 650 for headings |
| `--s-2` to `--s-24` | 2, 4, 6, 8, 12, 16, 24 | The spacing scale. 12 is the inner edge of a panel |
| `--r-2`, `--r-4`, `--r-round` | 2, 4, 99 px | Controls; the free corners of a panel; chips and counts only |
| `--d-fast`, `--d-draw`, `--e-draw` | 90 ms, 170 ms | A panel rises out of the band once. Nothing else travels. 0 ms when reduced motion is asked |

### Component sizes

| Token | Mouse | Touch |
| --- | --- | --- |
| `--top-h` top line | 36 | 48 |
| `--band-h` band | 48 | 56 |
| `--hit` press target | 28 | 44 |
| `--row` row (36 in the comfortable setting) | 30 | 44 |
| `--box-w`, `--box-w-right`, `--box-w-rules` | 64, 56, 104 | the same |
| `--side-w` column of a side panel | 328 | the same |
| `--chat-w` column of the chat | up to 560, 352 at a 1024 page | the same |
| `--chat-h` | up to 320 or 38% of the page | the same |

## 3. Icons

- One set: Tabler Icons 3.62.0, MIT, unchanged paths, drawn inline. Line 1.6, 18 px, in the colour of the words beside them.
- An icon stands alone only for undo, redo, zoom, fit, theme, help, account, pin, fold, and the tools of the chat bar. Each has a name for screen readers and a tip with its key. Every other icon has its word.
- One icon has one meaning in the whole application.

## 4. Components

| Component | States | Behaviour |
| --- | --- | --- |
| **Box on the band** | normal, hover, focus, pressed, open, holds work (dot), count | Press to open, press again to fold. One open on each side; the next one takes its place |
| **Rules box** | kept, broken, not known, hover | Its face is a gauge: coverage, area, height, and one word. Read without opening |
| **Panel** | normal, pinned, holds work, empty, loading, fault | Stands on the band in its own column. Escape folds it. The corner resizes it inside its column |
| **Wide sheet** (Programme) | normal, narrow | Uses the middle while the chat is folded. Goes back to its column, with fewer columns shown, when the chat opens |
| **Fold** | closed with its value, open, hover, focus | Shows its answer while closed |
| **Button, main button** | normal, hover, focus, pressed, disabled, loading | At most one main button in a panel. Its words say what happens |
| **Icon button, switch** | normal, hover, focus, pressed, on, disabled | On is shown by colour and by `aria-pressed` |
| **Tool** | normal, hover, focus, pressed, in use, disabled | Shows its key. A second tool waits in a queue if a drawing is unfinished |
| **Field** | normal, hover, focus, empty, disabled, error | Enter or Tab applies, Escape gives back the old value. An error says how to repair it and what value stands, under the field. A size is read whole, with its unit (m, cm, mm, ft, in, 12′-6 1/2″), or refused: never a part of it |
| **One of a few, tick, chip** | normal, hover, chosen, focus | Up to five choices side by side; more use a list |
| **Limit** | kept, broken | What is drawn, what is allowed, what is left, and the clause. A bar shows the share |
| **Unverified mark** | shown, absent | A small open ring after a clause no person has checked. Explained once in the panel |
| **Values tag** | element, sketch, room, broken | Stands beside the chosen item with a thin line to it, never on it. Gives way when the Values box is open or no place is free |
| **Pointer hint** | next step, live size | Beside the pointer while a tool is in use |
| **Chat bar** | rest, asking about an item, working, waiting, stopped, server away | One line while folded. It always shows a run at work with Stop, a proposal that waits, and "Stopped" after a stopped run until the next one |
| **Conversation** | empty, working, options, stopped, could not finish | A proposal is an option of its own. The person keeps it or discards it, and can go back |
| **Saving words** | saved, saving, offline, not saved, sign in again | Quiet when all is well, red with a cause when not |
| **Item on the drawing** | normal, focus, chosen, sketch, option, setback broken | A sketch is dashed. Annotations are off until asked for, in capitals just below the item |
| **First step** | shown, gone | An empty project shows its first step in the middle of the drawing. It goes as soon as a box, a tool or the chat is opened |
| **Message** | shown, with undo | Says what was done, at the top left below north, clear of the plan and the bars. It goes by itself |
| **Full page** | normal | Settings, projects, bye-laws, planned tools. The way back is always at the top right |

## 5. Do and do not

| Do | Do not |
| --- | --- |
| Put a new tool into the box of its subject | Add an eleventh box, or a floating bar |
| Give a new right or left panel the 328 px column | Let a side panel enter the column of an open chat |
| Write "Height is over the limit, by 1.00 m" | Write "complies" or "compliant" |
| Write 12′-6 1/2″ in imperial | Write decimal feet |
| Write "No items yet" and the first step | Leave an empty panel without words |
| List planned tools on their one page | Show a dead button beside a working one |
| Use the accent for what is live | Use it for headings, links or main buttons |
| Fit the drawing when the person asks | Move it because a panel opened |
