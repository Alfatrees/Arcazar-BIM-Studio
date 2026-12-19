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


def test_documents_alone_run_the_pack_check_and_the_secrets_scan(hook):
    # D-082: a document commit once went in with a pack check error; the check takes a second.
    assert names(hook.steps(["docs/status/B0.md", "README.md"])) == [
        "the pack check",
        "the secrets scan",
    ]


# D-077, corrected by D-080: a change inside known modules runs the quick tests of those modules,
# of every module that depends on them directly or through others, and of every module in the same
# group (modules whose code still imports each other). The register is checked on every change but
# documents alone.
def test_a_screen_module_runs_its_tests_and_every_dependent(hook):
    steps = names(hook.steps(["apps/web/src/map/MapView.tsx", "docs/a.md"]))
    assert steps[0] == "the module register" and steps[-1] == "the secrets scan"
    # web.plot uses the map; web.shell docks both, so it is a dependent through web.plot too.
    for step in ["web.map: vitest", "web.plot: vitest", "web.plot: pytest", "web.shell: vitest"]:
        assert step in steps


def test_a_server_module_runs_its_whole_group(hook):
    steps = names(hook.steps(["services/api/src/api/jobs/queue.py"]))
    for module in [
        "server.app",
        "server.accounts",
        "server.projects",
        "server.files",
        "server.jobs",
        "infra.migrations",
    ]:
        assert f"{module}: pytest" in steps


def test_a_core_module_runs_every_dependent(hook):
    steps = names(hook.steps(["crates/core-model/src/command.rs"]))
    for step in [
        "core.model: cargo -p core-model",
        "core.model: pytest",
        "core.api: cargo -p core-api",
        "web.state: vitest",
    ]:
        assert step in steps


def test_the_catalogue_runs_the_model_crate_it_lives_in(hook):
    steps = names(hook.steps(["crates/core-model/src/catalogue.rs"]))
    assert "core.model: cargo -p core-model" in steps and "core.api: cargo -p core-api" in steps


def test_two_modules_run_each_test_once(hook):
    steps = names(hook.steps(["apps/web/src/map/a.ts", "apps/web/src/plot-entry/b.ts"]))
    assert steps.count("web.plot: vitest") == 1


@pytest.mark.parametrize(
    "path",
    [
        "justfile",
        "tools/x/y.py",
        "nowhere/at/all.rs",
        "apps/web/package.json",
        "apps/web/tsconfig.json",
    ],
)
def test_tooling_web_settings_or_an_unowned_file_runs_all_quick_tests(hook, path):
    assert names(hook.steps([path])) == [
        "the module register",
        "the quick tests",
        "the secrets scan",
    ]


def test_nothing_changed_still_runs_all_quick_tests(hook):
    assert names(hook.steps([])) == ["the module register", "the quick tests", "the secrets scan"]


def test_a_renamed_file_counts_under_both_names(hook):
    lines = ["R  apps/web/src/panels/a.ts -> notes/a.md", "?? new.rs", 'M  "with space.py"']
    assert hook.parse_status(lines) == [
        "apps/web/src/panels/a.ts",
        "notes/a.md",
        "new.rs",
        "with space.py",
    ]
