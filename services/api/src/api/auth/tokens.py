"""Checks sign-in tokens: the only module that verifies with PyJWT (D-033).

A token is accepted only when its signature checks against the sign-in service's public key,
its issuer, audience and expiry are as configured, and it is an ID token of the configured
service: Cognito writes `token_use` "id" on its ID tokens; Google Identity Platform (D-037)
writes a `firebase` claim naming the sign-in method, which must be email and password, in the
project itself (no tenant). The subject must not be empty, and the sign-in time must not be in
the future. Every refusal is the same `TokenError`, whose message holds nothing of the token.

A sign-in service whose keys cannot be fetched is not a refusal: `KeysUnavailable` (B0.26).

The server verifies with `verify_async` (B0.13 R14): a key already in the cache is used at once,
and only a fetch from the sign-in service runs on a worker thread, so a slow key service holds
only the requests that need a new key, never the server's request loop. Fetches run on a small
pool of their own, so forged tokens with made-up key ids cannot take the threads that storage
and jobs share; a token that is not RS256 or names no key id is refused before any fetch.
"""

import asyncio
import json
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any, Protocol

import jwt

ALGORITHMS = ["RS256"]
LEEWAY_SECONDS = 30
SIGN_IN_SERVICES = ("cognito", "identity-platform")
KEY_FETCH_THREADS = 2
KEY_FETCH_TIMEOUT_SECONDS = 5


class TokenError(Exception):
    """The token was refused. The message never contains the token."""


class KeysUnavailable(Exception):
    """The sign-in service's keys could not be fetched, so nothing is known of the token."""


@dataclass(frozen=True)
class Claims:
    """Who signed in. `sign_in_time` is when they last authenticated, seconds since 1970."""

    subject: str
    email: str
    name: str
    sign_in_time: int


class KeySource(Protocol):
    def cached_key(self, token: str) -> Any:
        """The key for `token` if it is known without a network call; otherwise None."""

    def key_for(self, token: str) -> Any:
        """The public key that should have signed `token`. May fetch over the network;
        `KeysUnavailable` when that cannot be reached."""


class JwksKeys:
    """The keys the sign-in service publishes at its JWKS address, cached for an hour.

    Only the key set is cached: PyJWT's per-key cache never expires, so a key the service has
    withdrawn would stay valid for the life of the process."""

    def __init__(self, url: str) -> None:
        self._client = jwt.PyJWKClient(
            url, cache_keys=False, lifespan=3600, timeout=KEY_FETCH_TIMEOUT_SECONDS
        )

    def cached_key(self, token: str) -> Any:
        """Reads the cached key set without the client's lock, which a fetch holds."""
        kid = jwt.get_unverified_header(token).get("kid")
        cache = self._client.jwk_set_cache
        found = cache.get() if cache is not None else None
        for key in found.keys if found is not None else []:
            if key.key_id and key.key_id == kid and key.public_key_use in ("sig", None):
                return key.key
        return None

    def key_for(self, token: str) -> Any:
        try:
            return self._client.get_signing_key_from_jwt(token).key
        except (
            jwt.PyJWKClientConnectionError,
            OSError,  # a reset connection, which PyJWT does not wrap
            json.JSONDecodeError,  # an answer that is no key set, such as a gateway's page
            jwt.PyJWKSetError,  # or JSON that holds no key
        ):
            raise KeysUnavailable("the sign-in service's keys could not be fetched") from None


class StaticKeys:
    """One known public key: the local test issuer's."""

    def __init__(self, public_key: Any) -> None:
        self._key = public_key

    def cached_key(self, token: str) -> Any:
        return self._key

    def key_for(self, token: str) -> Any:
        return self._key


class Verifier:
    def __init__(
        self, issuer: str, audience: str, keys: KeySource, service: str = "cognito"
    ) -> None:
        if service not in SIGN_IN_SERVICES:
            raise ValueError("unknown sign-in service")
        self._service = service
        self._issuer = issuer
        self._audience = audience
        self._keys = keys
        self._fetchers = ThreadPoolExecutor(KEY_FETCH_THREADS, thread_name_prefix="sign-in-keys")

    def verify(self, token: str) -> Claims:
        """Checks `token`, fetching its key if needed. Blocks while it fetches."""
        try:
            key = self._keys.key_for(token)
        except KeysUnavailable:
            raise
        except Exception:
            raise TokenError("the sign-in token is not valid") from None
        return self._check(token, key)

    async def verify_async(self, token: str) -> Claims:
        """Checks `token` without blocking the event loop: a key fetch runs on a worker thread."""
        try:
            header = jwt.get_unverified_header(token)
            if header.get("alg") not in ALGORITHMS or not header.get("kid"):
                raise TokenError("the sign-in token is not valid")
            key = self._keys.cached_key(token)
            if key is None:
                loop = asyncio.get_running_loop()
                key = await loop.run_in_executor(self._fetchers, self._keys.key_for, token)
        except KeysUnavailable:
            raise
        except Exception:
            raise TokenError("the sign-in token is not valid") from None
        return self._check(token, key)

    def _check(self, token: str, key: Any) -> Claims:
        try:
            claims = jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                audience=self._audience,
                issuer=self._issuer,
                leeway=LEEWAY_SECONDS,
                options={"require": ["exp", "iat", "sub", "iss", "aud"]},
            )
        except Exception:
            raise TokenError("the sign-in token is not valid") from None
        subject = claims.get("sub")
        auth_time = claims.get("auth_time", claims["iat"])
        if (
            not self._is_id_token(claims)
            or not isinstance(subject, str)
            or not subject
            or not isinstance(auth_time, int)
            or auth_time > time.time() + LEEWAY_SECONDS
        ):
            raise TokenError("the sign-in token is not valid")
        email = str(claims.get("email", ""))
        return Claims(
            subject=claims["sub"],
            email=email,
            name=str(claims.get("name") or email),
            sign_in_time=int(claims.get("auth_time") or claims["iat"]),
        )

    def _is_id_token(self, claims: dict[str, Any]) -> bool:
        if self._service == "cognito":
            return claims.get("token_use") == "id"
        firebase = claims.get("firebase")
        return (
            isinstance(firebase, dict)
            and firebase.get("sign_in_provider") == "password"
            and "tenant" not in firebase
        )
