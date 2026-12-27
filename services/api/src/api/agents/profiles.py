"""The agents (B0.7 D7, `agents.profiles`; R17, R29): the built-in team from files, one folder
each with `agent.json` and its method in `SKILL.md`, and those a person adds to a project.

A person's agent is always a worker, with tools ticked from the list. One the supervisor
proposed is stored switched off, and works only after a person switches it on. Every change is a
new version; the old ones stay, so a finished run can always say which agent did what.

The workspace of an agent (B0.27 R9 to R11) is its instructions, the person's own rules, its tools
and its limits, with every version. A built-in agent that was changed has its versions beside the
others, marked as built-in; its file, as it was at the first change, stays version 1. What is locked is not here: no field of a
workspace names it, and it is held where it is done (the token, the door, the database)."""

import hashlib
import json
import re
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path
from typing import Any

from api.agents import LEAST_TOKENS, OUTSIDE, STEPS, AgentError
from api.agents import tools as toolbox
from api.config import Settings
from api.db import Conn
from api.gateway import prices

SHIPPED = Path(__file__).resolve().parents[5] / "packs" / "skills"
SUPERVISOR, WORKER, VERIFIER, CHECKER = "supervisor", "worker", "verifier", "checker"
ROLES = (SUPERVISOR, WORKER, VERIFIER, CHECKER)
PLAIN_METHOD = (
    "Read what you need with your tools, do the task, check the option, and finish with a few"
    " plain sentences."
)
REPLY = (1_000, 32_000)  # the least and the most tokens of one answer
RULES = 20  # the most rules of a person for one agent
CONTENT = ("method", "rules", "tools", "steps", "tokens", "model", "thought", "reply_tokens")
IDENTITY = re.compile(r"^[a-z][a-z0-9-]{1,39}$")
# NUL, and half of a character that takes two places: the database holds neither.
NO_TEXT = re.compile("[\0\ud800-\udfff]")
# The steps of the work itself, which each role has beside its own tools.
OF_ROLE = {
    SUPERVISOR: ("team.assign", "team.finish", "team.propose_agent"),
    WORKER: ("task.finish",),
    VERIFIER: (),
    CHECKER: (),
}


@dataclass(frozen=True)
class Agent:
    id: str
    version: str
    role: str
    name: str
    purpose: str
    method: str
    tools: list[str]
    steps: int
    built_in: bool
    enabled: bool = True
    made_by: str = "person"
    # A tool of its role that it does without in this run.
    without: str | None = None
    # The person's own rules for it, and the most tokens of one task; none: the cap of the run.
    rules: list[str] = field(default_factory=list)
    tokens: int | None = None
    # What a person chose for it alone (B0.29 R9); none: as for the team.
    model: str | None = None
    thought: str | None = None
    reply_tokens: int | None = None
    # Its place among its versions. The file of a built-in agent is the first.
    number: int = 1

    @property
    def fixed(self) -> bool:
        """A checker is code: there is nothing of it to change."""
        return self.role in (VERIFIER, CHECKER)

    def stored(self) -> dict[str, Any]:
        return asdict(self)

    def offered(self) -> list[toolbox.Tool]:
        """The tools it may use now: its own and its role's, in the order of its file."""
        found = toolbox.registry()
        names = (*self.tools, *OF_ROLE[self.role])
        mine = [found[n] for n in names if n in found and n != self.without]
        if self.id == OUTSIDE:
            return mine
        # Read again at each use: a tool may have got another label since the agent was stored.
        ours = (toolbox.PARAMETER, toolbox.WORK, toolbox.TEAM)
        return [toolbox.narrowed(t) for t in mine if t.label in ours]


def restored(profile: dict[str, Any]) -> Agent:
    return Agent(**profile)


def unknown(agent: str) -> AgentError:
    return AgentError(404, "agents.profiles.unknown", f"There is no agent {agent[:40]!r} here.")


def locked(why: str, status: int = 422) -> AgentError:
    return AgentError(status, "agents.profiles.locked", f"This is locked. {why}")


def _not_allowed(tool: str) -> AgentError:
    return AgentError(
        422,
        "agents.profiles.tool_not_allowed",
        f"An agent may not have the tool {tool[:100]!r}.",
        {"tool": NO_TEXT.sub("?", tool[:100])},
    )


