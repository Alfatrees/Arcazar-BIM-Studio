"""Checks sign-in tokens: the only module that verifies with PyJWT (D-033).

A token is accepted only when its signature checks against the sign-in service's public key,
and its issuer, audience, expiry and `token_use` ("id", as Cognito writes on ID tokens) are as
configured. Every refusal is the same `TokenError`, whose message holds nothing of the token.
"""

from dataclasses import dataclass
from typing import Any, Protocol

import jwt

ALGORITHMS = ["RS256"]
LEEWAY_SECONDS = 30


class TokenError(Exception):
    """The token was refused. The message never contains the token."""


@dataclass(frozen=True)
class Claims:
    """Who signed in. `sign_in_time` is when they last authenticated, seconds since 1970."""

    subject: str
    email: str
    name: str
    sign_in_time: int


class KeySource(Protocol):
    def key_for(self, token: str) -> Any:
        """The public key that should have signed `token`."""


class JwksKeys:
    """The keys the sign-in service publishes at its JWKS address, cached for an hour."""

    def __init__(self, url: str) -> None:
        self._client = jwt.PyJWKClient(url, cache_keys=True, lifespan=3600)

    def key_for(self, token: str) -> Any:
        return self._client.get_signing_key_from_jwt(token).key


class StaticKeys:
    """One known public key: the local test issuer's."""

    def __init__(self, public_key: Any) -> None:
        self._key = public_key

    def key_for(self, token: str) -> Any:
        return self._key


class Verifier:
    def __init__(self, issuer: str, audience: str, keys: KeySource) -> None:
        self._issuer = issuer
        self._audience = audience
        self._keys = keys

    def verify(self, token: str) -> Claims:
        try:
            claims = jwt.decode(
                token,
                self._keys.key_for(token),
                algorithms=ALGORITHMS,
                audience=self._audience,
                issuer=self._issuer,
                leeway=LEEWAY_SECONDS,
                options={"require": ["exp", "iat", "sub", "iss", "aud"]},
            )
        except Exception:
            raise TokenError("the sign-in token is not valid") from None
        if claims.get("token_use") != "id" or not isinstance(claims.get("sub"), str):
            raise TokenError("the sign-in token is not valid")
        email = str(claims.get("email", ""))
        return Claims(
            subject=claims["sub"],
            email=email,
            name=str(claims.get("name") or email),
            sign_in_time=int(claims.get("auth_time") or claims["iat"]),
        )
