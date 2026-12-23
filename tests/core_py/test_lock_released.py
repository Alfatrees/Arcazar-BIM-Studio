"""V19 (B0.13, R20): every method of `core_py` releases Python's lock while the core runs.

A source scan finds each method of `core_py.Project` and each module function in
`crates/core-py/src/lib.rs` and requires its body to call `detach`, PyO3's release of the lock.
Two timing tests then show the effect: two threads, each running core work that takes about
1 s alone, both finish in under 1.5 times the single run's time, over 3 runs. With the lock
held the two runs take turns, about 2 times the single run.

The work is sized by measurement on the machine that runs the test, not by a fixed count: one
`block.add` whose footprint is a star of many corners, at the end of a short script and as one
apply, each grown until one run takes at least 0.8 s.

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
    # B0.14 T9: the authority and the engine handshake.
    expected |= {"submit", "engine", "accepts"}
    # B0.14 T11a (D-135): the shipped bundle and the layer preview.
    expected |= {"standard_bundle", "preview_layers"}
    # B0.14 T12 (D-139): the parameter hash a resend is checked with.
    expected |= {"params_hash"}
    # B0.6 module D: the rule questions without a project.
    expected |= {"rules"}
    # B0.8 revision 2 (D-159): the PDF writer, its text measure and wrap.
    expected |= {"pdf_write", "pdf_text_width", "pdf_wrap"}
    # B0.9: the audit of a branch as stored.
    expected |= {"audit"}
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


def _grow(make: Callable[[int], Callable[[], object]], n: int) -> int:
    """The first size, growing by a tenth from `n`, whose run takes at least TARGET_S."""
    while True:
        work = make(n)
        start = time.perf_counter()
        work()
        if time.perf_counter() - start >= TARGET_S:
            return n
        n = int(n * 1.1) + 1


# The script's steps before its first block: a site and levels for the block to stand on.
FIRST_BLOCK = next(
    i for i, s in enumerate(SCRIPT["steps"]) if s.get("command", {}).get("name") == "block.add"
)


def _block_request(corners: int) -> str:
    """The script's first block, its footprint a star of `corners` corners about 1 m apart. The
    core's time grows with the square of the corners while the text stays small, so the run is
    computation, not the copying of a large text (the first try, one plot of 250,000 corners,
    measured memory traffic on GitHub's machine: two threads 1.80 and 2.82 times one run)."""
    command = json.loads(json.dumps(SCRIPT["steps"][FIRST_BLOCK]["command"]))
    step, radius = 2 * math.pi / corners, corners / (2 * math.pi)
    outline = [
        [(radius if i % 2 else 0.8 * radius) * f(step * i) for f in (math.cos, math.sin)] + [0.0]
        for i in range(corners)
    ]
    command["args"]["footprint"] = {"free": {"outline": outline}}
    return json.dumps({"command": command, "author": SCRIPT["author"], "time": 10_000})


@pytest.mark.speed
def test_v19_two_scripts_on_two_threads_run_at_once() -> None:
    def make(corners: int) -> Callable[[], object]:
        # The script's steps before its first block, then that block as a star of `corners`.
        steps = SCRIPT["steps"][:FIRST_BLOCK] + [json.loads(_block_request(corners))]
        steps[-1] = {"op": "apply", "command": steps[-1]["command"]}
        text = json.dumps({**SCRIPT, "steps": steps})
        return lambda: core_py.run_script(text)

    corners = _grow(make, 8_000)
    print(f"V19 script: {FIRST_BLOCK} steps, then one block of {corners} corners")
    _check("script", lambda: make(corners))


def _project() -> core_py.Project:
    """A project holding the script's steps before its first block."""
    project = core_py.Project.open(json.dumps({"project": PROJECT, "option": OPTION}))
    for i, step in enumerate(SCRIPT["steps"][:FIRST_BLOCK]):
        if step["op"] == "apply":
            request = {"command": step["command"], "author": SCRIPT["author"], "time": 1 + i}
            project.apply(json.dumps(request))
    return project


@pytest.mark.speed
def test_v19_two_applies_on_two_projects_run_at_once() -> None:
    def make(corners: int) -> Callable[[], object]:
        request = _block_request(corners)

        def work() -> object:
            # Each run on a project of its own, made before the timed core call.
            return projects.pop().apply(request)

        projects = [_project() for _ in range(3)]
        return work

    corners = _grow(make, 8_000)
    print(f"V19 apply: one block of {corners} corners")
    _check("apply", lambda: make(corners))
