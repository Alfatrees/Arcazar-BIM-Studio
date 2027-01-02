"""The server of the installed application, started and signed in as its window does it."""

import hashlib
import hmac
import json
import os
import secrets
import subprocess
import time
import urllib.request
from collections.abc import Callable
from pathlib import Path
from typing import Any


class Server:
    """`took` is the time from the start to the word "ready"; `held` is given the program as soon
    as it runs."""

    def __init__(
        self,
        program: Path,
        data: Path,
        name: str | None = "Trial",
        held: Callable[[subprocess.Popen[str]], None] = lambda _: None,
    ) -> None:
        began = time.monotonic()
        secret = secrets.token_bytes(32)
        self.process = subprocess.Popen(
            [program / "python/python.exe", "-I", "-B", "-X", "utf8"]
            + ["-m", "api.desktop", "--data", data],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            encoding="utf-8",
            env={
                **os.environ,
                "ARCAZAR_RESOURCES": str(program / "resources"),
                "ARCAZAR_PG_BIN": str(program / "postgresql/bin"),
            },
        )
        held(self.process)
        assert self.process.stdin is not None and self.process.stdout is not None
        print(secret.hex(), file=self.process.stdin, flush=True)
        said = {"state": "nothing"}
        for line in self.process.stdout:
            print(line.strip(), flush=True)
            said = json.loads(line)
            if said["state"] in ("ready", "failed"):
                break
        if said["state"] != "ready":
            raise SystemExit(f"it did not start: {said}")
        self.took = time.monotonic() - began
        self.address, self.token = said["address"], ""
        half = f"{secrets.token_hex(16)}.{int(time.time())}"
        code = f"{half}.{hmac.new(secret, half.encode(), hashlib.sha256).hexdigest()}"
        self.token = self("POST", "/desktop/session", {"code": code, "name": name})["token"]

    def read(self, method: str, path: str, body: object = None) -> bytes:
        request = urllib.request.Request(
            f"{self.address}/api/v1{path}",
            method=method,
            data=None if body is None else json.dumps(body).encode(),
            headers={"authorization": f"Bearer {self.token}", "content-type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=60) as answer:
            return bytes(answer.read())

    def __call__(self, method: str, path: str, body: object = None) -> Any:
        return json.loads(self.read(method, path, body))

    def close(self) -> float:
        """Ends it as the window does; the seconds until it is gone."""
        began = time.monotonic()
        assert self.process.stdin is not None
        self.process.stdin.close()
        self.process.wait(60)
        return time.monotonic() - began
