# tests/model

The test data of B0.3, section 8 of `docs/specs/B0/B0.3-project-model-commands-history.md`.

| File | From |
| --- | --- |
| `make_script.py` | Written in B0.3. The first 40 steps by hand, the other 460 drawn from seed 20261208, with valid arguments chosen from the script's own simple record of the objects. It never calls the model it tests. |
| `script-500.json` | Written by `make_script.py`. Do not edit by hand: change the script and run `uv run python tests/model/make_script.py`. |
| `derive_measures.py` | Written in B0.3. The measure cases M1 to M6 of table 8.2, and M7 and M8 for the counting rules and the owner's answers of D-030, each with the formula beside it. |
| `measures.json` | Written by `derive_measures.py`. Do not edit by hand. |
| `invalid-commands.json` | Written by hand in B0.3: 45 invalid commands, each with the error code expected (check V8). |
| `v1-history.json` | Written by hand in B0.3: a stored history using version 1 of the test command `test.label` (check V5). |
| `saved-format-2.json` | Written on 2026-12-11 by the unchanged code of main (c39f4b8), before B0.12: the saved state of `script-500.json` plus one property value, and its state hash. B0.12 check V11 opens it with the new code. Do not edit or regenerate. |
| `programme-before-b018.json` | Written on 2026-12-14 by the unchanged code of main (d31cbe5), before B0.18: an empty project with one `programme.set` (version 1; template rows with preset and given sizes, a level and a unit), its saved state and its state hash. B0.18 check V4 reads it with the new code. Do not edit or regenerate. |
| `project-before-b015.json` | Written on 2026-12-23 by the unchanged code of main (e8ff2a60), before B0.15: a project with its own catalogue bundle, a block, a level, a bedroom linked to programme row 0, a programme with a unit and a level, a saved state and one change after it, with the fingerprints. B0.15 checks V13 and V14 open it with the new code. Do not edit or regenerate. |
| `test_fixtures.py` | Checks that the two derived files are exactly what their scripts derive today, and that the specification's printed values come out of the formulas. |

The Rust tests in `crates/core-model/tests/` read these files. Random tests print their seed; set `MODEL_SEED` to replay one.
