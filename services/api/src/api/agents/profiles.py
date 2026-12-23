"""The agents (B0.7 D7, `agents.profiles`; R17, R29): the built-in team from files, one folder
each with `agent.json` and its method in `SKILL.md`, and those a person adds to a project.

A person's agent is always a worker, with tools ticked from the list. One the supervisor
proposed is stored switched off, and works only after a person switches it on. Every change is a
new version; the old ones stay, so a finished run can always say which agent did what."""

import hashlib
import json
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from api.agents import OUTSIDE, STEPS, AgentError
from api.agents import tools as toolbox
from api.config import Settings
from api.db import Conn

SHIPPED = Path(__file__).resolve().parents[5] / "packs" / "skills"
SUPERVISOR, WORKER, VERIFIER, CHECKER = "supervisor", "worker", "verifier", "checker"
ROLES = (SUPERVISOR, WORKER, VERIFIER, CHECKER)
PLAIN_METHOD = (
    "Read what you need with your tools, do the task, check the option, and finish with a few"
    " plain sentences."
)
IDENTITY = re.compile(r"^[a-z][a-z0-9-]{1,39}$")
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


def _not_allowed(tool: str) -> AgentError:
    return AgentError(
        422,
        "agents.profiles.tool_not_allowed",
        f"An agent may not have the tool {tool[:100]!r}.",
        {"tool": tool[:100]},
    )


def _words(found: dict[str, Any], name: str, most: int) -> str:
    value = found.get(name)
    if not isinstance(value, str) or not value.strip() or len(value) > most:
        raise ValueError(f"{name} must be 1 to {most} characters")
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


def built_in(settings: Settings) -> tuple[dict[str, Agent], list[dict[str, str]]]:
    """The shipped agents by id, and the faults of those left out, each naming its file."""
    root = Path(settings.skills) if settings.skills else SHIPPED
    good: dict[str, Agent] = {}
    faults = []
    for folder in sorted(p for p in root.iterdir() if p.is_dir()) if root.is_dir() else []:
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


async def added(c: Conn, project: str) -> dict[str, Agent]:
    """The newest version of each agent of the project."""
    rows = await c.fetch(
        "SELECT DISTINCT ON (agent_id) agent_id, version, definition, enabled, made_by"
        " FROM app.agents WHERE project_id = $1::uuid ORDER BY agent_id, version DESC",
        project,
    )
    found = {}
    for r in rows:
        d = json.loads(r["definition"])
        found[r["agent_id"]] = Agent(
            r["agent_id"],
            str(r["version"]),
            WORKER,
            d["name"],
            d["purpose"],
            d["method"],
            d["tools"],
            STEPS,
            False,
            r["enabled"],
            r["made_by"],
        )
    return found


async def team(c: Conn, settings: Settings, project: str) -> dict[str, Agent]:
    """Every agent of the project, the built-in ones first."""
    return built_in(settings)[0] | await added(c, project)


async def worker(c: Conn, settings: Settings, project: str, agent: str) -> Agent:
    """A worker that may be given a task."""
    found = (await team(c, settings, project)).get(agent)
    if found is None or found.role != WORKER or not found.enabled:
        raise unknown(agent)
    return found


async def write(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    person: str,
    wanted: dict[str, Any],
    agent: str | None = None,
    enabled: bool = True,
    made_by: str = "person",
) -> Agent:
    """Adds an agent, or a new version of `agent`. Refused when a tool may not be ticked."""
    try:
        name = _words(wanted, "name", 60)
        definition = {
            "name": name,
            "purpose": _words(wanted, "purpose", 300),
            "method": _words(wanted, "method", 4000),
            "tools": _allowed(wanted.get("tools")),
        }
    except ValueError as error:
        raise AgentError(422, "agents.profiles.invalid", f"This agent {error}.") from None
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 9))", project)
    have = await team(c, settings, project)
    if agent is None:
        agent = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40]
        if not IDENTITY.match(agent):
            raise AgentError(
                422, "agents.profiles.invalid", "This agent's name must begin with a letter."
            )
        if agent in have or agent == OUTSIDE:
            raise AgentError(
                409, "agents.profiles.name_taken", "There is already an agent with this name."
            )
        version = 1
    else:
        old = have.get(agent)
        if old is None or old.built_in:
            raise unknown(agent)
        version = int(old.version) + 1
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
    return (await added(c, project))[agent]
