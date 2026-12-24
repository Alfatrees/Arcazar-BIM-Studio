"""The agents' test kit (B0.7): a real server on a local port, a real worker, and the fake model
with a script. Nothing leaves this computer (V15)."""

import asyncio
import json
import sys
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path
from typing import Any

import httpx
import pytest
import uvicorn
from server_kit import Caller, ServerEnv, _free_port, create_project

ROOT = Path(__file__).resolve().parents[1]
SHEET = json.loads((ROOT / "tests" / "rules" / "sheets" / "TEST-A.json").read_text("utf-8"))

# F2: 30 x 40 m, its front on a 12 m road. TEST-A allows a floor area ratio of 1.5 = 1,800 m2,
# a coverage of 0.4 = 480 m2 and a height of 15 m.
F2 = {
    "name": "site.set_plot",
    "version": 1,
    "args": {
        "outline": [[0, 0, 0], [30, 0, 0], [30, 40, 0], [0, 40, 0]],
        "edges": [
            {"role": "front", "road_width": 12.0},
            {"role": "side"},
            {"role": "rear"},
            {"role": "side"},
        ],
    },
}
ATTACH = {"name": "rules.attach", "version": 1, "args": {"sheet": SHEET}}


_closed = False


def _only_this_computer(event: str, args: tuple[Any, ...]) -> None:
    if not _closed or event not in ("socket.getaddrinfo", "socket.connect"):
        return
    host = args[0] if event == "socket.getaddrinfo" else args[1][0]
    if host not in ("127.0.0.1", "localhost", "::1", None, ""):
        raise AssertionError(f"an outside connection was tried: {host}")


sys.addaudithook(_only_this_computer)


def call(tool: str, **arguments: Any) -> dict[str, Any]:
    return {"tool": tool, "arguments": arguments}


def says(*calls: dict[str, Any], text: str = "", tokens: tuple[int, int] = (300, 100)) -> Any:
    return {
        "text": text,
        "calls": list(calls),
        "input_tokens": tokens[0],
        "output_tokens": tokens[1],
    }


def finish(summary: str) -> Any:
    return says(call("task.finish", summary=summary))


def massing(blocks: int, floors: int, share: float = 1.0, summary: str | None = None) -> list[Any]:
    """A worker that proposes, applies the best candidate, checks and finishes."""
    number = {"$from": ["massing.propose", "candidates", 0, "number"]}
    return [
        says(call("rules.permissible")),
        says(call("massing.propose", blocks=blocks, floors=floors, share=share)),
        says(call("massing.apply", candidate=number)),
        says(call("option.check")),
        finish(summary or f"{blocks} elements of {floors} floors."),
    ]


def task(agent: str = "massing-designer", title: str = "A massing", **asked: Any) -> dict[str, Any]:
    found: dict[str, Any] = {"agent": agent, "title": title, "text": "Do it."}
    return found | ({"asked": asked} if asked else {})


class Agents:
    """One person's project on F2 with TEST-A, a server, and a worker run by hand."""

    def __init__(self, env: ServerEnv, script: Path, port: int) -> None:
        self.env, self.path = env, script
        self.settings = replace(
            env.settings(),
            ai_provider="fake",
            fake_model=str(script),
            server_url=f"http://127.0.0.1:{port}",
        )
        self.http = httpx.Client(base_url=self.settings.server_url, timeout=60)
        self.script({})
        self.a = self.person("agents-a")
        self.project = create_project(self.a, "Agents")

    def person(self, subject: str) -> Caller:
        return Caller(self.http, self.env.issuer.token(subject, email=f"{subject}@example.org"))

    def script(self, agents: dict[str, Any], **more: Any) -> None:
        self.path.write_text(json.dumps({"agents": agents, **more}), "utf-8")

    def command(self, command: dict[str, Any], option: str | None = None, **more: Any) -> Any:
        body = {"command": command, **({"option": option} if option else {}), **more}
        return self.a.ok("POST", f"/projects/{self.project}/commands", json=body)

    def site(self) -> None:
        self.command(F2)
        self.command(ATTACH)

    def worker_settings(self, **changes: Any) -> Any:
        return replace(
            self.settings, database_url=self.env.worker_settings().database_url, **changes
        )

    def work(self, **changes: Any) -> int:
        from api.jobs.worker import run_pending

        return asyncio.run(run_pending(self.worker_settings(**changes)))

    def start(self, *tasks: dict[str, Any], request: str = "Please design it.") -> str:
        body = {"request": request, "tasks": list(tasks)}
        answer = self.a.ok("POST", f"/projects/{self.project}/agent-runs", json=body)
        run: str = answer["run"]["id"]
        return run

    def shown(self, run: str) -> dict[str, Any]:
        found: dict[str, Any] = self.a.ok("GET", f"/projects/{self.project}/agent-runs/{run}")
        return found["run"]

    def run(self, *tasks: dict[str, Any], **kw: Any) -> dict[str, Any]:
        """Starts a run and works until it is over."""
        run = self.start(*tasks, **kw)
        self.work()
        return self.shown(run)

    def act(self, run: str, what: str, **body: Any) -> Any:
        path = f"/projects/{self.project}/agent-runs/{run}/{what}"
        return self.a("POST", path, json=body)

    def log(self, agent: str) -> list[dict[str, Any]]:
        found = self.a.ok("GET", f"/projects/{self.project}/agents/{agent}/log?limit=500")
        log: list[dict[str, Any]] = found["log"]
        return log[::-1]

    def current(self) -> str:
        found = self.a.ok("GET", f"/projects/{self.project}")["project"]["current_option"]
        return str(found)

    def state(self, option: str) -> dict[str, Any]:
        found: dict[str, Any] = self.a.ok("GET", f"/projects/{self.project}/state?option={option}")
        return found

    def history(self, option: str) -> list[dict[str, Any]]:
        found = self.a.ok("GET", f"/projects/{self.project}/history?after=0&option={option}")
        entries: list[dict[str, Any]] = found["entries"]
        return entries

    def token(self, run: str, number: int = 1) -> str:
        """A token for a task of the run, as the worker makes one for a step."""
        from api.agents import tokens
        from api.db import Database

        row = self.env.admin(
            "SELECT t.account_id::text AS a, t.task_id::text AS t, r.person::text AS p"
            " FROM app.agent_tasks t JOIN app.agent_runs r USING (run_id)"
            " WHERE t.run_id = $1::uuid AND t.number = $2",
            run,
            number,
        )[0]

        async def go() -> str:
            db = Database(self.settings.database_url)
            await db.open()
            try:
                async with db.tx(row["a"], self.project) as c:
                    return (await tokens.make(c, row["a"], self.project, row["t"], row["p"], "t"))[
                        0
                    ]
            finally:
                await db.close()

        return asyncio.run(go())

    def door(self, token: str, step: int, number: int, tool: str, **arguments: Any) -> Any:
        return self.http.post(
            f"/api/v1/projects/{self.project}/agent/tools",
            headers={"Authorization": f"Bearer {token}"},
            json={"step": step, "call": number, "tool": tool, "arguments": arguments},
        )


