"""Tests for the findings of the independent review of B0.1 (log, section 8).

Each test holds an input that got past a check before the fix. Markers and forbidden names
are put together here, never stored whole, so that the checks do not flag this file.
"""

import json
import subprocess
import sys

import pytest

REPO = "for" + "ma"
COPYLEFT = "G" + "PL"
REQUIRED = [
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
    # Backlog 13 (D-032): required for pull requests merged after B0.3.
    "Speed",
]


# Finding 1: the pre-push hook must not depend on the commit that is checked out.


def _git(run, cwd, *args):
    result = run("git", "-c", "user.name=T", "-c", "user.email=t@example.org", *args, cwd=cwd)
    assert result.returncode == 0, result.stdout + result.stderr
    return result.stdout.strip()


def test_push_to_main_is_refused_when_main_does_not_hold_the_hook(root, run, tmp_path):
    remote = tmp_path / "remote.git"
    work = tmp_path / "work"
    _git(run, tmp_path, "init", "-q", "--bare", "-b", "main", str(remote))
    _git(run, tmp_path, "clone", "-q", str(remote), str(work))
    _git(run, work, "checkout", "-q", "-b", "main")
    _git(run, work, "commit", "-q", "--allow-empty", "-m", "first, without the hook")
    _git(run, work, "push", "-q", "origin", "main")
    before = _git(run, work, "ls-remote", "origin", "refs/heads/main")
    installer = root / "tools" / "hooks" / "install_git_hooks.py"
    assert installer.exists(), f"{installer} does not exist yet"
    done = run(sys.executable, installer, work)
    assert done.returncode == 0, done.stdout + done.stderr
    assert not (work / ".githooks").exists()
    _git(run, work, "commit", "-q", "--allow-empty", "-m", "direct commit")
    pushed = run("git", "push", "origin", "main", cwd=work)
    assert pushed.returncode != 0, pushed.stdout + pushed.stderr
    assert "refused" in pushed.stderr
    assert _git(run, work, "ls-remote", "origin", "refs/heads/main") == before


# Finding 8: "green" names the checks.


def _checks(tmp_path, checks):
    path = tmp_path / "checks.json"
    path.write_text(json.dumps([{"name": n, "bucket": b} for n, b in checks.items()]))
    return path


def test_merge_refuses_when_a_required_check_is_missing(tool, tmp_path):
    checks = {name: "pass" for name in REQUIRED if name != "Licence check"}
    result = tool("merge", "--checks-file", _checks(tmp_path, checks), "--dry-run")
    assert result.returncode == 1
    assert "Licence check" in result.stdout


def test_merge_refuses_when_a_required_check_was_skipped(tool, tmp_path):
    checks = dict.fromkeys(REQUIRED, "pass") | {"Licence check": "skipping"}
    result = tool("merge", "--checks-file", _checks(tmp_path, checks), "--dry-run")
    assert result.returncode == 1
    assert "Licence check" in result.stdout


def test_merge_allows_every_required_check_green_with_the_guard_skipped(tool, tmp_path):
    checks = dict.fromkeys(REQUIRED, "pass") | {"Main guard": "skipping"}
    result = tool("merge", "--checks-file", _checks(tmp_path, checks), "--dry-run")
    assert result.returncode == 0, result.stdout + result.stderr


def test_main_guard_and_merge_share_the_pipeline_job_names(root):
    workflow = (root / ".github" / "workflows" / "checks.yml").read_text(encoding="utf-8")
    for name in REQUIRED:
        assert f"name: {name}\n" in workflow, name
    sys.path.insert(0, str(root / "tools"))
    import common

    assert sorted(common.REQUIRED_CHECKS) == sorted(REQUIRED)


def test_main_guard_green_needs_every_required_check(root):
    sys.path.insert(0, str(root / "tools" / "main-guard"))
    import main_guard

    good = dict.fromkeys(REQUIRED, "success") | {"Main guard": "skipped"}
    assert main_guard.all_green(good)
    assert not main_guard.all_green(good | {"Tests": "skipped"})
    assert not main_guard.all_green({k: v for k, v in good.items() if k != "Tests"})
    assert not main_guard.all_green(good | {"Extra": "failure"})


# Findings 6 and 7: the guard on main cannot be silenced or cancelled.


def test_runs_on_main_are_not_grouped_and_the_guard_also_runs_nightly(root):
    workflow = (root / ".github" / "workflows" / "checks.yml").read_text(encoding="utf-8")
    assert "github.run_id" in workflow.split("concurrency:")[1].split("\n\n")[0]
    guard = workflow.split("  main-guard:")[1]
    assert "github.event_name == 'push' &&" not in guard
    assert "--baseline" in guard


