"""V1: sign-in through the hosted service's tokens; only a valid token is accepted (R1).

The local test issuer signs tokens with a key made at test time (specification section 8). The
verifier is the one the server uses, given the issuer's public key instead of a key address.
"""

import time

import pytest
from server_kit import AUDIENCE, ISSUER


def _verifier(issuer):
    from api.auth.tokens import Verifier

    return Verifier(ISSUER, AUDIENCE, issuer.key_source())


def test_a_valid_token_is_accepted(issuer):
    claims = _verifier(issuer).verify(issuer.token("person-1", email="p1@example.org"))
    assert claims.subject == "person-1"
    assert claims.email == "p1@example.org"


@pytest.mark.parametrize(
    "case",
    [
        "expired",
        "other issuer",
        "wrong audience",
        "other key",
        "not yet valid",
        "access token",
        "no expiry",
        "unsigned",
    ],
)
def test_every_other_token_is_refused(issuer, case):
    from api.auth.local_issuer import LocalIssuer
    from api.auth.tokens import TokenError

    now = int(time.time())
    token = {
        "expired": lambda: issuer.token("p", email="p@x.org", expires_at=now - 60),
        "other issuer": lambda: issuer.token("p", email="p@x.org", iss="https://other.invalid"),
        "wrong audience": lambda: issuer.token("p", email="p@x.org", aud="someone-else"),
        "other key": lambda: LocalIssuer(ISSUER, AUDIENCE).token("p", email="p@x.org"),
        "not yet valid": lambda: issuer.token("p", email="p@x.org", not_before=now + 3600),
        "access token": lambda: issuer.token("p", email="p@x.org", token_use="access"),
        "no expiry": lambda: issuer.token("p", email="p@x.org", expires_at=None),
        "unsigned": lambda: issuer.unsigned_token("p", email="p@x.org"),
    }[case]()
    with pytest.raises(TokenError):
        _verifier(issuer).verify(token)


IDENTITY_PLATFORM = "identity-platform"


def _google_verifier(issuer):
    from api.auth.tokens import Verifier

    return Verifier(ISSUER, AUDIENCE, issuer.key_source(), service=IDENTITY_PLATFORM)


def test_an_identity_platform_token_is_accepted_by_its_verifier(issuer):
    """D-037: Google Identity Platform's ID tokens carry no `token_use`; they carry a
    `firebase` claim naming the sign-in method."""
    token = issuer.token("person-1", email="p1@example.org", service=IDENTITY_PLATFORM)
    claims = _google_verifier(issuer).verify(token)
    assert claims.subject == "person-1"
    assert claims.email == "p1@example.org"


@pytest.mark.parametrize(
    "case",
    [
        "expired",
        "other issuer",
        "wrong audience",
        "other key",
        "not yet valid",
        "cognito-shaped token",
        "no expiry",
        "unsigned",
    ],
)
def test_the_identity_platform_verifier_refuses_every_other_token(issuer, case):
    from api.auth.local_issuer import LocalIssuer
    from api.auth.tokens import TokenError

    now = int(time.time())
    g = {"email": "p@x.org", "service": IDENTITY_PLATFORM}
    token = {
        "expired": lambda: issuer.token("p", expires_at=now - 60, **g),
        "other issuer": lambda: issuer.token("p", iss="https://other.invalid", **g),
        "wrong audience": lambda: issuer.token("p", aud="someone-else", **g),
        "other key": lambda: LocalIssuer(ISSUER, AUDIENCE).token("p", **g),
        "not yet valid": lambda: issuer.token("p", not_before=now + 3600, **g),
        "cognito-shaped token": lambda: issuer.token("p", email="p@x.org"),
        "no expiry": lambda: issuer.token("p", expires_at=None, **g),
        "unsigned": lambda: issuer.unsigned_token("p", email="p@x.org"),
    }[case]()
    with pytest.raises(TokenError):
        _google_verifier(issuer).verify(token)


@pytest.mark.parametrize(
    "extra",
    [
        {"firebase": {"sign_in_provider": "anonymous", "identities": {}}},
        {"firebase": {"sign_in_provider": "custom", "identities": {}}},
        {"firebase": {"sign_in_provider": "password", "tenant": "t-1", "identities": {}}},
        {"sub": ""},
        {"auth_time": int(time.time()) + 3600},
    ],
    ids=["anonymous", "custom token", "tenant", "empty subject", "sign-in time ahead"],
)
def test_the_identity_platform_verifier_refuses_what_d037_does_not_allow(issuer, extra):
    """Review finding 4 (D-037): only email-and-password sign-ins of the project itself, with
    a subject and a sign-in time that is not in the future, as Google's checks require."""
    from api.auth.tokens import TokenError

    token = issuer.token("p", email="p@x.org", service=IDENTITY_PLATFORM, extra=extra)
    with pytest.raises(TokenError):
        _google_verifier(issuer).verify(token)


def test_the_cognito_verifier_refuses_an_identity_platform_token(issuer):
    from api.auth.tokens import TokenError

    token = issuer.token("p", email="p@x.org", service=IDENTITY_PLATFORM)
    with pytest.raises(TokenError):
        _verifier(issuer).verify(token)


def test_an_unknown_sign_in_service_is_refused_when_the_verifier_is_made(issuer):
    from api.auth.tokens import Verifier

    with pytest.raises(ValueError):
        Verifier(ISSUER, AUDIENCE, issuer.key_source(), service="other")


@pytest.mark.database
def test_signing_in_twice_reaches_the_same_account_and_stores_no_password(
    server, issuer, server_env
):
    first = issuer.token("person-1", email="p1@example.org", name="Person One")
    me = server.get("/api/v1/me", headers={"Authorization": f"Bearer {first}"})
    assert me.status_code == 200, me.text
    again = issuer.token("person-1", email="p1@example.org", name="Person One")
    me2 = server.get("/api/v1/me", headers={"Authorization": f"Bearer {again}"})
    assert me2.json()["account"] == me.json()["account"]
    other = issuer.token("person-2", email="p2@example.org")
    me3 = server.get("/api/v1/me", headers={"Authorization": f"Bearer {other}"})
    assert me3.json()["account"] != me.json()["account"]
    columns = {
        r["column_name"]
        for r in server_env.admin(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = 'app'"
        )
    }
    assert not {c for c in columns if "pass" in c or "secret" in c or "hash" == c}
    events = server_env.admin("SELECT event FROM app.audit_log WHERE event = 'sign_in'")
    assert len(events) >= 1
