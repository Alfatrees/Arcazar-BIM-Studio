"""B0.6 module I: the source check of one value, and the limits on reading sources, from the
module's review (findings 2, 3, 4, 5, 6, 8). No database, no network. Every quotation here is
written for the test and stands for no authority.
"""

import asyncio
import io
import socket
import time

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


def test_f66_a_share_printed_in_per_cent_is_the_same_figure():
    """Haryana prints its ratio as "145 %", and every bye-law its coverage in per cent: 145 / 100
    is 1.45, and 75 / 100 is 0.75."""
    wrong = "its quotation does not hold the value"
    row = "Above 100 to 250 square metres 75% Single level 145 % 16.5"
    for key, unit, right, others in (
        ("far.base", "ratio", 1.45, (145, 0.145, 0.165)),
        ("coverage.max", "fraction", 0.75, (75, 7.5, 2.5)),
    ):
        assert check(key, unit, right, row, document=row) == (None, None)
        for amount in others:
            assert check(key, unit, amount, row, document=row)[0] == wrong, amount
    for words in ("66.5 per cent of the plot", "66.5 percent of the plot", "66.5 per-cent of plot"):
        quote = "The coverage is at most " + words
        assert check("coverage.max", "fraction", 0.665, quote, document=quote) == (None, None)
    # A ratio printed as a number is read as before, and no length is read from a share.
    plain_ratio = "The floor area ratio shall be 1.45 on all plots"
    assert check("far.base", "ratio", 1.45, plain_ratio, document=plain_ratio) == (None, None)
    assert check("height.max", "m", 1.45, row, document=row)[0] == wrong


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


def test_a_pdf_is_read_only_until_it_is_too_long_or_too_slow(monkeypatch):
    """The limits hold page by page: of 100 pages of 10 letters three pass 25 letters, and with a
    clock that goes 10 seconds a page the reading ends after the seconds allowed."""
    from api.documents import reader
    from api.research import sources

    read = []

    def pages(data, most):
        for n in range(100):
            read.append(n)
            yield "x" * 10

    monkeypatch.setattr(reader, "each_page", pages)
    assert len(sources.pdf_text(b"")) == 100 * 11 - 1
    read.clear()
    monkeypatch.setattr(sources, "MAX_TEXT", 25)
    with pytest.raises(sources.Unreadable):
        sources.pdf_text(b"")
    assert len(read) == 3
    read.clear()
    monkeypatch.setattr(sources, "MAX_TEXT", 10**6)
    clock = iter(range(0, 10**6, 10))
    monkeypatch.setattr(sources.time, "monotonic", lambda: next(clock))
    with pytest.raises(sources.Unreadable):
        sources.pdf_text(b"")
    assert len(read) == sources.READ_SECONDS // 10 + 1


def _one_heavy_page(steps):
    """A PDF of one page whose text takes long to work out: `steps` pieces, one after the other."""
    from pypdf import PdfWriter
    from pypdf.generic import DictionaryObject, NameObject, StreamObject

    writer = PdfWriter()
    page = writer.add_blank_page(width=100, height=100)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    fonts = DictionaryObject({NameObject("/F1"): writer._add_object(font)})
    page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"): fonts})
    drawn = StreamObject()
    drawn.set_data(b"BT /F1 9 Tf 1 0 0 1 5 5 Tm (Height 15 m.) Tj ET\n" * steps)
    page[NameObject("/Contents")] = writer._add_object(drawn)
    data = io.BytesIO()
    writer.write(data)
    return data.getvalue()


def test_one_page_that_takes_too_long_is_given_up(monkeypatch):
    """Backlog 174: the time is looked at between two pages, and one page may take minutes. The
    reading stands in a program of its own, which is ended when its time is over."""
    from api.research import sources

    short = _one_heavy_page(2)
    assert "Height 15 m." in sources.document_text("bye-laws.pdf", short)
    heavy = _one_heavy_page(400_000)
    # Far less than this page takes on any computer (3 to 5 seconds on the one it was written on).
    monkeypatch.setattr(sources, "READ_SECONDS", 0.5)
    began = time.monotonic()
    with pytest.raises(sources.Unreadable, match="too slow to read"):
        sources.document_text("bye-laws.pdf", heavy)
    assert time.monotonic() - began < 10


