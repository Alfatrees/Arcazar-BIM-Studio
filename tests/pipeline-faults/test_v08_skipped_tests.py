"""V8: a skipped or ignored test is blocked, in each language. Markers are put together here."""

import pytest

FAULTS = {
    "crates/x/src/lib.rs": "#[test]\n#[" + "ignore]\nfn t() {}\n",
    "apps/web/src/a.test.ts": "it." + "skip('adds', () => {});\n",
    "apps/web/src/b.test.ts": "describe." + "only('adds', () => {});\n",
    "apps/web/tests/c.spec.ts": "test." + "fixme('opens', async () => {});\n",
    "services/x/tests/test_a.py": "import pytest\n\n@pytest.mark."
    + "skip(reason='later')\ndef test_a():\n    pass\n",
    "services/x/tests/test_b.py": "import pytest\n\n@pytest.mark."
    + "xfail\ndef test_b():\n    pass\n",
    "services/x/tests/test_c.py": "import pytest\n\ndef test_c():\n    pytest." + "skip('later')\n",
}


def _clean_tree(tmp_path):
    (tmp_path / "crates" / "x" / "src").mkdir(parents=True)
    (tmp_path / "crates" / "x" / "src" / "ok.rs").write_text(
        "#[test]\nfn t() { assert_eq!(1, 1); }\n"
    )
    (tmp_path / "apps" / "web" / "src").mkdir(parents=True)
    (tmp_path / "apps" / "web" / "tests").mkdir(parents=True)
    (tmp_path / "apps" / "web" / "src" / "ok.test.ts").write_text("it('adds', () => {});\n")
    (tmp_path / "services" / "x" / "tests").mkdir(parents=True)
    (tmp_path / "services" / "x" / "tests" / "test_ok.py").write_text(
        "def test_ok():\n    assert True\n"
    )
    return tmp_path


def test_clean_tree_passes(tool, tmp_path):
    result = tool("skipped-tests", _clean_tree(tmp_path))
    assert result.returncode == 0, result.stdout


@pytest.mark.parametrize("path", sorted(FAULTS))
def test_skipped_test_is_blocked(tool, tmp_path, path):
    tree = _clean_tree(tmp_path)
    (tree / path).write_text(FAULTS[path])
    result = tool("skipped-tests", tree)
    assert result.returncode == 1
    assert path in result.stdout
