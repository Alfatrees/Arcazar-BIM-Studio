"""B0.6 module J (R29, V30 server half): the operator's module switches. A screen module, such
as `web.rules`, is switched off for everyone or for one account by configuration; the page
reads `GET /switches` each time a project opens and leaves the module out. The rest of the
application goes on (the switch hides a module, it refuses nothing).
"""

from dataclasses import replace

import pytest

pytestmark = pytest.mark.database

BASE = {
    "ARCAZAR_DATABASE_URL": "postgresql://u@h/d",
    "ARCAZAR_STORAGE": "s3:bucket",
    "ARCAZAR_ISSUER": "i",
    "ARCAZAR_AUDIENCE": "a",
    "ARCAZAR_JWKS_URL": "https://example.invalid/jwks",
}


def account_of(caller):
    return caller.ok("GET", "/me")["account"]


def callers(settings, issuer, *subjects):
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - a server with switches set
    from server_kit import Caller

    client = TestClient(create_app(settings, key_source=issuer.key_source()))
    return client, [Caller(client, issuer.token(s, email=f"{s}@example.org")) for s in subjects]


def test_nothing_is_off_by_default(person):
    a = person("switch-a")
    assert a.ok("GET", "/switches") == {"off": []}


def test_a_module_switched_off_for_everyone(person, server_env, issuer):
    person("switch-a"), person("switch-b")
    settings = replace(server_env.settings(), modules_off=("web.rules",))
    client, (a, b) = callers(settings, issuer, "switch-a", "switch-b")
    with client:
        assert a.ok("GET", "/switches") == {"off": ["web.rules"]}
        assert b.ok("GET", "/switches") == {"off": ["web.rules"]}


def test_a_module_switched_off_for_one_account(person, server_env, issuer):
    one = account_of(person("switch-a"))
    person("switch-b")
    settings = replace(
        server_env.settings(), modules_off_accounts=(f"{one.replace('-', '')}:web.rules",)
    )
    client, (a, b) = callers(settings, issuer, "switch-a", "switch-b")
    with client:
        assert a.ok("GET", "/switches") == {"off": ["web.rules"]}
        assert b.ok("GET", "/switches") == {"off": []}


def test_the_switches_are_read_from_the_settings():
    from api.config import ConfigError, Settings

    assert Settings.from_env(BASE).modules_off == ()
    s = Settings.from_env(
        {
            **BASE,
            "ARCAZAR_MODULES_OFF": "web.rules",
            "ARCAZAR_MODULES_OFF_ACCOUNTS": "0193D000-0000-7000-8000-00000000000A:web.rules",
        }
    )
    assert s.modules_off == ("web.rules",)
    assert s.modules_off_accounts == ("0193d00000007000800000000000000a:web.rules",)
    with pytest.raises(ConfigError, match="ARCAZAR_MODULES_OFF"):
        Settings.from_env({**BASE, "ARCAZAR_MODULES_OFF": "rules; drop"})
    with pytest.raises(ConfigError, match="ARCAZAR_MODULES_OFF_ACCOUNTS"):
        Settings.from_env({**BASE, "ARCAZAR_MODULES_OFF_ACCOUNTS": "web.rules"})
    # Review finding 6: a part of an account's id would never match and would hide a typing
    # slip, so the whole id is asked for: 32 hexadecimal digits.
    with pytest.raises(ConfigError, match="ARCAZAR_MODULES_OFF_ACCOUNTS"):
        Settings.from_env({**BASE, "ARCAZAR_MODULES_OFF_ACCOUNTS": "0b2faa:web.rules"})
