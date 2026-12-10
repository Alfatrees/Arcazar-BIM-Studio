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


def test_screens_alone_run_the_screen_tests(hook):
    assert names(hook.steps(["apps/web/src/a.tsx", "docs/a.md"])) == [
        "the screen tests",
        "the secrets scan",
    ]


def test_the_server_alone_runs_the_python_tests(hook):
    assert names(hook.steps(["services/api/x.py"])) == ["the server tests", "the secrets scan"]


@pytest.mark.parametrize("path", ["crates/model/src/lib.rs", "justfile", "tools/x/y.py"])
def test_the_core_or_tooling_runs_all_quick_tests(hook, path):
    assert names(hook.steps([path])) == ["the quick tests", "the secrets scan"]


def test_nothing_changed_still_runs_all_quick_tests(hook):
    assert names(hook.steps([])) == ["the quick tests", "the secrets scan"]
