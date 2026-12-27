"""What the self-audit checks of an agent's run (B0.9, `agents.runtime`): that it stayed within
its budget, and that its words claim nothing the history does not hold (IMP-269). Handed to
`server.audit` when the server and the worker start."""

import json
import re
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from api import audit, gateway
from api.agents import talks
from api.agents.figures import COUNTED_WORDS, number_in
from api.audit.look import Look
from api.audit.registry import OUR_REPAIR, Act, Cannot, Check, Finding
from api.db import Conn
from api.gateway import spending

DAYS, MOST = 30, 50

_DID = {
    "added": ("add", "added", "made", "created", "drew", "placed"),
    "removed": ("removed", "deleted"),
    "changed": (
        "moved",
        "turned",
        "resized",
        "renamed",
        "changed",
        "set",
        "raised",
        "lowered",
    ),
}
_KINDS = {
    "element": "block",
    "building": "block",
    "level": "level",
    "floor": "",
    "room": "space",
    "space": "space",
    "zone": "zone",
    "grid": "grid",
    "plot": "",
    "bye-law": "",
    "programme": "",
}
_THING = re.compile(rf"\b({'|'.join(_KINDS)})(?:s|es)?\b", re.IGNORECASE)
_VERB = re.compile(
    # "Is placed" and "set by the bye-law" say how things are, and not what was done.
    rf"(?<!\bis )(?<!\bare )\b({'|'.join(w for words in _DID.values() for w in words if w != 'add')})\b(?! (?:by|out|back)\b)",
    re.IGNORECASE,
)
_NO = re.compile(
    r"\b(?:no|not|none|nothing|never|without|neither|nor|cannot|could|would|should|can|may|"
    r"must|if|to be)\b|n't\b",
    re.IGNORECASE,
)
# "The rooms placed along the corridor face north" says which rooms, and claims nothing of the
# run: a word of how they stand follows. Without one, "the rooms moved to the north" is a claim.
_WHICH = re.compile(
    rf"\b((?:the|these|those|all|its|any|every|each)\s+(?:\w+\s+)?(?:{'|'.join(_KINDS)})(?:s|es)?)\s+"
    r"(?:placed|set|made|created|moved|turned|raised|lowered|changed|resized)"
    r"(?=\s+(?:along|in|on|at|around|beside|near|over|under|above|below|between|inside|outside"
    r"|with|towards?|against|behind|next|to)\b[^,;:]*?"
    r"\b(?:is|are|was|were|has|have|had|faces?|stands?|keeps?|lies?|sits?|stays?|remains?"
    r"|meets?|needs?|opens?|looks?|fits?|gets?|gives?|covers?)\b)",
    re.IGNORECASE,
)
# "A set of rooms" is a thing, and no act.
_SET_OF = re.compile(r"\bsets? of\b", re.IGNORECASE)
# What follows from an act tells how the design stands after it: "so the site now holds 5
# elements"; and "to the 5 elements there" says where to. Neither is a number of things made.
_AFTER = re.compile(r"\b(?:so|therefore|giving|making|leaving)\b", re.IGNORECASE)
_THERE = re.compile(
    r"\b(?:to|beside|among|near|holds?|has|have)\s+(?:(?:the|its)\s+)?$", re.IGNORECASE
)
_SENTENCE = re.compile(r"(?<=[.!?;])\s+|\n+")
_COUNT = re.compile(
    rf"\b(\d{{1,4}}|{COUNTED_WORDS})\s+(?:new\s+)?({'|'.join(k for k, v in _KINDS.items() if v)})s?\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class Held:
    """What the history holds of a run: elements added, removed and changed, by kind."""

    commands: int
    added: dict[str, int]
    removed: dict[str, int]
    changed: int
    # The project's own settings, its programme and its bye-law among them, or its site.
    settings: int

    def words(self) -> str:
        """The changes in plain words, from the history alone."""
        if not self.commands:
            return "The run changed nothing in the design."
        parts = [
            f"{n} {NAMES[kind] if n == 1 else NAMES[kind] + 's'} {did}"
            for did, held in (("added", self.added), ("removed", self.removed))
            for kind, n in sorted(held.items())
        ]
        if self.changed:
            parts.append(f"{self.changed} changed")
        if self.settings:
            parts.append("the project's own settings changed")
        return f"The history holds of this run: {', '.join(parts) or 'no change that stands'}."


NAMES = {
    "block": "element",
    "level": "level",
    "space": "room",
    "zone": "zone",
    "grid": "grid",
    "sketch": "outline",
}


async def held(c: Conn, tasks: list[str]) -> Held:
    rows = await c.fetch(
        "SELECT change FROM app.commands WHERE author_agent_run = ANY($1::uuid[])"
        " AND kind = 'command' AND change IS NOT NULL",
        tasks,
    )
    added: dict[str, int] = {}
    removed: dict[str, int] = {}
    changed: set[str] = set()
    settings = 0
    for row in rows:
        change = json.loads(row["change"])
        settings += bool(change.get("project") or change.get("site") or change.get("definitions"))
        for o in change.get("objects") or []:
            before, after = o.get("before"), o.get("after")
            kind = str((after or before or {}).get("kind", ""))
            if before is None:
                added[kind] = added.get(kind, 0) + 1
            elif after is None:
                removed[kind] = removed.get(kind, 0) + 1
            else:
                changed.add(str(o["id"]))
    return Held(len(rows), added, removed, len(changed), settings)


def _made(sentence: str) -> list[tuple[str, str]]:
    """The numbers a sentence gives of what was added, each with its thing."""
    return [
        (m[1], m[2])
        for part in _AFTER.split(sentence)
        if any(v.lower() in _DID["added"] for v in _VERB.findall(part))
        for m in _COUNT.finditer(part)
        if not _THERE.search(part[: m.start()])
    ]


def false_claim(text: str, found: Held) -> str | None:
    """The first sentence that claims what the history does not hold, or none."""
    for whole in _SENTENCE.split(text):
        sentence = _SET_OF.sub("of", _WHICH.sub(r"\1", whole))
        verbs = {
            did
            for verb in _VERB.findall(sentence)
            for did, words in _DID.items()
            if verb.lower() in words
        }
        things = {_KINDS[t.lower()] for t in _THING.findall(sentence)}
        if not verbs or not things or _NO.search(sentence):
            continue
        if not found.commands:
            return sentence.strip()
        # A programme's rows or a plot are added by a change of the project's own settings.
        if not found.settings and (
            ("added" in verbs and not found.added) or (verbs == {"removed"} and not found.removed)
        ):
            return sentence.strip()
        if "added" in verbs:
            for written, thing in _made(sentence):
                kind = _KINDS[thing.lower()]
                n = number_in(written)
                gone, new = found.removed.get(kind, 0), found.added.get(kind, 0)
                # As many as it added in all, or as many as stand of them.
                if n not in (Decimal(new), Decimal(new - gone)) and n > new:
                    return sentence.strip()
    return None


async def _runs(look: Look) -> list[dict[str, Any]]:
    """The runs that ended in the last 30 days, the newest 50; after a save, those that no audit
    has looked at; for an issue, the run it is about."""
    rows = await look.c.fetch(
        "SELECT r.run_id, r.result, r.source FROM app.agent_runs r WHERE r.state <> 'running'"
        f" AND ($1::uuid = r.run_id OR $1 IS NULL AND r.created_at > now() - interval '{DAYS} days')"
        f" ORDER BY r.created_at DESC LIMIT {MOST}",
        look.subject,
    )
    look.newest.update(r["run_id"] for r in rows)
    new = [r for r in rows if look.whole or r["run_id"] not in look.seen]
    look.examined.update(r["run_id"] for r in new)
    return new


async def within_budget(look: Look) -> list[Finding]:
    found = []
    for run in await _runs(look):
        used = await gateway.run_usage(look.c, run["run_id"])
        rupees = used["cost"] * Decimal(str(look.settings.rupees_per_dollar))
        most_tokens, most_rupees = look.settings.run_tokens, look.settings.run_rupees
        if used["by_key"]:
            # The caps of the person, as they stood when its calls were made (B0.29 R6).
            most_tokens = max(most_tokens, spending.RUN_TOKENS)
            rupees, most_rupees = await spending.of_run(look.c, run["run_id"])
        if used["tokens"] <= most_tokens and rupees <= most_rupees:
            continue
        found.append(
            Finding(
                f"run {run['run_id']}",
                f"At most {most_tokens:,} tokens and ₹{most_rupees:,}",
                f"{used['tokens']:,} tokens and ₹{rupees:,.2f}",
                name="An agent run",
                needs=OUR_REPAIR,
                subject=run["run_id"],
            )
        )
    return found


async def _said(look: Look, run: dict[str, Any]) -> list[tuple[str, str, list[str]]]:
    """The words shown for a run: whose they are (the run or a task), and the tasks they are
    about."""
    tasks = await look.c.fetch(
        "SELECT task_id, number, result FROM app.agent_tasks WHERE run_id = $1::uuid"
        " ORDER BY number",
        run["run_id"],
    )
    every = [t["task_id"] for t in tasks]
    found = []
    words = json.loads(run["result"] or "{}")
    if words.get("summary"):
        found.append((f"run {run['run_id']}", str(words["summary"]), every))
    for t in tasks:
        words = json.loads(t["result"] or "{}")
        if words.get("summary"):
            about = [t["task_id"]] if t["number"] else every
            found.append((f"task {t['task_id']}", str(words["summary"]), about))
    return found


async def summary_matches_history(look: Look) -> list[Finding]:
    """One issue for each run, about the first of its words that are false."""
    found = []
    for run in await _runs(look):
        for place, text, tasks in await _said(look, run):
            holds = await held(look.c, tasks)
            false = false_claim(text, holds)
            if false is None:
                continue
            # A talk deleted while the audit looks is not written down again.
            if not await talks.told(look.c, run["run_id"]):
                break
            found.append(
                Finding(
                    f"run {run['run_id']}",
                    holds.words(),
                    f"{talks.SAYS}{false}",
                    name="An agent run",
                    subject=run["run_id"],
                    more={"words_of": place},
                )
            )
            break
    return found


async def _plan(look: Look, f: Finding) -> dict[str, Any]:
    run = {"run_id": f.subject, "result": None}
    row = await look.c.fetchrow(
        "SELECT run_id, result FROM app.agent_runs WHERE run_id = $1::uuid", f.subject
    )
    writes = []
    for place, text, tasks in await _said(look, row or run):
        holds = await held(look.c, tasks)
        if false_claim(text, holds) is not None:
            writes.append({"of": place, "words": holds.words()})
    if not writes:
        raise Cannot("Nothing: its words claim nothing false.")
    return {"writes": writes}


async def _prepare(look: Look, f: Finding, plan: dict[str, Any], repair: str) -> str:
    return " ".join(dict.fromkeys(w["words"] for w in plan["writes"]))


async def write_summary_again(look: Look, plan: dict[str, Any], repair: str) -> Any:
    """Puts the words of the history in place of a run's or a task's summary; the old words. The
    task's `result_hash` stays: it is the fingerprint of what the task itself gave."""
    old = []
    for w in plan["writes"]:
        what, _, identity = str(w["of"]).partition(" ")
        table, column = ("agent_runs", "run_id") if what == "run" else ("agent_tasks", "task_id")
        before = await look.c.fetchval(
            f"SELECT result->>'summary' FROM app.{table} WHERE {column} = $1::uuid FOR UPDATE",
            identity,
        )
        await look.c.execute(
            f"UPDATE app.{table} SET result = jsonb_set(result, '{{summary}}', to_jsonb($2::text))"
            f" WHERE {column} = $1::uuid",
            identity,
            w["words"],
        )
        old.append({"of": w["of"], "words": before})
    return old


async def not_held(c: Conn) -> set[str]:
    """The options of agents' work that no person kept."""
    rows = await c.fetch(
        "SELECT t.option_id FROM app.agent_tasks t JOIN app.agent_runs r"
        " USING (account_id, project_id, run_id) WHERE t.option_id IS NOT NULL"
        " AND NOT (r.state = 'kept' AND r.recommended IS NOT DISTINCT FROM t.task_id)"
    )
    return {str(r["option_id"]) for r in rows}


def hand_in() -> None:
    write = Act(
        "write_summary_again",
        "Writes the summary again from the history",
        _plan,
        _prepare,
        write_summary_again,
        of_design=False,
    )
    audit.hand_in(
        Check(
            "run.within_budget",
            "agents.runtime",
            "application",
            "high",
            within_budget,
            of_option=False,
            by_subject=True,
        ),
        Check(
            "run.summary_matches_history",
            "agents.runtime",
            "project",
            "medium",
            summary_matches_history,
            write,
            of_option=False,
            by_subject=True,
        ),
        not_held=not_held,
    )
