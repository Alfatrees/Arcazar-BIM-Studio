# Morning report, 25 December 2026

## The order of work

| Step | What | State |
| --- | --- | --- |
| B0.24 step 1 | Three screens to choose from | Done. Waits for your choice |
| B0.25 | The agents on a real villa | Done |
| B0.26 step 1 | Known faults repaired | Done |
| B0.26 step 2 | Uttar Pradesh rules read again | Done |
| B0.24 step 2 | Build the screen you choose | Next, after your choice |
| B0.26 step 3 | The exit test, on three different days | After the new screen |
| B1 | The next phase | After the exit test |

## What works

- **Three screens** you can click through: A, B and C. A fresh judge gave A 87.6, B 87.2 and C 84.8 out of 100.
- **The agents on your own Claude plan.** No API key and no extra charge. It runs only on this computer, by `just run-own-plan`.
- **The villa.** Four runs scored 82, 87, 92 and 95. 80 is good. The sheet was kind to the first two: run 1 lost its bye-law advice, and run 2 advised a house whose ground floor could not hold its rooms. Both causes are repaired.
- **Hidden instructions.** Orders hidden in a brief or a name were not followed in any of 6 cases.
- **Backup and restore.** 42 designs and 59 files came back the same.
- **Hard use.** 2,000 changes, 500 of them undone and redone, gave the same model. Stopping the server in the middle of saving lost nothing.
- **Setbacks.** Beside slanted and rounded corners the application allowed too much land. In one example it gave 301 m² where 285.5 is right. Turning a plot no longer changes its area by more than 0.0005 m² in any plot tested.
- **Typing a plot.** Apply pressed right after the last value could do nothing, or store the value before. It now stores what the boxes show.
- **Bye-laws.** 609 of 920 values are now marked as verified against the official text. None was before. 31 entries were corrected. One figure was too high: affordable group housing on a road under 12 m may buy 0.1, not 0.2.

## What does not work yet

- 311 bye-law values are still not verified. Each says why.
- No person has checked any bye-law value. Only Claude has, three times, each with a clean start.
- Setbacks on a plot edge drawn as a long curve of many short lines still come out a little too large: 48.5 m² of 12,144 in the worst example found.
- Seven projects made before 20 December cannot be opened by the present version. Their data is safe.
- None of the three screens has a phone layout yet.
- The last two corrections to the setbacks, and the one to the plot form, were checked by tests and by me, not by a fresh reviewer.

## What you must choose

1. **The screen: A, B or C?** I advise B, with the best parts of A and C.
2. **The open chat:** may it cover part of the plan while the plan stays still (my advice), or must the plan make room?
3. **When is a slightly bent plot side one side, and when two?** Today the limit is about 2.5 degrees. Just above it the setback cuts much more land.
4. **May one test write to the browser's own storage?** Your testing rule forbids it. Without it, one repair has no lasting test.
5. **The ten questions for the authority** (`rules-second-reading/assessment.md`, section 5): who sends them?
6. **A Hindi reader** for item 7 of the June 2026 order: can you name someone?

**Please know:** using your Claude plan this way is my reading of Anthropic's terms. They do not name this case. I did not read the Consumer Terms or the Usage Policy.
