"""Backlog 13 (D-032): the "Speed" job is required for every pull request merged after B0.3,
and the main guard judges each merged pull request by the jobs required when it was merged.
"""

import json
import sys

BEFORE = [
    "Format",
    "Lint and types",
    "Tests",
    "Build, size and notices",
    "Licence check",
    "Forbidden source scan",
    "Secrets scan",
    "Register check",
    "Skipped-test check",
    "Pack check",
]
B03_MERGED = "2026-12-08T20:01:14Z"
LATER = "2026-12-09T10:00:00Z"
EARLIER = "2026-12-08T19:00:00Z"


def _guard(root):
    sys.path.insert(0, str(root / "tools" / "main-guard"))
    import main_guard

    return main_guard


def _common(root):
    sys.path.insert(0, str(root / "tools"))
    import common

    return common


def test_required_list_gains_speed_only_after_b03(root):
    common = _common(root)
    assert sorted(common.required_checks(EARLIER)) == sorted(BEFORE)
    assert sorted(common.required_checks(B03_MERGED)) == sorted(BEFORE)
    assert sorted(common.required_checks("2026-12-08T20:01:15Z")) == sorted([*BEFORE, "Speed"])
    assert sorted(common.REQUIRED_CHECKS) == sorted([*BEFORE, "Speed"])


def test_guard_needs_speed_for_a_pull_request_merged_after_b03(root):
    guard = _guard(root)
    old_jobs = dict.fromkeys(BEFORE, "success")
    assert not guard.all_green(old_jobs, LATER)
    assert not guard.all_green(old_jobs | {"Speed": "skipped"}, LATER)
    assert guard.all_green(old_jobs | {"Speed": "success"}, LATER)


def test_guard_judges_an_older_pull_request_by_the_old_list(root):
    guard = _guard(root)
    old_jobs = dict.fromkeys(BEFORE, "success")
    assert guard.all_green(old_jobs, EARLIER)
    assert not guard.all_green({k: v for k, v in old_jobs.items() if k != "Tests"}, EARLIER)
    assert not guard.all_green(old_jobs | {"Speed": "failure"}, EARLIER)


def test_guard_reads_the_merge_time_from_github(root, monkeypatch):
    guard = _guard(root)
    monkeypatch.setenv("GITHUB_REPOSITORY", "owner/repo")
    runs = [json.dumps([name, "success"]) for name in BEFORE]

    def fake(merged_at):
        def _out(*cmd):
            path = cmd[2]
            if path.endswith("/pulls"):
                return json.dumps(
                    [
                        {
                            "number": 9,
                            "merged_at": merged_at,
                            "merge_commit_sha": "c1",
                            "head": {"sha": "h1"},
                        }
                    ]
                )
            return "\n".join(runs)

        return _out

    monkeypatch.setattr(guard, "_out", fake(EARLIER))
    assert guard.from_github("c1") == {"number": 9, "merged": True, "checks": "green"}
    monkeypatch.setattr(guard, "_out", fake(LATER))
    assert guard.from_github("c1") == {"number": 9, "merged": True, "checks": "red"}


def test_merge_refuses_without_speed(tool, tmp_path):
    path = tmp_path / "checks.json"
    path.write_text(json.dumps([{"name": n, "bucket": "pass"} for n in BEFORE]))
    result = tool("merge", "--checks-file", path, "--dry-run")
    assert result.returncode == 1
    assert "Speed did not run" in result.stdout


def test_guard_counts_a_job_that_ran_twice_like_merge(root, monkeypatch):
    """Pull request 124 (B0.18): Speed was skipped in the push run and passed in the pull
    request's full run (D-066). `just merge` accepted it; the guard kept only the skipped run
    and turned main red. A required job is green when no run of it failed and one run passed."""
    guard = _guard(root)
    monkeypatch.setenv("GITHUB_REPOSITORY", "owner/repo")

    def fake(speed_runs):
        runs = [json.dumps([name, "success"]) for name in BEFORE]
        runs += [json.dumps(["Speed", conclusion]) for conclusion in speed_runs]

        def _out(*cmd):
            if cmd[2].endswith("/pulls"):
                return json.dumps(
                    [
                        {
                            "number": 9,
                            "merged_at": LATER,
                            "merge_commit_sha": "c1",
                            "head": {"sha": "h1"},
                        }
                    ]
                )
            return "\n".join(runs)

        return _out

    for speed_runs, expected in [
        (["success", "skipped"], "green"),
        (["skipped", "success"], "green"),
        (["skipped", "skipped"], "red"),
        (["success", "failure"], "red"),
        (["failure", "success"], "red"),
        # A run not yet finished (no conclusion) is never hidden by a passed or skipped one.
        (["success", None], "red"),
        (["skipped", None], "red"),
    ]:
        monkeypatch.setattr(guard, "_out", fake(speed_runs))
        assert guard.from_github("c1")["checks"] == expected, speed_runs


def test_guard_never_hides_an_unfinished_run_of_a_job_that_is_not_required(root):
    """Review of 128: a job that is not required, skipped in one run and not yet finished in
    another, made the guard call the pull request green. An unfinished run is never green."""
    guard = _guard(root)
    jobs = [(name, "success") for name in [*BEFORE, "Speed"]]
    for other in (["skipped", None], [None, "skipped"], ["neutral", None]):
        runs = jobs + [("Other", conclusion) for conclusion in other]
        assert not guard.all_green(guard.combine(runs), LATER), other
    assert guard.all_green(guard.combine([*jobs, ("Other", "skipped")]), LATER)
