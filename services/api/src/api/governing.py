"""The bye-law that governs a project (B0.20 module B, `server.library`; R4, R5, R6, R9).

The core finds the state from the site's pin and lists its authorities by distance; a person
confirms the authority and names the building's use. The governing sheet is then the newest
version held for that use: the one shipped with the application, or a newer one the account has
added to its library. The choice is kept nowhere but in the project's history, as the
`rules.attach` or `rules.update` command it leads to.
"""

import json
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

from api import core
from api.config import Settings
from api.db import Conn
from api.rule_sheets import _json, guarded, problem

log = logging.getLogger("api.governing")

PACK = Path(__file__).resolve().parents[4] / "packs" / "rule-sheets"
SHEETS = PACK / "up"
PLACE_UNKNOWN = "server.library.place_unknown"
NO_RULES = "server.library.no_rules"
GOVERNS_ALREADY = "server.library.governs_already"
VERSION_MOVED = "server.library.version_moved"
UNPLACED = "Set the site's pin first: the bye-law follows from the place."
UNKNOWN = "The site's place is not in the bye-law database."

J = dict[str, Any]


@lru_cache(maxsize=1)
def places() -> J:
    found: J = json.loads((PACK / "places.json").read_text(encoding="utf-8"))
    return found


@lru_cache(maxsize=1)
def shipped() -> tuple[J, ...]:
    """The sheets shipped with the application. A faulty file is left out and named in the log;
    the others stay in use."""
    sheets = []
    for path in sorted(SHEETS.glob("*.json")):
        try:
            sheet = json.loads(path.read_text(encoding="utf-8"))
            _ = [sheet["header"][k] for k in ("id", "version", "use_type", "regulatory_family")]
            sheets.append(sheet)
        except (OSError, ValueError, KeyError, TypeError) as error:
            log.error("shipped rule sheet %s is faulty (%s)", path.name, type(error).__name__)
    return tuple(sheets)


def newer(a: str, b: str) -> bool:
    """Whether sheet version `a` comes after `b`: by their numbers, part by part. A version that
    is not made of numbers comes after none and before none."""
    parts = [v.split(".") for v in (a, b)]
    if not all(p.isdecimal() for v in parts for p in v):
        return False
    first, second = ([int(p) for p in v] for v in parts)
    return first > second


async def held(c: Conn, settings: Settings, family: str) -> dict[str, J]:
    """The newest sheet held of a state's family, by building use."""

    async def work(c: Conn) -> list[J]:
        rows = await c.fetch(
            "SELECT v.content FROM app.rule_sheet s JOIN app.rule_sheet_version v"
            " ON v.account_id = s.account_id AND v.sheet_id = s.sheet_id"
            " WHERE v.content->'header'->>'regulatory_family' = $1"
            " AND NOT coalesce((v.content->'header'->>'test_only')::boolean, false)"
            " ORDER BY s.created_at, s.sheet_id, v.version",
            family,
        )
        return [_json(r["content"]) for r in rows]

    # The shipped sheets do not need the library, but a newer version in it would be missed in
    # silence, so a library that fails is said (R26 of B0.6).
    own = await guarded(settings, c, work)
    found: dict[str, J] = {}
    for sheet in (*(s for s in shipped() if s["header"]["regulatory_family"] == family), *own):
        use = sheet["header"]["use_type"]
        have = found.get(use)
        if have is None or newer(sheet["header"]["version"], have["header"]["version"]):
            found[use] = sheet
    return found


async def near(model: core.Model) -> tuple[bool, list[J]]:
    """Whether the site has a pin, and the states held that it lies in or near."""
    location = (await model.site()).get("location")
    if location is None:
        return False, []
    answer = await core.place(places(), location["latitude"], location["longitude"])
    return True, answer["states"]


async def attached(model: core.Model) -> J | None:
    """The project's attached sheet with its authority, or none."""
    rules = (await model.project_info()).get("rules") or {}
    found: J | None = rules.get("attached")
    return found


