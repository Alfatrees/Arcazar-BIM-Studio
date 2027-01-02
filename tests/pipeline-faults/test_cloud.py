"""B1.31: merging through GitHub's plain interface (V11), no test run twice (V17), the setup of a
cloud machine and its documents (V1, V16). GitHub is played by a small record of a repository."""

import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest

ROOT = Path(__file__).resolve().parents[2]
for part in ("tools", "tools/changes", "tools/merge", "tools/main-guard"):
    sys.path.insert(0, str(ROOT / part))
import common  # noqa: E402
import green  # noqa: E402
import main_guard  # noqa: E402
import merge  # noqa: E402

HEAVY = {"Lint and types", "Build, size and notices", "Speed"}


def full():
    return [(name, "success") for name in common.REQUIRED_CHECKS]


def short():
    return [(n, "skipped" if n in HEAVY else "success") for n in common.REQUIRED_CHECKS]


class GitHub:
    """A pull request 7 of the commits in `commits`, each with its checks."""

    def __init__(self, commits, files, *, since=None, behind=0, merged="", trees=None, **pull):
        self.commits, self.files, self.since = commits, files, since or []
        self.behind, self.trees = behind, trees or {}
        self.sent = []
        self.pull = {
            "number": 7,
            "state": "open",
            "draft": False,
            "head": {"sha": list(commits)[-1], "ref": "b", "repo": {"full_name": "o/r"}},
            "base": {"ref": "main", "repo": {"full_name": "o/r"}},
            "merged_at": "2027-01-02T00:00:00Z" if merged else None,
            "merge_commit_sha": merged or None,
        } | pull

    def __call__(self, address, *args):
        if args:
            self.sent.append((address, args))
            return {"sha": "merged"}
        url = urlsplit(address)
        query = {k: int(v[0]) for k, v in parse_qs(url.query).items()}
        parts = url.path.strip("/").split("/")

        def page(items):
            size, n = query["per_page"], query["page"]
            return items[size * (n - 1) : size * n]

        if parts[0] == "pulls":
            return {
                "": self.pull,
                "files": page([{"filename": f} for f in self.files]) if query else None,
                "commits": page([{"sha": c} for c in self.commits]) if query else None,
            }[parts[2] if len(parts) > 2 else ""]
        if parts[0] == "compare":
            if parts[1].startswith(f"{self.pull['base']['ref']}..."):
                return {"behind_by": self.behind}
            return {"status": "ahead", "files": [{"filename": f} for f in self.since]}
        commit, what = parts[1], parts[2] if len(parts) > 2 else ""
        if what == "check-runs":
            runs = self.commits[commit]
            return {
                "check_runs": page(
                    [
                        {"name": n, "conclusion": c, "status": "completed" if c else "in_progress"}
                        for n, c in runs
                    ]
                )
            }
        if what == "status":
            return {"statuses": []}
        if what == "pulls":
            return [self.pull]
        return {"commit": {"tree": {"sha": self.trees.get(commit, "same")}}}


def reasons(hub):
    return merge.read(hub, 7)[2]


# V11: a merge from the cloud, with its refusals.


def test_v11_a_green_pull_request_may_be_merged():
    assert reasons(GitHub({"a": full()}, ["tools/x.py"])) == []


@pytest.mark.parametrize(
    ("conclusion", "said"),
    [("failure", "fail"), ("timed_out", "fail"), (None, "pending"), ("cancelled", "cancel")],
)
def test_v11_a_check_that_did_not_pass_refuses(conclusion, said):
    runs = [(n, conclusion if n == "Tests" else c) for n, c in full()]
    assert reasons(GitHub({"a": runs}, ["tools/x.py"]))[0] == f"Tests is {said}"


def test_v11_a_failing_check_on_the_second_page_is_read():
    runs = [*full(), *[(f"more {i}", "success") for i in range(120)], ("last", "failure")]
    assert reasons(GitHub({"a": runs}, ["tools/x.py"])) == ["last is fail"]


