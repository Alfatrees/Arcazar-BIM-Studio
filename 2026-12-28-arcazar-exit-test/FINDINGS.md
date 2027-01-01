# Findings, from 28 December 2026 (exit test and the whole application)
All are recorded first; the plan of repairs comes after (the owner's rule of 27 December).
Weight: S serious (wrong figure, lost work, crossing, a step that cannot be finished), M medium, L low.

## Bye-law
- F1 M: an official order is not in our database: no. 1150142/2025/8-3099/208/2025 of 21 Nov 2025, 22 points (gdaghaziabad.in, 22-11-2025.pdf). S4 item 6 cites it.
- F2 M: its point 10 lets row houses also build on 40% of the rear setback (3.2.4.1 Note-1). Largest ground coverage of plots 1, 2, 3 becomes 193.20, 290.40, 342.63 m²; the application says 186.00, 264.00, 327.71 (careful, but too low). Condition: no stilt floor.
- F3 M: the bye-law in English and in Hindi differ: affordable group housing, built-up, road from 18 m: base ratio 2.00 (English p.52), 2.25 (Hindi p.73); commercial, non-built-up, 12 to below 24 m: largest 3.50, Hindi also 3.60 (p.76, 125); group housing parking band.
- F4: base floor area above 300 m²: the text allows two readings, in Hindi too; none of seven official papers decides. Plots 2, 3, 5: 832.5/802.5, 788.75/758.75, 2970/2800. The sheet stands on the higher one, the careful reading is the lower. FOR THE OWNER.
- F5 L: the title line reads "Byelaws 2025, 2025 (PRF3)".
- F6 M: 16 Feb 2026 order (1236228/2026): inside Hi-Tech, Integrated or UP Township projects a township policy may prevail; the application does not say so.
## Screen
- F7 M: Rules panel: while its figures load, the headings move; a click on "Figures" can be lost (GitHub run 52284910543, new-panels "Rules folds the figures").
- F8 L: the list of projects writes dates as 12/28/2026, the American way.
- F9 ?: a new project took more than 10 s to open once (plot 5).
- F10 M: the chat bar at the bottom covers the front side's letter and size after Fit (picture plot-3.png).
- F11 L: the name of a chosen box is half hidden behind its lower handle (17-box.png).
- F12 M: 300 of 264 m² on a 6 m road: "Over the limit", but not that nothing can be bought there (needs 9 m) and so what to do.
- F13 M: an element partly outside the plot (5 of 60 m²): Limits say ground coverage 60.00 m², Figures say footprint 55.00 m² and coverage 0.42 (55/132). Two answers to one question.
- F14 M: a single-unit house may have three storeys (4.1.1(ii); S4 item 7 settles it). The panel prints "three floors at most", but with 4 or 5 floors drawn it still says no limit on floors is broken.
- F15 L: a message at the foot starts with a small letter: "set the sketch's floors and floor height before promoting it to an element"; it does not take the person to the field.
- F16 M: Grid: "click inside an element", but the grid starts at the clicked point; from the middle, half of it lies outside the element (30-rooms.png). An architect expects it to start at the element's corner, or to be told that the click is the first crossing.
- F17 L: with rooms and a grid at 1:124, the bubbles A and B lie on the rooms' handles and labels; C lies under the pin card.
- F18 H (E7 not passed): the report of an ordinary house with a 17-room programme has 4 pages; E7 says two to three. Page 4 holds 6 rows and the closing note. Figures, unverified marks and wording are right (report-plot-1.pdf).
- F19 M: report, plot plan: the name BOX stands outside the box, in the front setback; the front side and the road are not named; the setback distances are not written; the rooms are not drawn on any plan.
- F20 L: report, programme: "Room" and "Space type" repeat the same words; "Department" is an empty column.
- E6: orbit of plot 1 in 3D: 514 frames, median 16.7 ms, 95% under 16.8 ms, worst 66.7 ms.
- E2 by bearings: villa, 8 sides, 1,403.59 m² (study 1,403.5), closing error 0.022 m told to the person. F21 L: the two 'Start' fields of that form have no accessible name.
- F22 M: villa plan: two of the setback names (sides D and H) stand without their figure; four others are moved to a key (40-villa-rules.png).
- F23 L: villa: 'three storeys at most ..., with stilts' reads as if stilts were required; and the sheet writes 'clause 4.1.1; clause 3.2.4.1 allows four' without saying which rules.
## Sitting 1 ended; application stopped
## Sitting 2 (E8), villa brief, agents on the owner's Claude subscription: under 2 minutes, 269,553 of 1,500,000 tokens; stopped at the approval card, drawing unchanged (FAR 0.00)
- F24 H: "Show on the drawing" leaves the chat open over the drawing: the option shown is covered (47-pair-shown.png). It should fold, or keep to one side.
- F25 H: "Compare side by side" opens a low window half behind the chat; first column empty, third cut off, no figures in sight (48-compare.png).
- F26 M: the answer is one long wall of text in the chat (about 1,500 words). Short answer first, the rest folded.
- F27 M: "Look at this: You wrote '14', and no check covers it" (the girl's age), '9' (the boy's age), 'three options': noise for a designer.
- F28 M: both options are 60 to 66% over the programme (782 and 753 m² for 470 m²), since all floors of an element are alike. The agent says so, but an architect would want a smaller upper floor.
- F29 L: "Floor area ratio: base 1.58 m²" (a ratio has no unit); "3 of 6 tasks made an option" is not the designer's language; "each ... No count was given: 1 is taken" stands on nearly every row.
- F30 H: one brief gives a programme AND building options, but only one card can be kept: after "Keep" on the programme the run closes and the options are gone, without a word (52-kept.png). The architect must ask, and pay, again.
- F31 M: no message says "Kept; Undo takes it back" after Keep.
- E14: worked_up.rs 3 passed (this session). F30 note: B0.7 section 'the run waits: keep one option' is the specified behaviour; 'Earlier work' offers 'Go back to the earlier option' but not the two unkept options.
- Second run (two options from the kept programme): 81 s, 196,492 tokens. Options 561.12 m² and 552.96 m² for 411.10 m² of rooms; honest about terraces, cars and garden it could not make. KEPT: "Wide, low villa": shallow row along the front, garden behind, roofs for terraces, light from two sides; 0.39 = 552.96/1403.59, 0.26 = 368.64/1403.59.
- F32 H: Undo after Keep takes back only the agent's last small step (FAR 0.39 to 0.46), not the choice; the guide in docs/phases/B0.md promises "Undo takes it back". "Go back to the earlier option" (in Earlier work) is hard to find.
- "Go back to the earlier option" works whole (FAR 0.00) and offers the two options again.
- Third run (the biggest building): 27 s, 2,222.41 of 2,224.49 m² on 4 floors, warned by itself that 4 floors stand against "three storeys at most". DISCARDED for that reason: a single family house may have three storeys (4.1.1(ii)). Drawing unchanged after Discard. F33 M: the warning is a note only ("Keeps every rule that was checked"), the same gap as F14.
## Research for a city outside the database (E3, B0.6 V8), Jaipur, on the owner's plan: 4 calls, 7,064 tokens, no value
- F34 H (E3 not passed; blocks B0.6 V8 also with a key): the research asks a model that cannot open the web to quote clauses with links. The model says so honestly ("no document or web access in this session") and gives no values. Neither claude_code.py nor claude_api.py gives a web search. Raw answers: ask_research.py.
- F35 M: that honest "nothing found" reaches the person as "the model's answer was not in the research format" (empty instrument and date fail the strict reader; an extra "note" too).
- F36 M: the server can research an uploaded bye-law, but the screen has no place to hand one in.
## Sitting 3 (E9), planted faults, throw-away copy
- F37 H (defect): after "Keep" on the repair of the open plot boundary (faults 15, 12, 4, 1, 9 planted) the screen is replaced by "Something went wrong in the browser: The core could not run: Error: null pointer passed to rust" (70-core-crash.png). The repair was saved; a reload brings all back. Seen once so far.
- F38 L (test tool only): planting 4 and 5 together with 1, 12, 15, 9 answers 500 (StopIteration in the planter).
- The wrong total in the elements table (fault 9) was found only at the second look, not on opening.
- F37 cause, repeated with fault 1 alone (steps/57.mjs, worker answers recorded): (a) the core panics ("RuntimeError: unreachable") on a plot whose boundary is open, in the questions `views`, `annotations.sheet` and `site.sides`; it must answer with an error. (b) apps/web/src/state/worker/handler.ts `close()`: `open?.free()` throws after a panic, so `open = null` is never reached and every later call meets a dead model ("null pointer passed to rust"), and reopening cannot heal it.
- F39 L: 495 empty folders arcazar-ai-* (4 files among them) and 166 arcazar-local-home-* stand in the computer's temp folder, left by earlier runs and tests (newest 28 Dec 02:20). Today's runs left none.
- Tour of the new screen: views, ten panels, tabs: all open and say what they are; planned tools grey with their phase. F40 L: four windows: the pin card and the unverified line cover part of the small plan; the pointer of the elevation line stands under the map credit (n03-four.png).
- F41 M: changing the theme: for at least 0.9 s the drawing ground keeps the old colour while lines and lettering have the new one; the plot boundary cannot be seen meanwhile (n33-dark.png). Afterwards right.
- F42 M: "Project information and units", Apply: two steps in the history (a rename to the same name, then "Set values"); one Undo leaves the project in feet and inches.
- F43 L: Activity shows "view.set", a name of the code, for a drawn section line.
- F44 L: phone, 390 px: the unverified line lies over the dimension of side C, the name of the section is cut at the edge, the pin card covers a third of the top.
- Feet and inches agree with hand figures: 12 m 39'-4 1/2", 20 m 65'-7 3/8", 4.77 m 15'-7 3/4", 5.77 m 18'-11 1/8", 240 m² 2,583.34 sq ft. No page scrolls at 1440, 1024 or 390.
- Tour of all Concept tools (project "All tools", 60 x 50 m): bubble, free shape, move a corner agree with hand figures (L of 176 m², corner moved 4 m: 192.00 m²).
- F45 M: Element on a sketch without floors: "set the sketch's floors and floor height..." starts small, asks also for the height that is filled in (3.000 m), does not say where; the little box with Floors stands beside another object (the bubble), not at the shape (t04-element.png).
- F46 M: Programme as a whole window: the form "Room list" stretches over the full width (fields 1,350 px, the button too); an order nobody can scan (t10-room-list.png).
- F47 L: "Not done: there is no programme yet" is shown on opening Room list, before anyone did anything.
- Element of 2 floors: 384.00 m² built, FAR 0.13, coverage 0.06: right by hand. House template: rooms add up to 169.20 m², circulation 16.92, gross 186.12: right by hand. Moved element, everything undone, everything redone, reload: same figures and place.
- F48 L: Undo and Redo never turn grey: 40 presses were taken though the project has fewer steps; nothing says "nothing left to undo".
- F49 L: The Parameters panel of a drawing object stays open over the Programme window and takes a fifth of it.
- F50 L: Ctrl+A outside a field selects every word of the screen (all blue); in a drawing program it should select the objects or do nothing.
- Suite of planted faults: 180 passed in 13 min 56 s.
- F51 H: a plain question in the chat ("How large is the living room, and what share of the ground floor is it?") ends with "Could not finish. No option was made. No agent was given work." (3,783 tokens). The field says "Ask Arcazar AI". In a project without a bye-law the question is refused outright (backlog 165a).
- Stop works: stopped at 4 s, ended at 10 s, says "Stopped", drawing unchanged.
  (F51: no specification of B0 promises answers to questions; the message must at least say so and what to do instead; answering is a proposal for B1.)
- F52 H: B0.24 V16 (189 of 189 controls, each with its browser test on the new screen) is not met: 70 covered, 119 missing, of which 34 are only a twin button of tested work (checklist-189.md, by a fresh helper that read the tests). V22 names tests that mostly run on the old screen.
