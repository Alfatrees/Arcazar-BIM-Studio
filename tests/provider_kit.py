"""A stand-in for Anthropic on this computer (B0.29): the three addresses our adapter uses, with
invented keys. It counts what it is asked, so a test can say how many paid calls were made.

The shapes are those of the provider's public description: `GET /v1/models`, `POST
/v1/messages/count_tokens`, `POST /v1/messages` as a stream of events."""

import base64
import json
import threading
import time
from collections.abc import Callable, Iterator
from dataclasses import dataclass, replace
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest

KEY = "sk-ant-invented-key-of-the-tests-AAAA-7Q2f"
OTHER_KEY = "sk-ant-invented-key-of-the-tests-BBBB-9Z4k"
SEAL = base64.b64encode(b"a sealing key of the tests, 32 b"[:32].ljust(32, b".")).decode()
MODELS = ("claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5", "a-model-without-a-price")


class Provider:
    """What the stand-in answers and what it saw. A key with `refused` in it is not accepted."""

    def __init__(self) -> None:
        self.down = False
        self.keys_seen: list[str] = []
        self.asked: list[tuple[str, str]] = []
        # The paid calls, as they were sent.
        self.messages: list[dict[str, Any]] = []
        # The tokens it counts and reports, the answer's blocks, and what it does instead.
        self.tokens_in = 300
        self.tokens_out = 100
        self.content: list[dict[str, Any]] = [{"type": "text", "text": "Done."}]
        self.stop = "end_turn"
        # Where it works: a workspace can ask for the United States alone, which costs more.
        self.geo = "global"
        # One answer after another, in place of `content`, the last again past the end.
        self.answers: list[list[dict[str, Any]]] = []
        # The searches of the web that it reports, each charged beside the tokens.
        self.searches = 0
        # Tokens written to or read from the provider's own store, reported beside the others.
        self.cached: dict[str, int] = {}
        self.fault: tuple[int, str] | None = None
        # The code that goes with the fault, as the provider gives one for a limit on spending.
        self.fault_code: str | None = None
        # A stream that goes wrong after it began: `ends`, in the middle of the answer, or `error`.
        self.broken: str | None = None
        # Every header of every request.
        self.headers: list[dict[str, str]] = []
        self.down_models: set[str] = set()
        self.wait = 0.0
        # Told of each paid call before it is answered.
        self.before: Callable[[dict[str, Any]], None] | None = None
        # How many paid calls were at work at the same moment, at most.
        self.at_once = 0
        self._at_work = 0
        self._told: set[str] = set()
        self._lock = threading.Lock()
        outer = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *_: Any) -> None:
                return None

            def do_GET(self) -> None:
                outer._answer(self, None)

            def do_POST(self) -> None:
                length = int(self.headers.get("content-length", 0))
                outer._answer(self, json.loads(self.rfile.read(length)))

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._server.daemon_threads = True
        self.url = f"http://127.0.0.1:{self._server.server_address[1]}"
        threading.Thread(target=self._server.serve_forever, daemon=True).start()

    def close(self) -> None:
        self._server.shutdown()
        self._server.server_close()

    def _answer(self, h: BaseHTTPRequestHandler, body: Any) -> None:
        path = h.path.partition("?")[0]
        key = h.headers.get("authorization", "").removeprefix("Bearer ")
        with self._lock:
            self.asked.append((h.command, path))
            self.headers.append({k.lower(): v for k, v in h.headers.items()})
            if key not in self.keys_seen:
                self.keys_seen.append(key)
        if self.down:
            return _json(h, 529, _error("overloaded_error"))
        # The first question of these gets no answer.
        if "later" in key and key not in self._told:
            self._told.add(key)
            return _json(h, 529, _error("overloaded_error"))
        if "refused" in key:
            return _json(h, 401, _error("authentication_error"))
        if path == "/v1/models":
            data = [
                {"type": "model", "id": m, "display_name": m, "created_at": "2026-12-01T00:00:00Z"}
                for m in MODELS
            ]
            found = {"data": data, "has_more": False, "first_id": MODELS[0], "last_id": MODELS[-1]}
            return _json(h, 200, found)
        # Keys that pass the free test and fail at work, for the browser tests.
        if "busy" in key:
            return _json(h, 529, _error("overloaded_error"))
        if "poor" in key:
            return _json(h, 402, _error("billing_error"))
        if "withdrawn" in key:
            return _json(h, 401, _error("authentication_error"))
        if path == "/v1/messages/count_tokens":
            return _json(h, 200, {"input_tokens": self.tokens_in})
        with self._lock:
            self.messages.append(body)
            self._at_work += 1
            self.at_once = max(self.at_once, self._at_work)
        if self.before is not None:
            self.before(body)
        if self.wait:
            time.sleep(self.wait)
        with self._lock:
            self._at_work -= 1
        if body["model"] in self.down_models:
            return _json(h, 529, _error("overloaded_error"))
        if self.fault is not None:
            return _json(h, self.fault[0], _error(self.fault[1], self.fault_code))
        return self._stream(h, body)

    def _stream(self, h: BaseHTTPRequestHandler, body: dict[str, Any]) -> None:
        start = {
            "id": "msg_1",
            "type": "message",
            "role": "assistant",
            "model": body["model"],
            "content": [],
            "stop_reason": None,
            "stop_sequence": None,
            "usage": {
                "input_tokens": self.tokens_in,
                "output_tokens": 1,
                "inference_geo": self.geo,
                **self.cached,
            },
        }
        events: list[dict[str, Any]] = [{"type": "message_start", "message": start}]
        content = self.content
        if self.answers:
            content = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        for n, block in enumerate(content):
            if block["type"] == "text":
                empty, delta = {**block, "text": ""}, {"type": "text_delta", "text": block["text"]}
            elif block["type"] == "web_search_tool_result":
                events += [
                    {"type": "content_block_start", "index": n, "content_block": block},
                    {"type": "content_block_stop", "index": n},
                ]
                continue
            else:
                empty = {**block, "input": {}}
                delta = {"type": "input_json_delta", "partial_json": json.dumps(block["input"])}
            events += [
                {"type": "content_block_start", "index": n, "content_block": empty},
                {"type": "content_block_delta", "index": n, "delta": delta},
                {"type": "content_block_stop", "index": n},
            ]
        events += [
            {
                "type": "message_delta",
                "delta": {"stop_reason": self.stop, "stop_sequence": None},
                "usage": {
                    "output_tokens": self.tokens_out,
                    **(
                        {
                            # The sum over all steps of the search, as the provider reports it.
                            "input_tokens": self.tokens_in,
                            "server_tool_use": {"web_search_requests": self.searches},
                        }
                        if self.searches
                        else {}
                    ),
                },
            },
            {"type": "message_stop"},
        ]
        if self.broken:
            # The start of the answer and its first words, without an end.
            events = events[:3]
        if self.broken == "error":
            events.append(_error("overloaded_error"))
        text = "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events).encode()
        _send(h, 200, "text/event-stream", text)


