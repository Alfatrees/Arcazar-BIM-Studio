"""A module of the server tested alone (B1.22 R37, V16): with `ARCAZAR_ALONE=<module>` only the
code of that module and of the modules it depends on by the register may load; an import of any
other fails and names both. Where the sign-in is among them the frame (`server.app`) may load too:
it puts a server together from those parts only. Used by `just test-alone <module>`."""

import os
import sys
from importlib.machinery import ModuleSpec
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "services" / "api" / "src"
FRAME = "server.app"


class Only:
    """Refuses every file of the server that belongs to a module not in `allowed`."""

    def __init__(self, ident: str) -> None:
        sys.path.insert(0, str(ROOT / "tools" / "modules"))
        import modules

        self.ident = ident
        self.owner = modules.owner
        self.register = modules.load(modules.REGISTER)
        # The test kit makes each database with the migrations.
        self.allowed = modules.below(self.register, ident) | {"infra.migrations"}
        self.frame = "server.accounts" in self.allowed
        if self.frame:
            self.allowed.add(FRAME)

    def find_spec(self, name: str, path: Any = None, target: Any = None) -> ModuleSpec | None:
        if name.split(".")[0] != "api":
            return None
        stem = SOURCE / Path(*name.split("."))
        for file in (stem.with_suffix(".py"), stem / "__init__.py"):
            if file.is_file():
                owner = self.owner(self.register, file.relative_to(ROOT).as_posix())
                if owner not in self.allowed:
                    raise ImportError(f"{self.ident} is tested alone and may not load {owner}")
        return None


def pytest_configure(config: pytest.Config) -> None:
    ident = os.environ.get("ARCAZAR_ALONE")
    if not ident:
        return
    only = Only(ident)
    sys.meta_path.insert(0, only)
    if not only.frame:
        return
    from api import parts

    parts.PARTS = tuple(p for p in parts.PARTS if p.module in only.allowed)
