"""B0.6 module I: the source check of one value, and the limits on reading sources, from the
module's review (findings 2, 3, 4, 5, 6, 8). No database, no network. Every quotation here is
written for the test and stands for no authority.
"""

import asyncio
import io
import socket

import pytest

DOC = (
    "Rule 15.3: the height of a building shall not exceed 12 m. "
    "Every plot over 1,500 m2 keeps a front setback of 9 m. "
    "The rear setback shall be 20 feet on every plot. "
    "A kitchen shall be at least 5 m2 in area."
)


def check(key, unit, amount, quote, document=DOC, url=None, pages=None):
    from api.research import ResearchValue, check_value
    from api.research.sources import plain

    v = ResearchValue(
        key=key, unit=unit, value=amount, clause="1", quote=quote, source_url=url, page="1"
    )
    return asyncio.run(
        check_value(None, v, plain(document) if document is not None else None, pages or {})
    )


def test_a_clause_number_is_not_the_value():
    quote = "Rule 15.3: the height of a building shall not exceed 12 m"
    assert check("height.max", "m", 12, quote) == (None, None)
    for wrong in (15, 15.3):
        reason, _ = check("height.max", "m", wrong, quote)
        assert reason == "its quotation does not hold the value", wrong


def test_thousands_are_read_whole():
    quote = "Every plot over 1,500 m2 keeps a front setback of 9 m"
    assert check("setback.front", "m", 9, quote) == (None, None)
    assert check("setback.front", "m", 1, quote)[0] == "its quotation does not hold the value"
    # 1,500 is read as one number, not as 1 and 500.
    assert check("setback.front", "m", 500, quote)[0] == "its quotation does not hold the value"


def test_a_value_in_feet_is_not_taken_as_metres():
    reason, _ = check("setback.rear", "m", 20, "The rear setback shall be 20 feet on every plot")
    assert reason == "its quotation gives the value in feet or inches, not in metres"
    # The same with a typed foot mark.
    marked = "The rear setback shall be 20' on every plot"
    reason, _ = check("setback.rear", "m", 20, marked, document=marked + " and more.")
    assert reason == "its quotation gives the value in feet or inches, not in metres"


def test_a_part_of_a_number_is_not_the_value():
    reason, _ = check("room.min.kitchen.area", "m2", 1.5, "A kitchen shall be at least 5 m2")
    assert reason == "its quotation does not hold the value"
    reason, _ = check(
        "setback.front", "m", 6, "front setback of 16 m", document="front setback of 16 m on a plot"
    )
    assert reason == "its quotation does not hold the value"


def test_a_quotation_too_short_to_prove_anything_is_refused():
    reason, _ = check("room.min.kitchen.area", "m2", 5, "5 m2")
    assert reason == "its quotation is too short to check; at least 20 characters are needed"


def test_a_document_value_names_its_page_and_no_link_is_opened():
    """An uploaded document cannot make the server open a link (review finding 4)."""
    pages = {}
    reason, _ = check(
        "room.min.kitchen.area",
        "m2",
        5,
        "A kitchen shall be at least 5 m2",
        url="https://example.invalid/collect?text=secret",
        pages=pages,
    )
    assert reason == "a value read from the uploaded document gives its page, not a link"
    assert pages == {}


def test_a_job_opens_at_most_twenty_links():
    """Review finding 6: one answer naming hundreds of links cannot keep the job fetching."""
    from api.research import MAX_LINKS

    pages = {f"https://example.invalid/{n}": None for n in range(MAX_LINKS)}
    reason, _ = check(
        "setback.front",
        "m",
        9,
        "keeps a front setback of 9 m",
        document=None,
        url="https://example.invalid/one-more",
        pages=pages,
    )
    assert reason == f"more than {MAX_LINKS} links were named; open this one by hand"
    assert len(pages) == MAX_LINKS


def test_a_pdf_with_too_many_pages_is_not_read(monkeypatch):
    from api.research import sources
    from pypdf import PdfWriter

    writer = PdfWriter()
    for _ in range(3):
        writer.add_blank_page(width=100, height=100)
    data = io.BytesIO()
    writer.write(data)
    monkeypatch.setattr(sources, "MAX_PAGES", 2)
    with pytest.raises(sources.Unreadable):
        sources.pdf_text(data.getvalue())


def test_a_slow_source_is_given_up_at_its_deadline(monkeypatch):
    """A server trickling one byte at a time is read only until the fetch's deadline: each read
    returns after one receive (`read1`), and the socket waits no longer than the time left."""
    from api.research import sources

    clock = iter(range(0, 1000, 10))
    monkeypatch.setattr(sources.time, "monotonic", lambda: next(clock))
    waits = []

    class Socket:
        def settimeout(self, seconds):
            waits.append(seconds)

    class Trickle:
        def read(self, n):
            raise AssertionError("read() waits for n bytes; read1() is used")

        def read1(self, n):
            return b"x"

    with pytest.raises(sources.Unreadable):
        sources.read_within(Trickle(), deadline=30, sock=Socket())
    assert waits and all(0 < w <= 30 for w in waits)
    assert waits == sorted(waits, reverse=True), "each wait is the time left, shrinking"


def _resolving(monkeypatch, table):
    from api.research import sources

    def fake(host, port, *args, **kwargs):
        family = socket.AF_INET6 if ":" in table[host][0] else socket.AF_INET
        return [(family, socket.SOCK_STREAM, 6, "", (a, port)) for a in table[host]]

    monkeypatch.setattr(sources.socket, "getaddrinfo", fake)


@pytest.mark.parametrize(
    "address",
    [
        "64:ff9b::a9fe:a9fe",  # NAT64 form of 169.254.169.254
        "64:ff9b::7f00:1",  # NAT64 form of 127.0.0.1
        "::7f00:1",  # IPv4-compatible 127.0.0.1
    ],
)
def test_an_inside_address_wrapped_in_ipv6_is_refused(monkeypatch, address):
    from api.research.sources import Unreadable, vet

    _resolving(monkeypatch, {"wrapped.example": [address]})
    with pytest.raises(Unreadable):
        vet("http://wrapped.example/")


def test_only_the_web_ports_are_opened(monkeypatch):
    from api.research.sources import Unreadable, vet

    _resolving(monkeypatch, {"public.example": ["93.184.216.34"]})
    assert vet("https://public.example:443/x").port == 443
    assert vet("http://public.example/x").port == 80
    with pytest.raises(Unreadable):
        vet("http://public.example:5432/")