def _error(kind: str, code: str | None = None) -> dict[str, Any]:
    more = {"details": {"error_code": code}} if code else {}
    return {"type": "error", "error": {"type": kind, "message": "An invented fault.", **more}}


def _json(h: BaseHTTPRequestHandler, status: int, found: Any) -> None:
    _send(h, status, "application/json", json.dumps(found).encode())


def _send(h: BaseHTTPRequestHandler, status: int, kind: str, data: bytes) -> None:
    h.send_response(status)
    h.send_header("content-type", kind)
    h.send_header("content-length", str(len(data)))
    h.end_headers()
    h.wfile.write(data)


@pytest.fixture
def provider() -> Iterator[Provider]:
    found = Provider()
    yield found
    found.close()


@dataclass
class Keyed:
    provider: Provider
    settings: Any


@pytest.fixture
def keyed(server: Any, provider: Provider) -> Keyed:
    """The server of the test, with a sealing key and the stand-in as its provider."""
    svc = server.app.state.services
    svc.settings = replace(svc.settings, seal_key=SEAL, provider_url=provider.url)
    return Keyed(provider, svc.settings)


@pytest.fixture
def paid(agents: Any, provider: Provider) -> Any:
    """The kit of the agents with a person's key that pays, asking the stand-in: Opus, answers of
    at most 1,000 tokens, and caps that are far away. `paid.provider` is the stand-in."""
    more = {"seal_key": SEAL, "provider_url": provider.url}
    agents.settings = replace(agents.settings, **more)
    services = agents.app.state.services
    services.settings = replace(services.settings, **more)
    agents.provider = provider
    agents.site()
    agents.a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    choose(agents.a)
    agents.a.ok("PUT", "/ai/caps", json={"run": 500, "day": 5000, "month": 50000})
    return agents


def choose(person: Any, **more: Any) -> Any:
    body = {
        "pays": "key",
        "model": "claude-opus-5-6",
        "spare": None,
        "thought": None,
        "reply_tokens": 1000,
        **more,
    }
    return person("PUT", "/ai/settings", json=body)


def lines(paid: Any) -> list[dict[str, Any]]:
    """The lines of spending, oldest first."""
    found: list[dict[str, Any]] = paid.env.admin(
        "SELECT project_id::text AS project, agent, model, day, input_tokens, output_tokens,"
        " rupees, outcome FROM app.ai_spending ORDER BY created_at"
    )
    return found


def caps(paid: Any, run: int = 500, day: int = 5000, month: int = 50000) -> None:
    paid.a.ok("PUT", "/ai/caps", json={"run": run, "day": day, "month": month})


def uses(tool: str, **arguments: Any) -> list[dict[str, Any]]:
    """An answer that calls one tool; the provider knows no dot in a tool's name."""
    name = tool.replace(".", "-")
    return [{"type": "tool_use", "id": "toolu_1", "name": name, "input": arguments}]
