"""B0.29 R4, R5; V2: a person's key is sealed before it is stored, is never sent back, and is of
one account only. The key and the sealing key are invented; the provider is a stand-in on this
computer (`provider_kit`)."""

import asyncio
import base64
import io
import logging
import zipfile

import pytest
from api.jobs.worker import run_pending
from provider_kit import KEY, OTHER_KEY
from server_kit import create_project

pytestmark = pytest.mark.database


def _everything(env) -> bytes:
    """The whole database as text, as a backup holds it."""
    tables = env.admin(
        "SELECT schemaname || '.' || quote_ident(tablename) AS t FROM pg_tables"
        " WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
    )
    return "\n".join(
        str(r["row"]) for t in tables for r in env.admin(f"SELECT x::text AS row FROM {t['t']} x")
    ).encode()


def _forms(secret: str) -> list[bytes]:
    """The secret as it could stand somewhere: as it is, in hex, in base 64."""
    raw = secret.encode()
    return [raw, raw.hex().encode(), base64.b64encode(raw).rstrip(b"=")]


def test_a_key_is_found_nowhere_in_the_clear(keyed, server_env, person, caplog):
    caplog.set_level(logging.DEBUG)
    a = person("a")
    project = create_project(a, "P")
    answers = [
        a("PUT", "/ai/keys/anthropic", json={"key": KEY}),
        a("GET", "/ai/settings"),
        a("POST", "/ai/keys/anthropic/test"),
        a("PUT", "/ai/keys/anthropic", json={"key": KEY + " with words"}),
        a("PUT", "/ai/keys/anthropic", json={"key": [KEY]}),
        a("PUT", "/ai/keys/anthropic", json={"key": OTHER_KEY, KEY: 1}),
        a("POST", f"/projects/{project}/export", json={}),
        a("GET", "/ai-model"),
    ]
    assert [r.status_code for r in answers] == [200, 200, 200, 422, 422, 422, 202, 200]
    seen = answers[1].json()["keys"][0]
    assert (seen["last_four"], seen["test"]) == (KEY[-4:], "ok")
    # The export itself, unpacked: every file of it and every name.
    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    job = answers[6].json()["job"]["id"]
    packed = a.ok("GET", f"/projects/{project}/jobs/{job}/result")
    with zipfile.ZipFile(io.BytesIO(packed)) as z:
        assert "manifest.json" in z.namelist()
        export = b"".join(n.encode() + z.read(n) for n in z.namelist())
    said = "".join(r.text + str(r.headers) for r in answers).encode()
    logged = "".join(r.getMessage() + str(r.__dict__) for r in caplog.records).encode()
    stored = _everything(server_env)
    assert KEY[-4:].encode() in stored  # the search does read the table of keys
    for place in (said, logged, stored, export):
        for form in _forms(KEY):
            assert form not in place
    seal = keyed.settings.seal_key
    assert seal.encode() not in stored + said + logged + export
    assert base64.b64decode(seal).hex().encode() not in stored + said + logged + export


def test_a_key_is_of_one_account(keyed, server_env, person):
    a, b = person("a"), person("b")
    a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    assert b.ok("GET", "/ai/settings")["keys"] == []
    for method, path in (("POST", "/ai/keys/anthropic/test"), ("DELETE", "/ai/keys/anthropic")):
        assert b(method, path).status_code == 404
    assert len(a.ok("GET", "/ai/settings")["keys"]) == 1
    # A row copied by hand to the other account does not open there.
    server_env.admin(
        "INSERT INTO app.ai_keys SELECT u.account_id, k.provider, k.key_id, k.sealed,"
        " k.last_four, u.user_id, k.added_at, k.test, k.tested_at, k.last_used_at"
        " FROM app.ai_keys k, app.users u WHERE u.subject = 'b'"
    )
    answer = b("POST", "/ai/keys/anthropic/test")
    assert (answer.status_code, answer.json()["error"]["code"]) == (
        409,
        "server.gateway.key_unreadable",
    )
    assert keyed.provider.keys_seen == [KEY]


def test_a_refused_key_is_not_kept_and_the_old_one_stays(keyed, person):
    a = person("a")
    a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    answer = a("PUT", "/ai/keys/anthropic", json={"key": "sk-ant-invented-refused-0000"})
    assert (answer.status_code, answer.json()["error"]["code"]) == (
        422,
        "server.gateway.key_refused",
    )
    assert a.ok("GET", "/ai/settings")["keys"][0]["last_four"] == KEY[-4:]


