"""Shared helpers for the tests of the repository's own checks."""

import shutil
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

import pytest

# The B0.4 test kit: PostgreSQL, the server and the test issuer (tests/server_kit.py).
# The B0.7 kit beside it: the agents, with the fake model (tests/agent_kit.py).
pytest_plugins = ["alone", "server_kit", "agent_kit", "provider_kit", "stranger_kit"]


def pytest_configure(config: pytest.Config) -> None:
    """No test may reach the owner's permanent database in `data/` (B0.10 V6): the session's
    local-database home is a fresh temporary folder unless a test sets its own."""
    import os
    import tempfile

    os.environ["ARCAZAR_LOCAL_HOME"] = tempfile.mkdtemp(prefix="arcazar-local-home-")


def pytest_unconfigure(config: pytest.Config) -> None:
    """The session's local-database home goes with the session (owner's answer of
    2026-12-21: test runs leave nothing behind)."""
    import os

    from server_kit import remove_folder

    home = os.environ.get("ARCAZAR_LOCAL_HOME", "")
    if Path(home).name.startswith("arcazar-local-home-"):
        remove_folder(Path(home))


ROOT = Path(__file__).resolve().parents[1]

Run = Callable[..., subprocess.CompletedProcess[str]]


def _run(*cmd: str | Path, cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    exe = shutil.which(str(cmd[0])) or str(cmd[0])
    return subprocess.run(
        [exe, *map(str, cmd[1:])],
        cwd=cwd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )


@pytest.fixture(scope="session")
def root() -> Path:
    """The repository root."""
    return ROOT


@pytest.fixture(scope="session")
def run() -> Run:
    """Run a command and capture its output."""
    return _run


@pytest.fixture(scope="session")
def tool() -> Run:
    """Run one of our scripts under tools/, for example tool("pack-check", path)."""

    def call(
        name: str, *args: str | Path, cwd: Path | None = None
    ) -> subprocess.CompletedProcess[str]:
        script = ROOT / "tools" / name / (name.replace("-", "_") + ".py")
        assert script.exists(), f"{script} does not exist yet"
        return _run(sys.executable, script, *args, cwd=cwd)

    return call