def test_the_reading_apart_says_why_as_before_and_is_given_no_secret(monkeypatch):
    from api.research import sources

    with pytest.raises(sources.Unreadable, match="PdfStreamError|PdfReadError"):
        sources.document_text("bye-laws.pdf", b"%PDF and nothing more")
    monkeypatch.setenv("ARCAZAR_TEST_SECRET", "not for the reader")
    kept = {k.upper() for k in sources.reader_environment()}
    assert "ARCAZAR_TEST_SECRET" not in kept
    assert not any("KEY" in k or "TOKEN" in k or "DATABASE" in k for k in kept)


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


def test_a_server_trickling_its_headers_is_cut_off_at_the_deadline(monkeypatch):
    """Security review: the deadline covers the whole exchange, headers included. A local test
    server (this computer only) sends one header byte every 0.2 s; with a deadline of 1 s the
    fetch ends in about 1 s, not when the server stops."""
    import threading
    import time

    from api.research import sources

    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    listener.listen(1)
    port = listener.getsockname()[1]
    stop = threading.Event()

    def serve():
        conn, _ = listener.accept()
        try:
            for byte in b"HTTP/1.1 200 OK\r\nX-Slow: " + b"a" * 200:
                if stop.is_set():
                    break
                conn.sendall(bytes([byte]))
                time.sleep(0.2)
        except OSError:
            pass
        finally:
            conn.close()

    thread = threading.Thread(target=serve, daemon=True)
    thread.start()
    target = sources.Target("local.test", "127.0.0.1", port, False, "/")
    started = time.monotonic()
    try:
        with pytest.raises(sources.Unreadable):
            sources._open(target, "/", time.monotonic() + 1.0)
        assert time.monotonic() - started < 3.0
    finally:
        stop.set()
        listener.close()


def test_a_secure_server_trickling_its_handshake_is_cut_off_at_the_deadline():
    """The same for https: a local server (this computer only) answers the TLS hello with a
    record header announcing 16 KB, then sends one byte every 0.2 s. The fetch ends at its
    deadline of 1 s. (Python's TLS layer bounds the whole handshake by one wait as well, so
    this guards the outcome; the timer's placement is guarded by the next test.)"""
    import threading
    import time

    from api.research import sources

    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    listener.listen(1)
    port = listener.getsockname()[1]
    stop = threading.Event()

    def serve():
        conn, _ = listener.accept()
        try:
            conn.recv(4096)  # the client's hello
            conn.sendall(bytes([0x16, 0x03, 0x03, 0x40, 0x00]))  # a handshake record, 16 KB
            while not stop.is_set():
                conn.sendall(b"\x00")
                time.sleep(0.2)
        except OSError:
            pass
        finally:
            conn.close()

    threading.Thread(target=serve, daemon=True).start()
    target = sources.Target("local.test", "127.0.0.1", port, True, "/")
    started = time.monotonic()
    try:
        with pytest.raises(sources.Unreadable):
            sources._open(target, "/", time.monotonic() + 1.0)
        assert time.monotonic() - started < 3.0
    finally:
        stop.set()
        listener.close()


def test_the_https_timer_is_armed_on_the_live_secure_connection(monkeypatch):
    """Security review: wrapping a connection for TLS moves it to a new object and leaves the
    old one empty, so a timer armed on the old one cuts nothing after the handshake. The timer
    must be armed on the secure connection itself, before its handshake."""
    import ssl
    import threading

    from api.research import sources

    armed = []
    real = sources._arm

    def watch(sock, deadline):
        armed.append((type(sock), sock.fileno()))
        return real(sock, deadline)

    monkeypatch.setattr(sources, "_arm", watch)
    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    listener.listen(1)
    held = []
    threading.Thread(target=lambda: held.append(listener.accept()), daemon=True).start()
    target = sources.Target("local.test", "127.0.0.1", listener.getsockname()[1], True, "/")
    import time

    try:
        with pytest.raises(sources.Unreadable):
            sources._open(target, "/", time.monotonic() + 0.5)
    finally:
        for conn, _ in held:
            conn.close()
        listener.close()
    assert len(armed) == 1
    kind, descriptor = armed[0]
    assert issubclass(kind, ssl.SSLSocket) and descriptor != -1
