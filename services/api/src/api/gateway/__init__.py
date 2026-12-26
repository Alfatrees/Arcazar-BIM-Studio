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
import math
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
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


@dataclass(frozen=True)
class Turn:
    """One step of one agent's task, as every provider is asked it (B0.7 D4)."""

    run: str
    task: str
    # The agent and the task's number in its run: names for the record, and the fake model's key.
    agent: str
    number: int
    step: int
    # What the agent is and how it works; then the conversation, oldest first: `{role: "user",
    # text}`, `{role: "agent", text, calls: [{tool, arguments}]}` and `{role: "results",
    # results: [{tool, ok, content}]}`.
    system: str
    messages: list[dict[str, Any]]
    tools: list[dict[str, Any]]
    # The longest answer, in tokens. A provider never answers with more.
    reply_tokens: int
    # The most tokens of the whole task, when a person set a limit for its agent (B0.27 R9).
    task_tokens: int | None = None


@dataclass(frozen=True)
class Answer:
    """A model's answer to a turn: words, the tools it calls in order, and its tokens."""

    text: str
    calls: list[dict[str, Any]] = field(default_factory=list)
    model: str = ""
    input_tokens: int = 0
    output_tokens: int = 0

    def stored(self) -> dict[str, Any]:
        return {"text": self.text, "calls": self.calls}


class Declined(Exception):
    """The model declined to answer."""


class ProviderDown(Exception):
    """The provider could not be reached or answered with a fault."""


class Provider(Protocol):
    name: str

    async def complete(self, messages: list[str], call: int) -> Reply: ...

    def most(self, turn: Turn) -> tuple[int, int]:
        """The most tokens the turn can use, in and out."""
        ...

    async def converse(self, turn: Turn) -> Any:
        """The answer to a turn, as `{text, calls, model, input_tokens, output_tokens}`. What
        does not have that shape is refused by the gateway."""
        ...


# The prompts the fake model was sent, in order, so a test can see what reached the model.
_fake_prompts: list[str] = []


def fake_prompts() -> list[str]:
    return list(_fake_prompts)


class FakeProvider:
    """The scripted model of the tests: `{"replies": [{text, input_tokens, output_tokens}],
    "fail": bool}`. Call n takes reply n, the last one again past the end; `fail` makes every
    call fail as an unreachable model would.

    For the agents (B0.7) the script has `agents`: for `<agent>#<task number>`, or `<agent>`, the
    reply to each step, the last one again past the end: `{text, calls: [{tool, arguments}],
    input_tokens, output_tokens}`. An argument `{"$from": [tool, key, …]}` is taken from the
    newest result of that tool in the conversation, as a model would read it, and
    `{"$asked": key, "else": value}` from what the task asks for. `fail`, `refuse`,
    `nonsense` and `hang` in a reply make that call go wrong in that way."""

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

    def _scripted(self, turn: Turn) -> dict[str, Any]:
        agents = self._script.get("agents", {})
        replies = agents.get(f"{turn.agent}#{turn.number}") or agents.get(turn.agent)
        if not replies:
            raise ProviderDown("the fake model has no reply for this agent")
        # A reply that names a tool the agent does not have now is not in the script for it.
        has = {t["name"] for t in turn.tools}
        replies = [r for r in replies if r.get("with") in (None, *has)]
        found: dict[str, Any] = replies[min(turn.step, len(replies)) - 1]
        return found

    def most(self, turn: Turn) -> tuple[int, int]:
        r = self._scripted(turn)
        return int(r.get("input_tokens", 0)), int(r.get("output_tokens", 0))

    async def converse(self, turn: Turn) -> Any:
        _fake_prompts.append(json.dumps([turn.system, turn.messages, turn.tools]))
        r = self._scripted(turn)
        if self._script.get("fail") or r.get("fail"):
            raise ProviderDown("the fake model is set to fail")
        if r.get("refuse"):
            raise Declined()
        if r.get("nonsense"):
            return {"calls": "all of them"}
        if r.get("hang"):
            await asyncio.sleep(3600)
        return {
            "text": str(r.get("text", "")),
            "calls": _filled(r.get("calls", []), turn.messages),
            "model": "fake",
            "input_tokens": int(r.get("input_tokens", 0)),
            "output_tokens": int(r.get("output_tokens", 0)),
        }


def _filled(value: Any, messages: list[dict[str, Any]]) -> Any:
    """The script's value with each `$from` replaced by what the conversation holds, and each
    `{"$asked": key, "else": value}` by what the task itself asks for."""
    if isinstance(value, dict):
        if set(value) == {"$asked", "else"}:
            asked = json.loads(messages[0]["text"].partition("\n")[2]).get("asked") or {}
            return asked.get(value["$asked"], value["else"])
        if set(value) == {"$from"}:
            tool, *keys = value["$from"]
            for m in reversed(messages):
                for r in reversed(m.get("results", [])):
                    if r["tool"] == tool and r["ok"]:
                        found = json.loads(r["content"])
                        for key in keys:
                            found = found[key]
                        return found
            return None
        return {k: _filled(v, messages) for k, v in value.items()}
    if isinstance(value, list):
        return [_filled(v, messages) for v in value]
    return value


