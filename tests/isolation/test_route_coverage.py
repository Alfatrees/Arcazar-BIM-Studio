"""V7: every route has a sign-in test and a leak test (R7). A new route without a case in
`tests/route_cases.py` fails here, and so fails the pipeline.

The sign-in test (`test_no_session.py`) reads the route list itself, so it covers every route by
construction; this check proves the leak cases cover the same list.
"""

import pytest
from route_cases import CASES, route_keys

pytestmark = pytest.mark.database


def test_every_route_has_a_leak_case_and_every_case_a_route(server):
    published = route_keys(server.app)
    assert published, "the server published no routes"
    assert sorted(published - set(CASES)) == [], "routes without a leak case"
    assert sorted(set(CASES) - published) == [], "leak cases for routes that do not exist"


def test_the_coverage_check_fails_for_a_route_without_a_case(server):
    from fastapi import APIRouter  # noqa: TID251 - plants a route for this check only

    router = APIRouter()

    @router.get("/api/v1/projects/{project}/planted")
    def planted(project: str) -> dict[str, str]:
        return {}

    server.app.include_router(router)
    assert "GET /api/v1/projects/{project}/planted" in route_keys(server.app) - set(CASES)
