"""Helpers shared by the repository's own scripts."""

import subprocess
from pathlib import Path
from typing import Any

SKIP_DIRS = {
    ".git",
    "node_modules",
    "target",
    ".venv",
    "dist",
    "__pycache__",
    ".mypy_cache",
    ".ruff_cache",
    ".pytest_cache",
}

# The pipeline jobs that must each have passed before a pull request counts as green.
# The names are the `name:` of the jobs in .github/workflows/checks.yml.
# Each list holds from its time on (UTC, merge time of the pull request); the main guard
# judges a merged pull request by the list in force when it was merged (D-032).
REQUIRED_HISTORY: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "",
        (
            "Format",
            "Lint and types",
            "Tests",
            "Build, size and notices",
            "Licence check",
            "Forbidden source scan",
            "Secrets scan",
            "Register check",
            "Skipped-test check",
            "Pack check",
        ),
    ),
    # Backlog 13: "Speed" is required for pull requests merged after B0.3 (pull request 26,
    # merged 2026-12-08T20:01:14Z).
    (
        "2026-12-08T20:01:15Z",
        (
            "Format",
            "Lint and types",
            "Tests",
            "Build, size and notices",
            "Licence check",
            "Forbidden source scan",
            "Secrets scan",
            "Register check",
            "Skipped-test check",
            "Pack check",
            "Speed",
        ),
    ),
)


def required_checks(merged_at: str | None = None) -> tuple[str, ...]:
    """The jobs required of a pull request merged at `merged_at` (GitHub's UTC form,
    `2026-12-08T20:01:14Z`); with none, the jobs required now."""
    found = REQUIRED_HISTORY[0][1]
    for since, checks in REQUIRED_HISTORY:
        if merged_at is None or merged_at >= since:
            found = checks
    return found


# The jobs required now: what `just merge` asks for.
REQUIRED_CHECKS = required_checks()


def list_files(root: Path, skip: set[str] = SKIP_DIRS) -> list[str]:
    """Paths of the files under `root`, relative to it, with forward slashes.

    In a git repository these are the tracked files and the new files git does not ignore.
    Anywhere else every file is listed, apart from the folders in `skip`.
    """
    if (root / ".git").exists():
        out = subprocess.run(
            ["git", "-C", str(root), "ls-files", "-co", "--exclude-standard"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        ).stdout
        return sorted(p for p in out.splitlines() if (root / p).is_file())
    found = []
    for path in root.rglob("*"):
        rel = path.relative_to(root)
        if path.is_file() and not skip.intersection(rel.parts):
            found.append(rel.as_posix())
    return sorted(found)


def read_text(path: Path) -> str | None:
    """The text of a file, or None when it is not text."""
    data = path.read_bytes()
    if b"\0" in data[:8192]:
        return None
    return data.decode("utf-8", errors="replace")


def front_matter(path: Path) -> dict[str, Any]:
    """The YAML front matter of a Markdown file, or an empty dict when it has none."""
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        return {}
    end = text.find("\n---\n", 4)
    if end < 0:
        return {}
    import yaml  # here, so that a pipeline step without our packages can read the lists above

    meta = yaml.safe_load(text[4:end])
    return meta if isinstance(meta, dict) else {}


def work_packages(root: Path) -> dict[str, dict[str, Any]]:
    """The front matter of every work-package specification, by id, in natural order."""
    found = {}
    for path in (root / "docs" / "specs").glob("*/*.md"):
        meta = front_matter(path)
        if meta.get("type") == "work-package":
            found[str(meta["id"])] = meta | {"_path": path}
    return dict(sorted(found.items(), key=lambda item: natural(item[0])))


def natural(ident: str) -> tuple[str, int, int]:
    """Sort key that puts B0.10 after B0.9."""
    phase, _, number = ident.partition(".")
    return (phase[:1], int(phase[1:] or 0), int(number or 0))


def report(name: str, findings: list[str]) -> int:
    """Print the findings of a check and return its exit code."""
    print(f"{name}: {len(findings)} findings")
    for finding in findings:
        print("  ERROR  ", finding)
    return 1 if findings else 0
