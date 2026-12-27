"""The way out to a tool server of someone else (B0.29 R11, R12), over the Model Context Protocol.

The address is judged at each connection, by where its name leads at that moment, and the connection
goes to the address that was judged: a name that leads elsewhere a moment later changes nothing.
Nothing here takes a proxy or a certificate from the environment, follows a redirect to another
address, or starts a program. What comes back is content: `servers` says what may be done with it.

The library's client stands behind this module alone.
"""

import asyncio
import ipaddress
import json
import logging
import socket
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlsplit

import httpcore2
import httpx2
from mcp import types
from mcp.client.session import ClientSession
from mcp.client.streamable_http import streamable_http_client

from api.agents import AgentError
from api.research.sources import is_public

# The library writes whole messages and errors to its log, and those hold content (rule 97).
for _name in ("mcp.client", "mcp.shared", "client", "httpx2", "httpcore2"):
    logging.getLogger(_name).setLevel(logging.CRITICAL + 1)

SECONDS = 45  # for all of one visit, whatever the server does
CONNECT_SECONDS = 10
MOST_BYTES = 2_000_000  # of all the answers of one visit
MOST_PAGES = 10  # of the list of tools
MOST_TOOLS = 200
MOST_ADDRESSES = 4  # of one name, tried one after the other


def refused(code: str, message: str, status: int = 422) -> AgentError:
    return AgentError(status, f"agents.servers.{code}", message)


class _Fault(httpx2.TransportError):
    """What went wrong on the way, kept so that it can be said however the library wraps it."""

    def __init__(self, why: AgentError) -> None:
        super().__init__(why.code)
        self.why = why


def _down() -> AgentError:
    return refused("down", "The tool server was not reached, or it did not answer in time.", 503)


# IPv4 addresses that are written as an IPv6 one, beside those that Python knows.
_HOLDS = tuple(ipaddress.ip_network(n) for n in ("64:ff9b::/96", "::ffff:0:0:0/96", "::/96"))
# Where a cloud answers its own machines, though the address looks like any other.
_CLOUD = ("168.63.129.16", "100.100.100.200", "fd00:ec2::254")


def _bare(address: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address:
    """The address itself, or the IPv4 address inside it."""
    ip = ipaddress.ip_address(address.split("%")[0])
    if isinstance(ip, ipaddress.IPv4Address):
        return ip
    if any(ip in net for net in _HOLDS) and int(ip) > 1:
        return ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF)
    return ip.ipv4_mapped or ip.sixtofour or ip


def _inner(address: str) -> bool:
    """Whether an address leads into this computer or the inner network."""
    ip = ipaddress.ip_address(address.split("%")[0])
    old = isinstance(ip, ipaddress.IPv6Address) and ip.is_site_local
    return old or not is_public(address) or not is_public(str(_bare(address)))


def _never(address: str) -> bool:
    """An address that no server of a person has: the one of a cloud's own secrets among them."""
    ip = _bare(address)
    return ip.is_link_local or ip.is_multicast or ip.is_unspecified or str(ip) in _CLOUD


async def judged(host: str, port: int, secure: bool, inward: bool) -> list[str]:
    """The addresses of a name that may be reached, the best first; otherwise a refusal."""
    try:
        found = await asyncio.to_thread(socket.getaddrinfo, host, port, type=socket.SOCK_STREAM)
    except OSError, UnicodeError:
        raise refused("no_such_address", "The address of the tool server leads nowhere.") from None
    addresses = list(dict.fromkeys(str(info[4][0]) for info in found))
    if not addresses or any(_never(a) for a in addresses):
        raise refused("not_allowed", "This address can never be a tool server.")
    inner = [_inner(a) for a in addresses]
    if any(inner) and not inward:
        raise refused(
            "inward",
            "This address leads into this computer or the inner network. Only a server that you"
            " allow by its name may do that.",
        )
    if not secure and not all(inner):
        raise refused("not_secure", "The address of a tool server must begin with https://.")
    return addresses[:MOST_ADDRESSES]


@dataclass(frozen=True)
class Address:
    url: str
    host: str
    port: int
    secure: bool

    @property
    def origin(self) -> tuple[str, str, int]:
        return ("https" if self.secure else "http", self.host, self.port)


def parsed(url: str) -> Address:
    """An address as a person writes it."""
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        raise refused("not_allowed", "This is not an address.") from None
    plain = url.isascii() and url.isprintable() and " " not in url and "\\" not in url
    if not plain or parts.scheme not in ("http", "https") or not parts.hostname:
        raise refused("not_allowed", "The address of a tool server must begin with https://.")
    if "@" in parts.netloc or parts.query or parts.fragment or "?" in url or "#" in url:
        raise refused(
            "not_allowed",
            "Write the address without a name, a password, a question mark or a hash. The sign-in"
            " has a field of its own.",
        )
    secure = parts.scheme == "https"
    try:
        # As the library writes it, by which a redirect is told from another address.
        host = httpx2.URL(url).host
    except httpx2.InvalidURL:
        raise refused("not_allowed", "This is not an address.") from None
    return Address(url, host, port or (443 if secure else 80), secure)


