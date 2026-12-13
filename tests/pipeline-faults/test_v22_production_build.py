"""B0.13 check V22 (R24, R27, R29): a production build of the web application holds no test
hook and no test page.

The build is the release build, `pnpm --dir apps/web run build`, sent to a folder of the test's
own so that `apps/web/dist` is left as it is. Every file it writes is searched as text.
"""

import re

import pytest

TEST_PAGES = ("gallery.html", "core-check.html", "worker-check.html")
# An assignment to `window.arcazar`, as a minifier writes it (`window.arcazar=e`); `==` and
# `===` are comparisons, not assignments.
ASSIGNMENT = re.compile(r"window\.arcazar\s*=(?!=)")


@pytest.mark.slow
def test_v22_a_production_build_holds_no_test_hook_and_no_test_page(root, run, tmp_path):
    wasm = run("just", "build-wasm", cwd=root)
    assert wasm.returncode == 0, wasm.stdout + wasm.stderr
    out = tmp_path / "dist"
    built = run("pnpm", "--dir", "apps/web", "run", "build", "--outDir", out, cwd=root)
    assert built.returncode == 0, built.stdout + built.stderr

    files = [p for p in out.rglob("*") if p.is_file()]
    assert any(p.name == "index.html" for p in files), "the build wrote no workspace page"
    found = []
    for path in files:
        text = path.read_bytes().decode("utf-8", errors="replace")
        name = path.relative_to(out).as_posix()
        if "arcazar.plant" in text:
            found.append(f"{name}: the session setting arcazar.plant")
        if ASSIGNMENT.search(text):
            found.append(f"{name}: an assignment to window.arcazar")
    pages = sorted(p.name for p in files if p.name in TEST_PAGES)
    assert found == [], found
    assert pages == [], f"test pages in the production build: {pages}"
