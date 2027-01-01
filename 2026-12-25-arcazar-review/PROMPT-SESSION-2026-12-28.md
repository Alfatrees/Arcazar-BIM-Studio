# Prompt for the next session

Open a fresh session in the folder of the application and paste everything below the line.

---

Continue phase B0 of Arcazar BIM Studio without stopping. Decide small questions yourself and record them. Quality before speed.

Read first: `docs/status/B0.md` (state, "Next, in this order", the top hand-off), decision D-205 in `docs/decisions/decision-log.md`, and `docs/phases/B0.md` (E1 to E16). If D-205 is not on main yet, its pull request "Claude makes the owner's checks of B0" is open: merge it first with `just merge` when it is green. Check that the last run of main is green.

**Step 1. The exit test of B0.26:** E1 to E16, three sittings back to back; stop and start the application between them; the villa and the five reference plots.

**Step 2. The checks that were mine. You now make them for me (D-205).** Take each in the sitting where it belongs. Record it as "made by Claude for the owner", and mark it complete only when it has really passed.
1. Five hand calculations (B0.6 V4, V36; E4, E16). A fresh reader works out setbacks, area inside them, floor area allowed and most allowed, and height for the five plots, from the text of the bye-law, without seeing the application's figures or the old workings. Then compare, within 0.01 m². Look into every difference; never adjust it away.
2. Ten values of the bye-law drawn at random, the draw recorded, checked against the official text (B0.6 V18, V23; B0.20 V11), and one real site read (V37). One wrong value: read its whole table again.
3. One run of the agents kept or discarded (B0.7 V13). Judge it as a practising architect would, try both Keep and Discard on the screen, and write down why.
4. Planted faults (B0.9 V17; E9). Plant them only in a throw-away copy (`just try`), read, repair, audit again until all is green, then throw the copy away and check that none is left in a project. The tests that plant faults stay.
5. Try the new screens (B0.24, B0.27, B0.28, B0.29, and those under E13). Keep clear, named pictures in `2026-12-25-arcazar-review/screenshots/`, with a short page that says what each shows and what you judged. If your judgement is good, mark them complete, make the new screen the standard and close the packages. An old test that would have to change for this: name it and wait for my yes.

**Step 3. The checks with a real key** (B0.29 V10; B0.6 V8, V12; B0.7 V9, V11).
- First do on my Claude subscription all that it can do, and say which checks that settles. Use the key only for what is left.
- When you are ready, open the application at Settings, the AI's keys, and ask me to type the key there myself. Never ask for it in the chat; never put it in a file, a log, a picture or a commit.
- Choose Claude Sonnet 5.6 for every run with the key. Confirm the caps before the first paid call. At most 500 rupees in total; ask me before more.
- For V10, tell me which figure to read on Anthropic's usage page, and compare it with the application's.
- When all is green, mark this part complete and remind me to remove the key if it is no longer needed.
- If I have not given the key yet, go on with everything else. It holds nothing back.

**Step 4. The whole application in the browser:** every feature several times, with an eye on ease of use and on how smooth modelling feels. Record ALL findings first (known: backlog 165 and 166), then one plan of repairs, then the repairs.

**Step 5.** Close every package whose checks have all passed, the phase gate of B0, then `/phase-plan B1`. The go-live checks (B0.4 V13, B0.5 V17) stay open until go-live.

**Rules.**
- Never weaken a test. Name any other change to an old test and wait for my yes.
- No Forma source code, only allowed licences, no secrets in the repository.
- Merge only with `just merge` when all checks are green. Never push to main. One branch and one pull request a part, never stacked.
- My Claude subscription wherever it can do the work; the key only as in step 3. Ask before anything else that costs money.
- The villa's exact place and pictures of it stay in the review folder, never on GitHub.
- Do not touch my permanent projects.
- Two working copies hold uncommitted work; do not reset or clean them. Do not run `just clean-local` without my yes.
- `CARGO_BUILD_JOBS=2`, one browser test worker, one database test group at a time, no browser tests beside it.
- Report in plain words, in detail, with the order table of B0. Suggest a fresh session after each package.