def test_v11_a_branch_behind_main_is_refused():
    found = reasons(GitHub({"a": full()}, ["tools/x.py"], behind=2))
    assert found == ["its branch lacks the latest main (2 commits): take main in first"]


@pytest.mark.parametrize(
    ("change", "said"),
    [
        ({"state": "closed"}, "it is not open"),
        ({"draft": True}, "it is a draft"),
        (
            {"base": {"ref": "other", "repo": {"full_name": "o/r"}}},
            "it goes into other, not into main",
        ),
    ],
)
def test_v11_a_closed_a_draft_or_a_stacked_pull_request_is_refused(change, said):
    found = reasons(GitHub({"a": full()}, ["tools/x.py"], **change))
    assert said in found


def test_v11_the_merge_names_the_commit_whose_checks_were_read(monkeypatch, capsys):
    hub = GitHub({"a": full(), "b": full()}, ["tools/x.py"])
    monkeypatch.setattr(green, "github", hub)
    monkeypatch.setattr(sys, "argv", ["merge.py", "7"])
    assert merge.main() == 0
    address, args = hub.sent[0]
    assert address == "/pulls/7/merge" and "sha=b" in args and "merge_method=squash" in args
    assert hub.sent[1] == ("/git/refs/heads/b", ("-X", "DELETE"))


def test_v11_a_head_that_moved_is_refused(monkeypatch, capsys):
    hub = GitHub({"a": full()}, ["tools/x.py"])

    def github(address, *args):
        if args:
            raise OSError("409 Head branch was modified")
        return hub(address)

    monkeypatch.setattr(green, "github", github)
    monkeypatch.setattr(sys, "argv", ["merge.py", "7"])
    assert merge.main() == 1
    assert "merge refused" in capsys.readouterr().out


# V17: no test twice, none left out.


def of_pull(hub):
    return green.mode(hub, {"pull_request": hub.pull}, "pull_request", "refs/pull/7/merge", "m")[0]


def of_main(hub):
    return green.mode(hub, {}, "push", "refs/heads/main", "m")[0]


def test_v17_documents_alone_owe_the_short_checks():
    assert of_pull(GitHub({"a": []}, ["docs/a.md", "README.md"])) == "short"
    assert of_pull(GitHub({"a": []}, ["docs/a.md", "tools/x.py"])) == "full"


@pytest.mark.parametrize("path", ["packs/agents/skills/x/SKILL.md", "packs/agents/prompts/a.md"])
def test_v17_a_skill_or_a_prompt_is_code(path):
    assert of_pull(GitHub({"a": []}, [path])) == "full"


@pytest.mark.parametrize(
    "path",
    [
        "docs/core-build-plan/05-model-and-library.md",
        "docs/design/screens/a.png",
        "tests/reference-sites/site-1.md",
        ".claude/settings.json",
    ],
)
def test_v17_a_document_that_a_test_reads_is_code(path):
    assert of_pull(GitHub({"a": []}, [path])) == "full"


def test_v17_every_document_that_a_test_reads_is_known():
    """A test that reads a document would otherwise be broken by a change of documents alone."""
    # Two that the short checks read themselves ("Pack check"), and one that is only named.
    short_checks = {"docs/decisions/decision-log.md", "docs/decisions/index.md"}
    short_checks.add("docs/records/B0/B0.14.log.md")
    reads = re.compile(r"(?:include_str!|import\.meta\.url|ROOT\b)")
    found = set()
    for folder in ("tests", "crates", "apps/web/src", "apps/web/tests", "services"):
        for file in (ROOT / folder).rglob("*"):
            if file.suffix not in (".py", ".rs", ".ts", ".tsx") or "node_modules" in file.parts:
                continue
            for line in file.read_text(encoding="utf-8").splitlines():
                if reads.search(line):
                    said = line.replace('" / "', "/")
                    found |= set(re.findall(r"docs/[\w./-]+[\w/]", said))
    there = {path for path in found if (ROOT / path).exists()}
    assert "docs/core-build-plan/09-interface.md" in there
    assert {p for p in there - short_checks if green.area(p) == "docs"} == set()


