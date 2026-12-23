"""B0.6 module I: the research job opens links the model proposes, and a document can steer the
model, so a link may only reach the public internet (security review of `sources.py`, server-side
request forgery). Every link, and every redirect hop, is resolved and refused unless all its
addresses are public; the connection then goes to the checked address. No test here uses the
network: names are resolved by a stand-in.
"""

import asyncio
import socket
from dataclasses import replace

import pytest

PUBLIC = "93.184.216.34"


def resolving(monkeypatch, table):
    from api.research import sources

    def fake(host, port, *args, **kwargs):
        if host not in table:
            raise socket.gaierror("no such name")
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (a, port)) for a in table[host]]

    monkeypatch.setattr(sources.socket, "getaddrinfo", fake)


@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1/admin",
        "http://localhost:8000/api/v1/health",
        "http://10.1.2.3/",
        "http://192.168.1.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://[::1]/",
        "http://0.0.0.0/",
        "http://inside.example/",  # a public name that resolves to a private address
        "http://mixed.example/",  # one public and one private address
        "file:///etc/passwd",
        "ftp://example.org/x",
        "http://user:secret@public.example/",
    ],
)
def test_a_link_off_the_public_internet_is_refused(monkeypatch, url):
    from api.research.sources import Unreadable, vet

    resolving(
        monkeypatch,
        {
            "localhost": ["127.0.0.1"],
            "inside.example": ["10.0.0.5"],
            "mixed.example": [PUBLIC, "192.168.0.9"],
            "public.example": [PUBLIC],
        },
    )
    with pytest.raises(Unreadable):
        vet(url)


def test_a_public_link_is_taken_with_its_checked_address(monkeypatch):
    from api.research.sources import vet

    resolving(monkeypatch, {"public.example": [PUBLIC]})
    target = vet("https://public.example/bye-laws.pdf")
    assert (target.host, target.address, target.port, target.secure) == (
        "public.example",
        PUBLIC,
        443,
        True,
    )


def test_fetch_refuses_before_any_connection(monkeypatch):
    """`fetch` with no stand-in sources: a loopback link is refused at the check, and no
    connection is opened at all."""
    from api.config import Settings
    from api.research import sources

    opened = []
    monkeypatch.setattr(sources, "_open", lambda *a, **k: opened.append(a))
    settings = replace(Settings(database_url="", issuer="", audience="", jwks_url="", storage=""))
    with pytest.raises(sources.Unreadable):
        asyncio.run(sources.fetch(settings, "http://127.0.0.1:5432/"))
    assert opened == []


def test_a_redirect_is_checked_like_the_link(monkeypatch):
    """A public page that redirects to an inside address is refused at the redirect."""
    from api.config import Settings
    from api.research import sources

    resolving(monkeypatch, {"public.example": [PUBLIC], "inside.example": ["10.0.0.5"]})
    hops = []

    def fake_open(target, path, deadline):
        hops.append((target.host, path))
        return 302, {"location": "http://inside.example/secret"}, b""

    monkeypatch.setattr(sources, "_open", fake_open)
    settings = Settings(database_url="", issuer="", audience="", jwks_url="", storage="")
    with pytest.raises(sources.Unreadable):
        asyncio.run(sources.fetch(settings, "http://public.example/start"))
    assert hops == [("public.example", "/start")]


@pytest.mark.parametrize(
    ("answer", "state"),
    [
        ((200, {"content-type": "text/plain"}, b"words"), "works"),
        ((404, {}, b""), "gone"),
        ((410, {}, b""), "gone"),
        ((403, {}, b""), "unknown"),
        ((500, {}, b""), "unknown"),
        (TimeoutError(), "unknown"),
    ],
)
def test_b09_only_a_site_that_says_the_page_is_not_there_counts_as_gone(monkeypatch, answer, state):
    """B0.9 fault 11: a site that is slow, closed or refuses proves nothing."""
    from types import SimpleNamespace

    from api.research import sources

    def opened(*_, body: bool = True):
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(sources, "vet", lambda url: sources.urllib.parse.urlsplit(url))
    monkeypatch.setattr(sources, "_open", opened)
    settings = SimpleNamespace(fake_sources="")
    assert asyncio.run(sources.link_state(settings, "https://example.com/a")) == state


def test_b09_a_redirect_to_no_address_proves_nothing(monkeypatch):
    """The short check of B0.9, F: an outside site cannot make the check itself fail."""
    from types import SimpleNamespace

    from api.research import sources

    real = sources.vet
    first = "https://example.com/a"
    monkeypatch.setattr(
        sources, "vet", lambda url: SimpleNamespace(path="/a") if url == first else real(url)
    )
    monkeypatch.setattr(
        sources, "_open", lambda *_, body=True: (302, {"location": "http://[bad"}, b"")
    )
    settings = SimpleNamespace(fake_sources="")
    assert asyncio.run(sources.link_state(settings, first)) == "unknown"
