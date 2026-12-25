"""B0.13 V11 (R14): a slow sign-in key service delays only the request that needs a new key.

The key source is made to take 2 s for a token whose key id it has not seen, as a fetch from the
sign-in service's key address would. While that request waits, 10 requests whose token has the
known key and 10 to the health route must each answer in under 250 ms (specification section 8:
250 ms is the default that shows a blocked request loop clearly on a busy machine).
"""

import threading
import time
from typing import Any

import jwt
import pytest
from server_kit import AUDIENCE, ISSUER

SLOW_SECONDS = 2.0
BUDGET_MS = 250.0


class SlowForUnknownKey:
    """Answers the known key at once; takes `SLOW_SECONDS` for any other key id."""

    def __init__(self, known_kid: str, key: Any) -> None:
        self._kid = known_kid
        self._key = key
        self.waiting = threading.Event()

    def cached_key(self, token: str) -> Any:
        """The known key is the one already in the cache."""
        return self._key if jwt.get_unverified_header(token).get("kid") == self._kid else None

    def key_for(self, token: str) -> Any:
        if jwt.get_unverified_header(token).get("kid") != self._kid:
            self.waiting.set()
            time.sleep(SLOW_SECONDS)
        return self._key


@pytest.mark.database
def test_v11_a_slow_key_fetch_does_not_hold_other_requests(server_env, issuer):
    from api.auth.local_issuer import LocalIssuer
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer

    known = issuer.token("subject-a", email="a@example.org")
    keys = SlowForUnknownKey(
        jwt.get_unverified_header(known)["kid"], issuer.key_source().key_for(known)
    )
    unknown = LocalIssuer(ISSUER, AUDIENCE).token("stranger", email="s@example.org")
    signed = {"Authorization": f"Bearer {known}"}

    with TestClient(create_app(server_env.settings(), key_source=keys)) as client:
        assert client.get("/api/v1/me", headers=signed).status_code == 200
        assert client.get("/api/v1/health").status_code == 200

        slow: dict[str, Any] = {}

        def send_slow() -> None:
            slow["status"] = client.get(
                "/api/v1/me", headers={"Authorization": f"Bearer {unknown}"}
            ).status_code

        waiter = threading.Thread(target=send_slow)
        slow_start = time.perf_counter()
        waiter.start()
        assert keys.waiting.wait(5), "the slow request never reached the key source"

        times: list[tuple[str, float]] = []
        for path, headers in [("/api/v1/me", signed)] * 10 + [("/api/v1/health", {})] * 10:
            start = time.perf_counter()
            answer = client.get(path, headers=headers)
            times.append((path, (time.perf_counter() - start) * 1000))
            assert answer.status_code == 200, (path, answer.status_code)
        still_waiting = waiter.is_alive()
        waited = time.perf_counter() - slow_start
        waiter.join(10)

    print(
        f"V11: while a key fetch took {SLOW_SECONDS} s, 20 requests: slowest "
        f"{max(ms for _, ms in times):.1f} ms; budget {BUDGET_MS} ms each"
    )
    over = [(p, round(ms, 1)) for p, ms in times if ms >= BUDGET_MS]
    assert over == [], f"requests over {BUDGET_MS} ms while the key fetch waited: {over}"
    assert still_waiting, f"the 20 requests ended only after the slow one ({waited:.2f} s)"
    assert slow["status"] == 401


