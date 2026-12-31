"""The research job's sources (B0.6 module I): a page fetched from its link, or an uploaded
document, turned into plain text for the source check. The only module that reads PDF files
(`pypdf`, through the documents interface's reader, behind `pdf_text`,
in a program of its own). Text read here is data: it is searched, never sent to the model
or followed.
"""

import asyncio
import http.client
import ipaddress
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import threading
import time
import urllib.parse
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path

from api.config import Settings

# A source larger than this is not read: about what a person may hand in. The regulations of one
# state are 41 MB as their authority publishes them (B0.26 F61).
MAX_BYTES = 50_000_000
TIMEOUT_SECONDS = 20
MAX_HOPS = 5
# One fetch, all its hops and reads together, ends within this many seconds; a server that
# trickles bytes is given up (review finding 6).
TOTAL_SECONDS = 60
# Whether a link still stands is asked in less: many of them are, one beside the other (B0.9).
LINK_SECONDS = 10
# A PDF with more pages than this is not read (review finding 5).
MAX_PAGES = 2000
# The longest text, in characters: several times the longest bye-law seen (1.2 million).
MAX_TEXT = 6_000_000
# A PDF is read no longer than this. The slowest seen took 26.
READ_SECONDS = 120
# What the program that reads a PDF is given of this one's surroundings: no key and no address.
READER_KEPT = {"SYSTEMROOT", "PATH", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL"}


class Unreadable(Exception):
    """The source could not be opened or read. `status`: what the site answered, if it did."""

    def __init__(self, why: str, status: int | None = None) -> None:
        super().__init__(why)
        self.status = status


class _Text(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self._skip = 0

    def handle_starttag(self, tag: str, attrs: object) -> None:
        if tag in ("script", "style"):
            self._skip += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style") and self._skip:
            self._skip -= 1

    def handle_data(self, data: str) -> None:
        if not self._skip:
            self.parts.append(data)


def html_text(html: str) -> str:
    parser = _Text()
    parser.feed(html)
    return " ".join(parser.parts)


def pdf_text(data: bytes) -> str:
    """The text of every page of a PDF, in order; `Unreadable` when it cannot be read."""
    # pypdf is used only inside the documents interface (B0.8 R21).
    from api.documents.reader import TooManyPages, each_page

    until, pages, length = time.monotonic() + READ_SECONDS, [], 0
    try:
        for page in each_page(data, MAX_PAGES):
            pages.append(page)
            length += len(page)
            if length > MAX_TEXT:
                raise Unreadable("too large")
            if time.monotonic() > until:
                raise Unreadable("too slow to read")
        return "\n".join(pages)
    except Unreadable:
        raise
    except TooManyPages:
        raise Unreadable("too many pages") from None
    except Exception as error:
        raise Unreadable(type(error).__name__) from None


def reader_environment() -> dict[str, str]:
    return {k: v for k, v in os.environ.items() if k.upper() in READER_KEPT}


def pdf_apart(data: bytes) -> str:
    """`pdf_text` in a program of its own, ended when its time is over: one page may take minutes,
    and nothing inside this program could stop it (B0 backlog 174)."""
    try:
        done = subprocess.run(
            # -I: nothing is loaded from the current folder or the surroundings.
            [sys.executable, "-I", "-m", "api.research.read_pdf"],
            input=data,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=reader_environment(),
            timeout=READ_SECONDS,
        )
    except subprocess.TimeoutExpired:
        raise Unreadable("too slow to read") from None
    if done.returncode != 0:
        raise Unreadable("the reader ended before its answer")
    answer = json.loads(done.stdout)
    if "text" not in answer:
        raise Unreadable(answer["why"])
    return str(answer["text"])


def document_text(name: str, data: bytes) -> str:
    """An uploaded document's text: PDF, HTML or plain text."""
    if data.startswith(b"%PDF") or name.lower().endswith(".pdf"):
        text = pdf_apart(data)
    else:
        try:
            decoded = data.decode("utf-8")
        except UnicodeDecodeError:
            raise Unreadable("not text") from None
        text = html_text(decoded) if name.lower().endswith((".htm", ".html")) else decoded
    if not text.strip():
        raise Unreadable("no text")
    return text


def plain(text: str) -> str:
    """Text as the source check compares it: spaces collapsed, case folded."""
    return re.sub(r"\s+", " ", text).strip().casefold()


@dataclass(frozen=True)
class Target:
    """A link checked for the public internet: its host name, the address it was checked at,
    its port, and whether it is https."""

    host: str
    address: str
    port: int
    secure: bool
    path: str


def vet(url: str) -> Target:
    """Checks a link before it is opened (security review: server-side request forgery). Only
    http and https, no credentials, and every address the host resolves to must be public;
    `Unreadable` otherwise. The connection then goes to the checked address, so a second
    resolution cannot send it elsewhere."""
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise Unreadable("not a web link")
    if parts.username is not None or parts.password is not None:
        raise Unreadable("a link with credentials")
    host = parts.hostname.rstrip(".").lower()
    try:
        port = parts.port or (443 if parts.scheme == "https" else 80)
        found = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except OSError, ValueError:
        raise Unreadable("the name does not resolve") from None
    if port not in (80, 443):
        raise Unreadable("not a web port")
    addresses = {str(info[4][0]) for info in found}
    if not addresses or not all(is_public(a) for a in addresses):
        raise Unreadable("not on the public internet")
    path = parts.path or "/"
    if parts.query:
        path += "?" + parts.query
    return Target(host, sorted(addresses)[0], port, parts.scheme == "https", path)


# IPv6 forms that carry an IPv4 address inside: NAT64 and the old IPv4-compatible form.
_WRAPPED = (ipaddress.ip_network("64:ff9b::/96"), ipaddress.ip_network("::/96"))


def is_public(address: str) -> bool:
    """A public address; an IPv4 address wrapped in IPv6 is judged by the address inside."""
    ip = ipaddress.ip_address(address.split("%")[0])
    if isinstance(ip, ipaddress.IPv6Address) and any(ip in net for net in _WRAPPED):
        return ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF).is_global
    return ip.is_global


def read_within(answer: object, deadline: float, sock: object = None) -> bytes:
    """Reads an answer until it ends, the size limit or the deadline. Each read returns after
    one receive (`read1`), and the socket waits at most the time left, so a server trickling
    bytes cannot stretch the fetch past its deadline (security review)."""
    chunks: list[bytes] = []
    size = 0
    while True:
        left = deadline - time.monotonic()
        if left <= 0:
            raise Unreadable("too slow")
        if sock is not None:
            sock.settimeout(min(left, TIMEOUT_SECONDS))  # type: ignore[attr-defined]
        chunk = answer.read1(65_536)  # type: ignore[attr-defined]
        if not chunk:
            return b"".join(chunks)
        chunks.append(chunk)
        size += len(chunk)
        if size > MAX_BYTES:
            raise Unreadable("too large")


def _open(
    target: Target, path: str, deadline: float, body: bool = True
) -> tuple[int, dict[str, str], bytes]:
    """One request to the checked address, never following a redirect itself."""
    left = deadline - time.monotonic()
    if left <= 0:
        raise Unreadable("too slow")
    wait = min(left, TIMEOUT_SECONDS)
    connection: http.client.HTTPConnection
    if target.secure:
        connection = _PinnedHTTPS(target, wait)
    else:
        connection = http.client.HTTPConnection(target.address, target.port, timeout=wait)
    try:
        # A timer closes the connection at the deadline, whatever stage it is at: the TLS
        # handshake, the request, the headers or the body (security review).
        if isinstance(connection, _PinnedHTTPS):
            connection.deadline = deadline
            connection.connect()  # arms the timer before the handshake
            timer, raw = connection.timer, connection.raw
        else:
            connection.connect()
            raw = connection.sock
            timer = _arm(raw, deadline)
        assert timer is not None and raw is not None
        try:
            connection.request(
                "GET", path, headers={"Host": target.host, "User-Agent": "rule-sheet-source-check"}
            )
            answer = connection.getresponse()
            headers = {k.lower(): v for k, v in answer.getheaders()}
            data = read_within(answer, deadline, raw) if body else b""
        finally:
            timer.cancel()
        if time.monotonic() > deadline:
            # Cut off by the timer: what was read may be only part of the answer.
            raise Unreadable("too slow")
        return answer.status, headers, data
    except Unreadable:
        raise
    except Exception as error:
        if time.monotonic() > deadline:
            raise Unreadable("too slow") from None
        raise Unreadable(type(error).__name__) from None
    finally:
        connection.close()


def _arm(sock: socket.socket, deadline: float) -> threading.Timer:
    timer = threading.Timer(max(0.0, deadline - time.monotonic()), _cut, (sock,))
    timer.daemon = True
    timer.start()
    return timer


def _cut(sock: socket.socket) -> None:
    try:
        # The plain socket's own shutdown, also for a secure socket: it ends any wait on the
        # connection without touching the TLS state another thread is using.
        socket.socket.shutdown(sock, socket.SHUT_RDWR)
    except OSError:
        pass


class _PinnedHTTPS(http.client.HTTPSConnection):
    """https to the checked address, with the certificate checked against the host name. The
    deadline's timer is armed on the network connection before the handshake."""

    deadline: float = 0.0
    timer: threading.Timer | None = None
    raw: socket.socket | None = None

    def __init__(self, target: Target, wait: float) -> None:
        super().__init__(target.host, target.port, timeout=wait)
        self._address = target.address

    def connect(self) -> None:
        plain_socket = socket.create_connection((self._address, self.port), self.timeout)
        # Wrapping moves the connection to the secure socket, so the timer is armed on that
        # one, and only then does the handshake run (security review).
        context = ssl.create_default_context()
        context.minimum_version = ssl.TLSVersion.TLSv1_2  # no TLS 1.0 or 1.1 (code scanning)
        secure = context.wrap_socket(
            plain_socket, server_hostname=self.host, do_handshake_on_connect=False
        )
        self.raw = secure
        self.timer = _arm(secure, self.deadline)
        self.sock = secure
        secure.do_handshake()


async def fetch(settings: Settings, url: str) -> str:
    """The text of the page or PDF at `url` (http or https on the public internet only);
    `Unreadable` when it cannot be opened. With `fake_sources` set (tests), the page is read
    from that file instead."""
    if not url.startswith(("https://", "http://")):
        raise Unreadable("not a web link")
    if settings.fake_sources:
        pages = json.loads(Path(settings.fake_sources).read_text(encoding="utf-8"))
        page = pages.get(url)
        if page is None or isinstance(page, dict):
            raise Unreadable("the fake source fails", (page or {}).get("status"))
        return html_text(str(page))
    text = await asyncio.to_thread(_get, url)
    if len(text) > MAX_TEXT:
        raise Unreadable("too large")
    return text


async def link_state(settings: Settings, url: str) -> str:
    """Whether a source still stands: `works`, `gone` when its site says so (404 or 410), or
    `unknown` for a site that is slow, closed or refuses, which proves nothing (B0.9)."""
    try:
        if settings.fake_sources or not url.startswith(("https://", "http://")):
            await fetch(settings, url)
            return "works"
        # The address of a slow name is looked up outside the link's own deadline.
        status = await asyncio.wait_for(asyncio.to_thread(_status, url), LINK_SECONDS + 5)
    except Unreadable as error:
        status = error.status or 0
    except TimeoutError, ValueError:  # too slow, or sent on to what is no address
        status = 0
    return "works" if status == 200 else "gone" if status in (404, 410) else "unknown"


def _status(url: str) -> int:
    """What the site answers, without reading the page, by the same checked way."""
    deadline = time.monotonic() + LINK_SECONDS
    for _ in range(MAX_HOPS + 1):
        target = vet(url)
        status, headers, _ = _open(target, target.path, deadline, body=False)
        if status not in (301, 302, 303, 307, 308) or not headers.get("location"):
            return status
        url = urllib.parse.urljoin(url, headers["location"])
    return 0


def _get(url: str) -> str:
    """Follows at most five redirects, each hop checked like the first link."""
    deadline = time.monotonic() + TOTAL_SECONDS
    for _ in range(MAX_HOPS + 1):
        target = vet(url)
        try:
            status, headers, data = _open(target, target.path, deadline)
        except Unreadable:
            raise
        except Exception as error:
            raise Unreadable(type(error).__name__) from None
        if status in (301, 302, 303, 307, 308) and headers.get("location"):
            url = urllib.parse.urljoin(url, headers["location"])
            continue
        if status != 200:
            raise Unreadable(f"answered {status}", status)
        if len(data) > MAX_BYTES:
            raise Unreadable("too large")
        kind = headers.get("content-type", "").split(";")[0].strip().lower()
        if kind == "application/pdf" or data.startswith(b"%PDF"):
            return pdf_apart(data)
        text = data.decode("utf-8", errors="replace")
        return html_text(text) if "html" in kind else text
    raise Unreadable("too many redirects")
