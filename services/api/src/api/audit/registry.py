"""The checks: what each compares, whose fault it is, how grave, and which act repairs it
(B0.9 section 8). Those of the core run in one call of the core; the others are functions here,
in `checks`, or handed in by the module they belong to.
"""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any

from api.db import Conn

if TYPE_CHECKING:
    from api.audit.look import Look

OUR_REPAIR = "A repair of the application itself. It is reported here, with its evidence."


@dataclass(frozen=True)
class Finding:
    """One thing that is wrong, in words a person reads."""

    place: str
    expected: str
    found: str
    name: str | None = None
    since: int | None = None
    needs: str | None = None
    # The command that puts it right, or with `partly`, partly right.
    command: dict[str, Any] | None = None
    partly: bool = False
    # The report, run, task or job it is about.
    subject: str | None = None
    # The change before which the design opens, when it does not open now.
    earlier: int | None = None
    more: dict[str, Any] = field(default_factory=dict)


# Why a check that holds what is stored against the design did not run.
MOVED = "the design changed meanwhile"


class NotRun(Exception):
    """A check that has nothing to work from. It finds nothing and closes nothing."""


class Waits(NotRun):
    """A check whose input an earlier finding has spoilt: it waits for that check's issue."""

    def __init__(self, check: str) -> None:
        super().__init__(f"waits for {check}")
        self.check = check


class Cannot(Exception):
    """A repair that cannot be made; the words say what it would take."""


@dataclass(frozen=True)
class Act:
    """What puts a finding right, outside the model, through the module that owns it.

    `plan`: what exactly it would do, as data; the same plan again is the same act. `prepare`:
    makes the right thing beside the wrong one and says what it is; writes nothing that anything
    else reads. `carry`: does it, in a person's request; gives back what it replaced."""

    name: str
    words: str
    plan: Callable[[Look, Finding], Awaitable[dict[str, Any]]]
    prepare: Callable[[Look, Finding, dict[str, Any], str], Awaitable[str]]
    carry: Callable[[Look, dict[str, Any], str], Awaitable[Any]]
    # Whether it writes what is worked out from the design, which then has to stand still.
    of_design: bool = True


Run = Callable[["Look"], Awaitable[list[Finding]]]


@dataclass(frozen=True)
class Check:
    id: str
    module: str
    kind: str  # project, content, application, outside
    severity: str  # high, medium, low
    # The function; none for a check of the core, which answers all of its own in one call.
    run: Run | None = None
    act: Act | None = None
    # Of one option, or of the project.
    of_option: bool = True
    # Of the newest report, or of runs: an issue is about the one it names, and closes only when
    # that one was looked at.
    by_subject: bool = False
    # Looks at an outside site: on request and at night only.
    outside: bool = False
    needs: str = ""


def _core(check: str, module: str, kind: str, severity: str) -> Check:
    return Check(check, module, kind, severity)


# The core's checks, in the order they run.
CORE = (
    _core("int.history_gapless", "server.projects", "application", "high"),
    _core("int.snapshot_matches_replay", "server.projects", "project", "high"),
    _core("geo.plot_closed", "core.model", "project", "high"),
    _core("geo.plot_valid", "core.model", "project", "high"),
    _core("geo.footprint_valid", "core.model", "project", "medium"),
    _core("int.parent_exists", "core.model", "project", "medium"),
    _core("int.children_valid", "core.model", "project", "low"),
    _core("int.values_possible", "core.model", "project", "medium"),
    _core("int.no_computed_link", "core.model", "application", "medium"),
    _core("int.links_inside_project", "core.model", "application", "high"),
    _core("rule.value_has_source", "core.rules", "content", "high"),
    _core("rule.verified_unchanged", "core.rules", "content", "high"),
)
SNAPSHOT = "int.snapshot_matches_replay"
GAPLESS = "int.history_gapless"
# A check that could not finish, and a panel that stopped, are issues too (R22, R35).
FAILED = Check("app.check_failed", "server.audit", "application", "medium", needs=OUR_REPAIR)
PANEL = Check("app.panel_stopped", "", "application", "medium", needs=OUR_REPAIR)

_handed: dict[str, Check] = {}
_not_held: list[Callable[[Conn], Awaitable[set[str]]]] = []


def hand_in(*checks: Check, not_held: Callable[[Conn], Awaitable[set[str]]] | None = None) -> None:
    """Another module's own checks, given when the server and the worker start. `not_held`
    names the options that its work offers and no person holds yet."""
    for check in checks:
        _handed[check.id] = check
    if not_held is not None and not_held not in _not_held:
        _not_held.append(not_held)


async def not_held(c: Conn) -> set[str]:
    """The options that no person holds, by the modules that made them."""
    return {option for ask in _not_held for option in await ask(c)}


def every() -> tuple[Check, ...]:
    """Every check, in the order they run: history and saved state, model, rules, derived
    values, reports, runs, and the application's own."""
    from api.audit.checks import OWN

    return (*CORE, *OWN, *_handed.values())


def one(check: str) -> Check | None:
    return next((c for c in (*every(), FAILED, PANEL) if c.id == check), None)
