"""V7: a direct dependency without a register entry is blocked, and passes once the entry is added."""

REGISTER = """---
id: LIBRARIES
---
# Register

| Library | Purpose | Licence | Status | Version |
| --- | --- | --- | --- | --- |
| [serde](https://example.org) | Data | MIT or Apache-2.0 | in use | 1.0 |
| Playwright (`@playwright/test`) | Browser tests | Apache-2.0 | in use | 1.0 |
| pytest | Tests | MIT | in use | 9.2.0 |
"""


def _tree(tmp_path, extra_cargo=""):
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "libraries.md").write_text(REGISTER)
    (tmp_path / "crates" / "a").mkdir(parents=True)
    (tmp_path / "crates" / "b").mkdir(parents=True)
    (tmp_path / "Cargo.toml").write_text('[workspace]\nmembers = ["crates/*"]\n')
    (tmp_path / "crates" / "a" / "Cargo.toml").write_text(
        '[package]\nname = "a"\n\n[dependencies]\nserde = "1.0"\nb = { path = "../b" }\n'
        + extra_cargo
    )
    (tmp_path / "crates" / "b" / "Cargo.toml").write_text('[package]\nname = "b"\n')
    (tmp_path / "package.json").write_text(
        '{"name": "web", "devDependencies": {"@playwright/test": "1.0.0"}}'
    )
    (tmp_path / "pyproject.toml").write_text(
        '[project]\nname = "srv"\ndependencies = []\n\n[dependency-groups]\ndev = ["pytest==9.2.0"]\n'
    )
    return tmp_path


def test_registered_dependencies_pass(tool, tmp_path):
    result = tool("register-check", _tree(tmp_path))
    assert result.returncode == 0, result.stdout


def test_unregistered_dependency_is_blocked_then_passes_with_an_entry(tool, tmp_path):
    tree = _tree(tmp_path, extra_cargo='itoa = "1.0.19"\n')
    result = tool("register-check", tree)
    assert result.returncode == 1
    assert "itoa" in result.stdout and "crates/a/Cargo.toml" in result.stdout
    register = tree / "docs" / "libraries.md"
    register.write_text(
        register.read_text() + "| itoa | Numbers to text | MIT or Apache-2.0 | in use | 1.0.19 |\n"
    )
    assert tool("register-check", tree).returncode == 0


def test_entry_without_a_licence_is_blocked(tool, tmp_path):
    tree = _tree(tmp_path, extra_cargo='itoa = "1.0.19"\n')
    register = tree / "docs" / "libraries.md"
    register.write_text(register.read_text() + "| itoa | Numbers to text | | in use | 1.0.19 |\n")
    result = tool("register-check", tree)
    assert result.returncode == 1
    assert "itoa" in result.stdout and "licence" in result.stdout


def test_entry_without_a_version_is_blocked(tool, tmp_path):
    """Found in the re-check of B0.1: a `planned` row with no version let an installed library through."""
    tree = _tree(tmp_path, extra_cargo='itoa = "1.0.19"\n')
    register = tree / "docs" / "libraries.md"
    register.write_text(
        register.read_text() + "| itoa | Numbers to text | MIT or Apache-2.0 | planned | |\n"
    )
    result = tool("register-check", tree)
    assert result.returncode == 1
    assert "itoa" in result.stdout and "version" in result.stdout


def test_own_name_from_another_language_does_not_register(tool, tmp_path):
    """Found in the re-check of B0.1: `web` is our own package in package.json, not a Rust crate."""
    tree = _tree(tmp_path, extra_cargo='web = "0.1"\n')
    result = tool("register-check", tree)
    assert result.returncode == 1
    assert "web is not in docs/libraries.md" in result.stdout
