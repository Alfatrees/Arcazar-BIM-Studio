"""V2: every route except the health check refuses a request without a valid session (R2).

The routes are read from the server's own route list, so a new route is covered at once.
"""

import re

import pytest
from route_cases import route_keys

pytestmark = pytest.mark.database

FILLER = "1" * 32


def _call(client, key, headers):
    method, path = key.split(" ", 1)
    path = re.sub(r"\{[^}]+\}", FILLER, path)
    return client.request(method, path, headers=headers, json={})


def test_every_route_but_health_answers_not_signed_in(server):
    keys = route_keys(server.app)
    assert "GET /api/v1/health" in keys
    for key in sorted(keys):
        answer = _call(server, key, {})
        if key == "GET /api/v1/health":
            assert answer.status_code == 200, answer.text
            continue
        assert answer.status_code == 401, (key, answer.status_code, answer.text)
        error = answer.json()["error"]
        assert error["code"] == "not_signed_in", key
        assert error["request_id"], key


def test_a_malformed_or_foreign_token_is_refused_on_every_route(server, issuer):
    from api.auth.local_issuer import LocalIssuer

    stranger = LocalIssuer(issuer.issuer, issuer.audience)  # same names, another key
    for headers in (
        {"Authorization": "Bearer not-a-token"},
        {"Authorization": "Basic dXNlcjpwYXNz"},
        {"Authorization": "Bearer " + stranger.token("a", email="a@example.org")},
    ):
        for key in sorted(route_keys(server.app) - {"GET /api/v1/health"}):
            answer = _call(server, key, headers)
            assert answer.status_code == 401, (key, headers, answer.text)
