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


SLOW_S = 2.5  # at least 2 s (V20)
OTHER_BUDGET_MS = 250.0


def test_v20_a_slow_core_call_for_one_project_does_not_delay_another(person, monkeypatch):
    """B0.13 V20 (R21, R22): while a core call of 2.5 s runs for project A, 10 requests for
    project B each answer in under 250 ms, and all of them answer before A's call ends.

    The slow call is a test double: A's model sleeps 2.5 s inside its `apply`, in the thread
    that makes the core call, as a slow core command does now that the core releases Python's
    lock (T9). Every other call, and A's own apply after the sleep, is the real core's."""
    import json
    import threading
    from concurrent.futures import ThreadPoolExecutor
    from types import SimpleNamespace

    import api.core

    real = api.core.core_py
    slow: dict[str, str] = {}
    started = threading.Event()

    class Slow:
        def __init__(self, inner, project):
            self._inner = inner
            self._project = project

        def __getattr__(self, name):
            return getattr(self._inner, name)

        def apply(self, text):
            if self._project == slow.get("project"):
                started.set()
                time.sleep(SLOW_S)
            return self._inner.apply(text)

        # The server applies a command through the authority since B0.14 T12 (D-139).
        def submit(self, text):
            if self._project == slow.get("project"):
                started.set()
                time.sleep(SLOW_S)
            return self._inner.submit(text)

    def open_project(text):
        return Slow(real.Project.open(text), json.loads(text)["project"])

    monkeypatch.setattr(
        api.core,
        "core_py",
        SimpleNamespace(Project=SimpleNamespace(open=open_project), check_layers=real.check_layers),
    )
    a = person("subject-a")
    project_a = create_project(a, "Slow")
    project_b = create_project(a, "Quick")
    slow["project"] = project_a

    def slow_change():
        start = time.perf_counter()
        a.ok("POST", f"/projects/{project_a}/commands", json={"command": set_info("slow")})
        return start, time.perf_counter()

    with ThreadPoolExecutor(1) as pool:
        running = pool.submit(slow_change)
        assert started.wait(30), "A's slow core call never started"
        times = []
        for n in range(10):
            start = time.perf_counter()
            a.ok("POST", f"/projects/{project_b}/commands", json={"command": set_info(f"b{n}")})
            times.append((time.perf_counter() - start) * 1000)
        b_done = time.perf_counter()
        a_start, a_end = running.result()
    print(
        f"V20: A's call {a_end - a_start:.2f} s; B's 10 requests (ms): "
        f"{', '.join(f'{t:.1f}' for t in times)}; max {max(times):.1f} ms, budget "
        f"{OTHER_BUDGET_MS} ms each; B finished {a_end - b_done:.2f} s before A"
    )
    assert a_end - a_start >= SLOW_S
    assert max(times) < OTHER_BUDGET_MS
    assert b_done < a_end
