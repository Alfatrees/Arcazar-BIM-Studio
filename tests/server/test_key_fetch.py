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
