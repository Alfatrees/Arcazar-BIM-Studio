"""Claude by the person's own key (B0.29 R9): the only file that uses Anthropic's library.

The library repeats nothing by itself, writes nothing to the log, and goes to the one address of
the settings: each call stands in our record once. Anthropic may let another model answer what the
first declined, when asked to; it is not asked, since the model a person chose is the one used.

The thinking of earlier turns is not sent back: only the words and the calls of an answer are kept
(B0.7 R10), and the provider allows it."""

import logging
import os
import re
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from decimal import Decimal
from typing import Any

import anthropic

from api.config import Settings
from api.gateway import Declined, GatewayError, ProviderDown, Turn, prices

# Its debug lines hold whole requests, and the plan's figures are nobody's but the person's.
for _name in ("anthropic", "httpx2", "httpcore2"):
    logging.getLogger(_name).setLevel(logging.WARNING)

LIST_SECONDS = 15.0
# What one search may add to the tokens read, over the whole answer: the provider names no most, so
# this is an allowance. What was really read is counted when the answer is there.
SEARCH_READS = 30_000
# How an answer ends that is whole. A stream that broke off has no such word.
WHOLE = ("end_turn", "tool_use", "stop_sequence")


def key_refused() -> GatewayError:
    return GatewayError(
        "server.gateway.key_refused",
        "Anthropic does not accept this key. Check it, or make a new one there.",
    )


def no_credit() -> GatewayError:
    return GatewayError(
        "server.gateway.no_credit",
        "The account of your key has no credit left at Anthropic. Add credit there, then try"
        " again.",
    )


def down() -> GatewayError:
    return GatewayError(
        "server.gateway.provider_down",
        "Anthropic does not answer at the moment. Try again in a few minutes.",
    )


@asynccontextmanager
async def _client(
    settings: Settings, key: str, seconds: float
) -> AsyncIterator[anthropic.AsyncAnthropic]:
    # The library adds the headers this variable names, and one could stand in place of the key.
    os.environ.pop("ANTHROPIC_CUSTOM_HEADERS", None)
    async with anthropic.AsyncAnthropic(
        api_key=key,
        base_url=settings.provider_url,
        timeout=seconds,
        max_retries=0,
        open_telemetry=False,
    ) as client:
        yield client


def model_refused() -> GatewayError:
    return GatewayError(
        "server.gateway.model_refused",
        "Anthropic did not take the request. Perhaps a limit on spending that you set there is"
        " reached: look in your account. If not, choose another model in the settings.",
    )


def provider_limit() -> GatewayError:
    return GatewayError(
        "server.gateway.provider_limit",
        "Your account at Anthropic has reached its limit on spending there. Raise it there, or wait"
        " until it begins anew.",
    )


class AnswerCut(GatewayError):
    """The answer was longer than allowed."""

    def __init__(self) -> None:
        super().__init__(
            "server.gateway.answer_cut",
            "The AI model's answer was longer than allowed. Allow a longer answer in the settings.",
        )


@contextmanager
def _faults() -> Iterator[None]:
    """The library's errors as ours, by their kind alone: their words can quote content. What is
    raised here used nothing. A time that ran out, there or here, and a fault in the provider's
    work go on as they are: they may be charged for."""
    try:
        yield
    except anthropic.APIConnectionError as error:
        if type(error.__cause__).__name__ in ("ConnectError", "ConnectTimeout"):
            raise ProviderDown("the provider was not reached") from None
        raise
    except anthropic.AuthenticationError, anthropic.PermissionDeniedError:
        raise key_refused() from None
    except anthropic.PaymentRequiredError:
        raise no_credit() from None
    except anthropic.RateLimitError as error:
        if (error.error_code or "").endswith("_spend_limit_reached"):
            raise provider_limit() from None
        raise ProviderDown("the provider is busy") from None
    except anthropic.ServiceUnavailableError, anthropic.OverloadedError:
        raise ProviderDown("the provider is busy") from None
    except (
        anthropic.BadRequestError,
        anthropic.NotFoundError,
        anthropic.ContentTooLargeError,
        anthropic.UnprocessableEntityError,
    ):
        raise model_refused() from None


async def models(settings: Settings, key: str) -> list[str]:
    """The models this key may use. It costs nothing, so it is also the test of a key."""
    async with _client(settings, key, LIST_SECONDS) as client:
        try:
            with _faults():
                return [m.id async for m in client.models.list(limit=100)]
        except anthropic.APIConnectionError, anthropic.InternalServerError:
            raise ProviderDown("the provider was not reached") from None


class Used(Exception):
    """An answer that cannot be used, and what it used all the same."""

    def __init__(self, why: Exception, tokens: tuple[int, int]) -> None:
        super().__init__(str(why))
        self.why, self.tokens = why, tokens