def test_a_key_is_kept_untested_while_the_provider_is_down(keyed, person):
    a = person("a")
    keyed.provider.down = True
    assert a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})["key"]["test"] is None
    keyed.provider.down = False
    assert a.ok("POST", "/ai/keys/anthropic/test")["key"]["test"] == "ok"
    # A test costs nothing: it asked only for the list of models.
    assert {path for _, path in keyed.provider.asked} == {"/v1/models"}


def test_a_key_replaced_and_removed(keyed, server_env, person):
    a = person("a")
    a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    a.ok("PUT", "/ai/keys/anthropic", json={"key": OTHER_KEY})
    assert [k["last_four"] for k in a.ok("GET", "/ai/settings")["keys"]] == [OTHER_KEY[-4:]]
    a.ok("DELETE", "/ai/keys/anthropic")
    assert a.ok("GET", "/ai/settings")["keys"] == []
    assert server_env.admin("SELECT count(*) AS n FROM app.ai_keys")[0]["n"] == 0


def test_without_the_sealing_key_no_key_is_taken(server, person):
    a = person("a")
    assert a.ok("GET", "/ai/settings")["keeps_keys"] is False
    answer = a("PUT", "/ai/keys/anthropic", json={"key": KEY})
    assert (answer.status_code, answer.json()["error"]["code"]) == (
        503,
        "server.gateway.no_seal",
    )


def test_what_is_sealed_opens_only_where_it_belongs():
    from api.auth.seal import Unreadable, opened, sealed

    one, two = (base64.b64encode(bytes([n]) * 32).decode() for n in (1, 2))
    box = sealed(one, "secret", "account-a", "anthropic", "id")
    assert opened(one, box, "account-a", "anthropic", "id") == "secret"
    assert sealed(one, "secret", "account-a", "anthropic", "id") != box
    wrong = [
        (two, box, ("account-a", "anthropic", "id")),
        (one, box, ("account-b", "anthropic", "id")),
        (one, box, ("account-a", "anthropic", "other")),
        # The parts are kept apart: moving a sign from one to the next is another place.
        (one, box, ("account-aa", "nthropic", "id")),
        (one, box[:-1] + bytes([box[-1] ^ 1]), ("account-a", "anthropic", "id")),
        (one, b"", ("account-a", "anthropic", "id")),
    ]
    for key, what, place in wrong:
        with pytest.raises(Unreadable):
            opened(key, what, *place)


def test_the_sealing_key_comes_from_the_environment_and_is_checked():
    from api.config import ConfigError, Settings

    good = base64.b64encode(b"k" * 32).decode()
    base = {
        "ARCAZAR_DATABASE_URL": "postgresql://u@h/d",
        "ARCAZAR_STORAGE": "s3:bucket",
        "ARCAZAR_ISSUER": "i",
        "ARCAZAR_AUDIENCE": "a",
        "ARCAZAR_JWKS_URL": "https://example.invalid/jwks",
    }
    found = Settings.from_env({**base, "ARCAZAR_SEAL_KEY": good})
    assert found.seal_key == good
    assert good in found.secrets
    assert good not in repr(found)
    # The provider's address is no setting: nobody sends keys elsewhere by the environment.
    named = Settings.from_env({**base, "ANTHROPIC_BASE_URL": "https://example.invalid"})
    assert named.provider_url == "https://api.anthropic.com"
    for bad in ("short", base64.b64encode(b"k" * 16).decode(), "é" * 44):
        with pytest.raises(ConfigError, match="ARCAZAR_SEAL_KEY") as error:
            Settings.from_env({**base, "ARCAZAR_SEAL_KEY": bad})
        assert bad not in str(error.value)


def test_no_header_of_this_computer_goes_with_a_request(keyed, person, monkeypatch):
    """The provider's library reads headers from the environment: one could put another key in
    place of the person's."""
    named = "Authorization: Bearer another-key\nx-api-key: another-key\nx-own: yes"
    monkeypatch.setenv("ANTHROPIC_CUSTOM_HEADERS", named)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "another-key")
    person("a").ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    assert keyed.provider.keys_seen == [KEY]
    for headers in keyed.provider.headers:
        assert "another-key" not in str(headers) and "x-own" not in headers


def test_a_key_opens_however_its_account_is_written(keyed, server_env, person):
    """With hyphens, as the database shows an identity, or without, as the server does."""
    import asyncio
    import uuid

    from api.db import Database
    from api.gateway import keys

    person("a").ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    account = str(server_env.admin("SELECT account_id::text AS a FROM app.ai_keys")[0]["a"])

    async def read(written):
        db = Database(keyed.settings.database_url)
        await db.open()
        try:
            async with db.tx(account, None) as c:
                return await keys.read(c, keyed.settings, written, "anthropic")
        finally:
            await db.close()

    for written in (account, uuid.UUID(account).hex):
        assert asyncio.run(read(written)) == KEY
