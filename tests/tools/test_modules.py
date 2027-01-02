"""D-076: the module register maps every source file to one module of the plan's module map,
and `just test-module <id>` runs that module's tests and the quick tests of the modules that
depend on it."""

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TOOL = ROOT / "tools" / "modules" / "modules.py"
REGISTER = ROOT / "tools" / "modules" / "modules.toml"


def run(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(TOOL), *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=ROOT,
        check=False,
    )


def test_the_register_passes_its_own_check():
    done = run("check")
    assert done.returncode == 0, done.stdout + done.stderr
    assert "0 problems" in done.stdout


def test_every_file_has_the_module_that_owns_it():
    files = [
        "crates/geom2d/src/offset.rs",
        "crates/core-model/src/catalogue.rs",
        "crates/core-model/src/command.rs",
        "crates/core-model/catalogue/kinds/structure.json",
        "services/api/src/api/jobs/queue.py",
        "apps/web/src/map/MapView.tsx",
        "tools/localdb/localdb.py",
    ]
    done = run("owner", *files)
    assert done.returncode == 0, done.stderr
    # Longest path wins: the catalogue file sits inside the model crate but is its own module.
    assert json.loads(done.stdout) == {
        "crates/geom2d/src/offset.rs": "core.geometry",
        "crates/core-model/src/catalogue.rs": "core.catalogue",
        "crates/core-model/src/command.rs": "core.model",
        "crates/core-model/catalogue/kinds/structure.json": "data.catalogue",
        "services/api/src/api/jobs/queue.py": "server.jobs",
        "apps/web/src/map/MapView.tsx": "web.map",
        "tools/localdb/localdb.py": "infra.localdb",
    }


def test_a_file_outside_every_module_is_named():
    done = run("owner", "nowhere/at/all.rs")
    assert done.returncode == 1
    assert "nowhere/at/all.rs" in done.stderr


def test_a_module_runs_its_own_tests_and_the_quick_tests_of_its_dependents():
    done = run("test", "core.catalogue", "--dry-run")
    assert done.returncode == 0, done.stderr
    lines = done.stdout.splitlines()
    assert (
        "cargo test --locked -p core-model --lib --test catalogue --test spaces --test layers --test ids"
        in lines
    )
    # data.catalogue depends on core.catalogue: its quick tests run too, never its browser tests.
    assert any("data.catalogue" in line for line in lines if line.startswith("#"))
    # D-080: the catalogue lives in the model crate, so the model and everything after it run too.
    assert any("core.model" in line for line in lines if line.startswith("#"))
    assert not any("playwright" in line for line in lines)


def test_own_runs_only_the_modules_own_tests():
    # D-150 P4: locally a module's own tests; its dependents run once, on GitHub.
    done = run("test", "core.catalogue", "--own", "--dry-run")
    assert done.returncode == 0, done.stderr
    lines = done.stdout.splitlines()
    assert (
        "cargo test --locked -p core-model --lib --test catalogue --test spaces --test layers --test ids"
        in lines
    )
    heads = [line for line in lines if line.startswith("#")]
    assert heads == ["# core.catalogue: its own tests"], heads


def test_an_unknown_module_is_refused():
    done = run("test", "core.nowhere", "--dry-run")
    assert done.returncode == 1
    assert "core.nowhere" in done.stderr


def planted(tmp_path: Path, old: str, new: str) -> Path:
    text = REGISTER.read_text(encoding="utf-8")
    assert old in text, old
    copy = tmp_path / "modules.toml"
    copy.write_text(text.replace(old, new, 1), encoding="utf-8")
    return copy


def test_the_check_names_a_module_missing_from_the_plan(tmp_path):
    reg = planted(tmp_path, '[modules."core.geometry"]', '[modules."core.geometrie"]')
    done = run("check", "--register", str(reg))
    assert done.returncode == 1
    assert "core.geometrie" in done.stdout and "14-modules" in done.stdout


def test_the_check_names_a_test_file_that_does_not_exist(tmp_path):
    reg = planted(tmp_path, '"tests/tools/map.spec.ts"', '"tests/no-such.spec.ts"')
    done = run("check", "--register", str(reg))
    assert done.returncode == 1
    assert "tests/no-such.spec.ts" in done.stdout


def test_the_check_names_a_dependency_loop(tmp_path):
    reg = planted(
        tmp_path,
        '[modules."core.geometry"]\n',
        '[modules."core.geometry"]\ndepends_on = ["core.model"]\n',
    )
    done = run("check", "--register", str(reg))
    assert done.returncode == 1
    assert "loop" in done.stdout


def test_d157_a_module_run_leaves_the_speed_budgets_to_the_speed_job():
    # D-157: speed tests (marked `speed`) run in GitHub's Speed job; a module's local run of
    # its Python tests leaves them out, as the quick tests already do.
    done = run("test", "core.api", "--own", "--dry-run")
    assert done.returncode == 0, done.stderr
    pytest = [line for line in done.stdout.splitlines() if line.startswith("uv run pytest")]
    assert pytest == ['uv run pytest -q -m "not speed" services/hello/tests tests/core_py'], pytest


def test_v16_the_server_and_the_agents_have_no_ring_and_a_new_one_is_refused(tmp_path):
    # B1.22 R37: none is let off the order today, and the common group is gone.
    sys.path.insert(0, str(ROOT / "tools" / "modules"))
    import modules

    mods = modules.load(REGISTER)
    ours = {i: m for i, m in mods.items() if i.startswith(("server.", "agents."))}
    assert ours and not any("also_imports" in m or "group" in m for m in ours.values())
    # A ring planted in the order itself: both names are in the answer.
    head = '[modules."server.storage"]\n'
    done = run(
        "check",
        "--register",
        str(planted(tmp_path, head, head + 'depends_on = ["server.projects"]\n')),
    )
    assert done.returncode == 1
    said = [x for x in done.stdout.splitlines() if "dependency loop" in x]
    assert any("server.storage" in x and "server.projects" in x for x in said), done.stdout
    # And one written as an exception to the order.
    done = run(
        "check",
        "--register",
        str(planted(tmp_path, head, head + 'also_imports = ["server.projects"]\n')),
    )
    assert done.returncode == 1
    (said,) = [x for x in done.stdout.splitlines() if "also_imports" in x]
    assert "server.storage" in said and "server.projects" in said


def test_v16_a_module_tested_alone_cannot_load_one_above_it(tmp_path):
    asks = tmp_path / "test_asks.py"
    asks.write_text(
        "import pytest\n\n\n"
        "def test_it():\n"
        "    import api.approvals\n"
        "    with pytest.raises(ImportError, match='server.approvals .* server.library'):\n"
        "        import api.library\n"
    )
    done = subprocess.run(
        [sys.executable, "-m", "pytest", "-q", "-p", "alone", "-p", "no:cacheprovider", str(asks)],
        capture_output=True,
        text=True,
        cwd=ROOT,
        env={**os.environ, "ARCAZAR_ALONE": "server.approvals", "PYTHONPATH": str(ROOT / "tests")},
        check=False,
    )
    assert done.returncode == 0, done.stdout + done.stderr
