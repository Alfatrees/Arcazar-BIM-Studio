# tests/web

Scripts and tests of B0.5 that sit outside the web application.

| File | From |
| --- | --- |
| `derive_misclosure.py` | Written in B0.5. Derives the misclosure, the straight-edge closure and the compass rule for shape F2 with its last side typed as 39.9 m, using plain arithmetic and no trigonometry, and writes `tests/core/misclosure.json`. It never calls the core. |
| `test_derive_misclosure.py` | Checks that `tests/core/misclosure.json` is what the script derives today, and the hand values (misclosure 0.1 m). |
