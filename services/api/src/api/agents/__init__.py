"""The agent team (B0.7, D-166): a supervisor, workers and two checkers in code, working through
the same commands as the buttons. Its parts: `profiles` (who the agents are), `tools` (what they
may use), `tokens` (what opens the agent door), `door` (one call of one tool), `engine` (steps,
limits, restart), `team` (runs and rounds), `checks` (the verifier and the checker) and `trace`
(who changed what)."""

from api.config import Settings
from api.db import Conn
from api.errors import ApiError
from api.gateway import GatewayError, privacy

MODULE = "web.chat"  # the operator's switch for the agents, screen and server alike

# The name an outside assistant's work is logged under. No agent of a project may take it.
OUTSIDE = "outside-assistant"

# The limits (R4). A person or an agent cannot raise them.
STEPS = 20  # of one task
REFUSALS = 3  # in a row, of one task
ATTEMPTS = 2  # of one task
TASKS = 8  # of one run
ROUNDS = 2  # of one run
RUNS = 3  # at work at once in one account
SENT = 60_000  # characters sent to the model in one step
RESULT = 12_000  # characters of one tool's result
REPLY_TOKENS = 4_000  # the longest reply asked of a model
# A person may set lower ones for an agent of a project (B0.27 R9). One call of the owner's own
# plan sets aside up to about 30,000 tokens: with less than this an agent would never begin.
LEAST_TOKENS = 40_000  # of one task


class AgentError(ApiError):
    """A refusal of `agents.runtime` or `agents.profiles`, with the code's own words."""


def not_found() -> AgentError:
    return AgentError(404, "agents.runtime.not_found", "This does not exist in this project.")


def limit_reached(which: str) -> AgentError:
    return AgentError(
        422, "agents.runtime.limit_reached", f"The work stopped at its limit: {which}."
    )


def switched_off() -> AgentError:
    return AgentError(
        503, "agents.runtime.switched_off", "Arcazar AI is switched off for this account."
    )


async def refuse_off(c: Conn) -> None:
    """Refuses when a person switched the AI of this project off (B0.29 R14)."""
    try:
        await privacy.refuse_off(c)
    except GatewayError as error:
        raise AgentError(409, error.code, error.message) from None


def is_off(settings: Settings, account: str) -> bool:
    mine = account.replace("-", "").lower()
    return MODULE in settings.modules_off or f"{mine}:{MODULE}" in settings.modules_off_accounts