def test_main_guard_reads_from_the_baseline_when_there_is_no_usable_range(tool, run, tmp_path):
    _git(run, tmp_path, "init", "-q", "-b", "main", str(tmp_path))
    _git(run, tmp_path, "commit", "-q", "--allow-empty", "-m", "baseline")
    base = _git(run, tmp_path, "rev-parse", "HEAD")
    _git(run, tmp_path, "commit", "-q", "--allow-empty", "-m", "direct [skip ci]")
    head = _git(run, tmp_path, "rev-parse", "HEAD")
    pulls = tmp_path / "pulls.json"
    pulls.write_text("{}")
    result = tool(
        "main-guard", "--range", "0" * 40 + ".." + head, "--baseline", base,
        "--repo", tmp_path, "--pulls-file", pulls,
    )  # fmt: skip
    assert result.returncode == 1, result.stdout + result.stderr
    assert head in result.stdout


# Finding 9: the register is matched on whole names.


def test_a_word_inside_a_register_name_does_not_register_a_package(tool, tmp_path):
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "libraries.md").write_text(
        "# Register\n\n## Tools\n\n| Library | Purpose | Licence | Status | Version |\n"
        "| --- | --- | --- | --- | --- |\n"
        "| [That Open components](https://example.org) | Viewer | MIT | planned | |\n"
        "| GitHub command-line tool | Pull requests | MIT | in use | 2 |\n"
        "| Vite (`vite`) | Build | MIT | in use | 8 |\n\n"
        "## Data sources\n\n| Source | Use | Licence | Condition |\n| --- | --- | --- | --- |\n"
        "| leftpad | Data | ODbL | Credit |\n"
    )
    (tmp_path / "package.json").write_text(
        '{"name": "web", "devDependencies": {"vite": "8.0.0", "open": "1.0.0", '
        '"tool": "1.0.0", "leftpad": "1.0.0", "alias": "npm:hidden@1.0.0"}}'
    )
    result = tool("register-check", tmp_path)
    assert result.returncode == 1
    for name in ("open", "tool", "leftpad", "hidden"):
        assert f" {name} is not in" in result.stdout, name
    assert " vite is not in" not in result.stdout


# Finding 10: own packages and exceptions are matched exactly.


def _judge(root, ecosystem, name, licence):
    code = (
        "import sys, json; sys.path.insert(0, sys.argv[1]); import licence; "
        "print(json.dumps(licence.judge(sys.argv[2], [(sys.argv[3], sys.argv[4])])))"
    )
    done = subprocess.run(
        [sys.executable, "-c", code, str(root / "tools" / "licence"), ecosystem, name, licence],
        capture_output=True, text=True, check=True,
    )  # fmt: skip
    return json.loads(done.stdout)


@pytest.mark.parametrize(
    ("ecosystem", "name", "licence"),
    [
        ("web", "hello", f"{COPYLEFT}-3.0-only"),
        ("python", "web", f"{COPYLEFT}-3.0-only"),
        ("web", "minimatch-extra", "BlueOak-1.0.0"),
        ("python", "pathspec-x", "MPL-2.0"),
    ],
)
def test_a_package_that_only_resembles_an_exempt_one_is_judged(root, ecosystem, name, licence):
    assert _judge(root, ecosystem, name, licence)


@pytest.mark.parametrize(
    ("ecosystem", "name", "licence"),
    [
        ("web", "minimatch", "BlueOak-1.0.0"),
        ("web", "lightningcss-win32-x64-msvc", "MPL-2.0"),
        ("python", "hello", "UNKNOWN"),
        ("web", "web", "UNKNOWN"),
    ],
)
def test_exempt_packages_still_pass(root, ecosystem, name, licence):
    assert not _judge(root, ecosystem, name, licence)


# Finding 11: more forms of a copyleft licence header, and more forms of an import.

HEADERS = {
    "a.ts": f"// License: {COPYLEFT}-3.0-or-later\nexport const a = 1;\n",
    "b.js": f"/* @license {COPYLEFT}-3.0 */\nexport const b = 1;\n",
    "c.py": f"# Licensed under {COPYLEFT}v3\nX = 1\n",
    "d.toml": f'[project]\nname = "d"\nlicense = {{ text = "{COPYLEFT}-3.0" }}\n',
    "e.cfg": "License :: OSI Approved :: GNU General " + f"Public License v3 ({COPYLEFT}v3)\n",
    "f.txt": "This program is released under the GNU General " + "Public License v3.0.\n",
    "g.ts": f'const m = await import("{REPO}");\n',
    "h.ts": f'import {{ k }} from "{REPO}-sdk";\n',
    "i.py": f"import {REPO}_core\n",
    "j.rs": f"use {REPO}_core::Kernel;\n",
}