def _words(found: dict[str, Any], name: str, most: int) -> str:
    value = found.get(name)
    if not isinstance(value, str) or not value.strip() or len(value) > most:
        raise ValueError(f"{name} must be 1 to {most} characters")
    if NO_TEXT.search(value):
        raise ValueError(f"{name} holds a character that is not text")
    return value.strip()


def _allowed(names: Any) -> list[str]:
    if not isinstance(names, list) or not all(isinstance(n, str) for n in names):
        raise ValueError("tools must be a list of names")
    ticked = {t.name for t in toolbox.choices()}
    for name in names:
        if name not in ticked:
            raise _not_allowed(name)
    return list(dict.fromkeys(names))


def _read(folder: Path) -> Agent:
    source = (folder / "agent.json").read_text(encoding="utf-8")
    method = (folder / "SKILL.md").read_text(encoding="utf-8")
    found = json.loads(source)
    if not isinstance(found, dict):
        raise ValueError("the file must hold one agent")
    extra = set(found) - {"role", "name", "purpose", "tools", "steps"}
    if extra:
        raise ValueError(f"there is no field {sorted(extra)[0]!r}")
    if not IDENTITY.match(folder.name):
        raise ValueError("the folder's name must be lower-case letters, digits and hyphens")
    role = found.get("role")
    if role not in ROLES:
        raise ValueError(f"role must be one of {', '.join(ROLES)}")
    steps = found.get("steps", STEPS)
    if not isinstance(steps, int) or not 1 <= steps <= STEPS:
        raise ValueError(f"steps must be 1 to {STEPS}")
    return Agent(
        folder.name,
        hashlib.sha256((source + method).encode()).hexdigest()[:12],
        role,
        _words(found, "name", 60),
        _words(found, "purpose", 300),
        method.strip(),
        _allowed(found.get("tools")),
        steps,
        True,
    )


def _root(settings: Settings) -> Path:
    return Path(settings.skills) if settings.skills else SHIPPED


def _folders(settings: Settings) -> list[str]:
    """The names of the shipped agents' folders, whether their files can be read or not."""
    root = _root(settings)
    return sorted(p.name for p in root.iterdir() if p.is_dir()) if root.is_dir() else []


def built_in(settings: Settings) -> tuple[dict[str, Agent], list[dict[str, str]]]:
    """The shipped agents by id, and the faults of those left out, each naming its file."""
    root = _root(settings)
    good: dict[str, Agent] = {}
    faults = []
    for folder in [root / name for name in _folders(settings)]:
        try:
            good[folder.name] = _read(folder)
        except (OSError, ValueError, AgentError) as error:
            words = error.message if isinstance(error, AgentError) else str(error)
            if isinstance(error, OSError):
                words = f"{Path(str(error.filename)).name} cannot be read"
            faults.append(
                {
                    "code": "agents.profiles.invalid_file",
                    "file": f"{folder.name}/agent.json",
                    "message": f"{folder.name}/agent.json: {words}",
                }
            )
    return good, faults


def _version(row: dict[str, Any], files: dict[str, Agent]) -> Agent | None:
    """The agent as a stored version has it. None for a built-in one whose file is gone, and for
    one that would stand in for a part of the program."""
    d = json.loads(row["definition"])
    content: dict[str, Any] = {
        "method": d["method"],
        "tools": d["tools"],
        "rules": d.get("rules", []),
        "steps": d.get("steps", STEPS),
        "tokens": d.get("tokens"),
        "model": d.get("model"),
        "thought": d.get("thought"),
        "reply_tokens": d.get("reply_tokens"),
        "version": str(row["version"]),
        "number": row["version"],
        "enabled": row["enabled"],
        "made_by": row["made_by"],
    }
    file = files.get(row["agent_id"])
    if d.get("built_in"):
        return None if file is None else replace(file, **content)
    if file is not None and file.role != WORKER:
        return None
    return Agent(
        id=row["agent_id"],
        role=WORKER,
        name=d["name"],
        purpose=d["purpose"],
        built_in=False,
        **content,
    )


async def team(c: Conn, settings: Settings, project: str) -> dict[str, Agent]:
    """Every agent of the project as it is now, the built-in ones first."""
    files = built_in(settings)[0]
    rows = await c.fetch(
        "SELECT DISTINCT ON (agent_id) agent_id, version, definition, enabled, made_by"
        " FROM app.agents WHERE project_id = $1::uuid ORDER BY agent_id, version DESC",
        project,
    )
    found = dict(files)
    for r in rows:
        if (agent := _version(r, files)) is not None:
            found[agent.id] = agent
    return found


