#!/usr/bin/env python3
"""Makes copies of the pack, each with one planted fault, to test the pack check.

    make_faults.py <repository root> <output folder>

Prints a JSON list. Each entry names the fault, the folder of the copy, the file at fault
and the words the pack check must use when it reports it.
"""

import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import list_files  # noqa: E402

GLOSSARY = "docs/glossary.md"
SPEC = "docs/specs/B0/B0.2-geometry-layer.md"


def no_front_matter(copy: Path) -> None:
    path = copy / GLOSSARY
    text = path.read_text(encoding="utf-8")
    path.write_text(text[text.index("\n---\n", 4) + 5 :], encoding="utf-8", newline="\n")


def broken_path(copy: Path) -> None:
    with (copy / GLOSSARY).open("a", encoding="utf-8", newline="\n") as handle:
        handle.write("\nSee `docs/does-not-exist.md`.\n")


def dangling_depends_on(copy: Path) -> None:
    path = copy / SPEC
    text = path.read_text(encoding="utf-8")
    assert "depends_on: [B0.1]" in text
    path.write_text(
        text.replace("depends_on: [B0.1]", "depends_on: [B0.1, B9.9]", 1),
        encoding="utf-8",
        newline="\n",
    )


CARD = """
### Module `{id}`

- **Job**: A planted module.
- **Interface**: None.
- **Owns**: Nothing.
- **Depends on**: Nothing.
- **Errors**: None.
{fails}- **Checks**: `just test-module {id}`.
"""


def with_module(copy: Path, ident: str, fails: bool) -> None:
    """Gives the spec a module list and a contract card, after its Interfaces heading (D-076)."""
    path = copy / SPEC
    text = path.read_text(encoding="utf-8")
    text = text.replace("depends_on: [B0.1]", f"modules: [{ident}]\ndepends_on: [B0.1]", 1)
    fails_line = "- **If it fails**: Nothing else stops.\n" if fails else ""
    card = CARD.format(id=ident, fails=fails_line)
    text = text.replace("## 5. Interfaces\n", "## 5. Interfaces\n" + card, 1)
    path.write_text(text, encoding="utf-8", newline="\n")


def unknown_module(copy: Path) -> None:
    with_module(copy, "core.nowhere", fails=True)


def card_missing_a_field(copy: Path) -> None:
    with_module(copy, "core.geometry", fails=False)


RULES_SPEC = "docs/specs/B0/B0.6-rule-sheet-rule-engine.md"


def no_modules_list(copy: Path) -> None:
    """A package not yet done loses its modules list (D-076)."""
    path = copy / RULES_SPEC
    lines = path.read_text(encoding="utf-8").split("\n")
    kept = [line for line in lines if not line.startswith("modules: [")]
    assert len(kept) == len(lines) - 1
    # In the copy it is not yet done, whatever it is in the repository.
    kept = ["status: in-review" if line == "status: done" else line for line in kept]
    path.write_text("\n".join(kept), encoding="utf-8", newline="\n")
    status = copy / "docs/status/B0.md"
    rows = status.read_text(encoding="utf-8").split("\n")
    rows = [
        r.replace("| done |", "| in-review |", 1) if r.startswith("| B0.6 |") else r for r in rows
    ]
    status.write_text("\n".join(rows), encoding="utf-8", newline="\n")


FAULTS = [
    ("no-front-matter", no_front_matter, GLOSSARY, "no front matter"),
    ("broken-path", broken_path, GLOSSARY, "docs/does-not-exist.md"),
    ("dangling-depends-on", dangling_depends_on, SPEC, "depends_on"),
    ("unknown-module", unknown_module, SPEC, "core.nowhere"),
    ("card-missing-a-field", card_missing_a_field, SPEC, "If it fails"),
    ("no-modules-list", no_modules_list, RULES_SPEC, "modules"),
]


def main() -> int:
    root, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    files = list_files(root)
    made = []
    for name, plant, file, names in FAULTS:
        copy = out / name
        for rel in files:
            (copy / rel).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / rel, copy / rel)
        plant(copy)
        made.append({"name": name, "root": str(copy), "file": file, "names": names})
    print(json.dumps(made, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
