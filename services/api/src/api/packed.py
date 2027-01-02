"""Where the files that come with the application are (B1.22 R27).

`packed(name)` is the only way to find one: no other file of the server counts folders from its
own place. The folder that holds them is `ARCAZAR_RESOURCES`, or the repository while that is not
set. The program's folder on a person's computer keeps the same order of folders inside.
"""

import os
from pathlib import Path

PLACES = {
    "rule-sheets": "packs/rule-sheets",
    "orders": "data/packs/orders",
    "skills": "packs/skills",
    "report-templates": "packs/report-templates",
    "migrations": "infra/migrations",
    "screens": "apps/web/dist",
}


def packed(name: str) -> Path:
    root = os.environ.get("ARCAZAR_RESOURCES") or Path(__file__).resolve().parents[4]
    return Path(root) / PLACES[name]
