"""B0.11 check V11 (schema part): every IDS file the core writes is valid IDS 1.0.

The files are written by the core (`cargo run -p core-model --example ids`) and checked against
buildingSMART's own schema, `ids-1.0.xsd`, kept here unmodified (see README.md). The schema is
read with no network: its W3C imports come from the checker's own copies.
"""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

import pytest
import xmlschema

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
# Every stage of D-070. Each requires something with an IFC name: the project's and site's
# names are required from `brief` (`crates/core-model/catalogue/kinds/model.json`).
STAGES = ["brief", "lod100", "lod200", "lod300", "lod350"]


@pytest.fixture(scope="module")
def schema() -> xmlschema.XMLSchema:
    return xmlschema.XMLSchema(str(HERE / "ids-1.0.xsd"), allow="local")


@pytest.fixture(scope="module")
def written(tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("ids")
    cargo = shutil.which("cargo") or "cargo"
    subprocess.run(
        [cargo, "run", "--locked", "-q", "-p", "core-model", "--example", "ids", "--", str(out)],
        cwd=ROOT,
        check=True,
    )
    return out


def test_v11_one_file_per_stage_that_requires_something(written: Path) -> None:
    assert sorted(p.name for p in written.iterdir()) == sorted(f"arcazar-{s}.ids" for s in STAGES)


@pytest.mark.parametrize("stage", STAGES)
def test_v11_each_file_is_valid_ids_1_0(
    schema: xmlschema.XMLSchema, written: Path, stage: str
) -> None:
    errors = list(schema.iter_errors(str(written / f"arcazar-{stage}.ids")))
    assert errors == [], errors[:3]


def test_v11_the_schema_check_refuses_a_broken_file(
    schema: xmlschema.XMLSchema, written: Path, tmp_path: Path
) -> None:
    # Planted faults: a specification without its required name, and an IFC version that does
    # not exist. The check must refuse both, or it proves nothing.
    good = (written / "arcazar-lod100.ids").read_text(encoding="utf-8")
    no_name = re.sub(r'<ids:specification name="[^"]*" ', "<ids:specification ", good, count=1)
    assert no_name != good
    (tmp_path / "name.ids").write_text(no_name, encoding="utf-8")
    assert list(schema.iter_errors(str(tmp_path / "name.ids")))
    (tmp_path / "version.ids").write_text(good.replace("IFC4X3_ADD2", "IFC9", 1), encoding="utf-8")
    assert list(schema.iter_errors(str(tmp_path / "version.ids")))
