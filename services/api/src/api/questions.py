"""The open questions of a bye-law, and the orders held in English beside their originals (B0.27
T4, `server.library`; R12, R15).

The questions are shipped: what is unclear, the readings, and the figures each reading sets. A
person's answers are not here: each is a `rules.answer` command in its project's history, which
the core keeps and works with, so an answer stays inside its account and its project.

The wording of an order is kept outside the repository (D-111). The repository lists each order
with the SHA-256 of its files, and a file is shown only when it is the one listed.
"""

import hashlib
import json
import logging
from functools import lru_cache
from typing import Any

from api.governing import PACK
from api.packed import packed
from api.rule_sheets import problem

log = logging.getLogger("api.questions")

QUESTIONS = PACK / "questions" / "up.json"
LISTED_ORDERS = PACK / "orders.json"
ORDERS = packed("orders")
ORDER_NOT_FOUND = "server.library.order_not_found"

J = dict[str, Any]

# What is said of an order wherever it is named.
SAID = ("id", "order", "date", "title", "language", "url")


@lru_cache(maxsize=1)
def questions() -> J:
    found: J = json.loads(QUESTIONS.read_text(encoding="utf-8"))
    return found


def orders() -> list[J]:
    """The orders held in English: what each is, without its text."""
    listed: list[J] = json.loads(LISTED_ORDERS.read_text(encoding="utf-8"))["orders"]
    return listed


def _listed(order: str) -> J:
    found = next((o for o in orders() if o["id"] == order), None)
    if found is None:
        raise problem(404, ORDER_NOT_FOUND, "This order is not held here")
    return found


def _file(order: str, name: str, sha256: str) -> bytes | None:
    """One file of a listed order, or none where it is missing or not the one listed. `order`
    and `name` are never the caller's own words: they come from the list."""
    try:
        data = (ORDERS / order / name).read_bytes()
    except OSError:
        return None
    if hashlib.sha256(data).hexdigest() != sha256:
        log.error("order %s: %s is not the file listed", order, name)
        return None
    return data


def order(order_id: str) -> J:
    """An order: what it is, and its English text where this computer holds it."""
    o = _listed(order_id)
    raw = _file(o["id"], "order.json", o["sha256"])
    return {
        **{k: o[k] for k in SAID},
        "page_count": len(o["pages"]),
        "held": raw is not None,
        "text": None if raw is None else json.loads(raw),
    }


def page(order_id: str, number: int) -> bytes:
    """One page of the original, as a picture."""
    o = _listed(order_id)
    if 1 <= number <= len(o["pages"]):
        data = _file(o["id"], f"page-{number}.png", o["pages"][number - 1])
        if data is not None:
            return data
    raise problem(404, ORDER_NOT_FOUND, "This page of the order is not held here")
