# Prompt for the next session (written 29 December 2026)

Open a fresh session in the folder of the application (`C:\Users\arpra\claude-api-apps\apps\Arcazar_BIM_App`) and paste everything below the line.

---

Continue phase B0 of Arcazar BIM Studio without stopping. Decide small questions yourself and record them. Quality before speed.

Read first: `docs/status/B0.md` (state, "Next, in this order", the top hand-off), the section "The exit test" to the end of `docs/records/B0/B0.26.log.md`, and decision D-205. Then `C:\Users\arpra\claude-api-apps\apps\2026-12-28-arcazar-exit-test\RESUME.md` and `FINDINGS.md` (F1 to F52). If the status file on main is older than 29 December, read it on the branch `wp/B0.26-screen`.

**My answers to your open questions** (I fill these in before I paste; where a line is empty, I have not answered: go on with everything it does not hold):
- a. Floor area ratio above 300 m², which reading the application starts from (example, plot of 600 m²: 1,070 m² as now, or 1,025 m²):
- b1. Report template version "7" to "8" in `tests/reports/test_documents.py`, line 332 (yes or no):
- b2. Rule sheets' version "4" to "5" in `crates/core-rules/tests/up_sheets.rs`, line 603 (yes or no):
- b3. The old tests that start on the old screen, `apps/web/src/shell/store.test.ts` ("it is off at first") and the browser tests set to it, when the new screen becomes the standard (yes or no):
- c. A web search paid by my key, beside the tokens, within the 500 rupees (yes or no):

**Step 1. Finish the repairs.**
1. Parts 1, 3, 4 and 5 are merged (273 to 276).
2. Part 6, the screen remarks: pull request 277 (`wp/B0.26-screen`) is open; `just merge 277` when green. Then check that the last run of main is green.
3. Part 7: a browser test on the new screen for each of the 119 controls that have none (`checklist-189.md` in the exit-test folder). Tests act through the screen only. Then the new screen as the standard, if b3 is yes.
4. Part 2, the report (`wp/B0.26-report` and the git stash "part 2 after review"), if b1 is yes.
5. Part 5b, the bye-law sheets version 5 (F1, F2, F3, F6, F23), if b2 is yes.

**Step 2. Repeat what the repairs touched:** E3 in the application (research on my Claude subscription, Lucknow), E7 (the report), E9 (self-audit with planted faults, only in a throw-away copy), and settle E4 with my answer a. Then E13.

**Step 3. The checks with a real key** (B0.29 V10; B0.6 V8, V12; B0.7 V9, V11).
- First do on my Claude subscription all that it can do, and say which checks that settles. Use the key only for what is left.
- When you are ready, open the application at Settings, the AI's keys, and ask me to type the key there myself. Never ask for it in the chat; never put it in a file, a log, a picture or a commit.
- Choose Claude Sonnet 5.6 for every run with the key. Confirm the caps before the first paid call. At most 500 rupees in total; ask me before more.
- For V10, tell me which figure to read on Anthropic's usage page, and compare it with the application's.
- When all is green, mark this part complete and remind me to remove the key if it is no longer needed.
- If I have not given the key yet, go on with everything else. It holds nothing back.

**Step 4.** Close every package whose checks have all passed (B0.6, B0.7, B0.9, B0.17, B0.20, B0.24, B0.26 to B0.29), recorded as "made by Claude for the owner" where D-205 says so, then the phase gate of B0 (tag `phase-B0-exit`), then `/phase-plan B1`. The go-live checks (B0.4 V13, B0.5 V17) stay open until go-live. Checks with the key and go-live checks do not hold the gate.

**Rules.**
- Never weaken a test. Name any other change to an old test and wait for my yes.
- No Forma source code, only allowed licences, no secrets in the repository.
- Merge only with `just merge` when all checks are green. Never push to main. One branch and one pull request a part, never stacked.
- My Claude subscription wherever it can do the work; the key only as in step 3. Ask before anything else that costs money.
- The villa's exact place and pictures of it stay in the review folder, never on GitHub.
- Do not touch my permanent projects.
- Do not run `just clean-local`, and do not drop a git stash with work that is not merged, without my yes.
- `CARGO_BUILD_JOBS=2`, one browser test worker, one database test group at a time, no browser tests beside it.
- Report in plain words, in detail, with the order table of B0. Suggest a fresh session after each package.