def model_kind(settings: Settings) -> str:
    """Which model is set up: `none`, `test` (it follows a script), `own-plan` (the person's own
    Claude plan) or `real`."""
    try:
        name = provider_for(settings).name
    except GatewayError:
        return "none"
    return {"fake": "test", "claude-code": "own-plan"}.get(name, "real")


def not_ready(settings: Settings) -> tuple[str | None, float | None]:
    """Why the model cannot answer now, as far as this server knows, and when that ends, in
    seconds since 1970. Nothing when it can. It asks no provider (B0.24 R36)."""
    if model_kind(settings) == "none":
        return key_missing().code, None
    if settings.ai_provider == "claude-code":
        from api.gateway import claude_code

        return claude_code.not_ready(settings)
    return None, None


def provider_for(settings: Settings) -> Provider:
    """The configured provider; `key_missing` when none is set up."""
    if settings.ai_provider == "fake" and settings.fake_model:
        return FakeProvider(settings.fake_model)
    if settings.ai_provider == "claude-code":
        # Read here: the provider is built on this module.
        from api.gateway.claude_code import ClaudeCode

        return ClaudeCode(settings)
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
        if isinstance(error, GatewayError):
            raise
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


def run_budget_reached(what: str) -> GatewayError:
    return GatewayError("server.gateway.budget_reached", f"This run reached its cap of {what}.")


MOST_CALLS = 50  # tool calls in one answer


def _storable(node: Any) -> None:
    """Refuses what the database cannot hold: a NUL, half a character, a number that is none."""
    if isinstance(node, str):
        if "\0" in node:
            raise ValueError
        node.encode("utf-8")
    elif isinstance(node, dict):
        for key, value in node.items():
            _storable(key)
            _storable(value)
    elif isinstance(node, list):
        for value in node:
            _storable(value)
    elif isinstance(node, float) and not math.isfinite(node):
        raise ValueError


def _answer(raw: Any) -> Answer:
    """The provider's answer, checked before it is saved: text from a model is data (B0.7
    R10), and one that could not be saved would be paid for again (R15)."""
    try:
        _storable(raw)
        calls = raw.get("calls") or []
        if not isinstance(raw.get("text", ""), str) or not isinstance(calls, list):
            raise TypeError
        if len(calls) > MOST_CALLS or min(raw["input_tokens"], raw["output_tokens"]) < 0:
            raise ValueError
        kept = []
        for call in calls:
            if (
                not isinstance(call["tool"], str)
                or not call["tool"]
                or not isinstance(call["arguments"], dict)
            ):
                raise TypeError
            kept.append({"tool": call["tool"][:100], "arguments": call["arguments"]})
        return Answer(
            raw.get("text", ""),
            kept,
            str(raw["model"])[:100],
            int(raw["input_tokens"]),
            int(raw["output_tokens"]),
        )
    except AttributeError, KeyError, TypeError, ValueError, OverflowError, RecursionError:
        raise GatewayError(
            "server.gateway.unreadable", "The AI model's answer could not be read."
        ) from None


async def converse(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    turn: Turn,
    save: Callable[[Conn, Answer], Awaitable[None]],
) -> Answer:
    """One model call of a run (B0.7 R4, R13, R15, R28). The most it can use is set aside
    first, under a lock on the run, so calls made side by side never pass the run's cap
    together; `budget_reached` when it does not fit. The answer is given to `save` in the
    transaction that settles its record, so an answer that was paid for is never asked for
    again. A call whose answer was never saved, because its worker died, stays counted."""
    provider = provider_for(settings)
    try:
        tokens_in, tokens_out = provider.most(turn)
    except Exception:
        raise unavailable() from None
    async with db.tx(account, project) as c:
        call = await _set_aside(
            c, account, project, job, provider.name, turn, tokens_in, tokens_out, settings
        )
    try:
        raw = await asyncio.wait_for(provider.converse(turn), settings.ai_seconds)
        answer = _answer(raw)
    except BaseException as error:
        # A model that was not reached, or a plan at its limit or signed out, used nothing. After any other
        # fault nobody knows what it used, and it may be charged for: the amount set aside stays counted.
        nothing = isinstance(error, ProviderDown) or (
            isinstance(error, GatewayError)
            and error.code in ("server.gateway.plan_limit", "server.gateway.signed_out")
        )
        used = (0, 0) if nothing else (tokens_in, tokens_out)
        await asyncio.shield(_settle(db, settings, account, project, job, call, None, used))
        if isinstance(error, GatewayError | asyncio.CancelledError):
            raise
        if not isinstance(error, Exception):
            raise
        log.warning(
            "model call failed job=%s provider=%s (%s)", job, provider.name, type(error).__name__
        )
        if isinstance(error, Declined):
            raise GatewayError(
                "server.gateway.declined", "The AI model declined this request."
            ) from None
        raise unavailable() from None
    spent = (answer.input_tokens, answer.output_tokens)
    await _settle(db, settings, account, project, job, call, answer, spent, save)
    return answer


