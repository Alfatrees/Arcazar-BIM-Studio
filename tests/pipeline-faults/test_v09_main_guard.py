"""V9: main is guarded. (a) The pre-push hook refuses a direct push. (b) The main guard names a direct commit."""

import json


def _git(run, cwd, *args):
    result = run(
        "git",
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.org",
        "-c",
        "commit.gpgsign=false",
        *args,
        cwd=cwd,
    )
    assert result.returncode == 0, result.stderr
    return result.stdout.strip()


def _commit(run, repo, name):
    (repo / name).write_text(name)
    _git(run, repo, "add", name)
    _git(run, repo, "commit", "-q", "-m", name)
    return _git(run, repo, "rev-parse", "HEAD")


def _history(run, tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    _git(run, repo, "init", "-q", "-b", "main")
    base = _commit(run, repo, "base")
    merged = _commit(run, repo, "from-pull-request")
    direct = _commit(run, repo, "direct")
    return repo, base, merged, direct


def _guard(tool, tmp_path, repo, base, head, pulls):
    pulls_file = tmp_path / "pulls.json"
    pulls_file.write_text(json.dumps(pulls))
    return tool(
        "main-guard", "--repo", repo, "--range", f"{base}..{head}", "--pulls-file", pulls_file
    )


def test_main_guard_names_a_direct_commit(run, tool, tmp_path):
    repo, base, merged, direct = _history(run, tmp_path)
    result = _guard(
        tool,
        tmp_path,
        repo,
        base,
        direct,
        {merged: {"number": 7, "merged": True, "checks": "green"}},
    )
    assert result.returncode == 1
    assert direct in result.stdout
    assert merged not in result.stdout


def test_main_guard_names_a_commit_merged_with_red_checks(run, tool, tmp_path):
    repo, base, merged, direct = _history(run, tmp_path)
    result = _guard(
        tool,
        tmp_path,
        repo,
        base,
        direct,
        {
            merged: {"number": 7, "merged": True, "checks": "green"},
            direct: {"number": 8, "merged": True, "checks": "red"},
        },
    )
    assert result.returncode == 1
    assert direct in result.stdout


def test_main_guard_passes_when_every_commit_came_from_a_green_pull_request(run, tool, tmp_path):
    repo, base, merged, direct = _history(run, tmp_path)
    result = _guard(
        tool,
        tmp_path,
        repo,
        base,
        direct,
        {
            merged: {"number": 7, "merged": True, "checks": "green"},
            direct: {"number": 8, "merged": True, "checks": "green"},
        },
    )
    assert result.returncode == 0, result.stdout


def _clone_with_hook(run, root, tmp_path):
    hooks = root / ".githooks"
    assert (hooks / "pre-push").exists(), ".githooks/pre-push does not exist yet"
    remote = tmp_path / "remote.git"
    _git(run, tmp_path, "init", "-q", "--bare", "-b", "main", remote)
    seed = tmp_path / "seed"
    seed.mkdir()
    _git(run, seed, "init", "-q", "-b", "main")
    _commit(run, seed, "base")
    _git(run, seed, "push", "-q", remote, "main")
    clone = tmp_path / "clone"
    _git(run, tmp_path, "clone", "-q", remote, clone)
    _git(run, clone, "config", "core.hooksPath", hooks.as_posix())
    return remote, clone


def test_pre_push_hook_refuses_a_direct_push_to_main(run, root, tmp_path):
    remote, clone = _clone_with_hook(run, root, tmp_path)
    before = _git(run, remote, "rev-parse", "main")
    _commit(run, clone, "direct")
    pushed = run("git", "push", "origin", "main", cwd=clone)
    assert pushed.returncode != 0
    assert "main" in pushed.stderr and "pull request" in pushed.stderr
    assert _git(run, remote, "rev-parse", "main") == before


def test_pre_push_hook_allows_a_work_branch(run, root, tmp_path):
    remote, clone = _clone_with_hook(run, root, tmp_path)
    _git(run, clone, "checkout", "-q", "-b", "wp/X0.1-test")
    head = _commit(run, clone, "work")
    pushed = run("git", "push", "origin", "wp/X0.1-test", cwd=clone)
    assert pushed.returncode == 0, pushed.stderr
    assert _git(run, remote, "rev-parse", "wp/X0.1-test") == head
