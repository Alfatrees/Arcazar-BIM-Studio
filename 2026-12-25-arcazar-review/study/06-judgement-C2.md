# Judgement of prototype C2

Written on 2026-12-25 by a judge who did not make it. Score sheet: `03-score-sheet.md`. Every figure was measured by the judge's own scripts (`study/judge-C2/*.mjs`); pictures are in `study/judge-C2/pic/`. The author's scripts were used once, only to open every state quickly for the count of features. Nothing in the prototypes or the repository was changed.

## In short

**C2 scores 80.7 of 100.** C had 84.8 before its repairs. C2 is just inside "good" (80), is the best looking of the C line, and answers most of your wishes. It is **not ready to be copied as it is**. The first five faults below touch your approval, your typed plot, or a statement that is not true.

It loses to C on two lines: less room for the drawing (two rows at the top) and more things covered. These are partly the price of the full-width tools row you asked for.

## 1. Score

| No. | Line | Points | C2 | C* | Evidence for C2 |
| --- | --- | --- | --- | --- | --- |
| 1 | Features reachable | 20 | **20** | 20 | 280 of 280 controls of the application's list found. All of B01 to B94 found; four of them only after a repair, a second report or a kept option |
| 2 | Steps to the ten tasks | 20 | **20** | 20 | 37 presses against 63 today, 41% fewer (C: 35) |
| 3 | View left free | 15 | **11.7** | 12.8 | Folded 79.5, 76.9 and 75.5%: never the 85% asked |
| 4 | Nothing covered or cut | 10 | **2** | 4 | Four faults, 2 off each: nos. 9, 10, 11, 12 |
| 5 | Found without help | 10 | **7** | 8 | Snap, report and waiting proposal at once. A stopped run leaves no trace when folded. No tool is called Setbacks; it is "Front and roads" (the search finds it) |
| 6 | Keyboard and touch | 10 | **7** | 7 | Focus mark seen on all 70 stops tried; Keep needs no Tab. But the focus is taken while you type (no. 1), Esc applies a value (no. 6), key 0 is wrong (no. 18) |
| 7 | Reading size and contrast | 5 | **5** | 5 | No text under 4.5 to 1, none under 11 px, in 18 screens each at 1440 light and dark, 1280 dark, 1024 light |
| 8 | Every state drawn | 5 | **4** | 5 | Full page in light and dark. But the field "Cannot be read" is shown there and never appears in the prototype |
| 9 | Character and calm | 5 | **4** | 3 | One hand throughout, precise, the plan is the strongest thing. The signs without words in Concept are a crowd |
| | **Total** | **100** | **80.7** | **84.8** | |

\* C as scored in `05-judgement.md`, before its repairs. Checked quickly: its folded chat no longer slides (487 px before and after opening Rules), so C today would score higher on line 4. It was not scored again. Lines 5 and 9 are opinion. The judge had read the code, so line 5 is not a true first sight.

### Share of the page left for the model, per cent

| Size | Folded | Rules open | Rooms open | Chat open | Rules, Parameters and chat |
| --- | --- | --- | --- | --- | --- |
| 1440 x 900 | 79.5 (C 87.0) | 62.2 (68.0) | 54.7 (57.2) | 70.9 (78.4) | 35.1 |
| 1280 x 800 | 76.9 (85.1) | 57.9 (64.0) | 50.2 (51.9) | 66.1 (74.3) | 26.7 |
| 1024 x 768 | 75.5 (85.3) | 53.1 (59.6) | 47.0 (46.3) | 64.2 (74.0) | one at a time |
| 820 x 1180 | 76.8 | 48.8 | 37.8 | 59.5 | one at a time |

### The ten tasks

| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | All |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 8 | 6 | 6 | 0 | 8 | 3 | 2 | 1 | 1 | **37** |

### Clean

The page never scrolls. No text is cut at 1440, 1280 or 1024. No errors, nothing asked from the internet. Opening a panel, choosing a thing or folding the tools row does not move the plan. On touch at 820 and 390 px the buttons are 44 px; only the faces of the view cube are narrower (35 px).

## 2. Your twelve requirements