def test_v17_documents_after_a_full_green_run_owe_the_short_checks():
    code = ["crates/rules/src/lib.rs"]
    hub = GitHub({"a": full(), "b": []}, [*code, "docs/a.md"], since=["docs/a.md"])
    assert of_pull(hub) == "short"
    assert of_pull(GitHub({"a": full(), "b": []}, code, since=code)) == "full"


@pytest.mark.parametrize("earlier", [short(), [], [*full(), ("Tests", "failure")]])
def test_v17_a_run_that_was_not_full_and_green_covers_nothing(earlier):
    hub = GitHub({"a": earlier, "b": []}, ["crates/x.rs"], since=["docs/a.md"])
    assert of_pull(hub) == "full"


def test_v17_just_merge_accepts_skipped_jobs_only_where_the_short_checks_are_enough():
    assert reasons(GitHub({"a": short()}, ["docs/a.md"])) == []
    found = reasons(GitHub({"a": short()}, ["tools/x.py"]))
    assert set(found) == {f"{n} was skipped" for n in HEAVY}


def test_v17_main_with_the_files_of_a_green_pull_request_owes_the_guard_alone():
    hub = GitHub({"a": full()}, ["tools/x.py"], merged="m")
    assert of_main(hub) == "none"
    hub = GitHub({"a": short()}, ["docs/a.md"], merged="m")
    assert of_main(hub) == "none"


def test_v17_main_with_a_difference_or_without_a_green_run_owes_everything():
    assert of_main(GitHub({"a": full()}, ["x"], merged="m", trees={"m": "other"})) == "full"
    assert of_main(GitHub({"a": short()}, ["tools/x.py"], merged="m")) == "full"
    red = [*full(), ("Speed", "failure")]
    assert of_main(GitHub({"a": red}, ["tools/x.py"], merged="m")) == "full"
    assert of_main(GitHub({"a": full()}, ["tools/x.py"])) == "full"  # not merged


def test_v17_what_cannot_be_read_owes_everything():
    def silent(_address, *_args):
        raise OSError("no answer")

    event = {"pull_request": {"number": 7, "head": {"sha": "a"}}}
    assert green.mode(silent, event, "pull_request", "", "a")[0] == "full"
    assert green.mode(silent, {}, "push", "refs/heads/main", "a")[0] == "full"
    assert green.mode(silent, {}, "schedule", "refs/heads/main", "a")[0] == "full"


def test_v17_a_list_github_may_have_cut_short_is_not_taken_for_documents():
    assert not green.documents_alone([{"filename": "docs/a.md"}] * 300)
    assert not green.documents_alone([])
    moved = [{"filename": "docs/a.py", "previous_filename": "tools/a.py"}]
    assert not green.documents_alone(moved)


def test_v17_the_main_guard_knows_when_the_short_checks_were_enough(monkeypatch):
    hub = GitHub({"a": short()}, ["docs/a.md"])
    monkeypatch.setattr(green, "github", hub)
    assert main_guard.short_was_enough(hub.pull)
    hub.files = ["tools/x.py"]
    assert not main_guard.short_was_enough(hub.pull)


# V16: the bye-law documents, compared before they are used.


def documents(tmp_path, *names):
    source = tmp_path / "source"
    (source / "up").mkdir(parents=True)
    lines = []
    for name in names:
        (source / name).write_bytes(name.encode())
        lines.append(f"{hashlib.sha256(name.encode()).hexdigest()}  {name}")
    (source / "SHA256SUMS").write_text("\n".join(lines) + "\n")

    def copy():
        return subprocess.run(
            [
                sys.executable,
                str(ROOT / "tools/cloud/documents.py"),
                *("--source", str(source), "--target", str(tmp_path / "target")),
            ],
            capture_output=True,
            text=True,
            check=False,
        )

    return source, copy


