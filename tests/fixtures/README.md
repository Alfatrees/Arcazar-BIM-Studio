# tests/fixtures

Shared test data. Each file is listed here with where it came from.

| File | From |
| --- | --- |
| `core-api.json` | Written by hand in B0.3. The canonical text of an empty model and its SHA-256, computed with Python's hashlib. Read by the Rust, browser and Python tests so that all three compare with one hash. |
| `planning-contract.json` | Written by hand in B0.12 (check V16). Planning requests (V3, V5, V7, V10, V14 cases) with their answers and error codes worked by hand beside each. Run by `services/hello/tests/test_planning_contract.py` (Python) and `apps/web/src/planning-contract.test.ts` (WebAssembly in Node); both must give the same. |