async def _set_aside(
    c: Conn,
    account: str,
    project: str,
    job: str,
    provider: str,
    turn: Turn,
    tokens_in: int,
    tokens_out: int,
    settings: Settings,
) -> int:
    """Records the call as reserved; its number. Refused when the run's cap has no room."""
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 8))", turn.run)
    # The same step asked again: its worker died before the answer was saved.
    await c.execute(
        "UPDATE app.ai_usage SET outcome = 'lost' WHERE task_id = $1::uuid AND step = $2"
        " AND outcome = 'reserved'",
        turn.task,
        turn.step,
    )
    used = await run_usage(c, turn.run)
    cost = _cost(settings, tokens_in, tokens_out)
    if used["tokens"] + tokens_in + tokens_out > settings.run_tokens:
        raise run_budget_reached(f"{settings.run_tokens:,} tokens")
    if turn.task_tokens is not None:
        spent = await c.fetchval(
            "SELECT coalesce(sum(input_tokens + output_tokens), 0) FROM app.ai_usage"
            " WHERE task_id = $1::uuid",
            turn.task,
        )
        if spent + tokens_in + tokens_out > turn.task_tokens:
            raise GatewayError(
                "server.gateway.budget_reached",
                f"This task reached the limit of its agent, {turn.task_tokens:,} tokens.",
            )
    if (used["cost"] + cost) * Decimal(str(settings.rupees_per_dollar)) > settings.run_rupees:
        raise run_budget_reached(f"₹{settings.run_rupees:,}")
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 7))", job)
    call = await c.fetchval(
        "INSERT INTO app.ai_usage (account_id, project_id, job_id, call, provider, model,"
        " input_tokens, output_tokens, cost_usd, outcome, run_id, task_id, step)"
        " SELECT $1::uuid, $2::uuid, $3::uuid, coalesce(max(call), 0) + 1, $4, $4, $5, $6, $7,"
        " 'reserved', $8::uuid, $9::uuid, $10 FROM app.ai_usage WHERE job_id = $3::uuid"
        " RETURNING call",
        account,
        project,
        job,
        provider,
        tokens_in,
        tokens_out,
        cost,
        turn.run,
        turn.task,
        turn.step,
    )
    return int(call)


async def _settle(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    call: int,
    answer: Answer | None,
    used: tuple[int, int],
    save: Callable[[Conn, Answer], Awaitable[None]] | None = None,
) -> None:
    async with db.tx(account, project) as c:
        settled = await c.fetchval(
            "UPDATE app.ai_usage SET outcome = $3, model = coalesce($4, model),"
            " input_tokens = $5, output_tokens = $6, cost_usd = $7"
            " WHERE job_id = $1::uuid AND call = $2 AND outcome = 'reserved' RETURNING call",
            job,
            call,
            "failed" if answer is None else "ok",
            None if answer is None else answer.model,
            *used,
            _cost(settings, *used),
        )
        # Not settled: another worker took the step over and counts this call as lost.
        if settled is not None and answer is not None and save is not None:
            await save(c, answer)


async def run_usage(c: Conn, run: str) -> dict[str, Any]:
    """A run's calls, tokens, cost and which models worked, with what is set aside for calls being made."""
    row = await c.fetchrow(
        "SELECT count(*) AS calls, coalesce(sum(input_tokens + output_tokens), 0) AS tokens,"
        " coalesce(sum(cost_usd), 0) AS cost, array_agg(DISTINCT provider) AS providers"
        " FROM app.ai_usage WHERE run_id = $1::uuid",
        run,
    )
    assert row is not None
    return {
        "calls": int(row["calls"]),
        "tokens": int(row["tokens"]),
        "cost": row["cost"],
        "test_model": "fake" in (row["providers"] or []),
        "own_plan": "claude-code" in (row["providers"] or []),
    }


def _cost(settings: Settings, tokens_in: int, tokens_out: int) -> Decimal:
    million = Decimal(1_000_000)
    cost = (
        Decimal(tokens_in) * Decimal(str(settings.ai_price_in))
        + Decimal(tokens_out) * Decimal(str(settings.ai_price_out))
    ) / million
    return cost.quantize(Decimal("0.000001"))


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
        _cost(settings, tokens_in, tokens_out),
        outcome,
    )
