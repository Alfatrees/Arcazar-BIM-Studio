"""V10: the pack check passes on the pack and fails on each of three planted faults, naming file and key."""

import json
import sys

import pytest


def test_pack_check_passes_on_the_pack(root, tool):
    result = tool("pack-check", root)
    assert result.returncode == 0, result.stdout
    assert " 0 errors" in result.stdout


@pytest.fixture(scope="module")
def faults(root, run, tmp_path_factory):
    out = tmp_path_factory.mktemp("pack-faults")
    script = root / "tools" / "pack-check" / "make_faults.py"
    assert script.exists(), f"{script} does not exist yet"
    made = run(sys.executable, script, root, out)
    assert made.returncode == 0, made.stdout + made.stderr
    return {f["name"]: f for f in json.loads(made.stdout)}


@pytest.mark.parametrize(
    "name",
    [
        "no-front-matter",
        "broken-path",
        "dangling-depends-on",
        # D-076: a spec's modules must be in the plan's module map, each with a full card.
        "unknown-module",
        "card-missing-a-field",
        "no-modules-list",
    ],
)
def test_pack_check_fails_on_a_planted_fault(tool, faults, name):
    fault = faults[name]
    result = tool("pack-check", fault["root"])
    assert result.returncode == 1, result.stdout
    errors = [line for line in result.stdout.splitlines() if "ERROR" in line]
    assert len(errors) == 1, result.stdout
    assert fault["file"] in errors[0] and fault["names"] in errors[0]