def test_the_cached_key_is_read_while_a_fetch_holds_the_clients_lock(issuer):
    """`JwksKeys.cached_key` answers from the cached key set alone: no network call, and no wait
    for the lock that PyJWT's client holds during a fetch. An unknown key id, or an empty cache,
    answers None, which sends the request to the worker thread."""
    from api.auth.local_issuer import LocalIssuer
    from api.auth.tokens import JwksKeys

    token = issuer.token("subject-a", email="a@example.org")
    public = issuer.key_source().key_for(token)
    kid = jwt.get_unverified_header(token)["kid"]
    keys = JwksKeys("https://sign-in.invalid/keys")
    assert keys.cached_key(token) is None
    jwk = {**jwt.algorithms.RSAAlgorithm.to_jwk(public, as_dict=True), "kid": kid, "use": "sig"}
    keys._client.jwk_set_cache.put({"keys": [jwk]})
    stranger = LocalIssuer(ISSUER, AUDIENCE)
    with keys._client._client_lock:
        found: dict[str, Any] = {}
        reader = threading.Thread(
            target=lambda: found.update(
                key=keys.cached_key(token),
                other=keys.cached_key(stranger.token("s", email="s@example.org")),
            )
        )
        reader.start()
        reader.join(2)
        assert not reader.is_alive(), "cached_key waited for the client's lock"
    assert found["key"].public_numbers() == public.public_numbers()
    assert found["other"] is None


class CountingSlowKeys:
    """Every key is unknown; each fetch takes 0.3 s and records how many run at once, on which
    threads."""

    def __init__(self, key: Any) -> None:
        self._key = key
        self._lock = threading.Lock()
        self.running = 0
        self.most = 0
        self.calls = 0
        self.threads: set[str] = set()

    def cached_key(self, token: str) -> Any:
        return None

    def key_for(self, token: str) -> Any:
        with self._lock:
            self.calls += 1
            self.running += 1
            self.most = max(self.most, self.running)
            self.threads.add(threading.current_thread().name)
        time.sleep(0.3)
        with self._lock:
            self.running -= 1
        return self._key


def test_key_fetches_run_on_a_small_pool_of_their_own(issuer):
    """Review of T5: forged tokens with made-up key ids must not take every shared worker thread.
    Eight fetches at once run at most `KEY_FETCH_THREADS` at a time, on the sign-in key pool, and
    every forged token is still refused."""
    import asyncio

    from api.auth.local_issuer import LocalIssuer
    from api.auth.tokens import KEY_FETCH_THREADS, TokenError, Verifier

    known = issuer.token("subject-a", email="a@example.org")
    keys = CountingSlowKeys(issuer.key_source().key_for(known))
    verifier = Verifier(ISSUER, AUDIENCE, keys)
    forged = [LocalIssuer(ISSUER, AUDIENCE).token(f"s{i}", email="s@example.org") for i in range(8)]

    async def all_at_once() -> list[Any]:
        return await asyncio.gather(
            *(verifier.verify_async(t) for t in forged), return_exceptions=True
        )

    results = asyncio.run(all_at_once())
    assert all(isinstance(r, TokenError) for r in results), results
    assert keys.calls == 8
    assert 1 <= keys.most <= KEY_FETCH_THREADS <= 4, keys.most
    assert all(name.startswith("sign-in-keys") for name in keys.threads), keys.threads


def test_a_token_of_another_algorithm_or_without_a_key_id_is_refused_before_any_fetch(issuer):
    """Review of T5: only RS256 tokens that name a key id may cause a key fetch."""
    import asyncio
    import base64
    import json

    from api.auth.tokens import TokenError, Verifier

    known = issuer.token("subject-a", email="a@example.org")
    keys = CountingSlowKeys(issuer.key_source().key_for(known))
    verifier = Verifier(ISSUER, AUDIENCE, keys)

    def part(value: dict[str, Any]) -> str:
        return base64.urlsafe_b64encode(json.dumps(value).encode()).rstrip(b"=").decode()

    body = part({"sub": "s", "iss": ISSUER, "aud": AUDIENCE})
    no_kid = f"{part({'alg': 'RS256', 'typ': 'JWT'})}.{body}.c2ln"
    other_alg = jwt.encode(
        {"sub": "s"},
        "a-long-enough-test-secret-0123456789",
        algorithm="HS256",
        headers={"kid": "made-up"},
    )
    for token in (no_kid, other_alg, "not-a-token"):
        with pytest.raises(TokenError):
            asyncio.run(verifier.verify_async(token))
    assert keys.calls == 0