async def worker(c: Conn, settings: Settings, project: str, agent: str) -> Agent:
    """A worker that may be given a task."""
    found = (await team(c, settings, project)).get(agent)
    if found is None or found.role != WORKER:
        raise unknown(agent)
    if not found.enabled:
        raise AgentError(
            409,
            "agents.profiles.switched_off",
            f"The agent {found.name} is switched off. A person can switch it on.",
        )
    return found


def _invalid(why: str) -> AgentError:
    return AgentError(422, "agents.profiles.invalid", f"This agent {why}.")


def _limit(value: Any, name: str, least: int, most: int) -> int:
    if type(value) is not int or value < least:
        raise ValueError(f"{name} must be {least:,} to {most:,}")
    if value > most:
        raise AgentError(
            422,
            "agents.profiles.above_limit",
            f"The highest allowed is {most:,} {name} of one task.",
            {"most": most},
        )
    return value


def _one_of(value: Any, name: str, known: tuple[str, ...]) -> str | None:
    if value is not None and value not in known:
        raise ValueError(f"{name} must be one that can be chosen")
    return None if value is None else str(value)


def least_steps(role: str) -> int:
    """The supervisor needs two rounds of tasks at most, and a step to say what came of them."""
    return 3 if role == SUPERVISOR else 1


def token_limits(settings: Settings) -> tuple[int, int]:
    """The lowest and the highest token limit of one task that a person may set."""
    return min(LEAST_TOKENS, settings.run_tokens), settings.run_tokens


def _content(settings: Settings, wanted: dict[str, Any], old: Agent | None) -> dict[str, Any]:
    """What a person may write of an agent, checked. What is left out stays as it was in `old`."""
    before = {k: getattr(old, k) for k in CONTENT} if old else {"rules": [], "steps": STEPS}
    given = {**before, **{k: v for k, v in wanted.items() if k in CONTENT}}
    rules = given["rules"]
    if not isinstance(rules, list) or len(rules) > RULES:
        raise ValueError(f"may have at most {RULES} rules of yours")
    tools = given.get("tools")
    if old is not None and isinstance(tools, list):
        # One it had that is no more, or that may not be ticked any more, goes with the next
        # change, whatever that is about.
        ticked = {t.name for t in toolbox.choices()}
        tools = [t for t in tools if t in ticked or t not in old.tools]
    tools = _allowed(tools)
    role = old.role if old else WORKER
    if role != WORKER and tools:
        raise _not_allowed(tools[0])
    if role == WORKER and not tools:
        raise ValueError("needs at least one tool")
    tokens = given.get("tokens")
    return {
        "method": _words(given, "method", 4000),
        # One line each, so that a rule never looks like anything but a rule.
        "rules": [_words({"a rule": " ".join(str(r).split())}, "a rule", 300) for r in rules],
        "tools": tools,
        "steps": _limit(given["steps"], "steps", least_steps(role), STEPS),
        "tokens": None if tokens is None else _limit(tokens, "tokens", *token_limits(settings)),
        "model": _one_of(given.get("model"), "model", tuple(prices.MODELS)),
        "thought": _one_of(given.get("thought"), "thought", prices.THOUGHTS),
        "reply_tokens": None
        if given.get("reply_tokens") is None
        else _limit(given["reply_tokens"], "tokens of an answer", *REPLY),
    }


async def _insert(
    c: Conn,
    account: str,
    project: str,
    person: str,
    agent: str,
    version: int,
    definition: dict[str, Any],
    enabled: bool,
    made_by: str = "person",
) -> None:
    await c.execute(
        "INSERT INTO app.agents (account_id, project_id, agent_id, version, definition, enabled,"
        " made_by, person) VALUES ($1::uuid, $2::uuid, $3, $4, $5::jsonb, $6, $7, $8::uuid)",
        account,
        project,
        agent,
        version,
        json.dumps(definition),
        enabled,
        made_by,
        person,
    )


async def _next(c: Conn, project: str, agent: str) -> int:
    """The number of a new version. It counts every stored one, also those that are not shown."""
    last = await c.fetchval(
        "SELECT coalesce(max(version), 1) FROM app.agents WHERE project_id = $1::uuid"
        " AND agent_id = $2",
        project,
        agent,
    )
    return int(last) + 1


async def _lock(c: Conn, project: str) -> None:
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 9))", project)


