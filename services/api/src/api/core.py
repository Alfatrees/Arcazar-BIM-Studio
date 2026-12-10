"""The Rust core, behind our own interface: the only module that imports `core_py`.

The server never computes a model value itself. It passes commands to the core and stores the
entries and saved states the core returns, exactly as returned (B0.3 hand-off notes).
"""

import json
from typing import Any, cast

import core_py

from api.core_api import ApplyAnswer, BranchAnswer, Entry, OpenAnswer


class CoreError(Exception):
    """The core refused: `code` is the core's error code, `message` its explanation."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _answer(text: str) -> Any:
    answer = json.loads(text)
    if "error" in answer:
        raise CoreError(answer["error"]["code"], answer["error"]["message"])
    return answer["ok"]


def entry_text(entry: Entry) -> str:
    """The text an entry is stored as. JSON numbers are written so they read back exactly."""
    return json.dumps(entry, separators=(",", ":"), ensure_ascii=False)


def check_layers(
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
    return cast(dict[str, Any], _answer(core_py.check_layers(json.dumps(request))))


class Model:
    """One open project option in the core."""

    def __init__(self, inner: Any, opened: OpenAnswer) -> None:
        self._inner = inner
        self.opened = opened

    @staticmethod
    def open(
        project: str, option: str, saved_state: Any = None, entries: list[Entry] | None = None
    ) -> Model:
        """Opens an option from an optional saved state and the entries after it."""
        request: dict[str, Any] = {"project": project, "option": option}
        if saved_state is not None:
            request["saved_state"] = saved_state
        if entries:
            request["entries"] = entries
        try:
            inner = core_py.Project.open(json.dumps(request))
        except ValueError as error:
            _answer(str(error))
            raise
        return Model(inner, cast(OpenAnswer, _answer(inner.opened())))

    def apply(self, command: Any, person: str, time_ms: int) -> ApplyAnswer:
        request = {"command": command, "author": {"person": person}, "time": time_ms}
        return cast(ApplyAnswer, _answer(self._inner.apply(json.dumps(request))))

    def step(self, kind: str, person: str, time_ms: int) -> ApplyAnswer:
        """`undo` or `redo`."""
        request = json.dumps({"author": {"person": person}, "time": time_ms})
        method = self._inner.undo if kind == "undo" else self._inner.redo
        return cast(ApplyAnswer, _answer(method(request)))

    def steps(self) -> dict[str, int | None]:
        """The sequences of the command entries undo and redo would act on now, or None."""
        answer = _answer(self._inner.query(json.dumps({"name": "steps"})))
        return {"undo": answer["undo"], "redo": answer["redo"]}

    def state_hash(self) -> str:
        return str(self._inner.state_hash())

    def save_state(self) -> Any:
        return _answer(self._inner.save_state())

    def branch(self, option: str, name: str) -> BranchAnswer:
        return cast(
            BranchAnswer, _answer(self._inner.branch(json.dumps({"option": option, "name": name})))
        )