| No. | Requirement | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Light, professional, pink, fixed frame, whole page | **Partly** | Light and dark are both good; the frame is fixed. But the plan jumps when a proposal arrives (no. 12), and Plan / 3D / Both and Rectangle / Outline show the choice in dark grey, not pink |
| 2 | A tab for each discipline, full-width tools row | **Met at 1440 and 1280** | 12 tabs, with Mechanical, Electrical, Plumbing and Fire apart. At 1024 six tabs stand behind "More"; at 820, ten |
| 3 | Planned tools always visible, grey, not selectable | **Partly** | Grey and not selectable everywhere. Visible: Concept 33 of 44 at 1440 (all without words), 22 at 1280, 8 at 1024; Site 0 of 7 at 1024 |
| 4 | Chosen very obvious, others faded | **Met** | Filled pink tool, pink bar at the open box, filled heading bar. Dark grey for some choices, as in line 1 |
| 5 | Dimmed grid that rescales | **Met** | 1 m to 5 m squares when zooming out; 5'-0" in feet. Drawing in feet does not follow it (no. 7) |
| 6 | Chat may cover the plan; shows done and in work | **Met** | "1 of 4 done. Now Massing designer... Next: Rule verifier", open and folded. A stopped run is forgotten (no. 14) |
| 7 | Sides A, B, C, D, front marked by you, 5 degrees | **Partly** | Front, side and rear are worked out; 4° joins, 6° makes a new side. But typed lengths are changed (no. 2), the road stays at the bottom (no. 4), and the 5° rule fails at the first corner (no. 13) |
| 8 | Name, then length x width; never overlapping | **Partly** | No two labels overlapped in 18 zoom steps, metric and feet. At the opening scale at 1440, 3 of 12 rooms show a name without size and 2 only a number. Grid lines run through names |
| 9 | Agent workspace, safety locked | **Partly** | Prompt, rules, tools, limits, versions, try-out: all there. The three safety rules are locked. But switching an agent off does nothing, and the checkers can be switched off (no. 8) |
| 10 | Bye-law questions as a form | **Met** | Says "Nothing goes to the authority"; an answer reads "By your answer: 2.25 ... Unverified"; no. 7 is marked "Translated from Hindi by Claude, not checked by a person". Faults 15 and 24 are in the form |
| 11 | English; no "block", no "complies"; feet and inches | **Partly** | All English; "complies" nowhere; no decimal feet. In a feet project the repair says "9.60 m" (no. 16). "Sheets and title blocks" is there: not a building element, your word is needed |
| 12 | No control that does nothing, no confusing double homes | **Not** | Agent switches, Target area (no. 17), Fix and report (no. 3). Issues stands twice, top right and left, with the same number |

## 3. All faults, by weight

Each was reproduced by the judge with mouse and keyboard. All start from a fresh `index.html` at 1440 x 900 unless said otherwise.

### First: these mislead, or act against you

1. **Typing the next request can approve a proposal.** Open the chat, type "Make it 5 floors", Enter. While it works, go on typing a second sentence at normal speed. When the run ends, the focus jumps to "Keep it all the same"; your next space presses it. Seen: five floors kept, height over the limit, half the sentence lost, and the rest of the letters changed the tool and the tab. Nobody approved it.
2. **The plot you type is not the plot you get.** Lengths are rounded to 5 cm. New project in feet, Sides and angles, 40' 90, 60' 90, 40' 90, 60' 90: the plan shows 40′-0 3/8″ and 60′-0 1/2″. In metres 10.03 becomes 10.05 and 20.02 becomes 20.
3. **"Fix and report" says things that are not true.** (a) Give the Garden pavilion 7 floors, Issues, Fix and report: it proposes "the **Main house** with 3 floors in place of 7", height 9.60 m, 528.00 m². Keep changes the pavilion; the real area is 576 m². (b) Make the Main house 25 m deep, Fix and report at Ground coverage: "One correction **keeps every limit**: 3 floors in place of 3". Keep it: all three faults remain.
4. **The road is drawn at the wrong side and with the wrong width.** Mark any side but the bottom one as front: the road stays at the bottom. Set the road along the front to 6 m and zoom out: the plan still says ROAD 12 m.
5. **Keeping a massing option or fewer floors deletes rooms without a word.** Massing options, "Keep it all the same": 19 rooms and the grid are gone; neither the card nor any message says so. Main house, Floors 1: 7 rooms gone, no message. Undo brings them back.
6. **Esc in a field applies what you typed.** Choose the pavilion, type 99 as the width, press Esc: the choice is cleared and the pavilion is 99 m wide. Esc should take it back.
7. **Drawing in feet snaps to half metres.** Feet project, Box, drag: the box is 19′-8 1/4″ x 19′-8 1/4″ while the grid shows 5′-0″. A round size in feet cannot be drawn by hand with Snap on.
8. **Switching an agent off does nothing, and the checkers can be switched off.** Agents: switch off Massing designer, Rule verifier and Quality checker. Ask for 5 floors: all three still work and are named. The page of the checkers says they "can never be talked round", yet offers the switch.

### Second: covered, cut or moving

9. **The buttons to keep an option are cut in half.** Massing options at 1440: when the options arrive, "Keep it all the same" and "Show" lie half behind the strip "Compare side by side, Discard all". The warning about the condition is out of sight below. At 1280 and 1024 the last figures of a proposal are hidden the same way.
10. **The strip of the tool covers the top of the plot.** Choose Box: the letter D and part of its length are hidden. After a message the strip has two lines and covers more. At 1024 a waiting proposal does the same.
11. **Size boxes empty the rooms under them.** Choose the Garden pavilion: Family lounge and Staircase lose name, size and number.
12. **The view jumps by itself.** Zoom in on the plan, ask for 5 floors: the screen changes to plan and 3D, your zoom is lost, and it stays so after Keep, Discard or Undo. Resizing the window, or going to Both and back, also throws the zoom away.

