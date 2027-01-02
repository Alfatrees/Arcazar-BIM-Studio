"""The guard of a server on a person's own computer (B1.22 R11, R12): any program there, and any
web page open in a browser there, can reach its address.

A request is refused before it reaches a route when its `Host` is not our own address, which a
page of another site that points its name at this computer cannot give, or when it names an
`Origin` that is not ours. In development one more address may be named in full, for a machine
that is reached through a forwarding service; the desktop edition never has one.

Every answer says what a page of ours may load, and that no other page may hold it in a frame.
"""

import json
from collections.abc import Awaitable, Callable, MutableMapping
from typing import Any
from urllib.parse import urlsplit

Scope = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[MutableMapping[str, Any]]]
Send = Callable[[MutableMapping[str, Any]], Awaitable[None]]
Asgi = Callable[[Scope, Receive, Send], Awaitable[None]]

WRONG_CALLER = "server.app.wrong_caller"
TILES = "https://tiles.openfreemap.org"
ADDRESS_SEARCH = "https://photon.komoot.io"
POLICY = "; ".join(
    (
        "default-src 'none'",
        # The core is WebAssembly; the map draws in a worker that it makes itself.
        "script-src 'self' 'wasm-unsafe-eval'",
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self'",
        f"img-src 'self' blob: data: {TILES}",
        f"connect-src 'self' {TILES} {ADDRESS_SEARCH}",
        "form-action 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
    )
)
HEADERS = [
    (b"content-security-policy", POLICY.encode()),
    (b"x-frame-options", b"DENY"),
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
]


class Guard:
    """`app` behind the guard. `port` is the one it answers on. `names` are our own names:
    127.0.0.1 alone in the desktop edition. `forwarded` is one more whole address, or empty."""

    def __init__(
        self,
        app: Asgi,
        port: int,
        names: tuple[str, ...] = ("127.0.0.1",),
        forwarded: str = "",
    ) -> None:
        self.app = app
        self.hosts = {f"{name}:{port}" for name in names}
        self.origins = {f"http://{host}" for host in self.hosts}
        if forwarded:
            self.hosts.add(urlsplit(forwarded).netloc)
            self.origins.add(forwarded)

    def ours(self, scope: Scope) -> bool:
        given: dict[bytes, list[str]] = {b"host": [], b"origin": []}
        for name, value in scope.get("headers", ()):
            if name.lower() in given:
                given[name.lower()].append(value.decode("latin-1").lower())
        return (
            len(given[b"host"]) == 1
            and given[b"host"][0] in self.hosts
            and all(origin in self.origins for origin in given[b"origin"])
        )

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "lifespan":
            await self.app(scope, receive, send)
            return

        async def marked(message: MutableMapping[str, Any]) -> None:
            if message["type"] == "http.response.start":
                message["headers"] = [*message.get("headers", ()), *HEADERS]
            await send(message)

        if scope["type"] == "http" and self.ours(scope):
            await self.app(scope, receive, marked)
            return
        if scope["type"] != "http":  # the server has no other kind of address
            return
        error = {
            "code": WRONG_CALLER,
            "message": "This address answers only to Arcazar's own window.",
        }
        await marked(
            {
                "type": "http.response.start",
                "status": 403,
                "headers": [(b"content-type", b"application/json")],
            }
        )
        await marked({"type": "http.response.body", "body": json.dumps({"error": error}).encode()})
