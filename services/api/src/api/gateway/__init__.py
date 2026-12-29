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
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass, field, replace
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from typing import TYPE_CHECKING, Any, Protocol

from api.config import Settings
from api.db import Conn, Database

if TYPE_CHECKING:
    from api.gateway.claude_api import Claude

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


def search_lost() -> GatewayError:
    """Not `unavailable`, which a job tries again: a search may have been charged for."""
    return GatewayError(
        "server.gateway.search_lost",
        "The search of the web gave no answer, and may have cost money. It is not made again by"
        " itself. Ask for the research again, or hand in the bye-law as a document.",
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
    # results: [{call, tool, ok, content}]}`; `call` is the call's place in its answer, from 1.
    system: str
    messages: list[dict[str, Any]]
    tools: list[dict[str, Any]]
    # The longest answer, in tokens. A provider never answers with more.
    reply_tokens: int
    # The most tokens of the whole task, when a person set a limit for its agent (B0.27 R9).
    task_tokens: int | None = None
    # What a person chose for its agent alone (B0.29 R9): the model and its thought.
    model: str | None = None
    thought: str | None = None
    length: int | None = None
    # The most searches of the web that the answer may use: for the one call that looks for a
    # bye-law (D-206).
    searches: int = 0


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

    # Whether it can look something up on the web without a charge of its own (B0.26 F34).
    searches: bool

    async def complete(self, messages: list[str], call: int, web: bool = False) -> Reply: ...

    def most(self, turn: Turn) -> tuple[int, int]:
        """The most tokens the turn can use, in and out."""
        ...

    def request(self, asked: Turn | list[str], web: bool = False) -> dict[str, Any]:
        """What goes out for a turn, or for the messages of a job, whole and without the key.
        `web`: the answer to a job may use a web search."""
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
    `{"$asked": key, "else": value}` from what the task asks for. A script with `search`, one
    reply, can also be asked for a web search. `fail`, `refuse`,
    `nonsense` and `hang` in a reply make that call go wrong in that way."""

    name = "fake"

    def __init__(self, path: str) -> None:
        self._script = json.loads(Path(path).read_text(encoding="utf-8"))
        self.searches = "search" in self._script

    def request(self, asked: Turn | list[str], web: bool = False) -> dict[str, Any]:
        if isinstance(asked, list):
            return {"messages": asked}
        return {"system": asked.system, "messages": asked.messages, "tools": asked.tools}

    async def complete(self, messages: list[str], call: int, web: bool = False) -> Reply:
        _fake_prompts.extend(messages)
        if self._script.get("fail"):
            raise ProviderDown("the fake model is set to fail")
        replies = self._script["replies"]
        # The search is the first call of a job that has one.
        call -= self.searches and not web
        r = self._script["search"] if web else replies[min(call, len(replies)) - 1]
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


async def _paid(
    c: Conn, settings: Settings, account: str, turn: Turn | None = None
) -> tuple[Settings, list[Claude]]:
    """The settings that hold for this account, and the models its key pays for, in the order
    they are asked; none when no key pays. A person's plan and key never stand in for each
    other (B0.29)."""
    from api.gateway import keys, privacy, spending
    from api.gateway.claude_api import Claude

    await privacy.refuse_off(c)
    chosen = await spending.choices(c)
    model, thought, length = chosen.model, chosen.thought, chosen.reply_tokens
    if turn is not None:
        model, thought = turn.model or model, turn.thought or thought
        length = turn.length or length
    if not chosen.by_key:
        # The person's plan has the same models under the same names.
        own = replace(
            settings,
            claude_model=model or settings.claude_model,
            claude_thought=thought or "",
            claude_reply=length or 0,
        )
        return own, []
    key = await keys.read(c, settings, account, keys.ANTHROPIC)
    settings = spending.limits(settings, chosen)
    first = model or spending.MODEL
    how = thought or spending.THOUGHT
    names = dict.fromkeys(n for n in (first, chosen.spare) if n is not None)
    return settings, [Claude(settings, key, n, how) for n in names]


async def answer_seconds(c: Conn, settings: Settings) -> float:
    """The longest time of one call for this account."""
    from api.gateway import spending

    return spending.limits(settings, await spending.choices(c)).ai_seconds


async def reply_tokens(c: Conn, own: int | None, usual: int) -> int:
    """The longest answer of an agent: its own, the team's, or the usual one."""
    from api.gateway import spending

    chosen = await spending.choices(c)
    return own or chosen.reply_tokens or (spending.REPLY_TOKENS if chosen.by_key else usual)


async def _not_stopped(c: Conn, began: datetime | None) -> None:
    from api.gateway import spending

    at = (await spending.choices(c)).stopped_at
    if began is not None and at is not None and began <= at:
        raise spending.stopped()


async def state(c: Conn, settings: Settings) -> tuple[str, str | None, float | None]:
    """For the account: which kind of model answers (as `model_kind`), and why it cannot now and
    until when (as `not_ready`). It asks no provider."""
    from api.gateway import keys, spending

    chosen = await spending.choices(c)
    if not chosen.by_key:
        return model_kind(settings), *not_ready(settings)
    test = await c.fetchrow(
        "SELECT test, trouble, trouble_at FROM app.ai_keys WHERE provider = $1", keys.ANTHROPIC
    )
    reason = until = None
    if test is None:
        reason = keys.no_key().code
    elif not settings.seal_key:
        reason = keys.no_seal().code
    elif test["test"] == "refused":
        reason = "server.gateway.key_refused"
    elif chosen.confirmed_at is None or chosen.month_rupees is None:
        reason = spending.caps_missing().code
    else:
        spent = await spending.sums(c, spending.today(settings), None, None)
        if spent["month"] >= chosen.month_rupees:
            reason = "server.gateway.month_reached"
            until = spending.next_month(settings).timestamp()
        elif test["trouble"] == "provider_down":
            ends = test["trouble_at"] + keys.DOWN
            if ends > datetime.now(UTC):
                reason, until = "server.gateway.provider_down", ends.timestamp()
        elif test["trouble"] is not None:
            reason = f"server.gateway.{test['trouble']}"
    return "real", reason, until


async def state_here(
    c: Conn, settings: Settings, project: str
) -> tuple[str | None, datetime | None]:
    """Why no AI may answer in this project alone, and until when (B0.29 R19)."""
    from api.gateway import privacy, spending

    if (await privacy.choice(c)).off:
        return privacy.switched_off().code, None
    found = await spending.cap_here(c, settings, await spending.choices(c), project)
    return found or (None, None)


@asynccontextmanager
async def _learning(db: Database, account: str) -> AsyncIterator[None]:
    """Remembers what the end of a paid call says of the key, for the chat (B0.29 R19)."""
    from api.gateway import keys

    async with db.tx(account, None) as c:
        paying = await keys.used(c)
    if paying is None:
        yield
        return
    try:
        yield
    except GatewayError as error:
        await keys.learned(db, account, paying, error.code)
        raise
    await keys.learned(db, account, paying, None)


async def set_up(c: Conn, settings: Settings, account: str) -> None:
    """Refuses what could not begin: no model, no key, or no caps for one."""
    from api.gateway import spending

    _, paid = await _paid(c, settings, account)
    if not paid:
        provider_for(settings)
    elif (await spending.choices(c)).confirmed_at is None:
        raise spending.caps_missing()


async def can_search(db: Database, settings: Settings, account: str) -> bool:
    """Whether the model that answers this account can look something up on the web. A key pays
    for each search beside the tokens: only where the owner said yes (D-206)."""
    async with db.tx(account, None) as c:
        settings, paid = await _paid(c, settings, account)
    return settings.key_search if paid else provider_for(settings).searches


async def call(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    messages: list[str],
    budget: int,
    web: bool = False,
) -> Reply:
    """`_call_now`, and what its end says of the key is remembered."""
    async with _learning(db, account):
        return await _call_now(db, settings, account, project, job, messages, budget, web)


async def _call_now(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    messages: list[str],
    budget: int,
    web: bool,
) -> Reply:
    """One model call for `job` of `project`. Refused with `budget_reached` when the job's
    recorded tokens have reached `budget`; `unavailable` when the model cannot be reached.
    Every call made is recorded, the failed ones with no tokens, each in a transaction of its
    own, so the record stays whatever becomes of the job."""
    from api.gateway import privacy

    async with db.tx(account, project) as c:
        settings, paid = await _paid(c, settings, account)
        used, made = await _used(c, job)
        began = await c.fetchval("SELECT created_at FROM app.jobs WHERE job_id = $1::uuid", job)
        await _not_stopped(c, began)
    if paid:
        if used >= budget:
            raise budget_reached(budget)
        if web and not settings.key_search:  # the key was chosen between `can_search` and now
            raise unavailable()
        return await _call_paid(db, settings, account, project, job, messages, paid, began, web)
    provider = provider_for(settings)
    # Checked before the call: a call that starts under the budget may end over it, by at most
    # its own tokens (and one more call per runner, if two run one job after a lost lease).
    if used >= budget:
        raise budget_reached(budget)
    async with db.tx(account, project) as c:
        body = provider.request(messages, web)
        await privacy.going_out(
            c, account, project, privacy.Asking(job, "research"), provider, body
        )
    try:
        reply = await provider.complete(messages, made + 1, web)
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


async def _call_paid(
    db: Database,
    settings: Settings,
    account: str,
    project: str,
    job: str,
    messages: list[str],
    paid: list[Claude],
    began: datetime | None,
    web: bool,
) -> Reply:
    """One call of a job that a person's key pays for: under the same caps as an agent's."""
    from api.gateway import privacy, spending

    async with db.tx(account, project) as c:
        length = (await spending.choices(c)).reply_tokens or spending.REPLY_TOKENS
    said: list[dict[str, Any]] = [{"role": "user", "text": m} for m in messages]
    turn = Turn(job, job, "research", 0, 0, "", said, [], length, searches=SEARCHES * web)
    for provider in paid:
        async with db.tx(account, project) as c:
            asking = privacy.Asking(job, "research")
            await privacy.going_out(c, account, project, asking, provider, provider.request(turn))
        try:
            tokens = await provider.most(turn)
        except ProviderDown:
            continue
        async with db.tx(account, project) as c:
            await privacy.refuse_off(c)
            line = await spending.set_aside(
                c, settings, account, project, job, "research", provider, tokens, began
            )

        kept = _Call(settings, account, project, job, 0, line, provider)
        try:
            answer = _answer(await asyncio.wait_for(provider.converse(turn), settings.ai_seconds))
        except BaseException as error:
            used, outcome, why = _after(error, tokens)
            await asyncio.shield(_settle_job(db, kept, None, used, outcome))
            if isinstance(why, ProviderDown):
                continue
            said_why = _said(why, job, provider.name)
            if web and isinstance(said_why, GatewayError) and said_why.code == unavailable().code:
                raise search_lost() from None
            raise said_why from None
        used = (answer.input_tokens, answer.output_tokens)
        await _settle_job(db, kept, answer, used, "ok")
        return Reply(answer.text, answer.model, *used)
    raise unavailable()


async def _settle_job(
    db: Database, call: _Call, answer: Answer | None, used: tuple[int, int], outcome: str
) -> None:
    from api.gateway import spending

    provider = call.provider
    async with db.tx(call.account, call.project) as c:
        assert call.line is not None
        await spending.settle(c, call.settings, call.line, provider, used, outcome)
        await _record(
            c,
            call.account,
            call.project,
            call.job,
            provider.name,
            provider.model if answer is None else answer.model,
            *used,
            "failed" if answer is None else "ok",
            call.settings,
            provider,
        )


def _after(error: BaseException, aside: tuple[int, int]) -> tuple[tuple[int, int], str, Any]:
    """What a call used that gave no answer to use, how its line ends, and the fault itself.
    A model that was not reached or refused the call used nothing, nor did a plan at its limit
    or signed out. After any other fault nobody knows, and it may be charged for: the amount
    set aside stays counted."""
    from api.gateway.claude_api import Used

    if isinstance(error, Used):
        return error.tokens, "failed", error.why
    nothing = isinstance(error, ProviderDown) or (
        isinstance(error, GatewayError)
        and error.code
        in (
            "server.gateway.plan_limit",
            "server.gateway.signed_out",
            "server.gateway.key_refused",
            "server.gateway.no_credit",
            "server.gateway.provider_limit",
            "server.gateway.model_refused",
        )
    )
    return ((0, 0), "failed", error) if nothing else (aside, "counted", error)


def _said(why: BaseException, job: str, provider: str) -> BaseException:
    """The fault as a person may read it."""
    if isinstance(why, GatewayError) or not isinstance(why, Exception):
        return why
    log.warning("model call failed job=%s provider=%s (%s)", job, provider, type(why).__name__)
    if isinstance(why, Declined):
        return GatewayError("server.gateway.declined", "The AI model declined this request.")
    return unavailable()


def run_budget_reached(what: str) -> GatewayError:
    return GatewayError("server.gateway.budget_reached", f"This run reached its cap of {what}.")


SEARCHES = 5  # of the web, in the one answer that may search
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
    """`_converse`, and what its end says of the key is remembered."""
    async with _learning(db, account):
        return await _converse(db, settings, account, project, job, turn, save)


async def _converse(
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
    from api.gateway import privacy

    asking = privacy.Asking(job, turn.agent, turn.run, turn.number, turn.step)
    async with db.tx(account, project) as c:
        settings, paid = await _paid(c, settings, account, turn)
        began = await c.fetchval(
            "SELECT created_at FROM app.agent_runs WHERE run_id = $1::uuid", turn.run
        )
        await _not_stopped(c, began)
    providers: list[Any] = [*paid] or [provider_for(settings)]
    for provider in providers:
        if paid:
            # The provider counts the request before it answers it: it goes out here already.
            async with db.tx(account, project) as c:
                body = provider.request(turn)
                await privacy.going_out(c, account, project, asking, provider, body)
        try:
            found = provider.most(turn)
            most: tuple[int, int] = (await found) if paid else found
        except GatewayError:
            raise
        except Exception:
            # Nothing was asked yet; the next model, when there is one.
            continue
        async with db.tx(account, project) as c:
            await privacy.refuse_off(c)
            call, line = await _set_aside(
                c, account, project, job, provider, turn, most, settings, began if paid else None
            )
            if not paid:
                body = provider.request(turn)
                await privacy.going_out(c, account, project, asking, provider, body)
        kept = _Call(settings, account, project, job, call, line, provider)
        try:
            raw = await asyncio.wait_for(provider.converse(turn), settings.ai_seconds)
            answer = _answer(raw)
        except BaseException as error:
            used, outcome, why = _after(error, most)
            await asyncio.shield(_settle(db, kept, None, used, outcome))
            if isinstance(why, ProviderDown) and provider is not providers[-1]:
                continue
            raise _said(why, job, provider.name) from None
        spent = (answer.input_tokens, answer.output_tokens)
        await _settle(db, kept, answer, spent, "ok", save)
        return answer
    raise unavailable()


@dataclass(frozen=True)
class _Call:
    """A call that is being made: where it is recorded, and its line when a key pays."""

    settings: Settings
    account: str
    project: str
    job: str
    number: int
    line: str | None
    provider: Any

    def cost(self, used: tuple[int, int]) -> Decimal:
        return _cost(self.settings, *used, self.provider if self.line else None)


async def _set_aside(
    c: Conn,
    account: str,
    project: str,
    job: str,
    provider: Any,
    turn: Turn,
    tokens: tuple[int, int],
    settings: Settings,
    began: datetime | None,
) -> tuple[int, str | None]:
    """Records the call as reserved: its number, and its line of spending when a key pays.
    Refused when a cap has no room."""
    from api.gateway import spending

    tokens_in, tokens_out = tokens
    paid = provider.name == "anthropic"
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 8))", turn.run)
    # The same step asked again: its worker died before the answer was saved.
    await c.execute(
        "UPDATE app.ai_usage SET outcome = 'lost' WHERE task_id = $1::uuid AND step = $2"
        " AND outcome = 'reserved'",
        turn.task,
        turn.step,
    )
    line = None
    if paid:
        line = await spending.set_aside(
            c, settings, account, project, turn.run, turn.agent, provider, tokens, began
        )
    used = await run_usage(c, turn.run)
    cost = _cost(settings, tokens_in, tokens_out, provider if paid else None)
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
    if (
        not paid
        and (used["cost"] + cost) * Decimal(str(settings.rupees_per_dollar)) > settings.run_rupees
    ):
        raise run_budget_reached(f"₹{settings.run_rupees:,}")
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 7))", job)
    call = await c.fetchval(
        "INSERT INTO app.ai_usage (account_id, project_id, job_id, call, provider, model,"
        " input_tokens, output_tokens, cost_usd, outcome, run_id, task_id, step)"
        " SELECT $1::uuid, $2::uuid, $3::uuid, coalesce(max(call), 0) + 1, $4, $11, $5, $6, $7,"
        " 'reserved', $8::uuid, $9::uuid, $10 FROM app.ai_usage WHERE job_id = $3::uuid"
        " RETURNING call",
        account,
        project,
        job,
        provider.name,
        tokens_in,
        tokens_out,
        cost,
        turn.run,
        turn.task,
        turn.step,
        provider.model if paid else provider.name,
    )
    return int(call), line


