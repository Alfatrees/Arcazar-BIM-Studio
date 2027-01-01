| Check | Evidence | Result |
| --- | --- | --- |
| V1 | test_detect.py: test_detect_v1_each_planted_fault_is_one_issue | pass |
| V2 | test_detect.py: test_detect_v2_the_base_project_has_no_issue; test_clean.py: the six test_v2 tests | pass |
| V3 | test_repair.py: test_repair_v3_a_repairable_fault_ends_fixed, test_repair_v3_a_worker_still_busy | pass |
| V4 | test_repair.py: test_repair_v4_what_cannot_be_repaired, test_repair_v4_a_part_of_it | pass |
| V5 | test_repair.py: test_repair_v5_the_log_holds_every_step | pass |
| V6 | test_repair.py: test_repair_v6_undo_and_what_was_replaced | pass |
| V7 | test_repair.py: test_repair_v7_the_fault_is_gone_before_it_is_kept, test_repair_v7_a_change_elsewhere | pass |
| V8 | test_runs.py: the five test_v8 tests (quiet, steady work, save meanwhile, run, report and export, night) | pass |
| V9 | smooth.spec.ts 'B0.9 V9'; run locally and alone 2026-12-24: difference 0.10 ms, limit 1 ms (log) | pass |
| V10 | test_detect.py: test_detect_v1_each_planted_fault_is_one_issue with the guard no_model | pass |
| V11 | test_runs.py: test_v11_a_thousand_objects_in_two_seconds; core-model audit.rs: v11_only_what_changed | pass |
| V12 | test_repair.py: test_repair_v12_one_issue_through_its_whole_life | pass |
| V13 | issues.spec.ts V13; new-closing.spec.ts, B0.9 V13: Looking now, and Working out a repair, with a picture (2026-12-29) | pass |
| V14 | tests/isolation: test_leak.py, test_route_coverage.py, two test_v14 tests; test_ready.py (agents): test_leak_the_list | pass |
| V15 | test_repair.py: test_repair_v15_a_repair_that_never_ends_stops_at_its_limit | pass |
| V16 | test_repair.py: test_repair_v16_the_counts (20 found, 12 fixed, 1 partly, 7 not, 0 reopened) | pass |
| V17 | Made by Claude for the owner (D-205), 2026-12-28 five faults, 2026-12-29 the rest: all 24 found on the screen (log B0.26) | pass |
| V18 | core-model audit.rs: the v18 tests, with random bytes and the planted failing check | pass |
| V19 | core-api audit.rs and tests/core_py/test_audit_contract.py: test_v19_the_audit_answers_the_shared_requests | pass |
| V20 | test_migrations.py: test_v20_0016_on_existing_data | pass |
| V21 | test_repair.py: test_repair_v6_undo_and_what_was_replaced, test_repair_v21_v29_the_package_writes_its_own_tables_only | pass |
| V22 | test_runs.py: test_v22_a_check_that_fails_or_never_ends_stops_no_other; issues.spec.ts 'V22' | pass |
| V23 | test_ready.py: test_v23_a_bad_identity_and_a_bad_body, test_v23_with_its_tables_away | pass |
| V24 | test_runs.py: test_v24_switched_off_no_audit_runs_and_everything_else_goes_on (account, one, all) | pass |
| V25 | issues.spec.ts V25; new-closing.spec.ts, B0.9 V25: a box drawn and moved with Issues broken and unanswered (2026-12-29) | pass |
| V26 | test_detect.py: test_detect_v1 with fault 21; core-model audit.rs: v26_a_stored_computed_relation_is_found | pass |
| V27 | test_detect.py: test_detect_v1 with fault 22; core-model audit.rs: v27_a_link_to_something_of_another_project | pass |
| V28 | test_detect.py: test_detect_v1 with fault 23, test_detect_v28_a_claim_with_a_number | pass |
| V29 | test_database_refuses.py: test_v29_the_worker; test_runs.py: two test_v29 tests; test_repair.py: test_repair_v21_v29 | pass |
| V30 | test_detect.py: test_detect_v1_each_planted_fault_is_one_issue with fault 24 | pass |
| V31 | test_ready.py: the three test_v31 tests, against lists written by hand | pass |
| V32 | tests/agents/test_ready.py: the test_v32 tests; the panel's route calls no model | pass |
| V33 | issues.spec.ts: both 'V33' tests (saved state wrong; design opened one change earlier) | pass |
| V34 | issues.spec.ts: both 'V34' tests; test_ready.py: test_v34_a_panels_fault_reported_twice_is_one_issue | pass |
| V35 | tests/agents/test_ready.py: test_v35_three_tasks_two_fingerprints_each_and_the_replay_gives_them | pass |
| V36 | test_runs.py: test_v36_no_job_carries_what_a_person_typed | pass |
| V37 | geom2d core_guards.rs: the v37 tests; core-api saved_size.rs: v37_what_is_stored_is_bounded_by_the_design | pass |
