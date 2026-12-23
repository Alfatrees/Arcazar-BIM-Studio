"""One look at a project, or at one option of it: everything the checks read, each thing read
once. It only reads."""

import hashlib
import json
from typing import Any

from api import core, governing, library, reports
from api.audit.registry import CORE, GAPLESS, SNAPSHOT, Finding, NotRun, Waits
from api.config import Settings
from api.core import CoreError, Model
from api.db import Conn
from api.errors import ApiError
from api.history import repair
from api.history.store import texts_of
from api.storage import Storage, StorageError


class Look:
    """`option` is none for a look at what belongs to the whole project."""

    def __init__(
        self,
        c: Conn,
        storage: Storage,
        settings: Settings,
        account: str,
        project: str,
        option: str | None = None,
        *,
        last: int = 0,
        # The last change audited before, when only what followed is looked at.
        since: int | None = None,
        # Everything is looked at: on request, at night and for a repair. Else only what is new.
        whole: bool = True,
        # The reports and runs that the audits before have looked at.
        seen: frozenset[str] = frozenset(),
        # The one report or run to look at, when an issue is about it.
        subject: str | None = None,
    ) -> None:
        self.c, self.storage, self.settings = c, storage, settings
        self.account, self.project, self.option = account, project, option
        self.last, self.since = last, since
        self.whole, self.seen, self.subject = whole, seen, subject
        # The reports and runs looked at now, and all that count as looked at from now on.
        self.examined: set[str] = set()
        self.newest: set[str] = set()
        # The places outside that gave no answer: nothing is found there, and nothing is gone.
        self.unsure: set[str] = set()
        # A report's files to look at in place of those in use, while a repair is prepared.
        self.files: dict[str, dict[str, str]] = {}
        self._core: dict[str, Any] | None = None
        self._core_failed = False
        self._damage: Finding | None = None
        self._damaged_at: int | None = None
        self._model: Model | None = None
        self._again: dict[str, reports.Again] = {}

    async def touched(self) -> list[str] | None:
        """The elements changed since the audit before; none when everything is looked at."""
        if self.since is None:
            return None
        rows = await self.c.fetch(
            "SELECT DISTINCT o->>'id' AS id FROM app.commands,"
            " jsonb_array_elements(coalesce(change->'objects', '[]')) o"
            " WHERE option_id = $1::uuid AND sequence > $2 AND sequence <= $3",
            self.option,
            self.since,
            self.last,
        )
        return [r["id"] for r in rows]

    async def _states(self) -> list[dict[str, Any]]:
        return await self.c.fetch(
            "SELECT sequence, storage_path FROM app.snapshots WHERE option_id = $1::uuid"
            " AND sequence <= $2 ORDER BY sequence DESC LIMIT 2",
            self.option,
            self.last,
        )

    async def _read(self, path: str) -> tuple[Any, bool]:
        """A stored state, and whether its content is what its name states."""
        try:
            data = await self.storage.get(path)
        except StorageError:
            return "", False
        intact = f"-{hashlib.sha256(data).hexdigest()}.json" in path
        try:
            return json.loads(data), intact
        except ValueError:
            return "", False

    async def _entries(self, after: int, to: int) -> list[Any]:
        rows = await self.c.fetch(
            "SELECT entry FROM app.commands WHERE option_id = $1::uuid AND sequence > $2"
            " AND sequence <= $3 ORDER BY sequence",
            self.option,
            after,
            to,
        )
        return [json.loads(r["entry"]) for r in rows]

    async def opening(self) -> dict[str, Any]:
        """The catalogue that the project's pin names."""
        return await library.opening(self.c, self.storage, self.project)

    async def core(self) -> dict[str, Any]:
        """The core's own audit of the option as it is stored."""
        if self._core_failed:
            raise Waits(GAPLESS)  # it is said once, there
        if self._core is None:
            try:
                self._core = await self._audit()
            except BaseException:
                self._core_failed = True
                raise
        return self._core

    async def _audit(self) -> dict[str, Any]:
        c, option = self.c, self.option
        states = await self._states()
        if not states:
            raise ApiError(500, "history_damaged", "This option has no saved state to open from.")
        saved, intact = await self._read(states[0]["storage_path"])
        at = int(states[0]["sequence"])
        damage = Finding(
            f"saved state {at}",
            "The design as the history gives it",
            "Its file is not what was saved",
            since=at,
        )
        opening = await self.opening()
        request: dict[str, Any] = {
            "format": 1,
            "project": self.project,
            "option": option,
            "bundle": opening["bundle"],
            "saved_state": saved,
            "entries": await self._entries(at, self.last),
            "texts": await texts_of(c, self.project),
            "sequences": [
                int(r["sequence"])
                for r in await c.fetch(
                    "SELECT sequence FROM app.commands WHERE option_id = $1::uuid", option
                )
            ],
            "last": self.last,
        }
        # A saved state that was held against the history before is not replayed again after
        # each save: its content still has to be what its name states.
        if len(states) == 2 and (not intact or self.since is None or at > self.since):
            before, sound = await self._read(states[1]["storage_path"])
            if sound:
                first = int(states[1]["sequence"])
                request["earlier"] = {
                    "saved_state": before,
                    "entries": await self._entries(first, at),
                }
        elif len(states) == 1 and not intact:
            # Nothing stands before it, so nothing can give it back and nothing can be read.
            self._damage, self._damaged_at = damage, at
            needs = "No saved state stands before it, so nothing can give it back"
            return _only(SNAPSHOT, Finding(**{**damage.__dict__, "needs": needs}), self.last)
        touched = await self.touched()
        if touched is not None:
            request["scope"] = touched
        held = await self.library_copy(saved if intact else None)
        if held is not None:
            request["library"] = held
        answer = await core.audit(request)
        found = next(r for r in answer["checks"] if r["check"] == SNAPSHOT)
        if found["findings"]:
            self._damaged_at = at
        elif not intact:
            # The history gives back the same design, yet the file is not the one saved.
            self._damaged_at = at
            found["findings"] = [_as_answer(damage)]
            found["state"] = "done"
        elif len(states) == 2 and "earlier" not in request:
            # Read, and not held against the history: that is no word of its soundness.
            found["state"], found["waits_for"] = "not_run", "whole"
        return answer

    async def library_copy(self, state: Any) -> dict[str, Any] | None:
        """The library's copy of the sheet the option holds, at the version it holds."""
        rows = await self.c.fetch(
            "SELECT change->'project'->1->'rules'->'attached'->'sheet'->'header' AS header"
            " FROM app.commands WHERE option_id = $1::uuid AND sequence <= $2"
            " AND change->'project'->1 IS NOT NULL ORDER BY sequence DESC LIMIT 1",
            self.option,
            self.last,
        )
        if rows:
            header = json.loads(rows[0]["header"]) if rows[0]["header"] else None
        else:
            project = (state or {}).get("model", {}).get("project", {}) if state else {}
            attached = (project.get("rules") or {}).get("attached") or {}
            header = (attached.get("sheet") or {}).get("header")
        if not header:
            return None
        return await self.held(str(header["id"]), str(header["version"]))

    async def held(self, key: str, version: str) -> dict[str, Any] | None:
        """A sheet at a version: the shipped one, or the one in the account's library."""
        for sheet in governing.shipped():
            if (sheet["header"]["id"], sheet["header"]["version"]) == (key, version):
                return dict(sheet)
        if self.settings.library_off:
            return None
        content = await self.c.fetchval(
            "SELECT v.content FROM app.rule_sheet s JOIN app.rule_sheet_version v"
            " ON v.account_id = s.account_id AND v.sheet_id = s.sheet_id"
            " WHERE s.sheet_key = $1 AND v.sheet_version = $2",
            key,
            version,
        )
        return None if content is None else dict(json.loads(content))

    async def damaged(self) -> int | None:
        """The change of the newest saved state, when its file is damaged."""
        await self.core()
        return self._damaged_at

    async def model(self) -> Model:
        """The option opened as it stands, worked out from the history where the newest saved
        state is damaged. A design that does not open waits for the check that says why."""
        if self._model is not None:
            return self._model
        answer = await self.core()
        if self._damage is not None:
            raise Waits(SNAPSHOT)
        blocks = next((r["waits_for"] for r in answer["checks"] if r["waits_for"] == GAPLESS), None)
        if blocks is not None:
            raise Waits(blocks)
        assert self.option is not None
        try:
            self._model = await repair.model_at(
                self.c, self.storage, self.project, self.option, self.last, self._damaged_at
            )
        except CoreError, ApiError, StorageError:
            why = next((r["check"] for r in answer["checks"] if r["findings"]), None)
            if why is not None:
                raise Waits(why) from None
            if any(r["waits_for"] == "another_version" for r in answer["checks"]):
                raise NotRun("saved by another version of the application") from None
            raise
        return self._model

    async def values(self) -> Model:
        """The model, for a check that needs its computed values."""
        model = await self.model()
        answer = await self.core()
        for r in answer["checks"]:
            if r["findings"] and r["check"] in ("geo.plot_valid", "geo.footprint_valid"):
                raise Waits(r["check"])
        return model

    async def report_files(self, report: str) -> dict[str, bytes | None]:
        """A report's files in use; none for one that cannot be read."""
        paths = self.files.get(report) or await reports.files_of(self.c, report)
        if paths is None:
            raise NotRun("there is no such report")
        found: dict[str, bytes | None] = {}
        for kind, path in paths.items():
            try:
                found[kind] = await self.storage.get(path)
            except StorageError:
                found[kind] = None
        return found

    async def report_again(self, report: str) -> reports.Again:
        """A report as the model gives it now, at the report's own change."""
        from api.jobs.worker import JobFault

        if report not in self._again:
            answer = await self.core()
            blocked = {r["waits_for"] for r in answer["checks"]} & {GAPLESS, SNAPSHOT}
            if self._damage is not None or blocked:
                raise Waits(SNAPSHOT if self._damage is not None else blocked.pop())
            try:
                self._again[report] = await reports.again(
                    self.c, self.storage, self.settings, self.project, report, self._damaged_at
                )
            except JobFault as error:
                if error.code == reports.OTHER_VERSION:
                    raise NotRun("made with another version of the template") from None
                raise
        return self._again[report]


def _as_answer(f: Finding) -> dict[str, Any]:
    keys = ("place", "name", "expected", "found", "since", "command", "partly", "needs")
    return {k: getattr(f, k) for k in keys}


def _only(check: str, finding: Finding, last: int) -> dict[str, Any]:
    """The core's answer when it has nothing to read: one finding, and all else waits for it."""
    return {
        "sequence": last,
        "counts": {},
        "opens": False,
        "restored": None,
        "checks": [
            {
                "check": c.id,
                "state": "done" if c.id == check else "not_run",
                "waits_for": None if c.id == check else check,
                "findings": [_as_answer(finding)] if c.id == check else [],
                "error": None,
            }
            for c in CORE
        ],
    }