@pytest.mark.parametrize("name", sorted(HEADERS))
def test_forbidden_source_form_is_blocked(tool, tmp_path, name):
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / name).write_text(HEADERS[name])
    result = tool("forbidden-source", tmp_path)
    assert result.returncode == 1, result.stdout
    assert f"src/{name}" in result.stdout


def test_ordinary_words_are_not_forbidden(tool, tmp_path):
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "ok.ts").write_text(
        "// Licence: MIT. Under the GNU Lesser General Public License nothing is used either.\n"
        'import { format } from "formatter";\nexport const performance = format;\n'
    )
    result = tool("forbidden-source", tmp_path)
    assert result.returncode == 0, result.stdout


# Finding 12: more ways to keep a test from running.

SKIPS = {
    "services/x/tests/test_a.py": "from pytest import mark\n\n@mark."
    + "skip\ndef test_a():\n    pass\n",
    "services/x/tests/test_b.py": "import pytest as pt\n\n@pt.mark."
    + "xfail\ndef test_b():\n    pass\n",
    "services/x/tests/test_c.py": "import pytest as pt\n\ndef test_c():\n    pt."
    + "skip('later')\n",
    "services/x/tests/conftest.py": "collect_" + 'ignore = ["test_a.py"]\n',
    "services/x/tests/test_d.py": "class TestD:\n    __test__" + " = False\n",
    "crates/x/src/lib.rs": "#[cfg(" + "any())]\n#[test]\nfn t() {}\n",
    "apps/web/src/a.test.ts": "test('adds', (ctx) => { ctx." + "skip(); });\n",
    "apps/web/src/b.test.mts": "it." + "skip('adds', () => {});\n",
    "apps/web/src/c.test.TS": "it." + "only('adds', () => {});\n",
}


@pytest.mark.parametrize("path", sorted(SKIPS))
def test_other_ways_to_skip_are_blocked(tool, tmp_path, path):
    target = tmp_path / path
    target.parent.mkdir(parents=True)
    target.write_text(SKIPS[path])
    result = tool("skipped-tests", tmp_path)
    assert result.returncode == 1, result.stdout
    assert path in result.stdout


# Finding 13: the pipeline's actions are pinned to a commit.


def test_every_action_is_pinned_to_a_commit(root):
    import re

    files = [root / ".github" / "workflows" / "checks.yml"]
    files += [root / ".github" / "workflows" / "nightly.yml"]
    files += [root / ".github" / "workflows" / "settings.yml"]
    files += [root / ".github" / "actions" / "setup" / "action.yml"]
    for file in files:
        for line in file.read_text(encoding="utf-8").splitlines():
            used = re.search(r"uses:\s*(\S+)", line)
            if used and not used.group(1).startswith("./"):
                assert re.search(r"@[0-9a-f]{40}$", used.group(1)), f"{file.name}: {line.strip()}"


# Finding 15: the pack check reads the result cell, and knows the document types.


def _pack_check_module(root):
    sys.path.insert(0, str(root / "tools" / "pack-check"))
    import pack_check

    return pack_check


def test_a_row_that_says_did_not_pass_is_not_a_pass(root):
    pack_check = _pack_check_module(root)
    assert pack_check.has_pass("| V3 | merge | pass | below |\n", "V3")
    assert not pack_check.has_pass("| V3 | merge | did not pass | below |\n", "V3")
    assert not pack_check.has_pass("| V3 | merge | FAILED | earlier pass |\n", "V3")


def test_an_unknown_document_type_is_an_error(tool, root, tmp_path):
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "x.md").write_text(
        '---\nid: X\ntitle: "X"\ntype: nonsense\nstatus: living\nowner: P\nupdated: 2026-12-06\n---\n# X\n'
    )
    result = tool("pack-check", tmp_path)
    assert result.returncode == 1
    assert "unknown type" in result.stdout


# Finding 16: only the three lock files at the root are exempt from the secrets scan.


def test_only_root_lock_files_are_exempt_from_the_secrets_scan(root):
    config = (root / ".gitleaks.toml").read_text(encoding="utf-8")
    assert r"'''^(Cargo\.lock|pnpm-lock\.yaml|uv\.lock)$'''" in config


# Finding 14: the tools that `just setup` needs first are written down.


def test_the_tools_needed_before_setup_are_listed(root):
    text = (root / "CLAUDE.md").read_text(encoding="utf-8")
    for tool_name in ("just", "rustup", "uv", "Node", "pnpm", "gitleaks", "GitHub command-line"):
        assert tool_name in text, tool_name
