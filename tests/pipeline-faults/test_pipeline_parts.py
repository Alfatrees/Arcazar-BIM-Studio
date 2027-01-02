"""The pipeline in parts (D-066): a push runs the heavy jobs its changes need; main, an open pull
request and a pull request event run every job; "Tests" gathers its parts and cannot pass with a
part skipped that should have run; merging reads a check that ran twice on one commit."""

import json
import subprocess
import sys

import yaml

HEAVY = {
    "lint": "lint",
    "build": "build",
    "unit": "unit",
    "database": "database",
    "slow": "slow",
    "browser": "browser",
    "timing": "timing",
    "browsers": "other_browsers",
    "image": "image",
    "speed": "speed",
}
TEST_PARTS = ["unit", "database", "real-database", "slow", "browser", "timing"]


def workflow(root):
    return yaml.safe_load((root / ".github/workflows/checks.yml").read_text(encoding="utf-8"))


def test_each_heavy_job_runs_only_when_its_area_changed(root):
    jobs = workflow(root)["jobs"]
    for job, output in HEAVY.items():
        assert "changes" in jobs[job]["needs"], job
        assert jobs[job]["if"] == f"needs.changes.outputs.{output} == 'true'", job


def test_main_and_pull_requests_run_everything(root):
    changes = json.dumps(workflow(root)["jobs"]["changes"])
    assert "refs/heads/main" in changes
    assert "gh pr list" in changes
    assert "--full" in changes
    triggers = workflow(root)[True]  # YAML reads the key `on` as true
    assert "pull_request" in triggers


def test_the_tests_job_gathers_its_parts(root):
    tests = workflow(root)["jobs"]["test"]
    assert tests["name"] == "Tests"
    assert set(tests["needs"]) == {"changes", *TEST_PARTS}
    assert tests["if"] == "always()"


def _gather(root, needs):
    script = workflow(root)["jobs"]["test"]["steps"][0]["run"]
    return subprocess.run(
        [sys.executable, "-c", script.split("python3 -c ", 1)[1].strip().strip("'")],
        env={"NEEDS": json.dumps(needs), "PATH": ""},
        capture_output=True,
        text=True,
        check=False,
    )


def _needs(results, wanted):
    outputs = {part: str(part in wanted).lower() for part in TEST_PARTS}
    needs = {"changes": {"result": "success", "outputs": outputs}}
    return needs | {part: {"result": results.get(part, "success")} for part in TEST_PARTS}


def test_tests_passes_when_every_part_passed_or_was_rightly_skipped(root):
    assert _gather(root, _needs({}, TEST_PARTS)).returncode == 0
    skipped = _needs({"slow": "skipped", "database": "skipped"}, ["unit", "browser", "timing"])
    assert _gather(root, skipped).returncode == 0


def test_tests_fails_when_a_part_failed_or_was_wrongly_skipped(root):
    assert _gather(root, _needs({"browser": "failure"}, TEST_PARTS)).returncode != 0
    assert _gather(root, _needs({"slow": "skipped"}, TEST_PARTS)).returncode != 0
    assert _gather(root, _needs({"unit": "cancelled"}, TEST_PARTS)).returncode != 0
    broken = _needs({}, TEST_PARTS) | {"changes": {"result": "failure", "outputs": {}}}
    assert _gather(root, broken).returncode != 0


def _merge(tool, tmp_path, checks):
    path = tmp_path / "checks.json"
    path.write_text(json.dumps(checks), encoding="utf-8")
    return tool("merge", "--checks-file", str(path), "--dry-run")


def _all(required, bucket):
    return [{"name": n, "bucket": bucket} for n in required]


def test_merge_takes_a_full_run_over_a_skipped_one_on_the_same_commit(tool, root, tmp_path):
    sys.path.insert(0, str(root / "tools"))
    import common

    skipped, passed = _all(common.REQUIRED_CHECKS, "skipping"), _all(common.REQUIRED_CHECKS, "pass")
    for checks in (skipped + passed, passed + skipped):
        done = _merge(tool, tmp_path, checks)
        assert done.returncode == 0, done.stdout + done.stderr


def test_merge_refuses_when_either_run_failed(tool, root, tmp_path):
    sys.path.insert(0, str(root / "tools"))
    import common

    failed = [{"name": "Tests", "bucket": "fail"}]
    passed = _all(common.REQUIRED_CHECKS, "pass")
    for checks in (passed + failed, failed + passed):
        assert _merge(tool, tmp_path, checks).returncode != 0
    only_skipped = _all(common.REQUIRED_CHECKS, "skipping")
    assert _merge(tool, tmp_path, only_skipped).returncode != 0


def test_a_pull_request_runs_the_checks_once(root):
    """D-131: a branch push no longer starts its own run beside the pull request's run; only
    main's pushes do, and a pull request runs again on each new commit (synchronize)."""
    triggers = workflow(root)[True]
    assert triggers["push"] == {"branches": ["main"]}
    assert "synchronize" in triggers["pull_request"]["types"]