async def write(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    person: str,
    wanted: dict[str, Any],
    agent: str | None = None,
    enabled: bool | None = None,
    made_by: str = "person",
    base: int | None = None,
) -> Agent:
    """Adds an agent, or a new version of `agent`, which a person added, from its version `base`.
    Refused when a tool may not be ticked. Without `enabled` it stays on or off as it is."""
    await _lock(c, project)
    have = await team(c, settings, project)
    old = None if agent is None else have.get(agent)
    if agent is not None and (old is None or old.built_in):
        raise unknown(agent)
    if old is not None:
        _same(old, base)
    if enabled is None:
        enabled = old.enabled if old else True
    try:
        name = _words(wanted, "name", 60)
        definition = {
            "name": name,
            "purpose": _words(wanted, "purpose", 300),
            **_content(settings, wanted, old),
        }
    except ValueError as error:
        raise _invalid(str(error)) from None
    if agent is None:
        agent = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40]
        if not IDENTITY.match(agent):
            raise AgentError(
                422, "agents.profiles.invalid", "This agent's name must begin with a letter."
            )
        # Also the name of one whose file cannot be read just now.
        taken = agent in have or agent == OUTSIDE or agent in _folders(settings)
        if taken or await _stored(c, project, agent):
            raise AgentError(
                409, "agents.profiles.name_taken", "There is already an agent with this name."
            )
    number = old.number + 1 if old else 1
    await _insert(c, account, project, person, agent, number, definition, enabled, made_by)
    return (await team(c, settings, project))[agent]


# The workspace ---------------------------------------------------------------------------


def _same(found: Agent, base: int | None) -> None:
    """Refuses a change that was made from an older version."""
    if base is not None and base != found.number:
        raise AgentError(
            409,
            "agents.profiles.changed",
            f"{found.name} was changed since you opened it. It is now at version {found.number}.",
        )


async def _open(c: Conn, settings: Settings, project: str, agent: str, base: int | None) -> Agent:
    """The agent as it is now, to be changed from its version `base`."""
    found = (await team(c, settings, project)).get(agent)
    if found is None:
        raise unknown(agent)
    if found.fixed:
        raise locked("A checker is a part of the program, so that it cannot be talked round.", 403)
    _same(found, base)
    return found


def _no_version() -> AgentError:
    return AgentError(404, "agents.profiles.no_version", "There is no such version.")


def _drafted(settings: Settings, old: Agent, wanted: dict[str, Any]) -> Agent:
    """`old` with what a person writes of it."""
    names = {k: wanted[k] for k in ("name", "purpose") if wanted.get(k) is not None}
    if old.built_in and any(getattr(old, k) != v for k, v in names.items()):
        raise locked("The name and the work of a built-in agent stay as they are.")
    try:
        if not old.built_in:
            whole = {"name": old.name, "purpose": old.purpose, **names}
            names = {"name": _words(whole, "name", 60), "purpose": _words(whole, "purpose", 300)}
        return replace(old, **names, **_content(settings, wanted, old))
    except ValueError as error:
        raise _invalid(str(error)) from None


def _definition(agent: Agent, old: Agent) -> dict[str, Any]:
    """What is stored of `agent`, a change of `old`. The first change of a built-in agent keeps
    beside it what its file said, so that a newer program does not change the original."""
    kept = {k: getattr(agent, k) for k in ("name", "purpose", *CONTENT)}
    if not agent.built_in:
        return kept
    first = {"original": {k: getattr(old, k) for k in CONTENT}} if old.number == 1 else {}
    return {**kept, "built_in": True, **first}


async def save(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    person: str,
    agent: str,
    base: int,
    wanted: dict[str, Any],
) -> Agent:
    """A new version of any agent with instructions, made from its version `base`. Without a
    change there is no new version."""
    await _lock(c, project)
    old = await _open(c, settings, project, agent, base)
    new = _drafted(settings, old, wanted)
    if (enabled := wanted.get("enabled")) is not None:
        if old.role == SUPERVISOR and not enabled:
            raise locked("The supervisor cannot be switched off: it leads the others.")
        new = replace(new, enabled=enabled)
    if new == old:
        return old
    number = await _next(c, project, agent)
    await _insert(
        c, account, project, person, agent, number, _definition(new, old), new.enabled, "person"
    )
    return (await team(c, settings, project))[agent]


