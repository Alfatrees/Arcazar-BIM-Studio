"""Open models kept in memory, keyed by account, project and option (specification section 5,
item 7). Each entry remembers the last sequence it holds; a caller that finds the database
further on rebuilds the model (specification section 10, "Where the authoritative model
lives").

It is where the server hosts `core.authority` (B0.14 R20): one session (open model) per
option, and one lock per open project, held by every change of that project from reading its
head to storing its entry, so two changes of one project in this process never meet. Between
processes the option's row lock and the predecessor-asserting insert keep the order.
"""

import asyncio
import weakref
from collections import OrderedDict

from api.core import Model

Key = tuple[str, str, str]
LIMIT = 64


class ModelCache:
    def __init__(self) -> None:
        self._open: OrderedDict[Key, tuple[Model, int]] = OrderedDict()
        # Kept while a change holds or awaits it; a project nobody changes keeps none.
        self._locks: weakref.WeakValueDictionary[tuple[str, str], asyncio.Lock] = (
            weakref.WeakValueDictionary()
        )

    def lock(self, account: str, project: str) -> asyncio.Lock:
        """The one lock of an open project."""
        key = (account, project)
        found = self._locks.get(key)
        if found is None:
            found = asyncio.Lock()
            self._locks[key] = found
        return found

    def get(self, key: Key, sequence: int) -> Model | None:
        """The model for `key` if it holds exactly `sequence`; else nothing."""
        found = self._open.get(key)
        if found is None or found[1] != sequence:
            return None
        self._open.move_to_end(key)
        return found[0]

    def put(self, key: Key, model: Model, sequence: int) -> None:
        self._open[key] = (model, sequence)
        self._open.move_to_end(key)
        while len(self._open) > LIMIT:
            self._open.popitem(last=False)

    def drop(self, key: Key) -> None:
        self._open.pop(key, None)

    def drop_project(self, account: str, project: str) -> None:
        for key in [k for k in self._open if k[0] == account and k[1] == project]:
            del self._open[key]