### Third: wrong or lost in a certain case

13. **A straight side counts as two if you start in its middle.** Sides and angles: 10 90, 25 90, 20 90, 25 90, 10 180. The result is five sides; E turns 0.0° into A. The 5° rule is not applied between the last and the first line.
14. **A stopped run leaves no trace.** Massing options, Stop, fold the chat: the bar is empty again.
15. **An error on a whole page is hidden behind the page.** Bye-law questions, Answer, "Keep the answer" with empty fields: nothing seems to happen. The message is drawn under the page. The same for a wrong limit of an agent.
16. **Metres in a feet project.** Feet, five floors, Fix and report: "Its height is then 9.60 m".
17. **"Target area" keeps nothing.** Choose an element, Questions about it, type 500, then answer the occupancy: the 500 is gone.
18. **Key 0.** The name on hover at Fit says key 0. Pressing 0 opens Activity. (Help says 0 on the number pad.)
19. **The first press after typing is lost in the top row.** Type a width for the pavilion and press 3D: the width is taken, 3D does not open. Press again and it does.
20. **More than five floors: levels without names.** Pavilion with 8 floors: the list of levels at the foot has three empty lines; Views says "undefined" three times.
21. **A chosen house cannot be dragged.** Press the Main house, then "Main house" in Parameters, then drag it: the view moves, not the house. Only the tool Move does it.
22. **"Leave out" is not obeyed in the chat.** Choose the pavilion, open the chat, take its chip away, "Make it 5 floors": the proposal is for the pavilion.
23. **A crossed plot is accepted.** Trace 0,0 / 15,20 / 15,0 / 0,20, Enter: a plot of 0.00 m², and it asks for the front.
24. **An answer to a bye-law question can be changed but not taken back.** There is no way back to the careful value.
25. **Rooms may overlap and stand outside the element without a note.** Level 2, Rooms and areas: three rooms drawn over each other and over the edge of the house; Rules and Issues say nothing.
26. **Numbers are read wrongly.** Agent, Minutes at most: 2.5 becomes 25, −5 becomes 5. Circle rate accepts "abc". Room list, Import "Store, -3, 10" gives a count of −3.
27. **The limits belong to the sample plot, whatever plot is drawn.** 40' x 60' plot: "Coverage 0% of **151%**", FAR 4.60. The pavilion's width says "Limit 56.57 m" on a plot 20 m wide: the setbacks are not counted. A sample, but the screen gives a clause and does not say so.

### Small

28. The sign for "Drag moves the model" in 3D is a warning triangle.
29. Grid lines are lettered A to D and plot sides A to E, side by side at the left edge.
30. "To submit" says 8 Broken while Rules says no limit is broken: the eight are rooms larger or smaller than asked.
31. At 1024, Site hides 9 of its 13 working tools behind arrows; View shows 6 of 20 at 1280 and 1024.
32. On a tablet the number at Issues floats loose above its sign.
33. When a side is marked as front, all letters change: you press B and it becomes A.
34. Far zoomed out, the square E lies partly over the grid mark B.
35. "2 steps by 1 agents".

Not counted: the page crashed once in a long phone run in the dark. It could not be repeated in two more tries and may be the computer's memory. "PDF" saves a text file and says so.

## 4. The second candidate ("cloud C")

Judged from its pictures and its own notes only, so it has no score. Better: more room (its maker measured 86% at 1440), tools at the left hand, and a richer model that looks like architecture. Worse against your wishes: Services is one tab, not three; there is no full-width tools row; it is green, not pink; no reference grid and no lettered sides are to be seen. C2 is nearer to what you asked for.

## 5. Advice

Keep C2's layout. Repair 1 to 12 before it is shown as the pattern, and turn 1, 2, 5, 6 and 19 into checks of the real application, because they are easy to build in again. To win back room, let the tools row fold by itself on small screens. For you to decide: whether signs without words (Concept) are what you meant by "always visible", and the wording "title blocks".

## 6. Limits

One judge, one browser (Chromium), touch imitated. The rules in the prototype are simple stand-ins; the application asks its core.

---

# After the judgement (written by the session that built C2, not by the judge)

**The score stands as the judge gave it: 80.7. C2 was not scored again after the repairs.**

- Repaired, and played again with mouse and keys in `prototypes/C2/check/faults.mjs` (26 of 26 right): 1 to 15 and 17 to 27. Fault 16 went with fault 3.
- Repaired and not covered by a check of their own: 28, 30, 31, 32, 34, 35. At 1024 fewer working tools go behind an arrow; some still do.
- **Left as they are:** 29, grid marks are circles with letters and plot sides are squares with letters, as you asked for A, B, C, D on the plot; 33, the letters go round from the front, so the side you mark becomes A, and a line says so.
- Fault 27 was repaired by saying the truth: on a plot of your own the prototype shows no limits, because it has no core to work them out.
- All layout checks were run again after the last repair: five sizes, light and dark, nothing found.
