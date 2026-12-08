"""V14: validate-and-append of one command takes under 50 ms at the server, at the 95th
percentile, on a project of 10,000 commands (R14). Run by `just bench-server` in the pipeline's
Speed job, on the pipeline machine; not part of the other test runs.

The project is built through the routes, then 200 more commands are timed one by one. Each time
is measured around the whole request in the same process, so it includes the test client's own
cost and is an upper bound on the server's time. The 95th percentile is the 190th of the 200
times in increasing order.
"""

import statistics
import time

import pytest
from server_kit import create_project, set_info

pytestmark = [pytest.mark.database, pytest.mark.speed]

BUDGET_MS = 50.0


def test_append_on_a_10000_command_project_is_under_50_ms_at_p95(person):
    a = person("subject-a")
    project = create_project(a, "Speed")
    for n in range(10_000):
        a.ok("POST", f"/projects/{project}/commands", json={"command": set_info(f"n{n}")})
    times = []
    for n in range(200):
        start = time.perf_counter()
        answer = a.ok(
            "POST", f"/projects/{project}/commands", json={"command": set_info(f"timed{n}")}
        )
        times.append((time.perf_counter() - start) * 1000)
        assert answer["sequence"] == 10_001 + n
    times.sort()
    p95 = times[189]
    print(
        f"V14: 200 appends after 10,000 commands: median {statistics.median(times):.2f} ms, "
        f"p95 {p95:.2f} ms, max {times[-1]:.2f} ms; budget {BUDGET_MS} ms at p95"
    )
    assert p95 < BUDGET_MS
