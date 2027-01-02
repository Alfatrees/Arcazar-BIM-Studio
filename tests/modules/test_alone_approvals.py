"""`server.approvals` with only what it stands on (B1.22 R37, V16). `just test-alone server.approvals` runs it while no
module above it can be loaded; a project is therefore written straight into the database."""

import pytest
from server_kit import bare_project, in_project

pytestmark = pytest.mark.database
ACTION = "register.rebuild"


def test_an_approval_opens_its_own_action_once(server_env):
    from api import approvals
    from api.errors import ApiError

    at = bare_project(server_env)
    made = in_project(
        server_env,
        at,
        lambda c: approvals.record(c, at.account, at.project, at.option, at.person, ACTION, 0),
    )

    def use(option, approval=made):
        in_project(server_env, at, lambda c: approvals.use(c, at.project, option, ACTION, approval))

    for option, approval in ((at.project, made), (at.option, "0" * 32), (at.option, "nonsense")):
        with pytest.raises(ApiError) as refused:
            use(option, approval)
        assert refused.value.code == approvals.NOT_FOUND
    use(at.option)
    with pytest.raises(ApiError) as refused:
        use(at.option)
    assert refused.value.code == approvals.USED