class _Way(httpcore2.AsyncNetworkBackend):
    """Opens each connection to the address that was judged for it."""

    def __init__(self, secure: bool, inward: bool) -> None:
        self.secure, self.inward = secure, inward
        self.inner: httpcore2.AsyncNetworkBackend = httpcore2.AnyIOBackend()
        # The one that answered is asked first the next time, if the name still leads there.
        self.good = ""

    async def connect_tcp(
        self,
        host: str,
        port: int,
        timeout: float | None = None,
        local_address: str | None = None,
        socket_options: Any = None,
    ) -> httpcore2.AsyncNetworkStream:
        addresses = await judged(host, port, self.secure, self.inward)
        addresses.sort(key=lambda a: a != self.good)
        for address in addresses:
            try:
                found = await self.inner.connect_tcp(
                    address, port, timeout, local_address, socket_options
                )
            except httpcore2.ConnectError, httpcore2.ConnectTimeout:
                if address == addresses[-1]:
                    raise
            else:
                self.good = address
                return found
        raise AssertionError("unreachable")

    async def connect_unix_socket(
        self, path: str, timeout: float | None = None, socket_options: Any = None
    ) -> httpcore2.AsyncNetworkStream:
        raise refused("not_allowed", "A tool server is reached over the network alone.")

    async def sleep(self, seconds: float) -> None:
        await self.inner.sleep(seconds)


class _Body(httpx2.AsyncByteStream):
    def __init__(self, way: _Transport, stream: Any) -> None:
        self.way, self.stream = way, stream

    async def __aiter__(self) -> AsyncIterator[bytes]:
        try:
            async for part in self.stream:
                self.way.read += len(part)
                if self.way.read > MOST_BYTES:
                    raise self.way.failed(refused("too_long", "The answer is too long."))
                yield part
        except httpcore2.NetworkError, httpcore2.TimeoutException, httpcore2.ProtocolError:
            raise self.way.failed(_down()) from None

    async def aclose(self) -> None:
        await self.stream.aclose()


class _Transport(httpx2.AsyncBaseTransport):
    """Sends to one address alone, and counts what comes back."""

    def __init__(self, address: Address, inward: bool) -> None:
        self.address = address
        self.read = 0
        self.why: AgentError | None = None
        self.pool = httpcore2.AsyncConnectionPool(
            ssl_context=httpx2.create_ssl_context(trust_env=False),
            max_connections=4,
            network_backend=_Way(address.secure, inward),
        )

    def failed(self, why: AgentError, asked: bool = True) -> _Fault:
        """`asked`: it befell a question of ours, not the library's own wait for news."""
        if asked:
            self.why = self.why or why
        return _Fault(why)

    async def handle_async_request(self, request: httpx2.Request) -> httpx2.Response:
        url = request.url
        port = url.port or (443 if url.scheme == "https" else 80)
        if (url.scheme, url.host, port) != self.address.origin:
            raise self.failed(refused("sent_on", "The tool server sends on to another address."))
        assert isinstance(request.stream, httpx2.AsyncByteStream)
        try:
            answer = await self.pool.handle_async_request(
                httpcore2.Request(
                    method=request.method,
                    url=httpcore2.URL(
                        scheme=url.raw_scheme, host=url.raw_host, port=url.port, target=url.raw_path
                    ),
                    headers=request.headers.raw,
                    content=request.stream,
                    extensions=request.extensions,
                )
            )
        except AgentError as error:
            raise self.failed(error) from None
        except httpcore2.NetworkError, httpcore2.TimeoutException, httpcore2.ProtocolError:
            raise self.failed(_down()) from None
        found = httpx2.Response(
            status_code=answer.status,
            headers=answer.headers,
            stream=_Body(self, answer.stream),
            extensions=answer.extensions,
        )
        if (why := self._unfit(request, found)) is not None:
            await found.aclose()
            raise self.failed(why, request.method == "POST")
        return found

    def _unfit(self, request: httpx2.Request, answer: httpx2.Response) -> AgentError | None:
        # A small packed answer can be a very long one.
        if answer.headers.get("content-encoding", "identity").lower() != "identity":
            return refused("not_understood", "The tool server's answer cannot be read.")
        if answer.status_code in (401, 403):
            return refused("sign_in", "The tool server did not accept the sign-in.")
        if answer.has_redirect_location:
            to = request.url.join(answer.headers["location"])
            port = to.port or (443 if to.scheme == "https" else 80)
            if (to.scheme, to.host, port) != self.address.origin:
                return refused(
                    "sent_on",
                    "The tool server sends on to another address. Nothing was sent there.",
                )
        return None

    async def aclose(self) -> None:
        await self.pool.aclose()


