"""The change sorter (`tools/changes/changes.py`, D-066): which checks a change needs.

A push runs the jobs its changed files need. Anything the sorter does not know, an empty list
and a full request all run everything, so a change can never skip a check it needs.
"""

import json

import pytest

HEAVY = [
    "lint",
    "build",
    "unit",
    "database",
    "slow",
    "browser",
    "timing",
    "other_browsers",
    "image",
    "speed",
]


def jobs(tool, *args):
    done = tool("changes", *args)
    assert done.returncode == 0, done.stdout + done.stderr
    return json.loads(done.stdout)["jobs"]


def test_documents_alone_run_no_heavy_job(tool):
    got = jobs(tool, "--files", "docs/status/B0.md", "docs/specs/B0/logs/B0.5.log.md", "README.md")
    assert [j for j in HEAVY if got[j]] == []


@pytest.mark.parametrize(
    "path",
    ["justfile", ".github/workflows/checks.yml", "tools/merge/merge.py", "packs/x.json", "new.cfg"],
)
def test_tooling_or_an_unknown_path_runs_everything(tool, path):
    got = jobs(tool, "--files", "docs/a.md", path)
    assert [j for j in HEAVY if not got[j]] == []


def test_no_files_or_a_full_request_runs_everything(tool):
    assert all(jobs(tool, "--files")[j] for j in HEAVY)
    assert all(jobs(tool, "--full", "--files", "docs/a.md")[j] for j in HEAVY)


def test_screens_alone_skip_the_server_and_geometry_jobs(tool):
    got = jobs(tool, "--files", "apps/web/src/plan/PlanView.tsx")
    assert {j for j in HEAVY if got[j]} == {
        "lint",
        "build",
        "unit",
        "browser",
        "timing",
        "other_browsers",
    }


def test_the_server_alone_skips_geometry_and_timing(tool):
    got = jobs(tool, "--files", "services/api/rules/x.py", "infra/migrations/0004_x.sql")
    assert {j for j in HEAVY if got[j]} == {
        "lint",
        "build",
        "unit",
        "database",
        "browser",
        "other_browsers",
        "image",
        "speed",
    }


def test_the_core_runs_everything_it_feeds(tool):
    got = jobs(tool, "--files", "crates/rules/src/lib.rs")
    assert [j for j in HEAVY if not got[j]] == []


def test_a_github_output_file_gets_one_line_per_job(tool, tmp_path):
    out = tmp_path / "out"
    done = tool("changes", "--files", "docs/a.md", "--github-output", str(out))
    assert done.returncode == 0, done.stderr
    lines = out.read_text(encoding="utf-8").splitlines()
    assert "lint=false" in lines
    assert "pack=true" not in lines  # cheap checks are not switched; they always run
    assert len(lines) == len(HEAVY)
