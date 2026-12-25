"""The bye-law that governs a project (B0.20 module B, `server.library`; R4, R5, R6, R9).

The core finds the state from the site's pin and lists its authorities by distance; a person
confirms the authority and names the building's use. The governing sheet is then the one shipped
for that use, at the newest version held: the shipped one, or a newer one the account has added
to its library under the same identifier. The choice is kept nowhere but in the project's
history, as the one `rules.attach`, `rules.govern` or `rules.update` command it leads to.
"""

import json
import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

from api import core
from api.config import Settings
from api.db import Conn
from api.errors import ApiError
from api.rule_sheets import UNAVAILABLE, _json, guarded, not_found, problem

log = logging.getLogger("api.governing")

PACK = Path(__file__).resolve().parents[4] / "packs" / "rule-sheets"
SHEETS = PACK / "up"
PLACE_UNKNOWN = "server.library.place_unknown"
NO_RULES = "server.library.no_rules"
GOVERNS_ALREADY = "server.library.governs_already"
VERSION_MOVED = "server.library.version_moved"
DROPS_WORK = "server.library.drops_confirmations"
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
    """Whether sheet version `a` comes after `b`: by their numbers, part by part, so "2.0" is
    "2". A version that is not made of numbers comes after none and before none."""
    parts = [v.split(".") for v in (a, b)]
    if not all(p.isdecimal() for v in parts for p in v):
        return False
    first, second = ([int(p) for p in v] for v in parts)
    for v in (first, second):
        while v and v[-1] == 0:
            v.pop()
    return first > second


async def held(c: Conn, settings: Settings, family: str) -> dict[str, J]:
    """The newest version held of each sheet of a state's family, by the sheet's identifier: the
    shipped ones first, then those only the account's library holds."""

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
        key = sheet["header"]["id"]
        have = found.get(key)
        if have is None or newer(sheet["header"]["version"], have["header"]["version"]):
            found[key] = sheet
    return found


def by_use(sheets: dict[str, J]) -> dict[str, J]:
    """The sheet offered for each building use. The shipped one goes before another sheet in the
    account's library for the same use, which never replaces it in silence."""
    found: dict[str, J] = {}
    for sheet in sheets.values():
        found.setdefault(sheet["header"]["use_type"], sheet)
    return found


async def library(c: Conn, settings: Settings) -> J:
    """The bye-law database as a person looks it up, with no project: each state held, its
    authorities, and its sheets at the newest version the account holds."""
    states = []
    ours = {s["header"]["id"] for s in shipped()}
    for state in places()["states"]:
        family = await held(c, settings, state["regulatory_family"])
        sheets = [
            {
                "id": s["header"]["id"],
                "use": s["header"]["use_type"],
                "category": s["header"].get("building_category", ""),
                "version": s["header"]["version"],
                "shipped": s["header"]["id"] in ours,
            }
            for s in family.values()
        ]
        authorities = [{k: a[k] for k in ("name", "kind")} for a in state["authorities"]]
        states.append(
            {
                "name": state["name"],
                "other_regulations": state["other_regulations"],
                "authorities": authorities,
                "sheets": sheets,
            }
        )
    return {"states": states}


async def library_sheet(c: Conn, settings: Settings, sheet_id: str) -> J:
    """One sheet of the database: its header, every value row by row in words, and who reviewed
    each value, or why it is still open."""
    for state in places()["states"]:
        sheet = (await held(c, settings, state["regulatory_family"])).get(sheet_id)
        if sheet is not None:
            said = ("key", "status", "confirmed_by", "confirmed_on", "note")
            return {
                "header": sheet["header"],
                "rules": await core.sheet_table(sheet),
                "values": [{k: v.get(k) for k in said} for v in sheet["values"]],
            }
    raise not_found()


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


def authority_of(now: J) -> str:
    """The authority an attached sheet is applied for: the one named, else the sheet's own."""
    name: str = now.get("authority") or now["sheet"]["header"]["authority"]
    return name


def confirmed(now: J) -> list[str]:
    """The keys of the values a person confirmed or corrected in this project's sheet. One that
    came `verified` with the sheet names its reviewer too, and is no work of the project's."""
    corrected = {c["key"] for c in now.get("corrections") or []}
    values = now["sheet"]["values"]
    return [v["key"] for v in values if v["status"] == "confirmed" or v["key"] in corrected]


def _own(header: J) -> bool:
    return header["id"] not in {s["header"]["id"] for s in shipped()}


async def answer(c: Conn, settings: Settings, model: core.Model) -> J:
    """What governs the project, or what a person must say first."""
    now = await attached(model)
    governing = None
    if now is not None:
        h = now["sheet"]["header"]
        governing = {
            "authority": authority_of(now),
            "sheet": h["id"],
            "use": h["use_type"],
            "version": h["version"],
            "confirmed": confirmed(now),
        }
    found: J = {
        "pin": False,
        "states": [],
        "proposed": None,
        "governing": governing,
        # A sheet of the person's own governs, in place of the one shipped for its use.
        "own": now is not None and _own(now["sheet"]["header"]),
        "update": None,
        "problem": None,
    }
    try:
        await _choices(c, settings, model, now, found)
    except (ApiError, core.CoreError) as error:
        # A library or places file that fails leaves what governs the project in use and shown.
        log.error("the bye-law choices failed (%s)", error.code)
        found["problem"] = {"code": UNAVAILABLE, "message": "The bye-law database is unavailable."}
    return found


