"""V3: a failing test is blocked, and `just merge` refuses a pull request that is not green."""

import json
import shutil
import sys


def test_broken_assertion_fails_the_test_run(root, run, tmp_path):
    src = root / "services" / "hello"
    assert src.exists(), "services/hello does not exist yet"
    copy = tmp_path / "services" / "hello"
    shutil.copytree(src, copy, ignore=shutil.ignore_patterns("__pycache__", ".*"))
    shutil.copytree(root / "tests" / "fixtures", tmp_path / "tests" / "fixtures")
    test_file = copy / "tests" / "test_hello.py"
    text = test_file.read_text(encoding="utf-8")
    assert "== expected" in text
    test_file.write_text(text.replace("== expected", "== expected + 1"), encoding="utf-8")
    result = run(sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", copy / "tests")
    assert result.returncode == 1, result.stdout + result.stderr
    assert "1 failed" in result.stdout


def _checks(tmp_path, *states):
    path = tmp_path / "checks.json"
    path.write_text(json.dumps([{"name": f"job{i}", "bucket": s} for i, s in enumerate(states)]))
    return path


def test_merge_refuses_a_failing_check(tool, tmp_path):
    result = tool("merge", "--checks-file", _checks(tmp_path, "pass", "fail"), "--dry-run")
    assert result.returncode == 1
    assert "refused" in result.stdout and "job1" in result.stdout


def test_merge_refuses_a_pending_check(tool, tmp_path):
    result = tool("merge", "--checks-file", _checks(tmp_path, "pass", "pending"), "--dry-run")
    assert result.returncode == 1


def test_merge_refuses_when_no_check_ran(tool, tmp_path):
    result = tool("merge", "--checks-file", _checks(tmp_path), "--dry-run")
    assert result.returncode == 1


def test_merge_allows_all_green(root, tool, tmp_path):
    # Since decision D-023 "green" means every required pipeline job passed, by name.
    sys.path.insert(0, str(root / "tools"))
    from common import REQUIRED_CHECKS

    path = tmp_path / "checks.json"
    path.write_text(json.dumps([{"name": n, "bucket": "pass"} for n in REQUIRED_CHECKS]))
    result = tool("merge", "--checks-file", path, "--dry-run")
    assert result.returncode == 0, result.stdout + result.stderr
