"""The owner's own Claude plan (B0.25, D-191 item 3): each turn of an agent is one call of the
Claude Code installed and signed in on this computer. The sign-in is never read or moved: the
program is started as the person would start it.

The program gets no tool, no tool server and no personal setting; all it can do is answer in the
shape `{text, calls}`. One call alone may search the web: the one that looks for a place's bye-law
(B0.26 F34). It opens no page; the links it names are opened and checked by `research.sources`. What it asks for is carried out, or refused, by the agent door as ever. A
call that would be paid for beyond the plan stops all further calls until the server starts again.
"""

import asyncio
import json
import os
import subprocess
import tempfile
import threading
import time
from collections.abc import Iterator, Sequence
from datetime import datetime
from typing import Any

from api import gateway
from api.config import Settings

NAME = "claude-code"
# What the program needs to run and to find its own sign-in. Nothing else is handed on: no key,
# no other billing route, no setting of ours.
KEPT = (
    *("PATH", "PATHEXT", "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "TEMP", "TMP", "TMPDIR"),
    *("USERPROFILE", "HOMEDRIVE", "HOMEPATH", "HOME", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA"),
    *("USERNAME", "USER", "LANG", "LC_ALL", "CLAUDE_CONFIG_DIR"),
)
SEARCH = "WebSearch"  # the program's own tool, for the call that looks for a bye-law
OVERHEAD = 3_000  # tokens the program adds to a turn, on the high side
MOST_OUT = 16_000  # tokens of one answer with the thinking before it
# Our own limits for the program.
SET = {
    "CLAUDE_CODE_MAX_OUTPUT_TOKENS": str(MOST_OUT),  # or as the person chose
    "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1",
    "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
}
SHAPE = """
Answer with `text` and `calls`. `text` is what you say, often nothing. `calls` is the list of tools
to use now, in order: each has `tool`, a name from the list below, and `arguments`, which follow
that tool's `parameters` exactly. The results come with the next message. Use only these tools:
""".strip()

# These hold for the whole server, whichever call finds out. `_paid`: a call was not plainly
# paid by the plan; only a new start clears it. `_limited`: when the plan's limit ends.
_paid = threading.Event()
_limited = 0.0
# The last call found that the program is not signed in; the next answer clears it.
_signed_out = threading.Event()
_running: set[subprocess.Popen[str]] = set()


class Unfinished(Exception):
    """The program ended after it began and before it answered: nobody knows what it used.
    `by_plan`: it had said plainly that the plan pays."""

    def __init__(self, by_plan: bool) -> None:
        super().__init__("Claude Code ended before it answered")
        self.by_plan = by_plan


def _stop_paying() -> gateway.GatewayError:
    """No call starts after this one, and those at work are ended."""
    _paid.set()
    for p in list(_running):
        p.kill()
    return paid_usage()


def paid_usage() -> gateway.GatewayError:
    return gateway.GatewayError(
        "server.gateway.paid_usage",
        "The run was stopped: Claude did not say plainly that your plan pays, so more could be"
        " charged. Nothing more is asked until the application is started again.",
    )


def plan_limit(resets: float | None) -> gateway.GatewayError:
    at = ""
    if resets is not None:
        at = f" It resets on {datetime.fromtimestamp(resets).strftime('%d %B at %H:%M')}."
    return gateway.GatewayError(
        "server.gateway.plan_limit",
        f"Your Claude plan has reached its limit.{at} What was done is kept: start the run again"
        " then.",
    )


def signed_out() -> gateway.GatewayError:
    return gateway.GatewayError(
        "server.gateway.signed_out",
        "Claude Code is not signed in on this computer. Sign in there, then ask again.",
    )


def not_ready(settings: Settings) -> tuple[str | None, float | None]:
    """See `gateway.not_ready`. Being signed out is known only after a call failed for it."""
    if _paid.is_set():
        return "server.gateway.paid_usage", None
    if time.time() < _limited:
        return "server.gateway.plan_limit", _limited
    if _found(settings.claude_program[0]) is None:
        return "server.gateway.program_missing", None
    if _signed_out.is_set():
        return "server.gateway.signed_out", None
    return None, None


def _hold(resets: Any) -> gateway.GatewayError:
    """No call starts before the plan's limit ends: the later one, when two are reported; a
    quarter of an hour, when no time is."""
    global _limited
    known = isinstance(resets, int | float)
    _limited = max(_limited, float(resets) if known else time.time() + 900)
    return plan_limit(_limited if known else None)


def _found(name: str) -> str | None:
    """The program in the folders of PATH alone. The usual search looks in the current folder
    first on Windows, where a stray file of this name could stand."""
    if os.path.isabs(name):
        return name if os.path.isfile(name) else None
    # A script would pass its arguments through the command shell: only a program will do.
    file = f"{name}.exe" if os.name == "nt" else name
    for folder in os.environ.get("PATH", "").split(os.pathsep):
        at = os.path.join(folder, file)
        if os.path.isabs(folder) and os.path.isfile(at):
            return at
    return None


def _environment(most_out: int) -> dict[str, str]:
    kept = {k: v for k, v in os.environ.items() if k.upper() in KEPT}
    return kept | SET | {"CLAUDE_CODE_MAX_OUTPUT_TOKENS": str(most_out)}


def _schema(tools: list[str]) -> dict[str, Any]:
    call = {
        "type": "object",
        "properties": {"tool": {"enum": tools}, "arguments": {"type": "object"}},
        "required": ["tool", "arguments"],
        "additionalProperties": False,
    }
    return {
        "type": "object",
        "properties": {"text": {"type": "string"}, "calls": {"type": "array", "items": call}},
        "required": ["text", "calls"],
        "additionalProperties": False,
    }


def _written(messages: list[dict[str, Any]]) -> str:
    """The conversation as one text: each part a line of JSON, so that nothing inside a part can
    pass for the next one."""
    return "The conversation so far, oldest first, one JSON object a line:\n" + "\n".join(
        json.dumps(m, ensure_ascii=False) for m in messages
    )


class ClaudeCode:
    name = NAME
    searches = True

    def __init__(self, settings: Settings) -> None:
        self._program = settings.claude_program
        self.model = settings.claude_model
        self._thought = settings.claude_thought
        self._most_out = settings.claude_reply or MOST_OUT
        self._seconds = settings.ai_seconds

    def request(self, asked: gateway.Turn | list[str], web: bool = False) -> dict[str, Any]:
        if isinstance(asked, list):
            shape = {
                "type": "object",
                "properties": {"text": {"type": "string"}},
                "required": ["text"],
            }
            method = "Do what the message asks. Put your whole answer in `text`."
            whole = self._whole(method, "\n\n".join(asked), shape)
            return {**whole, "tools": [SEARCH]} if web else whole
        tools = json.dumps(asked.tools, ensure_ascii=False)
        return self._whole(
            f"{asked.system}\n\n{SHAPE}\n{tools}",
            _written(asked.messages),
            _schema([t["name"] for t in asked.tools]),
        )

    def _whole(self, system: str, said: str, shape: dict[str, Any]) -> dict[str, Any]:
        return {"system": system, "said": said, "shape": shape, "thought": self._thought}

    def goes(self) -> bool:
        """Whether a call would leave this computer, as far as is known: not one that is refused
        here before the program is started."""
        known = _paid.is_set() or time.time() < _limited
        return not known and _found(self._program[0]) is not None

    async def complete(self, messages: list[str], call: int, web: bool = False) -> gateway.Reply:
        found = await self._ask(self.request(messages, web))
        return gateway.Reply(
            str(found["text"]), found["model"], found["input_tokens"], found["output_tokens"]
        )

    def most(self, turn: gateway.Turn) -> tuple[int, int]:
        said = json.dumps([turn.system, turn.messages, turn.tools], ensure_ascii=False)
        return len(said.encode()) // 3 + OVERHEAD, self._most_out

    async def converse(self, turn: gateway.Turn) -> Any:
        return await self._ask(self.request(turn))

    async def _ask(self, asked: dict[str, Any]) -> dict[str, Any]:
        if _paid.is_set():
            raise paid_usage()
        if time.time() < _limited:
            raise plan_limit(_limited)
        started: list[subprocess.Popen[str]] = []
        given_up = threading.Event()
        try:
            parts = (asked["system"], asked["said"], asked["shape"], started, given_up)
            return await asyncio.to_thread(self._run, *parts, asked.get("tools", []))
        except asyncio.CancelledError:
            # The time ran out, or the run was stopped: no process is left behind.
            given_up.set()
            for p in started:
                p.kill()
            raise

    def _run(
        self,
        system: str,
        said: str,
        shape: dict[str, Any],
        started: list[subprocess.Popen[str]],
        given_up: threading.Event,
        tools: Sequence[str] = (),
    ) -> dict[str, Any]:
        program = _found(self._program[0])
        if program is None:
            raise gateway.ProviderDown("Claude Code is not installed here")
        # An empty folder: the program reads the instructions of the folder it stands in.
        with tempfile.TemporaryDirectory(prefix="arcazar-ai-", ignore_cleanup_errors=True) as at:
            method = os.path.join(at, "method.md")
            with open(method, "w", encoding="utf-8") as f:
                f.write(system)
            process = subprocess.Popen(
                [
                    program,
                    *self._program[1:],
                    "--print",
                    *("--tools", ",".join(tools)),
                    *(("--allowedTools", ",".join(tools)) if tools else ()),
                    "--strict-mcp-config",
                    *("--setting-sources", ""),
                    "--safe-mode",
                    "--disable-slash-commands",
                    "--no-session-persistence",
                    *("--permission-mode", "dontAsk"),
                    *("--model", self.model),
                    *(("--effort", self._thought) if self._thought else ()),
                    *("--system-prompt-file", method),
                    *("--json-schema", json.dumps(shape)),
                    *("--output-format", "stream-json", "--verbose"),
                ],
                cwd=at,
                env=_environment(self._most_out),
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
            )
            started.append(process)
            _running.add(process)
            if _paid.is_set():
                process.kill()
            # Also stops one that was started just after the wait for it was given up.
            late = threading.Event()

            def too_late() -> None:
                late.set()
                process.kill()

            clock = threading.Timer(self._seconds, too_late)
            clock.start()
            try:
                assert process.stdin is not None and process.stdout is not None
                try:
                    process.stdin.write(said)
                    process.stdin.close()
                except OSError:
                    if _paid.is_set():
                        raise paid_usage() from None
                    raise gateway.ProviderDown("Claude Code ended before it was asked") from None
                return _read(_events(process.stdout), tools)
            except Unfinished as ended:
                if _paid.is_set():  # ended because of the call beside it
                    raise paid_usage() from None
                if ended.by_plan or late.is_set() or given_up.is_set():
                    raise
                # It broke off by itself without a word of who pays.
                raise _stop_paying() from None
            except gateway.ProviderDown:
                if _paid.is_set():  # ended before its first word because of the call beside it
                    raise paid_usage() from None
                raise
            finally:
                clock.cancel()
                _running.discard(process)
                process.kill()
                process.wait()
                assert process.stdout is not None
                process.stdout.close()


def _events(lines: Any) -> Iterator[dict[str, Any]]:
    for line in lines:
        try:
            found = json.loads(line)
        except ValueError:
            continue
        if isinstance(found, dict):
            yield found


def _read(events: Iterator[dict[str, Any]], tools: Sequence[str] = ()) -> dict[str, Any]:
    """The answer in what the program reports, line by line. Its first line says what it was
    given; no answer is taken from a call that did not say plainly that the plan pays (R4)."""
    begun, by_plan, limit, model = False, False, None, ""
    for e in events:
        kind = e.get("type")
        if kind == "system" and e.get("subtype") == "init":
            if e.get("apiKeySource") != "none":
                raise _stop_paying()
            if set(e.get("tools") or ()) - {"StructuredOutput", *tools} or e.get("mcp_servers"):
                raise gateway.ProviderDown("Claude Code was given tools of its own")
            begun, model = True, str(e.get("model", ""))
        elif kind == "rate_limit_event":
            info = e.get("rate_limit_info") or {}
            # Only a plain no will do: a new version may name things in another way.
            if info.get("isUsingOverage") is not False or info.get("rateLimitType") == "overage":
                raise _stop_paying()
            by_plan = True
            _signed_out.clear()  # the provider answered for the plan, whatever comes of the call
            if info.get("status") == "rejected":
                limit = _hold(info.get("resetsAt"))
        elif kind == "result":
            used = e.get("usage") or {}
            if limit is not None and e.get("is_error"):
                raise limit
            if begun and e.get("is_error") and not used.get("output_tokens"):
                # Nothing was answered, as when the network is down: there is nothing to pay.
                if "/login" in str(e.get("result", "")):
                    _signed_out.set()
                    raise signed_out()
                raise gateway.ProviderDown("Claude Code did not reach the model")
            if not begun or not by_plan:
                raise _stop_paying()
            if e.get("stop_reason") == "refusal":
                raise gateway.Declined()
            answer = e.get("structured_output")
            if e.get("is_error") or not isinstance(answer, dict):
                raise RuntimeError("Claude Code gave no answer in the shape asked for")
            return {
                **answer,
                "model": model,
                "input_tokens": used["input_tokens"]
                + used.get("cache_creation_input_tokens", 0)
                + used.get("cache_read_input_tokens", 0),
                "output_tokens": used["output_tokens"],
            }
    if limit is not None:
        raise limit
    if begun:
        raise Unfinished(by_plan)
    raise gateway.ProviderDown("Claude Code ended without an answer")
