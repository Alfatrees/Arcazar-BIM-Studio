"""B0.4 review finding 4 (rule 97, R12): an unexpected fault answers 500 in the error shape and
leaves the application with nothing but the error's type, so no server log can print its text.
No database: the database is replaced by one that fails with secret-looking text."""

import logging
from contextlib import asynccontextmanager

from api.auth.local_issuer import LocalIssuer
from api.config import Settings
from api.db import Database
from api.web import create_app
from fastapi.testclient import TestClient

SECRET = "Failing row contains (marker-5f1c secret-text)"


def test_an_unexpected_fault_answers_500_and_logs_only_its_type(tmp_path, monkeypatch, caplog):
    async def nothing(self):
        return None

    @asynccontextmanager
    async def failing(self, *args, **kwargs):
        raise RuntimeError(SECRET)
        yield

    monkeypatch.setattr(Database, "open", nothing)
    monkeypatch.setattr(Database, "close", nothing)
    monkeypatch.setattr(Database, "tx", failing)
    issuer = LocalIssuer("https://issuer.test.invalid/pool", "aud")
    settings = Settings(
        "postgresql://nobody@127.0.0.1:1/none",
        issuer.issuer,
        issuer.audience,
        "",
        f"local:{tmp_path}",
    )
    caplog.set_level(logging.DEBUG)
    # raise_server_exceptions stays on: a fault that escaped the application would raise here.
    with TestClient(create_app(settings, key_source=issuer.key_source())) as client:
        token = issuer.token("subject-a", email="a@example.test")
        answer = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token}"})
    assert answer.status_code == 500
    error = answer.json()["error"]
    assert error["code"] == "internal_error" and error["request_id"]
    assert answer.headers["X-Request-Id"] == error["request_id"]
    assert "marker-5f1c" not in answer.text
    assert "marker-5f1c" not in caplog.text
    assert "type=RuntimeError" in caplog.text
