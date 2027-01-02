"""The parts of the server, in one list: what each module gives the web server (`api.web`) and the
worker (`api.jobs.worker`). Those two know every module through this file, and no module knows
them, so a module can be loaded and tested without those that use it (B1.22 R37).

Each part is loaded when it is asked for. The worker asks for work only, and so never loads the
routes.
"""

from collections.abc import Awaitable, Callable, Iterator
from dataclasses import dataclass, field
from types import ModuleType
from typing import Any

from api.config import Settings
from api.db import Conn, Database
from api.jobs.work import Ending, Handler, Tidy, hand_in_endings
from api.storage import Storage


@dataclass(frozen=True)
class Work:
    """What a module does in the worker: by the kind of a job, and between jobs."""

    handlers: dict[str, Handler] = field(default_factory=dict)
    endings: dict[str, Ending] = field(default_factory=dict)
    tidies: dict[str, Tidy] = field(default_factory=dict)
    # Told that a job is done: its account, its project and its kind.
    job_done: Callable[[Conn, str, str, str], Awaitable[None]] | None = None
    # Queues the jobs that are due.
    queue_due: Callable[[Database, Settings], Awaitable[None]] | None = None
    # Deletes what is past its time.
    forget_due: Callable[[Database], Awaitable[None]] | None = None


@dataclass(frozen=True)
class Agents:
    """How the web server knows an agent's token, and what it says when one has ended."""

    is_agents: Callable[[str], bool]
    caller: Callable[[Database, str], Awaitable[Any]]
    token_invalid: Callable[[], Any]


def _no_routes() -> tuple[ModuleType, ...]:
    return ()


@dataclass(frozen=True)
class Part:
    module: str  # its id in the register of modules, tools/modules/modules.toml
    routes: Callable[[], tuple[ModuleType, ...]] = _no_routes
    work: Callable[[], Work] = Work
    agents: Callable[[], Agents] | None = None
    # Keeps the standard catalogue in the file store when the server starts; gives its fingerprint.
    standard: Callable[[Storage, Settings], Awaitable[str]] | None = None
    # Makes the address of outside assistants, given the server's services.
    outside: Callable[[Any], Any] | None = None


def _accounts() -> tuple[ModuleType, ...]:
    from api.routes import account

    return (account,)


def _projects() -> tuple[ModuleType, ...]:
    from api.routes import elements, governing, history, projects

    return projects, history, elements, governing


def _files() -> tuple[ModuleType, ...]:
    from api.routes import files

    return (files,)


def _files_work() -> Work:
    from api.export.archive import export_job

    return Work({"export": export_job})


def _jobs() -> tuple[ModuleType, ...]:
    from api.routes import jobs

    return (jobs,)


def _audit() -> tuple[ModuleType, ...]:
    from api.routes import issues

    return (issues,)


def _audit_work() -> Work:
    from api import audit

    return Work(
        handlers={
            "audit.run": audit.run_job,
            "audit.nightly": audit.run_job,
            "audit.repair": audit.repair_job,
        },
        endings={
            "audit.run": audit.run_ended,
            "audit.nightly": audit.run_ended,
            "audit.repair": audit.repair_ended,
        },
        job_done=audit.job_done,
        queue_due=audit.queue_due,
    )


def _library() -> tuple[ModuleType, ...]:
    from api.routes import library, rule_sheets

    return library, rule_sheets


async def _standard(storage: Storage, settings: Settings) -> str:
    from api.library import store_standard

    return await store_standard(storage, settings)


def _research() -> tuple[ModuleType, ...]:
    from api.routes import research

    return (research,)


def _research_work() -> Work:
    from api.research import clear_answers, research_job

    return Work({"rules.research": research_job}, tidies={"rules.research": clear_answers})


def _reports() -> tuple[ModuleType, ...]:
    from api.routes import reports

    return (reports,)


def _reports_work() -> Work:
    from api.reports import report_job

    return Work({"report": report_job})


def _approvals() -> tuple[ModuleType, ...]:
    from api.routes import approvals

    return (approvals,)


def _engine() -> tuple[ModuleType, ...]:
    from api.routes import engine

    return (engine,)


def _runtime() -> tuple[ModuleType, ...]:
    from api.agents import run_checks
    from api.routes import agent_runs, agents, ai, privacy

    run_checks.hand_in()
    return agents, agent_runs, ai, privacy


def _runtime_work() -> Work:
    from api.agents import run_checks, talks
    from api.agents.engine import close_ended, close_job, report_ended, step_ended, step_job

    run_checks.hand_in()
    return Work(
        handlers={"agent.step": step_job, "agent.close": close_job},
        endings={"agent.step": step_ended, "agent.close": close_ended, "report": report_ended},
        forget_due=talks.forget_due,
    )


def _runtime_agents() -> Agents:
    from api.agents import connections, tokens

    return Agents(tokens.is_agents, tokens.caller, connections.token_invalid)


def _servers() -> tuple[ModuleType, ...]:
    from api.routes import servers

    return (servers,)


def _tool_server() -> tuple[ModuleType, ...]:
    from api.routes import tool_server

    return (tool_server,)


def _outside(svc: Any) -> Any:
    from api.agents import door
    from api.agents.tool_server import ToolServer

    return ToolServer(
        lambda who: door.offered(svc, who),
        lambda who, name, arguments: door.use_outside(svc, who, name, arguments),
        svc.settings.hosts,
    )


PARTS: tuple[Part, ...] = (
    Part("server.accounts", _accounts),
    Part("server.projects", _projects),
    Part("server.files", _files, _files_work),
    Part("server.jobs", _jobs),
    Part("server.audit", _audit, _audit_work),
    Part("server.library", _library, standard=_standard),
    Part("server.research", _research, _research_work),
    Part("server.reports", _reports, _reports_work),
    Part("server.approvals", _approvals),
    Part("server.app", _engine),
    Part("agents.runtime", _runtime, _runtime_work, _runtime_agents),
    Part("agents.servers", _servers),
    Part("agents.tool_server", _tool_server, outside=_outside),
)


def routes() -> Iterator[ModuleType]:
    for part in PARTS:
        yield from part.routes()


def work() -> list[Work]:
    return [part.work() for part in PARTS]


def handlers() -> dict[str, Handler]:
    return {kind: act for w in work() for kind, act in w.handlers.items()}


def endings() -> dict[str, Ending]:
    return {kind: act for w in work() for kind, act in w.endings.items()}


def tidies() -> dict[str, Tidy]:
    return {kind: act for w in work() for kind, act in w.tidies.items()}


hand_in_endings(endings)
