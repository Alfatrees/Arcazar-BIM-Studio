"""Checks sign-in tokens: the only module that verifies with PyJWT (D-033).

A token is accepted only when its signature checks against the sign-in service's public key,
its issuer, audience and expiry are as configured, and it is an ID token of the configured
service: Cognito writes `token_use` "id" on its ID tokens; Google Identity Platform (D-037)
writes a `firebase` claim naming the sign-in method, which must be email and password, in the
project itself (no tenant). The subject must not be empty, and the sign-in time must not be in
the future. Every refusal is the same `TokenError`, whose message holds nothing of the token.
"""

import time
from dataclasses import dataclass
from typing import Any, Protocol

import jwt

ALGORITHMS = ["RS256"]
LEEWAY_SECONDS = 30
SIGN_IN_SERVICES = ("cognito", "identity-platform")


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
    def __init__(
        self, issuer: str, audience: str, keys: KeySource, service: str = "cognito"
    ) -> None:
        if service not in SIGN_IN_SERVICES:
            raise ValueError("unknown sign-in service")
        self._service = service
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