async def _choices(c: Conn, settings: Settings, model: core.Model, now: J | None, to: J) -> None:
    """Fills in the states with their authorities and uses, the authority proposed, and a newer
    version of the sheet in force."""
    to["pin"], states = await near(model)
    sheets: dict[str, J] = {}
    for state in states:
        family = await held(c, settings, state["regulatory_family"])
        sheets.update(family)
        uses = [
            {"use": use, "category": s["header"].get("building_category", "")}
            for use, s in by_use(family).items()
        ]
        to["states"].append({**state, "uses": uses})
    if states and states[0]["authorities"]:
        # Only proposed: nothing follows from it until a person confirms it (R5).
        to["proposed"] = {"state": states[0]["name"], **states[0]["authorities"][0]}
    if now is not None:
        h = now["sheet"]["header"]
        best = sheets.get(h["id"])
        if best is not None and newer(best["header"]["version"], h["version"]):
            to["update"] = {
                "version": best["header"]["version"],
                # What the version in force has wrong, in the words of the newer sheet.
                "corrects": best["header"].get("corrects", []),
                "changes": await model.update_preview(best),
            }


def _authority(states: list[J], name: str, state: str | None, unlisted: bool) -> tuple[J, str]:
    """The state and the authority's name for a person's choice; refused when its bye-laws are
    not held."""
    chosen = [s for s in states if state is None or s["name"] == state]
    for s in chosen:
        for a in s["authorities"]:
            if name.casefold() in (n.casefold() for n in (a["name"], *a["aliases"])):
                why = {
                    "industrial": f"It follows {s['other_regulations']}, not the state's bye-laws.",
                    "special_area": "It works under an Act of its own, and whether the state's"
                    " bye-laws bind it is not settled.",
                }.get(a["kind"])
                if why is not None:
                    raise problem(422, NO_RULES, f"No bye-laws are held yet for {a['name']}. {why}")
                return _said(s, state), a["name"]
    # A person may name a development authority the places file does not list: the state's
    # bye-laws bind them all. They say so; it is never taken from the name, and a name that says
    # it is an industrial one is refused.
    if not unlisted or len(chosen) != 1 or "industrial" in name.casefold():
        raise problem(422, NO_RULES, f"No bye-laws are held yet for {name}.")
    return _said(chosen[0], state), name


def _said(found: J, state: str | None) -> J:
    """Near the state's edge the person must have named the state (R4)."""
    if found["ask"] and state is None:
        raise problem(
            422,
            PLACE_UNKNOWN,
            f"The site is near the edge of {found['name']}. Say which state it is in.",
        )
    return found


async def approval(c: Conn, settings: Settings, model: core.Model, use: str, version: str) -> J:
    """The command that moves the sheet in force to the newer version whose changes the person
    has seen (R9). The authority and the use stay as they are, whoever's name the project
    carries, so neither is checked against the places again."""
    now = await attached(model)
    header = None if now is None else now["sheet"]["header"]
    if header is None or header["use_type"] != use:
        raise problem(
            409, VERSION_MOVED, "This bye-law does not govern the project now. Look again."
        )
    family = await held(c, settings, header.get("regulatory_family") or "")
    sheet = family.get(header["id"])
    have = header["version"] if sheet is None else sheet["header"]["version"]
    if version != have:
        raise problem(
            409,
            VERSION_MOVED,
            f"Version {have} is held now, not {version}. See what it changes first.",
        )
    if not newer(version, header["version"]):
        raise problem(409, GOVERNS_ALREADY, f"Version {version} governs the project already.")
    return {"name": "rules.update", "version": 3, "args": {"sheet": sheet}}


async def command(
    c: Conn,
    settings: Settings,
    model: core.Model,
    *,
    authority: str,
    use: str,
    state: str | None,
    unlisted: bool,
    drop_confirmed: bool,
    replace_own: bool,
) -> J:
    """The one command that makes a person's choice govern the project. The sheet in force is
    never moved to another version (R9: that is `approval`), and a sheet of the person's own is
    replaced by the shipped one for the same use only when they say so (`replace_own`)."""
    pin, states = await near(model)
    if not states:
        raise problem(422, PLACE_UNKNOWN, UNKNOWN if pin else UNPLACED)
    chosen, name = _authority(states, authority.strip(), state, unlisted)
    family = chosen["regulatory_family"]
    sheets = await held(c, settings, family)
    now = await attached(model)
    header = None if now is None else now["sheet"]["header"]
    same = (
        header is not None
        and header["use_type"] == use
        and header.get("regulatory_family") == family
        and not (replace_own and _own(header))
    )
    sheet = sheets.get(header["id"]) if same and header else by_use(sheets).get(use)
    if sheet is None and not same:
        raise problem(422, NO_RULES, f"No bye-laws are held yet for the use {use} in {name}.")
    if now is None:
        return {"name": "rules.attach", "version": 3, "args": {"sheet": sheet, "authority": name}}
    if same:
        if authority_of(now) == name:
            raise problem(409, GOVERNS_ALREADY, "This bye-law governs the project already.")
        # Only the authority: the sheet stays, with the person's confirmations and corrections.
        sheet = None
    elif confirmed(now) and not drop_confirmed:
        raise problem(
            409,
            DROPS_WORK,
            f"Values confirmed or corrected in this project: {len(confirmed(now))}. Another"
            f" {'sheet' if header and header['use_type'] == use else 'use'} has its own values, so these would go. Confirm that first.",
        )
    return {"name": "rules.govern", "version": 2, "args": {"sheet": sheet, "authority": name}}
