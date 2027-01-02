"""B1.31 R20, V13 (backlog 38): the module register names every import between modules. Each case
plants one import that the register does not name, in each of the three languages."""

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/modules"))
import modules  # noqa: E402

FILES = {
    "services/api/src/api/maps/__init__.py": "",
    "services/api/src/api/maps/tiles.py": "def tile(): ...\n",
    "services/api/src/api/plans/__init__.py": "",
    "services/api/src/api/plans/sheet.py": "",
    "apps/web/src/maps/View.tsx": "export const a = 1;\n",
    "apps/web/src/plans/Sheet.tsx": "",
    "crates/core-maps/Cargo.toml": '[package]\nname = "core-maps"\n',
    "crates/core-maps/src/lib.rs": "pub mod tiles;\n",
    "crates/core-maps/src/tiles.rs": "pub fn tile() {}\n",
    "crates/core-plans/Cargo.toml": '[dependencies]\nmaps = { package = "core-maps", path = "../core-maps" }\n',
    "crates/core-plans/src/lib.rs": "pub mod sheet;\n",
    "crates/core-plans/src/sheet.rs": "",
}
REGISTER = {
    "x.maps": {
        "paths": ["services/api/src/api/maps/", "apps/web/src/maps/", "crates/core-maps/"],
    },
    "x.plans": {
        "paths": ["services/api/src/api/plans/", "apps/web/src/plans/", "crates/core-plans/"],
    },
}
PY, WEB = "services/api/src/api/plans/sheet.py", "apps/web/src/plans/Sheet.tsx"
RUST = "crates/core-plans/src/sheet.rs"


def check(tmp_path, planted=None, **declared):
    for name, text in (FILES | (planted or {})).items():
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / name).write_text(text, encoding="utf-8")
    register = {**REGISTER, "x.plans": REGISTER["x.plans"] | declared}
    return modules.undeclared(register, sorted({*FILES, *(planted or {})}), tmp_path)


@pytest.mark.parametrize(
    ("file", "line"),
    [
        (PY, "from api.maps import tiles"),
        (PY, "from api.maps.tiles import tile"),
        (PY, "import api.maps.tiles"),
        (PY, "from ..maps import tiles"),
        (PY, "def late():\n    from api.maps.tiles import tile"),
        (WEB, 'import { a } from "../maps/View.js";'),
        (WEB, 'import type { A } from "../maps/View";'),
        (WEB, 'export * from "../maps/View.js";'),
        (WEB, 'const late = () => import("../maps/View.js");'),
        (RUST, "use maps::tiles::tile;"),
        (RUST, "use maps::{tiles::{self, tile}};"),
        (RUST, "fn f() { maps::tiles::tile() }"),
    ],
)
def test_v13_a_planted_import_that_is_not_declared_is_named(tmp_path, file, line):
    at = line.count("\n") + 1
    (said,) = check(tmp_path, {file: line + "\n"})
    assert said == f"x.plans: {file}:{at} imports x.maps, which the register does not name for it"


@pytest.mark.parametrize("key", ["depends_on", "also_imports"])
def test_a_declared_import_is_fine(tmp_path, key):
    planted = {PY: "from api.maps import tiles\n"}
    assert check(tmp_path, planted, **{key: ["x.maps"]}) == []


def test_a_path_inside_one_crate_finds_the_module_that_owns_the_file(tmp_path):
    register = {
        "x.maps": {"paths": ["crates/core-maps/"]},
        "x.tiles": {"paths": ["crates/core-maps/src/tiles.rs"]},
    }
    for line in ("use crate::tiles::tile;", "use tiles::tile;", "pub use tiles::{tile};"):
        planted = {**FILES, "crates/core-maps/src/lib.rs": f"mod tiles;\n{line}\n"}
        check(tmp_path, planted)
        (said,) = modules.undeclared(register, sorted(planted), tmp_path)
        assert said.startswith("x.maps: crates/core-maps/src/lib.rs:2 imports x.tiles"), line


def test_comments_tests_and_text_are_no_imports(tmp_path):
    planted = {
        "apps/web/src/plans/Sheet.test.tsx": 'import { a } from "../maps/View.js";\n',
        "services/api/src/api/plans/test_sheet.py": "from api.maps import tiles\n",
        PY: '"""Say `from api.maps import tiles`."""\n',
        RUST: "// maps::tiles::tile\n#[cfg(test)]\nmod tests {\n    use maps::tiles::tile;\n}\n",
    }
    assert check(tmp_path, planted) == []


def test_a_change_reaches_a_module_that_imports_it_against_the_order():
    register = {"a": {"also_imports": ["b"]}, "b": {"depends_on": ["a"]}, "c": {}}
    assert modules.affected(register, {"b"}) == ["b", "a"]


def test_the_register_names_every_import_of_today():
    assert modules.undeclared(modules.load(modules.REGISTER), modules.tracked()) == []
