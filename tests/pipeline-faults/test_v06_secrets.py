"""V6: a secret is blocked. The made-up keys are put together here, so none is stored in the repository."""

import importlib.util
import shutil
import subprocess

import pytest

KEYS = {
    "github": "gh" + "p_" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8",
    "aws": "AKIA" + "Z7QX4MNB2VPL9KTD",
}


def _scan(root, run, folder):
    config = root / ".gitleaks.toml"
    assert config.exists(), ".gitleaks.toml does not exist yet"
    return run("gitleaks", "dir", "--no-banner", "--config", config, "--exit-code", "1", folder)


def test_clean_folder_passes(root, run, tmp_path):
    (tmp_path / "settings.py").write_text('API_URL = "https://example.org"\n')
    result = _scan(root, run, tmp_path)
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.mark.parametrize("provider", sorted(KEYS))
def test_made_up_key_is_blocked(root, run, tmp_path, provider):
    (tmp_path / "settings.py").write_text(f'TOKEN = "{KEYS[provider]}"\n')
    result = _scan(root, run, tmp_path)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "leaks found: 1" in result.stdout + result.stderr


def test_the_secrets_recipe_itself_blocks_a_committed_key(root, run, tmp_path):
    """Found in the re-check of B0.1: the tests above use `gitleaks dir`, while `just secrets`
    scans the git history. This runs the recipe from the justfile on a new repository."""
    shutil.copy(root / ".gitleaks.toml", tmp_path / ".gitleaks.toml")
    (tmp_path / "settings.py").write_text(f'TOKEN = "{KEYS["github"]}"\n')
    git = ["git", "-C", tmp_path, "-c", "user.name=t", "-c", "user.email=t@example.org"]
    assert run(*git, "init", "-q").returncode == 0
    assert run(*git, "add", ".").returncode == 0
    assert run(*git, "commit", "-q", "-m", "planted").returncode == 0
    justfile = root / "justfile"
    result = run("just", "--justfile", justfile, "--working-directory", tmp_path, "secrets")
    assert result.returncode != 0, result.stdout + result.stderr
    assert "leaks found: 1" in result.stdout + result.stderr


def test_b017_no_scan_prints_the_key_it_finds(root, run, tmp_path):
    """Code scanning notes 2 and 3 (B0.17): the hook prints a failed scan's words, and the runs on
    GitHub are open to all. Both scans, as they are called, name the fault and never the key."""
    spec = importlib.util.spec_from_file_location("hook", root / "tools/hooks/before_commit.py")
    assert spec is not None and spec.loader is not None
    hook = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(hook)
    recipe = (root / "justfile").read_text("utf-8").split("\nsecrets:\n")[1].splitlines()[0].split()
    shutil.copy(root / ".gitleaks.toml", tmp_path / ".gitleaks.toml")
    (tmp_path / "settings.py").write_text(f'TOKEN = "{KEYS["github"]}"\n')
    git = ["git", "-c", "user.name=t", "-c", "user.email=t@example.org"]

    def words(command):
        done = subprocess.run(
            command, cwd=tmp_path, capture_output=True, text=True, encoding="utf-8", check=False
        )
        return done.returncode, done.stdout + done.stderr

    assert words([*git, "init", "-q"])[0] == 0
    assert words([*git, "add", "."])[0] == 0
    staged = words(hook.SECRETS[1])
    assert words([*git, "commit", "-q", "-m", "planted"])[0] == 0
    for code, said in (staged, words(recipe)):
        assert code == 1 and "leaks found: 1" in said, said
        assert KEYS["github"] not in said and KEYS["github"][:12] not in said
