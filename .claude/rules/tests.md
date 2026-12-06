---
id: RULE-TESTS
title: "Rules for tests"
type: rule
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Loaded when working on any test or fixture."
paths:
  - "tests/**"
  - "**/tests/**"
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/test_*.py"
---
# Tests

- A test is never weakened, skipped, ignored or deleted to make it pass. If a test or an expected value seems wrong, stop and ask the owner. Changing one needs a decision record.
- Acceptance tests are written before the code and are seen to fail because the feature is missing.
- An expected number comes from a formula or from the owner's hand calculation, and the derivation is written beside it. Never from the output of the code under test.
- Compare numbers with the tolerances in `docs/process/quality-gates.md`. State the expected value, the actual value and the tolerance.
- Randomised tests print their seed and can be replayed from it.
- Every defect found gets a test that reproduces it before it is fixed.
- Fixtures carry a note on where they came from. Reference sites and hand calculations come from the owner and are not edited by a session.
- Tests that need an AI model use the fake model. Runs with the real model are evaluations, are recorded, and are never the only proof of a requirement that can be tested exactly.
- A check that cannot be run is a failed check.

Full rules: `docs/process/quality-gates.md`.