async def _stored(c: Conn, project: str, agent: str) -> list[dict[str, Any]]:
    """Every stored version of an agent with its author, newest first."""
    return await c.fetch(
        "SELECT a.agent_id, a.version, a.definition, a.enabled, a.made_by, a.created_at,"
        " coalesce(nullif(u.display_name, ''), u.email) AS author"
        " FROM app.agents a LEFT JOIN app.users u ON u.user_id = a.person"
        " WHERE a.project_id = $1::uuid AND a.agent_id = $2 ORDER BY a.version DESC",
        project,
        agent,
    )


async def _versions(
    c: Conn, settings: Settings, project: str, agent: str
) -> list[tuple[Agent, dict[str, Any] | None]]:
    """Every version, newest first, each with its row; the file of a built-in agent has none."""
    files = built_in(settings)[0]
    found: list[tuple[Agent, dict[str, Any] | None]] = [
        (a, r) for r in await _stored(c, project, agent) if (a := _version(r, files)) is not None
    ]
    file = files.get(agent)
    if file is not None and all(a.built_in for a, _ in found):
        # As it was when it was first changed; the file itself while it never was.
        first = found[-1][1] if found else None
        kept = json.loads(first["definition"]).get("original", {}) if first else {}
        found.append((replace(file, **kept), None))
    return found


async def back(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    person: str,
    agent: str,
    base: int,
    version: int,
) -> Agent:
    """A version again, written as a new one, so that nothing is lost. The first is the original.
    It stays on or off as it is, and a tool that is no more is left out."""
    await _lock(c, project)
    old = await _open(c, settings, project, agent, base)
    versions = {a.number: a for a, _ in await _versions(c, settings, project, agent)}
    wanted = versions.get(version)
    if wanted is None:
        raise _no_version()
    ticked = {t.name for t in toolbox.choices()}
    content = {k: getattr(wanted, k) for k in ("name", "purpose", *CONTENT)}
    content["tools"] = [t for t in wanted.tools if t in ticked]
    if content["model"] not in prices.MODELS:
        content["model"] = None
    if content["tokens"] is not None:
        least, most = token_limits(settings)
        content["tokens"] = max(least, min(content["tokens"], most))
    new = _drafted(settings, old, content)
    if new == old:
        return old
    definition = {**_definition(new, old), "back": version}
    number = await _next(c, project, agent)
    await _insert(c, account, project, person, agent, number, definition, old.enabled)
    return (await team(c, settings, project))[agent]


async def draft(
    c: Conn, settings: Settings, project: str, agent: str, base: int, wanted: dict[str, Any]
) -> Agent:
    """The agent with changes to its version `base` that are not saved, for one run that tries
    it. It may be tried while it is switched off: a person asks for it, and it stays off."""
    old = await _open(c, settings, project, agent, None)
    if not 1 <= base <= old.number:
        raise _no_version()
    new = _drafted(settings, old, wanted)
    # What a run stores as the version: never one that says it is the saved one when it is not.
    version = old.version if new == old else f"{base} with changes"
    return replace(new, version=version, enabled=True)


async def workspace(c: Conn, settings: Settings, project: str, agent: str) -> dict[str, Any]:
    """The agent as it is now, the tools and limits it may have, and all its versions, each with
    what it changed of the one before."""
    now = (await team(c, settings, project)).get(agent)
    if now is None:
        raise unknown(agent)
    versions = await _versions(c, settings, project, agent)
    parts = ("name", "purpose", *CONTENT, "enabled")
    listed = []
    for i, (a, row) in enumerate(versions):
        before = versions[i + 1][0] if i + 1 < len(versions) else None
        listed.append(
            {
                "number": a.number,
                "original": before is None,
                "author": None if row is None else row["author"],
                "made_by": None if row is None else row["made_by"],
                "at": None if row is None else row["created_at"].isoformat(),
                "back": None if row is None else json.loads(row["definition"]).get("back"),
                "changed": []
                if before is None
                else [p for p in parts if getattr(a, p) != getattr(before, p)],
                **{p: getattr(a, p) for p in parts},
            }
        )
    least, most = token_limits(settings)
    return {
        "agent": now,
        "fixed": now.fixed,
        "tools": [t.name for t in toolbox.choices()] if now.role == WORKER else [],
        "own_steps": [
            {"name": t.name, "description": t.description}
            for t in map(toolbox.registry().get, OF_ROLE[now.role])
            if t is not None
        ],
        "limits": {
            "steps": {"least": least_steps(now.role), "most": STEPS},
            "tokens": {"least": least, "most": most},
            "rules": RULES,
        },
        "versions": listed,
    }