class Claude:
    """One model, with a person's key, for one call."""

    name = "anthropic"

    def __init__(self, settings: Settings, key: str, model: str, thought: str) -> None:
        self._settings, self._key = settings, key
        self.model, self._thought = model, thought
        # How many times the price holds. Where a call is worked is known from its answer alone:
        # until then, and unless it says that it was anywhere in the world, the dearer way counts.
        self.times = prices.US
        # The searches of the web in this call: the most there can be, until its answer tells.
        self.searches = 0

    async def most(self, turn: Turn) -> tuple[int, int]:
        """The most tokens the turn can use. The provider counts the question, for nothing; its
        count is an estimate, so a tenth and a little more is added."""
        self.searches = turn.searches
        body = self._body(turn)
        del body["max_tokens"]
        async with _client(self._settings, self._key, LIST_SECONDS) as client:
            try:
                with _faults():
                    found = await client.messages.count_tokens(**body)
            except anthropic.APIConnectionError, anthropic.InternalServerError:
                raise ProviderDown("the provider was not reached") from None
        reads = found.input_tokens * 11 // 10 + 500 + turn.searches * SEARCH_READS
        return reads, turn.reply_tokens

    def request(self, asked: Turn | list[str]) -> dict[str, Any]:
        assert isinstance(asked, Turn)
        # The library asks for the answer as a stream.
        return {**self._body(asked), "stream": True}

    def _body(self, turn: Turn) -> dict[str, Any]:
        return {
            "model": self.model,
            "max_tokens": turn.reply_tokens,
            "messages": _messages(turn.messages),
            "output_config": {"effort": self._thought},
            **({"system": turn.system} if turn.system else {}),
            **({"tools": [_tool(t) for t in turn.tools]} if turn.tools else {}),
            **({"tools": [_search(turn.searches)]} if turn.searches else {}),
        }

    async def converse(self, turn: Turn) -> dict[str, Any]:
        # The gateway ends a call that takes too long; ours is only a little longer.
        async with _client(self._settings, self._key, self._settings.ai_seconds + 5) as client:
            began = False
            try:
                with _faults():
                    async with client.messages.stream(**self._body(turn)) as stream:
                        began = True
                        message = await stream.get_final_message()
            except (GatewayError, ProviderDown) as error:
                if began:
                    # It broke off in the answer, which may be charged for.
                    raise RuntimeError("the answer broke off") from None
                raise error from None
        if message.stop_reason is None:
            # The stream ended early: half an answer is none, and it has no sum of what it used.
            raise RuntimeError("the answer broke off")
        used = (_read(message.usage), message.usage.output_tokens)
        if message.usage.inference_geo == "global":
            self.times = Decimal(1)
        told = message.usage.server_tool_use
        self.searches = 0 if told is None else told.web_search_requests
        if message.stop_reason == "refusal":
            raise Used(Declined(), used)
        if message.stop_reason in ("max_tokens", "model_context_window_exceeded"):
            raise Used(AnswerCut(), used)
        if message.stop_reason not in WHOLE:
            raise Used(RuntimeError("the answer has no end that is known"), used)
        names = {_known(t["name"]): t["name"] for t in turn.tools}
        words: list[str] = []
        calls = []
        for block in message.content:
            if block.type == "text":
                words.append(block.text)
            elif block.type == "web_search_tool_result":
                # What was said before the last search is not the answer.
                words.clear()
            elif block.type == "tool_use":
                # A name it was not given stays as it is; the agent door refuses it.
                name = names.get(block.name, block.name)
                calls.append({"tool": name, "arguments": block.input})
        return {
            # An answer after a search is cut where it names a source, in the middle of a line.
            "text": ("" if turn.searches else "\n").join(words),
            "calls": calls,
            "model": message.model,
            "input_tokens": used[0],
            "output_tokens": used[1],
        }


def _read(usage: anthropic.types.Usage) -> int:
    """The tokens read, with those that went by the provider's own store: we ask for none, but
    any it reports are paid for. One written there costs a quarter more; one read from there less,
    and is counted whole."""
    written = usage.cache_creation_input_tokens or 0
    return usage.input_tokens + (usage.cache_read_input_tokens or 0) + -(-written * 5 // 4)


def _known(tool: str) -> str:
    """A tool's name in the signs the provider knows."""
    return re.sub(r"[^A-Za-z0-9_-]", "-", tool)[:128]


def _search(most: int) -> dict[str, Any]:
    """The provider's own search, and nothing else: no code of the model's sifts what it finds."""
    return {
        "type": "web_search_20260318",
        "name": "web_search",
        "max_uses": most,
        "allowed_callers": ["direct"],
    }


def _tool(tool: dict[str, Any]) -> dict[str, Any]:
    return {
        "name": _known(tool["name"]),
        "description": tool["description"],
        "input_schema": {"type": "object", **tool["parameters"]},
    }


def _messages(said: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The conversation as the provider has it: each call of a tool has a name of its own, and
    its result, in the message that follows, bears it."""
    out: list[dict[str, Any]] = []
    open_calls: list[tuple[int, str]] = []

    def results(found: list[dict[str, Any]]) -> list[dict[str, Any]]:
        by_call, blocks = {r["call"]: r for r in found}, []
        for number, identity in open_calls:
            r = by_call.get(number)
            blocks.append(
                {
                    "type": "tool_result",
                    "tool_use_id": identity,
                    "content": r["content"] if r else "This was not carried out.",
                    **({} if r is not None and r["ok"] else {"is_error": True}),
                }
            )
        open_calls.clear()
        return blocks

    for n, m in enumerate(said):
        if m["role"] == "agent":
            blocks: list[dict[str, Any]] = []
            if m["text"].strip():
                blocks.append({"type": "text", "text": m["text"].rstrip()})
            for i, call in enumerate(m["calls"], 1):
                open_calls.append((i, f"call_{n}_{i}"))
                blocks.append(
                    {
                        "type": "tool_use",
                        "id": f"call_{n}_{i}",
                        "name": _known(call["tool"]),
                        "input": call["arguments"],
                    }
                )
            out.append(
                {"role": "assistant", "content": blocks or [{"type": "text", "text": "(nothing)"}]}
            )
            continue
        blocks = results(m.get("results", [])) if open_calls else []
        if m["role"] == "user":
            blocks.append({"type": "text", "text": m["text"]})
        if blocks:
            out.append({"role": "user", "content": blocks})
    return out