def test_the_jwks_client_keeps_no_retired_key_and_gives_up_after_5_seconds():
    """Review of T5: PyJWT's per-key cache never expires, so a key removed from the published set
    would stay valid for the life of the process; the key-set cache (an hour) is the only cache.
    A key fetch gives up after 5 s instead of PyJWT's 30 s."""
    from api.auth.tokens import JwksKeys

    client = JwksKeys("https://sign-in.invalid/keys")._client
    assert not hasattr(client.get_signing_key, "cache_info")
    assert client.jwk_set_cache is not None
    assert client.timeout == 5


def test_a_cached_key_without_a_key_id_matches_no_token(issuer):
    """Review of T5: as PyJWT's own filter, a published key must name its key id to be used."""
    from api.auth.tokens import JwksKeys

    token = issuer.token("subject-a", email="a@example.org")
    public = issuer.key_source().key_for(token)
    keys = JwksKeys("https://sign-in.invalid/keys")
    jwk = {**jwt.algorithms.RSAAlgorithm.to_jwk(public, as_dict=True), "use": "sig"}
    keys._client.jwk_set_cache.put({"keys": [jwk]})
    headless = jwt.encode({"sub": "s"}, "a-long-enough-test-secret-0123456789", algorithm="HS256")
    assert keys.cached_key(headless) is None


@pytest.mark.database
def test_b026_a_key_service_that_cannot_be_reached_is_said_so_and_not_signed_out(
    server_env, issuer
):
    """Backlog 56: with the key service down a signed-in person is told to try again (503), not
    that they are not signed in (401). Reached, a key id it does not publish stays 401."""
    import json
    import socket
    import struct
    import sys
    from http.server import BaseHTTPRequestHandler, HTTPServer

    from api.auth.local_issuer import LocalIssuer
    from api.auth.tokens import JwksKeys
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer

    token = issuer.token("subject-a", email="a@example.org")
    public = issuer.key_source().key_for(token)
    kid = jwt.get_unverified_header(token)["kid"]
    jwk = {**jwt.algorithms.RSAAlgorithm.to_jwk(public, as_dict=True), "kid": kid, "use": "sig"}
    published = json.dumps({"keys": [jwk]}).encode()
    fault = ""

    class Keys(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            if fault == "reset":  # closed with a reset, no answer at all
                linger = struct.pack("hh" if sys.platform == "win32" else "ii", 1, 0)
                self.connection.setsockopt(socket.SOL_SOCKET, socket.SO_LINGER, linger)
                self.connection.close()
                return
            self.send_response(200)
            if fault:
                self.end_headers()
                html = b"<html>Down for maintenance</html>"
                self.wfile.write(b'{"keys": []}' if fault == "no key" else html)
                return
            self.end_headers()
            self.wfile.write(published)

        def log_message(self, format: str, *args: Any) -> None:
            pass

    service = HTTPServer(("127.0.0.1", 0), Keys)
    keys = JwksKeys(f"http://127.0.0.1:{service.server_port}/keys")
    keys._client.timeout = 1  # nothing answers yet: the service is bound but not serving

    def me(client: Any, sent: str) -> Any:
        return client.get("/api/v1/me", headers={"Authorization": f"Bearer {sent}"})

    with TestClient(create_app(server_env.settings(), key_source=keys)) as client:
        down = me(client, token)
        assert down.status_code == 503, down.text
        assert down.json()["error"]["code"] == "server.accounts.keys_unavailable"
        assert "try again" in down.json()["error"]["message"].lower()
        assert down.json()["error"]["request_id"]

        serving = threading.Thread(target=service.serve_forever, daemon=True)
        serving.start()
        try:
            for fault in ("reset", "a page that is no key set", "no key"):
                broken = me(client, token)
                assert broken.status_code == 503, (fault, broken.text)
                assert broken.json()["error"]["code"] == "server.accounts.keys_unavailable"
            fault = ""
            assert me(client, token).status_code == 200
            stranger = LocalIssuer(ISSUER, AUDIENCE).token("s", email="s@example.org")
            unknown = me(client, stranger)
            assert unknown.status_code == 401
            assert unknown.json()["error"]["code"] == "not_signed_in"
        finally:
            service.shutdown()
            service.server_close()
