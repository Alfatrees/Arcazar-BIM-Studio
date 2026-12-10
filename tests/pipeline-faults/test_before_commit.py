"""The check before a commit (`tools/hooks/before_commit.py`, D-066).

It runs only for a real `git commit`, tests only the areas the change touches, and always scans
for secrets. A change to documents alone runs no tests.
"""

import importlib.util

import pytest


@pytest.fixture(scope="module")
def hook(root):
    spec = importlib.util.spec_from_file_location(
        "before_commit", root / "tools/hooks/before_commit.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize(
    "command",
    [
        "git commit -m x",
        "git add -A && git commit -q -m 'B0.6 T1: x'",
        "cd apps && git -c user.name=a commit -m x",
    ],
)
def test_a_commit_is_recognised(hook, command):
    assert hook.is_commit(command)


@pytest.mark.parametrize(
    "command",
    [
        "uv run pytest tests/x.py",
        "git diff --name-only main HEAD",
        "git log --oneline -1",
        "cat > f.py <<'EOF'\nprint('git commit is mentioned here')\nEOF",
    ],
)
def test_other_commands_are_not_a_commit(hook, command):
    assert not hook.is_commit(command)


def names(steps):
    return [name for name, _ in steps]


def test_documents_alone_are_only_scanned_for_secrets(hook):
    assert names(hook.steps(["docs/status/B0.md", "README.md"])) == ["the secrets scan"]


# D-077 (from D-076): a change inside known modules runs the quick tests of those modules and of
# the modules that depend on them directly; the register is checked on every change but documents.
def test_a_screen_module_runs_its_tests_and_its_dependents(hook):
    assert names(hook.steps(["apps/web/src/map/MapView.tsx", "docs/a.md"])) == [
        "the module register",
        "web.map: vitest",
        "web.plot: pytest",
        "web.plot: vitest",
        "the secrets scan",
    ]


def test_a_server_module_runs_its_own_tests(hook):
    assert names(hook.steps(["services/api/src/api/jobs/queue.py"])) == [
        "the module register",
        "server.jobs: pytest",
        "the secrets scan",
    ]


def test_a_core_module_runs_its_tests_and_its_dependents(hook):
    assert names(hook.steps(["crates/model/src/command.rs"])) == [
        "the module register",
        "core.model: cargo -p model",
        "core.model: pytest",
        "core.api: cargo -p core-api",
        "core.api: cargo -p core-cli",
        "core.api: cargo -p core-wasm",
        "core.api: pytest",
        "the secrets scan",
    ]


def test_two_modules_run_each_test_once(hook):
    steps = names(hook.steps(["apps/web/src/map/a.ts", "apps/web/src/plot-entry/b.ts"]))
    assert steps.count("web.plot: vitest") == 1


@pytest.mark.parametrize("path", ["justfile", "tools/x/y.py", "nowhere/at/all.rs"])
def test_tooling_or_an_unowned_file_runs_all_quick_tests(hook, path):
    assert names(hook.steps([path])) == [
        "the module register",
        "the quick tests",
        "the secrets scan",
    ]


def test_nothing_changed_still_runs_all_quick_tests(hook):
    assert names(hook.steps([])) == ["the module register", "the quick tests", "the secrets scan"]
