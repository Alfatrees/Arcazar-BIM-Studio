"""V5: forbidden source is blocked. The forbidden names are put together here, never stored whole."""

OWNER = "wrong-" + "nebula"
REPO = "for" + "ma"
GPL = "G" + "PL"


def _clean_tree(tmp_path):
    (tmp_path / "crates" / "x" / "src").mkdir(parents=True)
    (tmp_path / "crates" / "x" / "src" / "lib.rs").write_text(
        "// A format helper.\npub fn f() {}\n"
    )
    (tmp_path / "crates" / "x" / "Cargo.toml").write_text(
        '[package]\nname = "x"\nlicense = "MIT"\n'
    )
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "note.md").write_text(f"We never use {GPL} code such as {OWNER}/{REPO}.\n")
    return tmp_path


def test_clean_tree_passes(tool, tmp_path):
    result = tool("forbidden-source", _clean_tree(tmp_path))
    assert result.returncode == 0, result.stdout


def test_gpl_header_is_blocked(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    (tree / "crates" / "x" / "src" / "bad.rs").write_text(
        f"// SPDX-License-Identifier: {GPL}-3.0-or-later\npub fn g() {{}}\n"
    )
    result = tool("forbidden-source", tree)
    assert result.returncode == 1
    assert "crates/x/src/bad.rs" in result.stdout


def test_gpl_licence_text_is_blocked(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    (tree / "COPYING").write_text(
        "                    GNU GENERAL "
        + "PUBLIC LICENSE\n                       Version 3, 29 June 2007\n"
    )
    result = tool("forbidden-source", tree)
    assert result.returncode == 1
    assert "COPYING" in result.stdout


def test_lesser_gpl_text_is_not_mistaken_for_gpl(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    (tree / "NOTICE-server-lib.txt").write_text(
        "This library is under the GNU Lesser General Public License, version 3.\n"
    )
    result = tool("forbidden-source", tree)
    assert result.returncode == 0, result.stdout


def test_dependency_naming_the_forbidden_repository_is_blocked(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    manifest = tree / "crates" / "x" / "Cargo.toml"
    manifest.write_text(
        manifest.read_text()
        + f'\n[dependencies]\nkernel = {{ git = "https://github.com/{OWNER}/{REPO}" }}\n'
    )
    result = tool("forbidden-source", tree)
    assert result.returncode == 1
    assert "crates/x/Cargo.toml" in result.stdout


def test_import_of_the_forbidden_package_is_blocked(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    (tree / "crates" / "x" / "src" / "use.rs").write_text(f"use {REPO}::kernel::Solid;\n")
    result = tool("forbidden-source", tree)
    assert result.returncode == 1
    assert "crates/x/src/use.rs" in result.stdout


def test_vendored_copy_is_blocked(tool, tmp_path):
    tree = _clean_tree(tmp_path)
    (tree / "crates" / "x" / "vendor" / "somelib").mkdir(parents=True)
    (tree / "crates" / "x" / "vendor" / "somelib" / "lib.c").write_text(
        "int f(void) { return 1; }\n"
    )
    result = tool("forbidden-source", tree)
    assert result.returncode == 1
    assert "crates/x/vendor/somelib/lib.c" in result.stdout
