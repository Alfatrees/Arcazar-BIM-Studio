"""B0.11 risk "storing a change slows by its rows" (specification section 10): one change on a
project of 5,000 elements, stored with its register rows, first goal 50 ms at the 95th
percentile on the pipeline machine. Run by `just bench-server` in the Speed job.

The project is a zone and 4,998 blocks, with the project and the site: 5,000 elements. Then 50
width changes are timed one by one around the whole request, so each time includes the test
client's cost and is an upper bound on the server's. The 95th percentile is the 48th of 50.
"""

import statistics
import time
import uuid

import pytest
from server_kit import create_project

pytestmark = [pytest.mark.database, pytest.mark.speed]

GOAL_MS = 50.0


def test_one_change_on_5000_elements_is_stored_with_its_rows_under_50_ms_at_p95(person):
    a = person("register-speed")
    project = create_project(a, "Register speed")
    zone = uuid.uuid4().hex
    a.ok(
        "POST",
        f"/projects/{project}/commands",
        json={
            "command": {
                "name": "zone.add",
                "version": 1,
                "args": {"id": zone, "parent": "site", "name": "Z", "use": "residential"},
            }
        },
    )
    blocks = []
    for n in range(4_998):
        b = uuid.uuid4().hex
        blocks.append(b)
        a.ok(
            "POST",
            f"/projects/{project}/commands",
            json={
                "command": {
                    "name": "block.add",
                    "version": 1,
                    "args": {
                        "id": b,
                        "parent": zone,
                        "name": f"B{n}",
                        "footprint": {
                            "box": {
                                "centre": [float(n % 70) * 20, float(n // 70) * 20],
                                "width": 10.0,
                                "depth": 12.5,
                                "rotation": 0.0,
                            }
                        },
                        "floors": 2,
                        "floor_height": 3.0,
                        "base_level": 0.0,
                    },
                }
            },
        )
    assert len(a.ok("GET", f"/projects/{project}/elements")["rows"]) == 5_000
    times = []
    for n in range(50):
        b = blocks[n * 97]
        sequence = a.ok("GET", f"/projects/{project}/state")["sequence"]
        start = time.perf_counter()
        a.ok(
            "PATCH",
            f"/projects/{project}/elements",
            json={
                "lines": [
                    {
                        "element": b,
                        "property": "arc.width",
                        "value": 11.0 + n % 3,
                        "changed_at": sequence,
                    }
                ]
            },
        )
        times.append((time.perf_counter() - start) * 1000)
    times.sort()
    p95 = times[47]
    print(
        f"B0.11 register speed: 50 changes on 5,000 elements: median "
        f"{statistics.median(times):.2f} ms, p95 {p95:.2f} ms, max {times[-1]:.2f} ms; "
        f"first goal {GOAL_MS} ms at p95"
    )
    assert p95 < GOAL_MS