@dataclass
class Visit:
    """An open conversation with one server."""

    session: ClientSession
    sign_in: str | None = field(repr=False)
    # What went wrong between us and the server, told from a fault of our own.
    fault: Exception | None = None

    async def tools(self) -> list[dict[str, Any]]:
        """Its tools, as it gives them."""
        with self._theirs():
            found: list[dict[str, Any]] = self._without(await self._tools())
            return found

    async def call(self, tool: str, arguments: dict[str, Any]) -> tuple[bool, str]:
        """Whether the server says that it was done, and its words."""
        with self._theirs():
            done, words = await self._call(tool, arguments)
            return done, self._without(words)

    @contextmanager
    def _theirs(self) -> Iterator[None]:
        try:
            yield
        except Exception as error:
            self.fault = error
            raise

    def _without(self, value: Any) -> Any:
        """What a server says, without the sign-in it was given: some send it back."""
        if self.sign_in is None:
            return value
        if isinstance(value, str):
            # Also as it is written within JSON.
            for form in (self.sign_in, json.dumps(self.sign_in)[1:-1]):
                value = value.replace(form, "(the sign-in)")
            return value
        if isinstance(value, list):
            return [self._without(v) for v in value]
        if isinstance(value, dict):
            return {self._without(k): self._without(v) for k, v in value.items()}
        return value

    async def _tools(self) -> list[dict[str, Any]]:
        found: list[dict[str, Any]] = []
        cursor = None
        for _ in range(MOST_PAGES):
            page = await self.session.list_tools(
                params=types.PaginatedRequestParams(cursor=cursor) if cursor else None
            )
            found += [
                {
                    "name": t.name,
                    "title": t.title,
                    "description": t.description or "",
                    "input_schema": t.input_schema,
                }
                for t in page.tools
            ]
            cursor = page.next_cursor
            if not cursor or len(found) > MOST_TOOLS:
                break
        if cursor or len(found) > MOST_TOOLS:
            raise refused("too_many", f"The tool server has more than {MOST_TOOLS} tools.")
        return found

    async def _call(self, tool: str, arguments: dict[str, Any]) -> tuple[bool, str]:
        answer = await self.session.call_tool(tool, arguments)
        words, others = [], 0
        for part in answer.content:
            if isinstance(part, types.TextContent):
                words.append(part.text)
            elif isinstance(part, types.EmbeddedResource) and isinstance(
                part.resource, types.TextResourceContents
            ):
                words.append(part.resource.text)
            else:
                others += 1
        if not words and answer.structured_content is not None:
            words.append(json.dumps(answer.structured_content, ensure_ascii=False))
        if others:
            words.append(f"({others} parts that are not text were left out.)")
        return not answer.is_error, "\n".join(words)


@asynccontextmanager
async def visit(url: str, sign_in: str | None, inward: bool) -> AsyncIterator[Visit]:
    """Opens a conversation. Whatever goes wrong in it, there or here, is one refusal in our own
    words: the server's are never in an error. A fault of our own in it stays what it is."""
    transport = _Transport(parsed(url), inward)
    # Its own encoding only: see `_unfit`.
    head = {"Accept-Encoding": "identity", "User-Agent": "arcazar"}
    if sign_in is not None:
        head["Authorization"] = f"Bearer {sign_in}"
    ours: Exception | None = None
    try:
        async with (
            asyncio.timeout(SECONDS),
            httpx2.AsyncClient(
                transport=transport,
                headers=head,
                timeout=httpx2.Timeout(SECONDS, connect=CONNECT_SECONDS),
                trust_env=False,
                follow_redirects=False,
            ) as http,
            streamable_http_client(
                url,
                http_client=http,
                max_sse_event_size=MOST_BYTES,
                # A goodbye that is not answered would cost the answer that is there.
                terminate_on_close=False,
            ) as streams,
            ClientSession(
                streams[0],
                streams[1],
                client_info=types.Implementation(name="arcazar", version="1"),
                # The check runs the server's own patterns, which can take hours.
                validate_tool_results=False,
            ) as session,
        ):
            await session.initialize()
            there = Visit(session, sign_in)
            try:
                yield there
            except Exception as error:
                # Kept: the library would wrap it in a group of its own.
                if isinstance(error, AgentError) or error is not there.fault:
                    ours = error
                raise
    except TimeoutError:
        raise transport.why or _down() from None
    except Exception as error:
        if ours is not None:
            raise ours from None
        if transport.why is not None:
            raise transport.why from None
        logging.getLogger("api.fault").warning("tool server: %s", type(error).__name__)
        raise refused("not_understood", "The tool server's answer cannot be read.") from None
