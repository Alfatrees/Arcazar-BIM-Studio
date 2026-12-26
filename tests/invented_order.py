"""An invented order in place of the real ones, whose wording stays outside the repository (D-111):
so a test of an order runs the same on every computer (B0.27 T4)."""

import hashlib
import json
from pathlib import Path

import pytest
from api import questions


def invent_order(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """An invented order: its English text, two pages of the original, and its fingerprints."""
    pages = {"page-1.png": b"\x89PNG one", "page-2.png": b"\x89PNG two"}
    text = {
        "opening": "To all.",
        "items": [
            {
                "number": 1,
                "clause": "9.9.9",
                "pages": [1],
                "question": "May a kennel have a tower?",
                "answer": "It may.",
            }
        ],
        "closing": "Yours.",
        "translated_by": "Claude",
        "checked_by": None,
        "translated_on": "2026-12-26",
    }
    folder = tmp_path / "orders" / "kennels"
    folder.mkdir(parents=True)
    raw = json.dumps(text).encode()
    (folder / "order.json").write_bytes(raw)
    for name, data in pages.items():
        (folder / name).write_bytes(data)
    listed = {
        "orders": [
            {
                "id": "kennels",
                "order": "I/1/2026",
                "date": "2026-06-18",
                "title": "On kennels",
                "language": "Hindi",
                "url": "",
                "sha256": hashlib.sha256(raw).hexdigest(),
                "pages": [hashlib.sha256(d).hexdigest() for d in pages.values()],
            }
        ]
    }
    (tmp_path / "orders.json").write_text(json.dumps(listed), encoding="utf-8")
    monkeypatch.setattr(questions, "LISTED_ORDERS", tmp_path / "orders.json")
    monkeypatch.setattr(questions, "ORDERS", tmp_path / "orders")
    return folder
