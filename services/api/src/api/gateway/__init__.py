"""The AI model gateway (B0.6 module H, `server.gateway`; R14, R24): the one route from the
server to an AI model. Every call is made inside a job's budget, in tokens, and leaves a usage
record (`app.ai_usage`) with its provider, model, tokens and cost, also when it fails.

The provider is chosen by configuration and sits behind one small interface, so Claude, OpenAI,
Gemini or OpenRouter can each be added without changing a caller (D-148). In B0.6 the only
provider is the fake model of the tests, which answers from a script; a real provider comes
with the owner's key (key checks, D-148) and B0.7 extends this module.
"""

import asyncio
import json
import logging
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from typing import Any, Protocol

from api.config import Settings
from api.db import Conn, Database

log = logging.getLogger("api.gateway")

MODULE = "server.gateway"


class GatewayError(Exception):
    """The gateway refused or could not make a call: `code` and a message a person can act on."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def unavailable() -> GatewayError:
    return GatewayError(
        "server.gateway.unavailable", "The AI model cannot be reached. Try again later."
    )


def budget_reached(budget: int) -> GatewayError:
    return GatewayError(
        "server.gateway.budget_reached", f"This job reached its budget of {budget:,} tokens."
    )


def key_missing() -> GatewayError:
    return GatewayError("server.gateway.key_missing", "No AI key is set up for this server.")


@dataclass(frozen=True)
class Reply:
    """A model's answer: its text, and the model and tokens the provider reports."""

    text: str
    model: str
    input_tokens: int
    output_tokens: int


class ProviderDown(Exception):
    """The provider could not be reached or answered with a fault."""


class Provider(Protocol):
    name: str

    async def complete(self, messages: list[str], call: int) -> Reply: ...


# The prompts the fake model was sent, in order, so a test can see what reached the model.
_fake_prompts: list[str] = []


def fake_prompts() -> list[str]:
    return list(_fake_prompts)


class FakeProvider:
    """The scripted model of the tests: `{"replies": [{text, input_tokens, output_tokens}],
    "fail": bool}`. Call n takes reply n, the last one again past the end; `fail` makes every
    call fail as an unreachable model would."""

    name = "fake"

    def __init__(self, path: str) -> None:
        self._script = json.loads(Path(path).read_text(encoding="utf-8"))

    async def complete(self, messages: list[str], call: int) -> Reply:
        _fake_prompts.extend(messages)
        if self._script.get("fail"):
            raise ProviderDown("the fake model is set to fail")
        replies = self._script["replies"]
        r = replies[min(call, len(replies)) - 1]
        return Reply(str(r["text"]), "fake", int(r["input_tokens"]), int(r["output_tokens"]))


def provider_for(settings: Settings) -> Provider:
    """The configured provider; `key_missing` when none is set up."""
    if settings.ai_provider == "fake" and settings.fake_model:
        return FakeProvider(settings.fake_model)
    raise key_missing()


async def call(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    messages: list[str],
    budget: int,
) -> Reply:
    """One model call for `job` of `project`. Refused with `budget_reached` when the job's
    recorded tokens have reached `budget`; `unavailable` when the model cannot be reached.
    Every call made is recorded, the failed ones with no tokens, each in a transaction of its
    own, so the record stays whatever becomes of the job."""
    provider = provider_for(settings)
    async with db.tx(account, project) as c:
        used, made = await _used(c, job)
    # Checked before the call: a call that starts under the budget may end over it, by at most
    # its own tokens (and one more call per runner, if two run one job after a lost lease).
    if used >= budget:
        raise budget_reached(budget)
    try:
        reply = await provider.complete(messages, made + 1)
    except asyncio.CancelledError:
        # The job's time ran out mid-call: the call is still recorded, then the job stops.
        await asyncio.shield(_failed(db, settings, account, project, job, provider.name))
        raise
    except Exception as error:
        # Any fault of the provider, not only an unreachable model (R14: every call recorded).
        # The provider's name and the error's type only: its message can quote content.
        log.warning(
            "model call failed job=%s provider=%s (%s)", job, provider.name, type(error).__name__
        )
        await _failed(db, settings, account, project, job, provider.name)
        raise unavailable() from None
    async with db.tx(account, project) as c:
        await _record(
            c,
            account,
            project,
            job,
            provider.name,
            reply.model,
            reply.input_tokens,
            reply.output_tokens,
            "ok",
            settings,
        )
    return reply


async def _failed(
    db: Database, settings: Settings, account: str, project: str, job: str, provider: str
) -> None:
    async with db.tx(account, project) as c:
        await _record(c, account, project, job, provider, provider, 0, 0, "failed", settings)


async def usage(c: Conn, job: str) -> dict[str, Any]:
    """The job's calls, tokens and cost so far."""
    row = await c.fetchrow(
        "SELECT count(*) AS calls, coalesce(sum(input_tokens + output_tokens), 0) AS tokens,"
        " coalesce(sum(cost_usd), 0) AS cost FROM app.ai_usage WHERE job_id = $1::uuid",
        job,
    )
    assert row is not None
    return {"calls": int(row["calls"]), "tokens": int(row["tokens"]), "cost_usd": str(row["cost"])}


async def _used(c: Conn, job: str) -> tuple[int, int]:
    found = await usage(c, job)
    return found["tokens"], found["calls"]


async def _record(
    c: Conn,
    account: str,
    project: str,
    job: str,
    provider: str,
    model: str,
    tokens_in: int,
    tokens_out: int,
    outcome: str,
    settings: Settings,
) -> None:
    million = Decimal(1_000_000)
    cost = (
        Decimal(tokens_in) * Decimal(str(settings.ai_price_in))
        + Decimal(tokens_out) * Decimal(str(settings.ai_price_out))
    ) / million
    # The call's number is taken when it is recorded, under a lock on the job, so two runners
    # of one job never take the same number (review finding 7b).
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 7))", job)
    await c.execute(
        "INSERT INTO app.ai_usage (account_id, project_id, job_id, call, provider, model,"
        " input_tokens, output_tokens, cost_usd, outcome)"
        " SELECT $1::uuid, $2::uuid, $3::uuid, coalesce(max(call), 0) + 1, $4, $5, $6, $7, $8, $9"
        " FROM app.ai_usage WHERE job_id = $3::uuid",
        account,
        project,
        job,
        provider,
        model,
        tokens_in,
        tokens_out,
        cost.quantize(Decimal("0.000001")),
        outcome,
    )
