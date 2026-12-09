"""The local test issuer (D2): signs tokens shaped like the sign-in service's ID tokens (Cognito's,
or Google Identity Platform's with `service="identity-platform"`, D-037), with an
RSA key made when it is created, so automated tests need no account and no network.
Used only by tests and local development; the server is given its public key in place of the
service's key address."""

import time
import uuid
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

from api.auth.tokens import StaticKeys

_UNSET: Any = object()


class LocalIssuer:
    def __init__(self, issuer: str, audience: str) -> None:
        self.issuer = issuer
        self.audience = audience
        self._key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self._kid = uuid.uuid4().hex

    def key_source(self) -> StaticKeys:
        return StaticKeys(self._key.public_key())

    def _claims(
        self,
        subject: str,
        email: str,
        name: str | None,
        expires_at: Any,
        iss: str | None,
        aud: str | None,
        not_before: int | None,
        token_use: str,
        service: str = "cognito",
    ) -> dict[str, Any]:
        now = int(time.time())
        claims: dict[str, Any] = {
            "sub": subject,
            "email": email,
            "iss": iss or self.issuer,
            "aud": aud or self.audience,
            "iat": now,
            "auth_time": now,
            "jti": uuid.uuid4().hex,
        }
        if service == "cognito":
            claims["token_use"] = token_use
        else:
            claims["firebase"] = {"sign_in_provider": "password", "identities": {"email": [email]}}
        if name is not None:
            claims["name"] = name
        if expires_at is _UNSET:
            claims["exp"] = now + 600
        elif expires_at is not None:
            claims["exp"] = expires_at
        if not_before is not None:
            claims["nbf"] = not_before
        return claims

    def token(
        self,
        subject: str,
        *,
        email: str,
        name: str | None = None,
        expires_at: Any = _UNSET,
        iss: str | None = None,
        aud: str | None = None,
        not_before: int | None = None,
        token_use: str = "id",
        service: str = "cognito",
        extra: dict[str, Any] | None = None,
    ) -> str:
        """A signed token. `expires_at=None` leaves the expiry out. `extra` replaces claims."""
        claims = self._claims(
            subject, email, name, expires_at, iss, aud, not_before, token_use, service
        )
        claims.update(extra or {})
        return jwt.encode(claims, self._key, algorithm="RS256", headers={"kid": self._kid})

    def unsigned_token(self, subject: str, *, email: str) -> str:
        """A token with no signature at all (algorithm "none"), which must be refused."""
        claims = self._claims(subject, email, None, _UNSET, None, None, None, "id")
        return jwt.encode(claims, "", algorithm="none")
