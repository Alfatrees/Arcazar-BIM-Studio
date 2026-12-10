"""`just check` (`tools/check/check.py`, D-066): every step runs even after a failure, the end
shows a table, and `--failed` runs again only what did not pass last time."""

import importlib.util

import pytest


@pytest.fixture(scope="module")
def check(root):
    spec = importlib.util.spec_from_file_location("check", root / "tools/check/check.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_the_steps_are_those_the_pipeline_runs(check):
    assert check.STEPS == [
        "fmt-check",
        "lint",
        "build",
        "test-all",
        "browsers",
        "types-check",
        "skipped",
        "licences",
        "forbidden",
        "secrets",
        "register",
        "size",
        "pack-check",
        # D-076: the module register, run in the pipeline's pack check job.
        "modules",
    ]


def test_a_failure_does_not_stop_the_rest(check):
    ran = []

    def runner(step):
        ran.append(step)
        return step != "lint"

    results = check.run(["fmt-check", "lint", "build"], runner)
    assert ran == ["fmt-check", "lint", "build"]
    assert results == {"fmt-check": True, "lint": False, "build": True}


def test_failed_reruns_only_what_did_not_pass(check):
    last = {"fmt-check": True, "lint": False, "build": True}
    assert check.to_run(["fmt-check", "lint", "build", "size"], last, failed_only=True) == [
        "lint",
        "size",
    ]
    assert check.to_run(["fmt-check", "lint"], last, failed_only=False) == ["fmt-check", "lint"]


def test_the_exit_code_is_a_failure_when_any_step_failed(check, tmp_path):
    record = tmp_path / "last.json"
    assert check.main(["--record", str(record)], runner=lambda s: s != "size") == 1
    assert check.main(["--failed", "--record", str(record)], runner=lambda s: True) == 0
    # After the second run every step has passed.
    assert check.main(["--failed", "--record", str(record)], runner=lambda s: False) == 0
