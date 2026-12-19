"""The Rust core, behind our own interface: the only module that imports `core_py`.

The server never computes a model value itself. It passes commands to the core and stores the
entries and saved states the core returns, exactly as returned (B0.3 hand-off notes).

Every core call runs on a worker thread and is awaited, never on the server's event loop (B0.13
R21, R22); the core releases Python's lock while it works (T9). Each model has its own lock, so
two calls on one model never meet in the core, while calls on different models run at the same
time (R23).
"""

import asyncio
import json
import threading
from collections.abc import Callable
from typing import Any, cast

import core_py

from api.core_api import ApplyAnswer, BranchAnswer, Entry, OpenAnswer


class CoreError(Exception):
    """The core refused: `code` is the core's error code, `message` its explanation, `module`
    the module's own code when it gives one (D-091 item 4)."""

    def __init__(self, code: str, message: str, module: str | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.module = module


def _answer(text: str) -> Any:
    answer = json.loads(text)
    if "error" in answer:
        error = answer["error"]
        raise CoreError(error["code"], error["message"], error.get("module"))
    return answer["ok"]


def entry_text(entry: Entry) -> str:
    """The text an entry is stored as. JSON numbers are written so they read back exactly."""
    return json.dumps(entry, separators=(",", ":"), ensure_ascii=False)


async def check_layers(
    office: tuple[str, str] | None = None, project: tuple[str, str] | None = None
) -> dict[str, Any]:
    """The core's check of a catalogue's office and project layers, each given as its file
    name and text (B0.11 module C4, D-095): the project's catalogue version, the standard's,
    and each layer refused with `<file>, line <n>: <fault>`."""
    request: dict[str, Any] = {}
    if office is not None:
        request["office"] = {"file": office[0], "text": office[1]}
    if project is not None:
        request["project"] = {"file": project[0], "text": project[1]}
    text = await asyncio.to_thread(core_py.check_layers, json.dumps(request))
    return cast(dict[str, Any], _answer(text))


class Model:
    """One open project option in the core."""

    def __init__(self, inner: Any, opened: OpenAnswer) -> None:
        self._inner = inner
        self.opened = opened
        self._lock = threading.Lock()

    async def _call(self, method: Callable[..., Any], *args: Any) -> Any:
        """Runs one call of this model's core on a worker thread, holding the model's lock."""

        def locked() -> Any:
            with self._lock:
                return method(*args)

        return await asyncio.to_thread(locked)

    @staticmethod
    async def open(
        project: str, option: str, saved_state: Any = None, entries: list[Entry] | None = None
    ) -> Model:
        """Opens an option from an optional saved state and the entries after it."""
        request: dict[str, Any] = {"project": project, "option": option}
        if saved_state is not None:
            request["saved_state"] = saved_state
        if entries:
            request["entries"] = entries

        def opening() -> tuple[Any, str]:
            inner = core_py.Project.open(json.dumps(request))
            return inner, inner.opened()

        try:
            inner, opened = await asyncio.to_thread(opening)
        except ValueError as error:
            _answer(str(error))
            raise
        return Model(inner, cast(OpenAnswer, _answer(opened)))

    async def apply(self, command: Any, person: str, time_ms: int) -> ApplyAnswer:
        request = {"command": command, "author": {"person": person}, "time": time_ms}
        return cast(ApplyAnswer, _answer(await self._call(self._inner.apply, json.dumps(request))))

    async def step(self, kind: str, person: str, time_ms: int) -> ApplyAnswer:
        """`undo` or `redo`."""
        request = json.dumps({"author": {"person": person}, "time": time_ms})
        method = self._inner.undo if kind == "undo" else self._inner.redo
        return cast(ApplyAnswer, _answer(await self._call(method, request)))

    async def _query(self, name: str, args: Any = None) -> Any:
        request: dict[str, Any] = {"name": name}
        if args is not None:
            request["args"] = args
        return _answer(await self._call(self._inner.query, json.dumps(request)))

    async def elements(self) -> list[Any]:
        """Every element's register row, as the core builds it (D-091)."""
        return cast(list[Any], await self._query("elements"))

    async def readiness(self, element: str | None = None) -> list[Any]:
        """Levels and questions of one element, or of all."""
        found = await self._query("readiness", {"element": element} if element else None)
        return cast(list[Any], found)

    async def definitions(self) -> dict[str, Any]:
        """The project's own property definitions."""
        return cast(dict[str, Any], await self._query("definitions"))

    async def steps(self, person: str) -> dict[str, int | None]:
        """The sequences of the command entries `person`'s undo and redo would act on now, or
        None. Undo is kept per person (B0.14, R10)."""
        answer = await self._query("steps", {"author": {"person": person}})
        return {"undo": answer["undo"], "redo": answer["redo"]}

    async def state_hash(self) -> str:
        return str(await self._call(self._inner.state_hash))

    async def save_state(self) -> Any:
        return _answer(await self._call(self._inner.save_state))

    async def branch(self, option: str, name: str) -> BranchAnswer:
        request = json.dumps({"option": option, "name": name})
        return cast(BranchAnswer, _answer(await self._call(self._inner.branch, request)))
