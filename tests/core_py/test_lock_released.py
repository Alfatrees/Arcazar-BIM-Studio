"""V19 (B0.13, R20): every method of `core_py` releases Python's lock while the core runs.

A source scan finds each method of `core_py.Project` and each module function in
`crates/core-py/src/lib.rs` and requires its body to call `detach`, PyO3's release of the lock.
Two timing tests then show the effect: two threads, each running core work that takes about
1 s alone, both finish in under 1.5 times the single run's time, over 3 runs. With the lock
held the two runs take turns, about 2 times the single run.

The work is sized by measurement on the machine that runs the test, not by a fixed count: a
script of `project.set_info` commands, and one `site.set_plot` command whose outline has many
corners about 1 m apart (packed closer, the core's time jumps unevenly), each grown until one run takes at least 0.8 s.

The two timing tests run with the other speed budgets in the pipeline's Speed job
(`just bench-server`, GitHub's Linux machine). On a processor with fast and slow cores, such as
the development laptop's, a thread placed on a slow core makes the ratio noisy (log of B0.13).
"""

import json
import math
import re
import threading
import time
from collections.abc import Callable
from pathlib import Path

import core_py
import pytest

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "crates" / "core-py" / "src" / "lib.rs"
SCRIPT = json.loads((ROOT / "tests" / "model" / "script-500.json").read_text(encoding="utf-8"))
PROJECT = "0193d000000070008000000000000001"
OPTION = "0193d000000070008000000000000002"
LIMIT = 1.5
RUNS = 3
TARGET_S = 0.8


def _bodies(source: str) -> dict[str, str]:
    """Each `fn` of the `#[pymethods]` block and each `#[pyfunction]`, with its body."""
    found: dict[str, str] = {}
    for match in re.finditer(r"(#\[pyfunction\]\s*(?:///[^\n]*\n\s*)*)?fn (\w+)\s*\(", source):
        start = source.index("{", match.end())
        depth, end = 0, start
        for end in range(start, len(source)):
            depth += {"{": 1, "}": -1}.get(source[end], 0)
            if depth == 0:
                break
        found[match.group(2)] = source[start : end + 1]
    return found


def test_v19_every_core_py_method_releases_the_lock() -> None:
    source = LIB.read_text(encoding="utf-8")
    methods = source[source.index("#[pymethods]") :]
    methods = methods[: methods.index("\n    }\n") + 6]
    names = list(_bodies(methods))
    names += re.findall(r"#\[pyfunction\]\s*(?:///[^\n]*\n\s*)*fn (\w+)", source)
    bodies = _bodies(source)
    expected = {"open", "opened", "apply", "undo", "redo", "query", "state_hash", "save_state"}
    expected |= {"branch", "run_script", "check_layers"}
    assert set(names) == expected, f"methods found: {sorted(names)}"
    holding = [n for n in names if ".detach(" not in bodies[n]]
    print(f"V19 scan: {len(names)} methods, holding the lock: {holding or 'none'}")
    assert holding == []


def _two_threads(work: Callable[[], object]) -> tuple[float, float]:
    """The time of one run alone, and of two runs at once on two threads."""
    start = time.perf_counter()
    work()
    alone = time.perf_counter() - start
    threads = [threading.Thread(target=work) for _ in range(2)]
    start = time.perf_counter()
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return alone, time.perf_counter() - start


def _check(name: str, make: Callable[[], Callable[[], object]]) -> None:
    for run in range(1, RUNS + 1):
        alone, both = _two_threads(make())
        print(
            f"V19 {name}, run {run}: alone {alone:.2f} s, two threads {both:.2f} s,"
            f" ratio {both / alone:.2f}; limit {LIMIT}"
        )
        assert both < LIMIT * alone


def _script(n: int) -> str:
    step = SCRIPT["steps"][0]
    steps = [json.loads(json.dumps(step)) for _ in range(n)]
    for i, s in enumerate(steps):
        s["command"]["args"]["name"] = f"n{i}"
    return json.dumps({**SCRIPT, "steps": steps})


def _grow(make: Callable[[int], Callable[[], object]], n: int) -> int:
    """The first size, growing by a tenth from `n`, whose run takes at least TARGET_S."""
    while True:
        work = make(n)
        start = time.perf_counter()
        work()
        if time.perf_counter() - start >= TARGET_S:
            return n
        n = int(n * 1.1) + 1


@pytest.mark.speed
def test_v19_two_scripts_on_two_threads_run_at_once() -> None:
    def make(n: int) -> Callable[[], object]:
        text = _script(n)
        return lambda: core_py.run_script(text)

    n = _grow(make, 5_000)
    print(f"V19 script: {n} commands")
    _check("script", lambda: make(n))


def _plot_request(corners: int) -> str:
    command = json.loads(json.dumps(SCRIPT["steps"][2]["command"]))
    # A circle whose corners stay about 1 m apart, so the core's time grows evenly with them.
    step, radius = 2 * math.pi / corners, corners / (2 * math.pi)
    command["args"]["outline"] = [
        [radius * math.cos(step * i), radius * math.sin(step * i), 0.0] for i in range(corners)
    ]
    command["args"]["edges"] = [{"role": "side", "road_width": None}] * corners
    return json.dumps({"command": command, "author": SCRIPT["author"], "time": 1})


@pytest.mark.speed
def test_v19_two_applies_on_two_projects_run_at_once() -> None:
    open_request = json.dumps({"project": PROJECT, "option": OPTION})

    def make(corners: int) -> Callable[[], object]:
        request = _plot_request(corners)

        def work() -> object:
            # Each run on a project of its own, opened outside the timed core call's thread.
            return projects.pop().apply(request)

        projects = [core_py.Project.open(open_request) for _ in range(3)]
        return work

    corners = _grow(make, 50_000)
    print(f"V19 apply: one plot of {corners} corners")
    _check("apply", lambda: make(corners))
