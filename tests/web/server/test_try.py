"""B0.5 T26: `just try` opens the application in the person's own browser once the server answers."""

import socket
import threading
import time

from web.server.harness import open_when_ready


def test_the_browser_opens_only_once_the_server_answers() -> None:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    opened: list[str] = []
    listening = threading.Event()

    def serve_later() -> None:
        time.sleep(0.3)
        with socket.socket() as server:
            server.bind(("127.0.0.1", port))
            server.listen()
            listening.set()
            server.settimeout(5)
            try:
                server.accept()[0].close()
            except TimeoutError:
                pass

    threading.Thread(target=serve_later, daemon=True).start()
    url = f"http://127.0.0.1:{port}"
    open_when_ready(url, port, opened.append, timeout_s=5)
    assert listening.is_set()
    assert opened == [url]


def test_nothing_opens_when_the_server_never_answers() -> None:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    opened: list[str] = []
    open_when_ready(f"http://127.0.0.1:{port}", port, opened.append, timeout_s=0.5)
    assert opened == []
