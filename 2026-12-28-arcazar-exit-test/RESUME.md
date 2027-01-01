# Where the work stands, 29 December 2026 (handed to a fresh session)

Instruction in force: `2026-12-25-arcazar-review\PROMPT-NEXT-SESSION.md`. Findings: `FINDINGS.md` here. The plan of repairs and what each part did: the end of `docs/records/B0/B0.26.log.md`.

| Part | State |
| --- | --- |
| 1 core never stops, 3 chat, 4 research, 5 bye-law | merged: 273, 274, 275, 276 |
| 6 screen remarks | pull request open, branch `wp/B0.26-screen` (4cfc2e42); merge when green |
| 2 report | local branch `wp/B0.26-report` (06b01094, not pushed); the changes after its review in `git stash` "part 2 after review", copy `part2-after-review.patch` here. After the yes: check the branch out, pop the stash, change "7" to "8" at `test_documents.py:332` with a line that says why, merge main in, commit, push. The stash "part 2 report" is an old copy; drop it once part 2 is merged. |
| 5b sheets version 5 | not begun; waits for the yes. F1: order 1150142/2025 of 21 Nov 2025. F2: its point 10, row houses: 40% of the rear setback, coverage of plots 1 to 3 193.20 / 290.40 / 342.63, no stilt floor. F3: English and Hindi differ. F6: township policies, order of 16 Feb 2026. F23: wording of storeys and stilts. |
| 7 the new screen as the standard | not begun. `checklist-189.md`: 119 controls to test. `tests/screens/controls.spec.ts` holds the work checks of the old screen by id; look there first for what each control must show. |

## Learned, worth knowing
- `tests/pipeline-faults/test_screen_tests.py` refuses a new browser test that calls `apply()` of `tests/canvas.ts`. Set a scene with `openPrepared` and the screen. Run it before pushing: `uv run pytest -q tests/pipeline-faults/test_screen_tests.py`.
- `tests/screens/pictures.spec.ts` compares pictures on GitHub only, of the old screen. A change of its panels shows there (D-181).
- `gh event listen --resource <pull request> --event com.github.pull_request.check_suite.status.changed.v1` waits for checks without asking again and again.
- If "Firefox and WebKit" hangs at "playwright install" for more than ten minutes, cancel the run and start the failed job again (`gh run rerun <run> --failed`).
- After a change of the core's shapes: `just types`, `just build-wasm`, `uv sync --locked --reinstall-package core-py`.
- A commit runs the quick tests, 5 to 7 minutes: run it in the background, or with a time limit of 600 s.

Start again for tries: `start-app.sh --own-plan` (port 4173) and `node browser.mjs` (port 9333), both stopped now. Rebuild `dist-dev` first (`pnpm run build-dev` in `apps/web`), else the old screen code is served.

## Asked of Prakash, no answer yet
(a) which reading of the ratio above 300 m² is the start; (b) yes to three changes of old tests: `test_documents.py:332`, `up_sheets.rs:603`, `store.test.ts` "it is off at first" with the browser tests set to the old screen; (c) a paid web search with his key; (d) the key, typed in Settings when asked.
