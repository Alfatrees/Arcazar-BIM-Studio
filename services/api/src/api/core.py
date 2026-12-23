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

    def __init__(
        self, code: str, message: str, module: str | None = None, detail: Any = None
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.module = module
        # The core's numbers or names behind the message, such as the change sets a stale
        # base conflicts with (B0.14 R29).
        self.detail = detail


def _answer(text: str) -> Any:
    answer = json.loads(text)
    if "error" in answer:
        error = answer["error"]
        raise CoreError(error["code"], error["message"], error.get("module"), error.get("detail"))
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


async def standard_bundle() -> dict[str, Any]:
    """The catalogue bundle built into the core, `{fingerprint, files}` (B0.14 R40)."""
    return cast(dict[str, Any], _answer(await asyncio.to_thread(core_py.standard_bundle)))


async def preview_layers(request: dict[str, Any]) -> dict[str, Any]:
    """What moving a project's layers from one pair of versions to another would change, over
    its bundle: `{changes, fingerprint, catalogue_version}` (B0.14 R33, D-135). A layer this
    core refuses refuses the preview, with the layer's code."""
    text = await asyncio.to_thread(core_py.preview_layers, json.dumps(request))
    return cast(dict[str, Any], _answer(text))


async def load_sheet(text: str) -> dict[str, Any]:
    """A rule sheet as the core reads it from `text` (B0.6, `rules.load`); a faulty sheet is
    refused with the core's `core.rules` code and every fault named in its message."""
    request = {"name": "rules.load", "args": {"text": text}}
    answer = await asyncio.to_thread(core_py.rules, json.dumps(request))
    return cast(dict[str, Any], _answer(answer))


async def place(places: dict[str, Any], latitude: float, longitude: float) -> dict[str, Any]:
    """The states of the places file the pin lies in or near, each with its authorities by
    distance (B0.20, `rules.place`)."""
    args = {"places": places, "latitude": latitude, "longitude": longitude}
    request = json.dumps({"name": "rules.place", "args": args})
    return cast(dict[str, Any], _answer(await asyncio.to_thread(core_py.rules, request)))


async def sheet_table(sheet: dict[str, Any]) -> list[Any]:
    """Every value of a sheet, row by row, with what each is for in words (B0.20,
    `rules.table`)."""
    request = json.dumps({"name": "rules.table", "args": {"sheet": sheet}})
    return cast(list[Any], _answer(await asyncio.to_thread(core_py.rules, request)))


def _pdf_call(call: Callable[[], Any]) -> Any:
    """A call of the core's PDF writer; its refusal as `CoreError` with the module's code."""
    try:
        return call()
    except ValueError as error:
        found = json.loads(str(error))
        raise CoreError(found["code"], found["message"], found["code"]) from None


def pdf_write(document: dict[str, Any], fonts: dict[str, bytes]) -> bytes:
    """The PDF of `document`, pages of text, lines and shapes in mm, written by the core with
    each named font's TrueType bytes (B0.8 revision 2, D-159). Called from a worker thread:
    the report job builds its documents in one."""
    return cast(bytes, _pdf_call(lambda: core_py.pdf_write(json.dumps(document), fonts)))


def text_width(font: bytes, size_pt: float, text: str) -> float:
    """The width in mm of `text` set in `font` at `size_pt`, measured by the core."""
    return float(_pdf_call(lambda: core_py.pdf_text_width(font, size_pt, text)))


def wrap(font: bytes, size_pt: float, text: str, width_mm: float) -> list[str]:
    """`text` broken at spaces into lines no wider than `width_mm`, by the core."""
    return list(_pdf_call(lambda: core_py.pdf_wrap(font, size_pt, text, width_mm)))


async def engine_version() -> str:
    """The core's version, as `core_api::engine` gives it (B0.14 R18)."""
    return str(_answer(await asyncio.to_thread(core_py.engine))["engine"])


async def accepts(engine: str) -> dict[str, Any]:
    """This engine, `{engine}`, when it works with the page's `engine`; otherwise the core's
    refusal `core.api.engine_mismatch`, naming both (B0.14 R18)."""
    text = await asyncio.to_thread(core_py.accepts, json.dumps({"engine": engine}))
    return cast(dict[str, Any], _answer(text))


async def audit(request: dict[str, Any]) -> dict[str, Any]:
    """The core's audit of an option as it is stored, without the refusals of opening it (B0.9):
    `{format, sequence, checks, counts, opens, restored}`."""
    text = await asyncio.to_thread(core_py.audit, json.dumps(request))
    return cast(dict[str, Any], _answer(text))


async def params_hash(args: Any) -> str:
    """The parameter hash of a command's arguments as sent, as its entry records it (B0.14
    R13), so a resend is checked against an entry stored before the model's saved state."""
    text = await asyncio.to_thread(core_py.params_hash, json.dumps({"args": args}))
    return str(_answer(text)["params_hash"])


def _agent(person: str, agent_run: str) -> dict[str, str]:
    return {"person": person, "agent_run": agent_run}


class Model:
    """One open project option in the core: the session the server hosts the authority in
    (B0.14, `server.app`)."""

    def __init__(self, inner: Any, opened: OpenAnswer) -> None:
        self._inner = inner
        self.opened = opened
        self._lock = threading.Lock()

    @property
    def epoch(self) -> int:
        """The epoch a command's base is made in: raised only by a restore (Q9)."""
        return int(self.opened["epoch"])

    async def _call(self, method: Callable[..., Any], *args: Any) -> Any:
        """Runs one call of this model's core on a worker thread, holding the model's lock."""

        def locked() -> Any:
            with self._lock:
                return method(*args)

        return await asyncio.to_thread(locked)

    @staticmethod
    async def open(
        project: str,
        option: str,
        saved_state: Any = None,
        entries: list[Entry] | None = None,
        bundle: Any = None,
        pin: str | None = None,
        texts: Any = None,
    ) -> Model:
        """Opens an option from an optional saved state and the entries after it, computed
        from `bundle` (the files of the project's pinned catalogue, B0.14 R40); the core
        refuses a bundle whose fingerprint is not `pin` (`core.model.bundle_mismatch`).
        `texts` are the texts behind the model's references, if not carried by the saved
        state (B0.14 R14)."""
        request: dict[str, Any] = {"project": project, "option": option}
        if texts:
            request["texts"] = texts
        if saved_state is not None:
            request["saved_state"] = saved_state
        if entries:
            request["entries"] = entries
        if bundle is not None:
            request["bundle"] = bundle
        if pin is not None:
            request["pin"] = pin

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

    async def submit(
        self,
        command: Any,
        person: str,
        time_ms: int,
        *,
        base: dict[str, int],
        client: str | None = None,
        agent_run: str | None = None,
    ) -> ApplyAnswer:
        """One command through `core.authority` (B0.14 R29), made on `base` `{epoch,
        sequence}`: one made on an older state that touches what changed since is checked
        again when rebasable, else refused with `core.authority.stale_base`. `agent_run` names
        the agent's task when an agent made it for the person (B0.7 R27)."""
        author = {"person": person} if agent_run is None else _agent(person, agent_run)
        request: dict[str, Any] = {
            "command": command,
            "author": author,
            "time": time_ms,
            "base": base,
        }
        if client is not None:
            request["client_id"] = client
        return cast(ApplyAnswer, _answer(await self._call(self._inner.submit, json.dumps(request))))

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

    async def ask(self, question: str, args: dict[str, Any] | None = None) -> Any:
        """Any question of the core by its name, for an agent's tool (B0.7 R1)."""
        return await self._query(question, args)

    async def rule_results(self) -> dict[str, Any]:
        """The rule results of the open model (`rules.results`, B0.6): the sheet and version,
        envelope, permissible figures and check, computed by the core."""
        return cast(dict[str, Any], await self._query("rules.results"))

    async def site(self) -> dict[str, Any]:
        """The site's location and plot as stored."""
        return cast(dict[str, Any], await self._query("site"))

    async def project_info(self) -> dict[str, Any]:
        """The project's own settings, its rules among them."""
        return cast(dict[str, Any], await self._query("project"))

    async def update_preview(self, sheet: dict[str, Any]) -> list[Any]:
        """The values that change if the attached sheet moves to `sheet`, another version."""
        return cast(list[Any], await self._query("rules.update_preview", {"sheet": sheet}))

    async def report_data(self, option: str) -> dict[str, Any]:
        """The feasibility report's sections and figures, each with its printed text (B0.8)."""
        return cast(dict[str, Any], await self._query("report_data", {"option": option}))

    async def drawing(
        self, view: str, frame_mm: list[float], labels: dict[str, Any] | None = None
    ) -> dict[str, Any]:
        """The plan or the axonometric view as line data in a frame on paper, mm (B0.8), with
        its labels placed by their widths measured in the report's font (revision 2)."""
        args: dict[str, Any] = {"view": view, "frame_mm": frame_mm}
        if labels is not None:
            args["labels"] = labels
        return cast(dict[str, Any], await self._query("drawing", args))

    async def elements(self) -> list[Any]:
        """Every element's register row, as the core builds it (D-091)."""
        return cast(list[Any], await self._query("elements"))

    async def readiness(self, element: str | None = None) -> list[Any]:
        """Levels and questions of one element, or of all."""
        found = await self._query("readiness", {"element": element} if element else None)
        return cast(list[Any], found)

    async def definitions(self) -> dict[str, Any]:
        """The property definitions the register stores (B0.14 R41, D-135 item 4): the pinned
        catalogue's of the kinds the model has, and the project's own, by identity."""
        kinds = cast(dict[str, Any], await self._query("kind_definitions"))
        own = cast(dict[str, Any], await self._query("definitions"))
        return {**kinds, **own}

    async def pin(self) -> dict[str, Any]:
        """The standard bundle the model computes from and its last approved upgrade."""
        return cast(dict[str, Any], await self._query("pin"))

    async def steps(self) -> dict[str, int | None]:
        """The sequences of the command entries undo and redo would act on now, or None:
        the branch's latest, whoever made them (D-134)."""
        answer = await self._query("steps")
        return {"undo": answer["undo"], "redo": answer["redo"]}

    async def state_hash(self) -> str:
        return str(await self._call(self._inner.state_hash))

    async def save_state(self) -> Any:
        return _answer(await self._call(self._inner.save_state))

    async def branch(self, option: str, name: str) -> BranchAnswer:
        request = json.dumps({"option": option, "name": name})
        return cast(BranchAnswer, _answer(await self._call(self._inner.branch, request)))