def test_v16_the_documents_are_copied_as_listed(tmp_path):
    _, copy = documents(tmp_path, "up/a.pdf", "b.pdf")
    assert copy().returncode == 0
    assert (tmp_path / "target/up/a.pdf").read_bytes() == b"up/a.pdf"
    assert "0 copied" in copy().stdout


def test_v16_a_changed_a_missing_or_an_unlisted_document_is_named_and_none_is_copied(tmp_path):
    source, copy = documents(tmp_path, "up/a.pdf", "b.pdf", "c.pdf")
    (source / "b.pdf").write_bytes(b"c.pdf")
    (source / "c.pdf").unlink()
    (source / "new.pdf").write_bytes(b"x")
    done = copy()
    assert done.returncode == 1
    for said in ("b.pdf: differs", "c.pdf: is missing", "new.pdf: is not listed"):
        assert said in done.stderr
    assert "up/a.pdf" not in done.stderr
    assert not (tmp_path / "target").exists()


def test_v16_the_documents_in_the_repository_are_as_listed():
    sys.path.insert(0, str(ROOT / "tools/cloud"))
    import documents as real

    folder = ROOT / "bye-law-sources"
    assert real.problems(folder, real.listed(folder)) == []


# V1 and R19: the setup and the checks that git starts.


@pytest.mark.parametrize("script", ["setup.sh", "start.sh", "as-user", "pre-commit"])
def test_v1_the_scripts_are_whole_and_can_be_started(script):
    path = ROOT / "tools/cloud" / script
    assert os.name == "nt" or os.access(path, os.X_OK)
    shell = path.read_text(encoding="utf-8").splitlines()[0].rsplit("/", 1)[1]
    assert subprocess.run([shell, "-n", str(path)], check=False).returncode == 0


def test_v1_the_setup_uses_the_versions_of_the_pipeline():
    setup = (ROOT / "tools/cloud/setup.sh").read_text(encoding="utf-8")
    action = (ROOT / ".github/actions/setup/action.yml").read_text(encoding="utf-8")
    checks = (ROOT / ".github/workflows/checks.yml").read_text(encoding="utf-8")
    assert "POSTGRES=18" in setup and "postgresql-18" in action
    for version in ("0.2.130", "0.22.3"):
        assert version in setup and version in checks


def test_r19_a_cloud_session_gets_both_hooks_and_the_owners_computer_one(tmp_path):
    for name, extra, hooks in (
        ("own", [], {"pre-push"}),
        ("cloud", ["--commit"], {"pre-push", "pre-commit"}),
    ):
        repo = tmp_path / name
        subprocess.run(["git", "init", "-q", str(repo)], check=True)
        command = [sys.executable, str(ROOT / "tools/hooks/install_git_hooks.py"), str(repo)]
        subprocess.run([*command, *extra], check=True, capture_output=True)
        found = {p.name for p in (repo / ".git/hooks").iterdir() if p.suffix != ".sample"}
        assert found == hooks


def test_r19_the_tests_before_a_commit_do_not_hear_of_gits_own_repository(monkeypatch, root):
    sys.path.insert(0, str(root / "tools/hooks"))
    import before_commit

    monkeypatch.setenv("GIT_DIR", "/ours")
    monkeypatch.setenv("GIT_INDEX_FILE", "/ours/index")
    assert "GIT_DIR" not in before_commit.environment(["pytest"])
    assert before_commit.environment(["gitleaks"])["GIT_DIR"] == "/ours"


def test_r6_the_real_database_is_checked_on_every_pull_request():
    import yaml

    jobs = yaml.safe_load((ROOT / ".github/workflows/checks.yml").read_text(encoding="utf-8"))[
        "jobs"
    ]
    assert jobs["real-database"]["steps"][-1]["run"] == "just data-check"
    assert "real-database" in jobs["test"]["needs"]
    assert json.loads((ROOT / "project-data/figures.json").read_text(encoding="utf-8"))
