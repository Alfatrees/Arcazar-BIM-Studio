"""V4: a dependency with a GPL, AGPL or unknown licence is blocked, direct or indirect."""

import json
import shutil
import sys

import pytest

ALLOWED = [
    "MIT",
    "Apache-2.0",
    "MIT OR Apache-2.0",
    "(MIT OR GPL-3.0-only)",
    "BSD-3-Clause AND MIT",
    "Apache-2.0 WITH LLVM-exception",
    "ISC",
    "BSL-1.0",
    "Zlib",
    "0BSD",
    "CC0-1.0",
    "PSF-2.0",
    "Unicode-3.0",
    "MIT License",
    "BSD License",
    "Apache Software License",
]
REFUSED = [
    "GPL-3.0-or-later",
    "GPL-2.0-only",
    "AGPL-3.0-only",
    "SSPL-1.0",
    "MIT AND GPL-2.0-or-later",
    "GNU General " + "Public License v3 (GPLv3)",
    "GPL",
    "UNKNOWN",
    "Unknown",
    "",
    "SEE LICENSE IN x",
    "MPL-2.0",
    "LGPL-3.0-only",
    "OFL-1.1",
    "CC-BY-NC-4.0",
    "BlueOak-1.0.0",
    "MIT WITH Some-exception",
    "Some Licence Nobody Has Heard Of",
]


@pytest.mark.parametrize("expression", ALLOWED)
def test_allowed_expression_passes(tool, expression):
    result = tool("licence", "expr", expression)
    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("expression", REFUSED)
def test_other_expression_is_refused(tool, expression):
    result = tool("licence", "expr", expression)
    assert result.returncode == 1, result.stdout


@pytest.mark.slow
def test_gpl_crate_is_blocked(root, run, tmp_path):
    assert (root / "deny.toml").exists(), "deny.toml does not exist yet"
    shutil.copy(root / "deny.toml", tmp_path / "deny.toml")
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "lib.rs").write_text("")
    (tmp_path / "Cargo.toml").write_text(
        '[package]\nname = "fault"\nversion = "0.0.0"\nedition = "2024"\nlicense = "MIT"\n'
        'publish = false\n\n[dependencies]\nsrcinfo = "=2.1.0"\n'
    )
    result = run("cargo", "deny", "check", "licenses", cwd=tmp_path)
    assert result.returncode != 0
    assert "srcinfo" in result.stdout + result.stderr


@pytest.mark.slow
def test_gpl_npm_package_is_blocked(run, tool, tmp_path):
    (tmp_path / "package.json").write_text(
        json.dumps(
            {
                "name": "fault",
                "version": "0.0.0",
                "private": True,
                "dependencies": {"@wordpress/warning": "4.3.0"},
            }
        )
    )
    installed = run("pnpm", "install", "--ignore-workspace", cwd=tmp_path)
    assert installed.returncode == 0, installed.stdout + installed.stderr
    result = tool("licence", "web", "--dir", tmp_path)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "@wordpress/warning" in result.stdout


def _venv_with(run, tmp_path, package):
    venv = tmp_path / "venv"
    made = run("uv", "venv", "--python", "3.14", venv)
    assert made.returncode == 0, made.stderr
    python = venv / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
    installed = run("uv", "pip", "install", "--python", python, package)
    assert installed.returncode == 0, installed.stderr
    return python


@pytest.mark.slow
def test_gpl_python_package_is_blocked(run, tool, tmp_path):
    python = _venv_with(run, tmp_path, "html2text==2025.4.15")
    result = tool("licence", "python", "--python", python)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "html2text" in result.stdout


@pytest.mark.slow
def test_gpl_one_level_down_is_blocked(run, tool, tmp_path):
    python = _venv_with(run, tmp_path, "unicode-slugify==0.1.5")
    result = tool("licence", "python", "--python", python)
    assert result.returncode == 1, result.stdout + result.stderr
    assert "Unidecode" in result.stdout
    assert "unicode-slugify" not in result.stdout.replace("Unidecode", "")


def test_rust_allow_list_is_the_same_as_the_policy(root):
    import tomllib

    policy = json.loads((root / "tools" / "licence" / "policy.json").read_text(encoding="utf-8"))
    deny = tomllib.loads((root / "deny.toml").read_text(encoding="utf-8"))
    expected = policy["allowed"] + policy["allowed_with_exception"]
    assert sorted(deny["licenses"]["allow"]) == sorted(expected)


def test_the_window_has_the_same_allow_list_and_names_each_exception(root):
    """B1.22 R3: the window of the installed application is checked with a list of its own."""
    import tomllib

    shell = tomllib.loads((root / "apps/desktop/shell/deny.toml").read_text(encoding="utf-8"))
    core = tomllib.loads((root / "deny.toml").read_text(encoding="utf-8"))
    assert sorted(shell["licenses"]["allow"]) == sorted(core["licenses"]["allow"])
    for exception in shell["licenses"]["exceptions"]:
        assert exception["allow"] == ["MPL-2.0"], exception
        assert exception["crate"] in (root / "docs/libraries.md").read_text(encoding="utf-8")
    assert "apps/desktop/shell/Cargo.toml --locked check bans licenses sources" in (
        root / "justfile"
    ).read_text(encoding="utf-8")
