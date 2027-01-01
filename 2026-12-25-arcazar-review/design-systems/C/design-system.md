# Design system C: the best mix

Used by `prototypes/C`. The values are in `tokens.css` beside this file; it is the same file the prototype loads. Every component can be seen in every state in `prototypes/C/states.html`.

## 1. Principles

1. **The top row does, the left panel knows, the right side shows the chosen thing, the bottom talks.** Each thing has one home. When a new thing arrives, ask which of the four it is.
2. **The frame is fixed; panels are guests.** Nothing opens by itself. One panel at a time. Pinned, the model makes room for it; not pinned, it lies over the model.
3. **Answer first.** The first line of a panel answers its question: permitted or not, how much is left, what is missing. The working is below, folded.
4. **Kept is quiet, broken is loud.** A limit that is kept is grey. Colour is spent on what is broken.
5. **Say a caution once.** One line, at the place where it can be acted on, never again beside every figure.
6. **Guidance near the hand.** A tool explains itself in one strip above the drawing, with its sizes in the same strip.
7. **Words before signs.** When the row is narrow the pictures go first and the words stay. Only signs everybody knows stand alone, and each has its name on hover, on focus and on holding.
8. **The drawing is the picture.** The frame is grey so that the plot, the rooms and the limits carry the colour.

## 2. Tokens

Three layers. A component reads layer 3 or 2. It never reads a raw colour, and no colour is written in `app.css`.

| Layer | Holds | Example |
| --- | --- | --- |
| 1 Raw | the greys and the three hues, the steps of space | `--madder-400`, `--s4` |
| 2 Meaning | what a value is for; the only layer that changes between dark and light | `--accent`, `--broken`, `--ink-2` |
| 3 Component | sizes of the frame; the only layer that changes with window, density and touch | `--rail-w`, `--panel-w` |

### Colour

| Raw family | Use |
| --- | --- |
| Basalt, 14 greys, very slightly warm | frame, panels, ink, elements |
| Madder, the rose dye of old architects' ink | the one confident colour |
| Signal, orange-red | a broken limit, a value that cannot be read, work that failed. Nothing else |
| Ochre | "Look at this": a person should judge |

| Meaning | Dark | Light | Use |
| --- | --- | --- | --- |
| `--ground` | basalt 800 | #e6e3e4 | round the plot |
| `--sheet` | #353132 | #fbfafb | the plot |
| `--frame`, `--panel` | basalt 900, 850 | white | top row, rail, status line; panels |
| `--ink`, `--ink-2`, `--ink-3` | #f1eeef, basalt 300, #a39b9f | #1c1a1b, #4d4649, #686064 | figures; words; notes |
| `--ink-off` | #7d7579 | #8b8387 | disabled only |
| `--accent` | #ea6a9f | #b3245f | current stage, tool in hand, main button, limit stop, selection, setback lines |
| `--broken` | #ff9478 | #b0300c | broken |
| `--look` | #e2b659 | #7d5400 | look at this |

Madder never means wrong; signal never means chosen. Each also has a sign or a word, so colour is never the only difference. Measured by script over 96 pairs: the lowest text contrast is 4.8 to 1 (needed 4.5) and the lowest sign contrast 3.28 to 1 (needed 3).

### Type

One family, Archivo (OFL), a variable font with a width axis. Width does the work a second family would do.

| Token | Size | Width, weight | Use |
| --- | --- | --- | --- |
| `--type-figure` | 21 px (18 at the right side) | 88 %, 600 | the answer of a panel |
| `--type-title` | 15 px | 114 %, 640 | titles |
| `--type-body` | 13 px | 100 %, 400 | text |
| `--type-label` | 12 px | 100 %, 520 | buttons, notes |
| `--type-caption` | 11 px, the smallest | 70 to 84 % | rail, clauses |

Figures are tabular, so columns line up. Capitals are for labels on the drawing only.

### Space, radius, height, motion

| Kind | Tokens |
| --- | --- |
| Space | `--s1` to `--s8`: 2, 4, 6, 8, 12, 16, 24, 32 px. 12 is the edge of a panel |
| Radius | 2 px cell, 3 px control, 10 px guest. Only the chat and menus float, so only they are round |
| Height | nothing in the frame has a shadow; `--shade` is for what lies over the model |
| Motion | 90 ms for an answer to a press, 180 ms for a panel; none if the computer or Settings asks for less motion |