@pytest.fixture
def agents(server_env: ServerEnv, tmp_path: Path) -> Any:
    with serving(server_env, tmp_path) as made:
        yield made


@contextmanager
def serving(server_env: ServerEnv, tmp_path: Path, **changes: Any) -> Iterator[Agents]:
    """A real server on a local port with one person's project; `changes`: other settings."""
    from api.web import create_app

    global _closed
    _closed = True
    port = _free_port()
    made = None
    script = tmp_path / "model.json"
    script.write_text('{"agents": {}}', "utf-8")
    settings = replace(
        server_env.settings(),
        ai_provider="fake",
        fake_model=str(script),
        server_url=f"http://127.0.0.1:{port}",
        **changes,
    )
    app = create_app(settings, key_source=server_env.issuer.key_source())
    server = uvicorn.Server(
        uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning", access_log=False)
    )
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    deadline = time.monotonic() + 30
    while not server.started:
        assert time.monotonic() < deadline and thread.is_alive(), "the server did not start"
        time.sleep(0.02)
    try:
        made = Agents(server_env, script, port)
        made.app = app  # type: ignore[attr-defined]
        made.settings = settings
        yield made
    finally:
        _closed = False
        if made is not None:
            made.http.close()
        server.should_exit = True
        thread.join(20)


BOX = {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}
ADD = {
    "parent": "site",
    "name": "East",
    "footprint": {"box": BOX},
    "floors": 2,
    "floor_height": 3.0,
    "base_level": 0.0,
}


class Assistant:
    """A person's own assistant: it holds a token and knows no project."""

    def __init__(self, agents: Any, label: str = "My assistant", project: str = "") -> None:
        path = f"/projects/{project or agents.project}/agent-connections"
        made = agents.a.ok("POST", path, json={"label": label})
        self.token, self.run = made["token"], made["run"]["id"]
        self.url = agents.settings.server_url + made["path"]

    def session(self, work: Any) -> Any:
        import httpx2
        from mcp.client.session import ClientSession
        from mcp.client.streamable_http import streamable_http_client

        async def go() -> Any:
            head = {"Authorization": f"Bearer {self.token}"}
            async with (
                httpx2.AsyncClient(headers=head, timeout=90) as http,
                streamable_http_client(self.url, http_client=http) as streams,
                ClientSession(streams[0], streams[1]) as client,
            ):
                await client.initialize()
                return await work(client)

        return asyncio.run(go())

    def tools(self) -> list[str]:
        async def work(client: Any) -> Any:
            return [t.name for t in (await client.list_tools()).tools]

        return self.session(work)

    def use(self, *calls: tuple[str, dict[str, Any]]) -> list[tuple[bool, Any]]:
        """Each call's refusal, if any, and its answer."""

        async def work(client: Any) -> Any:
            found = []
            for name, arguments in calls:
                r = await client.call_tool(name, arguments)
                found.append((bool(r.is_error), json.loads(r.content[0].text)))
            return found

        return self.session(work)

    def plain(self, **head: str) -> httpx.Response:
        """The same address asked without the library."""
        return httpx.post(
            self.url,
            json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            headers={
                "Authorization": f"Bearer {self.token}",
                "Accept": "application/json, text/event-stream",
                **head,
            },
            timeout=60,
        )