async def answer(c: Conn, settings: Settings, model: core.Model) -> J:
    """What governs the project, or what a person must say first."""
    pin, states = await near(model)
    now = await attached(model)
    shown = []
    sheets: dict[str, J] = {}
    for state in states:
        family = await held(c, settings, state["regulatory_family"])
        sheets.update({s["header"]["id"]: s for s in family.values()})
        uses = [
            {"use": use, "category": s["header"].get("building_category", "")}
            for use, s in family.items()
        ]
        shown.append({**state, "uses": uses})
    proposed = None
    if shown and shown[0]["authorities"]:
        # Only proposed: nothing follows from it until a person confirms it (R5).
        proposed = {"state": shown[0]["name"], **shown[0]["authorities"][0]}
    governing, update = None, None
    if now is not None:
        h = now["sheet"]["header"]
        governing = {
            "authority": now.get("authority") or h["authority"],
            "sheet": h["id"],
            "use": h["use_type"],
            "version": h["version"],
        }
        best = sheets.get(h["id"])
        if best is not None and newer(best["header"]["version"], h["version"]):
            update = {
                "version": best["header"]["version"],
                "changes": await model.update_preview(best),
            }
    return {
        "pin": pin,
        "states": shown,
        "proposed": proposed,
        "governing": governing,
        "update": update,
    }


def _authority(states: list[J], name: str, state: str | None, unlisted: bool) -> tuple[J, str]:
    """The state and the authority's name for a person's choice; refused when its bye-laws are
    not held."""
    for s in states:
        for a in s["authorities"]:
            if a["name"].casefold() == name.casefold():
                if a["kind"] != "development":
                    raise problem(
                        422,
                        NO_RULES,
                        f"No bye-laws are held yet for {a['name']}. It follows"
                        f" {s['other_regulations']}, not the state's bye-laws.",
                    )
                return s, a["name"]
    # A person may name a development authority the places file does not list: the state's
    # bye-laws bind them all. They say so; it is never taken from the name.
    chosen = [s for s in states if state is None or s["name"] == state]
    if not unlisted or len(chosen) != 1:
        raise problem(422, NO_RULES, f"No bye-laws are held yet for {name}.")
    return chosen[0], name


async def commands(
    c: Conn,
    settings: Settings,
    model: core.Model,
    *,
    authority: str,
    use: str,
    state: str | None,
    unlisted: bool,
    version: str | None,
) -> list[J]:
    """The commands that make a person's choice govern the project. `version` is the newer
    version whose changes the person has seen and approves; without it a sheet already attached
    is never moved to another version (R9)."""
    pin, states = await near(model)
    if not states:
        raise problem(422, PLACE_UNKNOWN, UNKNOWN if pin else UNPLACED)
    chosen, name = _authority(states, authority.strip(), state, unlisted)
    sheets = await held(c, settings, chosen["regulatory_family"])
    sheet = sheets.get(use)
    if sheet is None:
        raise problem(422, NO_RULES, f"No bye-laws are held yet for the use {use} in {name}.")
    now = await attached(model)
    same_sheet = now is not None and now["sheet"]["header"]["id"] == sheet["header"]["id"]
    if version is not None:
        if now is None or not same_sheet or now.get("authority") != name:
            raise problem(
                409, VERSION_MOVED, "This bye-law does not govern the project now. Look again."
            )
        if version != sheet["header"]["version"]:
            raise problem(
                409,
                VERSION_MOVED,
                f"Version {sheet['header']['version']} is held now, not {version}. See what it"
                " changes first.",
            )
        if not newer(version, now["sheet"]["header"]["version"]):
            raise problem(409, GOVERNS_ALREADY, f"Version {version} governs the project already.")
        return [{"name": "rules.update", "version": 2, "args": {"sheet": sheet}}]
    if now is not None and same_sheet:
        if now.get("authority") == name:
            raise problem(409, GOVERNS_ALREADY, "This bye-law governs the project already.")
        sheet = now["sheet"]
    attach = {"name": "rules.attach", "version": 2, "args": {"sheet": sheet, "authority": name}}
    if now is None:
        return [attach]
    return [{"name": "rules.detach", "version": 1, "args": {}}, attach]
