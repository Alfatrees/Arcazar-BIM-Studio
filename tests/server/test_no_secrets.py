"""V12 (part two; part one is `just secrets`): no configured secret value, and no sign-in
token, appears in a log line or an error answer (R12). Configuration comes from the
environment, and a missing setting is named without its value.
"""

import logging

import pytest
from server_kit import create_project


def test_settings_come_from_the_environment_and_name_what_is_missing():
    from api.config import ConfigError, Settings

    env = {
        "ARCAZAR_DATABASE_URL": "postgresql://arcazar_app:pw-123-secret@db.invalid/arcazar",
        "ARCAZAR_ISSUER": "https://issuer.invalid",
        "ARCAZAR_AUDIENCE": "client",
        "ARCAZAR_JWKS_URL": "https://issuer.invalid/jwks.json",
        "ARCAZAR_STORAGE": "s3:bucket-name",
    }
    settings = Settings.from_env(env)
    assert settings.secrets == ("pw-123-secret",)
    assert "pw-123-secret" not in repr(settings)
    for missing in env:
        partial = {k: v for k, v in env.items() if k != missing}
        with pytest.raises(ConfigError) as error:
            Settings.from_env(partial)
        assert missing in str(error.value)
        assert "pw-123-secret" not in str(error.value)


@pytest.mark.database
def test_no_secret_or_token_in_logs_or_error_answers(server, server_env, person, issuer, caplog):
    caplog.set_level(logging.DEBUG)
    a = person("subject-a")
    project = create_project(a, "P")
    token = a.headers["Authorization"].removeprefix("Bearer ")
    answers = [
        a("GET", "/projects/" + "f" * 32),
        a("POST", "/projects", json={"name": ""}),
        a(
            "POST",
            f"/projects/{project}/commands",
            json={"command": {"name": "no.such", "version": 1, "args": {}}},
        ),
        a("DELETE", f"/projects/{project}", json={"confirm_name": "wrong"}),
        server.get("/api/v1/me", headers={"Authorization": "Bearer " + token[:-4] + "AAAA"}),
        server.get("/api/v1/me"),
        a("GET", "/health"),
    ]
    secrets = [*server_env.settings().secrets, token, token.split(".")[2]]
    for answer in answers:
        text = answer.text + " ".join(answer.headers.values())
        for secret in secrets:
            assert secret not in text
    assert caplog.records, "the server logged nothing"
    for record in caplog.records:
        line = record.getMessage() + " " + str(record.__dict__)
        for secret in secrets:
            assert secret not in line, record.getMessage()


@pytest.mark.database
def test_each_request_is_logged_with_identifiers_only(server, person, caplog):
    caplog.set_level(logging.INFO, logger="api")
    a = person("subject-a")
    project = create_project(a, "A very particular project name")
    a.ok("GET", f"/projects/{project}")
    lines = [r for r in caplog.records if r.name == "api.request"]
    assert lines, "no request log line"
    for record in lines:
        message = record.getMessage()
        assert "request_id=" in message and "status=" in message and "route=" in message
        assert "A very particular project name" not in message