async def _settle(
    db: Database,
    call: _Call,
    answer: Answer | None,
    used: tuple[int, int],
    outcome: str,
    save: Callable[[Conn, Answer], Awaitable[None]] | None = None,
) -> None:
    from api.gateway import spending

    async with db.tx(call.account, call.project) as c:
        if call.line is not None:
            await spending.settle(c, call.settings, call.line, call.provider, used, outcome)
        settled = await c.fetchval(
            "UPDATE app.ai_usage SET outcome = $3, model = coalesce($4, model),"
            " input_tokens = $5, output_tokens = $6, cost_usd = $7"
            " WHERE job_id = $1::uuid AND call = $2 AND outcome = 'reserved' RETURNING call",
            call.job,
            call.number,
            "failed" if answer is None else "ok",
            None if answer is None else answer.model,
            *used,
            call.cost(used),
        )
        # Not settled: another worker took the step over and counts this call as lost.
        if settled is not None and answer is not None and save is not None:
            await save(c, answer)


async def run_usage(c: Conn, run: str) -> dict[str, Any]:
    """A run's calls, tokens, cost and which models worked, with what is set aside for calls being made."""
    row = await c.fetchrow(
        "SELECT count(*) AS calls, coalesce(sum(input_tokens + output_tokens), 0) AS tokens,"
        " coalesce(sum(cost_usd), 0) AS cost, array_agg(DISTINCT provider) AS providers,"
        " array_agg(DISTINCT model) FILTER (WHERE outcome = 'ok') AS models"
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
        "by_key": "anthropic" in (row["providers"] or []),
        "models": sorted(row["models"] or []),
    }


def _cost(settings: Settings, tokens_in: int, tokens_out: int, paid: Any = None) -> Decimal:
    """In dollars: by the price of the model that a key pays for, else by the server's."""
    if paid is not None:
        from api.gateway import prices

        searches = paid.searches if tokens_in or tokens_out else 0
        found = prices.dollars(paid.model, tokens_in, tokens_out, paid.times, searches)
        return found.quantize(Decimal("0.000001"))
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
    paid: Any = None,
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
        _cost(settings, tokens_in, tokens_out, paid),
        outcome,
    )