### Sizes

| Token | 1240 px and wider | Narrower | Touch |
| --- | --- | --- | --- |
| `--top-h` | 40 | 40 | 48 |
| `--rail-w` | 54 | 48 | 60 |
| `--status-h` | 26 | 24 | 44 |
| `--chat-bar-h` | 42 | 40 | 52 |
| `--panel-w`, wide | 300, 470 | 288, 440 | same |
| `--values-w` | 272 | 256 | same |
| `--target` | 28 | 28 | 44 |

## 3. Icons

Tabler Icons 3.62.0 (MIT), outline, drawn in the page, line 1.6 on a 24 grid, shown at 13 to 20 px. Six signs were drawn for Arcazar in the same line: setback, envelope, bays, mark, limit, north. One sign has one meaning in the whole application. A sign alone always has a name for a screen reader and a tooltip with its key. No filled signs, no colour in a sign, no emoji.

## 4. Components

| Component | States | Behaviour |
| --- | --- | --- |
| **Button** (word and sign, sign alone, quiet, link) | normal, hover, focus, pressed, chosen, disabled, loading | A disabled button can still be reached and says why. Chosen in madder is for the tool in hand; a thing merely shown or hidden is grey |
| **Main button** | normal, hover, focus, pressed, disabled | One in a group. Its word says what will happen: "Keep this", never "OK" |
| **Stage** | normal, hover, focus, chosen | Changes the tools of the top row. Never opens a panel, never hides work |
| **Top row** | wide, words only, short words, More | The page measures the row and takes the first arrangement that fits. Select, Measure, Undo and search never move |
| **Rail box** | normal, hover, focus, open, count, broken count | Opens its panel, a second press folds it. Keys 1 to 7 |
| **Panel** | open, pinned, ending above the chat bar, holding, loading, empty, fault | Holds itself open while an outline is unfinished or typed text is not applied, and says so |
| **Fold** | closed, open | A title with the count at its right |
| **Field, list, tick, switch, choice** | normal, hover, focus, empty, cannot be read, disabled | A number is written with its unit and accepts any unit. Enter or leaving applies. A bare number is in the unit of the project. What cannot be read is refused in a plain sentence that shows how to write it, and the value before comes back |
| **Limit scale** | kept, broken | Our own mark: a scale like the one on the drafting table, with a stop at the limit. The part past the stop is signal, and the words say by how much |
| **Verdict** (status line) | permitted, broken, not known, no bye-law, no plot | One line at one place; a press opens Rules. Every element is held against the plot line and the setbacks as well as the three limits, also while it is dragged. While a fact is missing it names the fact, and never says "Permitted". "Unverified" stays until a person has checked the clauses |
| **Strip of a tool** | sizes, unfinished, tool waiting, message, fault | Finish, Leave and the way back are in the strip. Changing the tool with work unfinished asks first |
| **Values at the right** | item, edge, room, several items | Only while something is chosen. Holds the tools that need a chosen thing |
| **Chat bar** | at rest, typing, works, stopping, waits, finished, stopped, failed | Folded it still says what is going on. Stop is always one press. It never moves: a panel that would reach under it ends above it. It can go to the right side |
| **Option card** | normal, shown, recommended, on a condition | Same figures in the same order. An option on a condition is kept with "Keep it all the same" |
| **Issue** | open, repair proposed, dismissed, none | The repair is shown in words before it is kept; dismissing needs a reason |
| **Menu, finder** | closed, open, found, planned only, nothing found | The finder lists every control and every planned tool by name |
| **Label on the drawing** | off, on, too small to fit | Capitals just below the item, inside for a room. If it would lie over another it is left out and counted |

## 5. Do and don't

| Do | Don't |
| --- | --- |
| Put a new control into one of the four homes | Add a second bar, or a second way in the same view |
| Say "Permitted, unverified" with the clause | Say a design "complies" |
| Write "No items yet" and the next step | Leave an empty table |
| Show the figure, then what is left | Show a coloured percentage alone |
| Use madder once in a group | Colour a heading or decorate with madder |
| Write areas with two decimals, feet as 12′-6 1/2″ | Mix units on one page |
| Keep planned tools behind their one switch | Put a control on the screen that does nothing |
| Say items, elements, components | Say "block" |

## 6. Licences

Archivo: SIL Open Font License 1.1. Tabler Icons: MIT. Both texts are in `prototypes/C/licences/`.
