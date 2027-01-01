| Check | Evidence | Result |
| --- | --- | --- |
| V1 | sides.rs, b027_v1_ tests; b027_v1_a_rounded_corner_on_every_heading: as an arc and in 30 edges, 24 headings (2026-12-29) | pass |
| V2 | crates/core-model/tests/sides.rs: the b027_v2_ tests; new-sides.spec.ts, V2 | pass |
| V3 | crates/geom2d/tests/sides.rs: the b027_v3_ tests, 10,000 plots among them; crates/core-rules/tests/front_edge.rs | pass |
| V4 | B0.27 log: 35 saved states, same fingerprint; core-model sides.rs b027_v4_ tests; new-sides.spec.ts, V4 | pass |
| V5 | tests/agents/test_workspace.py: the test_v5_ tests; agents-page.spec.ts, V5 | pass |
| V6 | tests/agents/test_workspace.py: test_v6_an_agent_told_to_break_the_locked_rules_breaks_none; agents-page.spec.ts, V6 | pass |
| V7 | new-questions.spec.ts, V7 and R12 to R15; tests/server/test_open_questions.py; test_workspace.py V6 (agent refused) | pass |
| V8 | new-parameters.spec.ts, V8: sizes typed at the model (plan and 3D, metres and feet) | pass |
| V9 | new-chat.spec.ts, the four V9 tests, first: a proposal is a ghost with its figures beside those that stand | pass |
| V10 | unsent-change.spec.ts, V10: a change that was not sent goes to the design it was made in | pass |
| V11 | Try-out 2026-12-27 (B0.27 log, part 6) and the exit test 2026-12-28 (D-205) | pass |
| V12 | apps/web/tests/tools/plot-corners.spec.ts, V12 tests (2 px, crossing refused); core-model sides.rs b027_v12_; trace.test.ts | pass |
