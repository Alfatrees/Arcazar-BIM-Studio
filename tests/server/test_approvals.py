"""B0.13 module B (`server.approvals`), R16 and R17: the rebuild of the elements table needs a
server-side record of a person's approval for the same project, option and action. A field in
the request body can no longer approve it (V15), and a missing record, a record of another
project or option, and a used record are each refused with the elements table unchanged (V16).
"""

import uuid

import pytest
from server_kit import approve, create_project

pytestmark = pytest.mark.database


def ident() -> str:
    return uuid.uuid4().hex


def zone(z: str) -> dict:
    return {
        "name": "zone.add",
        "version": 1,
        "args": {"id": z, "parent": "site", "name": "Z", "use": "residential"},
    }


@pytest.fixture
def two(person, server_env):
    """Person A with projects P (a zone, and a second option) and Q. One element row of P's
    first option is removed behind the server's back, so a rebuild would visibly change P's
    table: a refused rebuild must leave it as it is."""
    a = person("approvals-a")
    p, q = create_project(a, "P"), create_project(a, "Q")
    z = ident()
    a.ok("POST", f"/projects/{p}/commands", json={"command": zone(z)})
    first = a.ok("GET", f"/projects/{p}/elements")["option"]
    second = a.ok("POST", f"/projects/{p}/options", json={"name": "Second"})["option"]["id"]
    server_env.admin("DELETE FROM app.elements WHERE project_id = $1::uuid AND element = $2", p, z)
    return {"a": a, "p": p, "q": q, "zone": z, "first": first, "second": second}


def _table(server_env, project):
    return server_env.admin(
        "SELECT option_id::text AS option, element, name FROM app.elements"
        " WHERE project_id = $1::uuid ORDER BY option_id, element",
        project,
    )


def _rebuild(caller, project, option, approval):
    return caller(
        "POST",
        f"/projects/{project}/elements/rebuild",
        json={"option": option, "approval": approval},
    )


def test_v15_a_body_flag_no_longer_approves_a_rebuild(two, server_env):
    a, p, first = two["a"], two["p"], two["first"]
    before = _table(server_env, p)
    answer = a("POST", f"/projects/{p}/elements/rebuild", json={"option": first, "approved": True})
    assert answer.status_code == 422, answer.text  # `approved` is an unknown field now
    assert answer.json()["error"]["code"] == "invalid_request"
    assert _table(server_env, p) == before


def test_v15_an_approval_record_allows_one_rebuild(two, server_env):
    a, p, first, z = two["a"], two["p"], two["first"], two["zone"]
    approval = approve(a, p, first)
    done = _rebuild(a, p, first, approval)
    assert done.status_code == 200, done.text
    assert done.json()["option"] == first
    # The removed row is back: the rebuild ran.
    rebuilt = {r["element"] for r in _table(server_env, p) if r["option"] == str(uuid.UUID(first))}
    assert z in rebuilt
    record = server_env.admin(
        "SELECT account_id::text AS account, project_id::text AS project,"
        " option_id::text AS option, action, used_at IS NOT NULL AS used"
        " FROM app.approvals WHERE approval_id = $1::uuid",
        approval,
    )
    account = a.ok("GET", "/me")["account"]
    assert record == [
        {
            "account": str(uuid.UUID(account)),
            "project": str(uuid.UUID(p)),
            "option": str(uuid.UUID(first)),
            "action": "register.rebuild",
            "used": True,
        }
    ]
    # Once only.
    again = _rebuild(a, p, first, approval)
    assert again.status_code == 409, again.text
    assert again.json()["error"]["code"] == "server.approvals.used"


def test_v15_an_approval_names_the_current_option_when_none_is_given(two, server_env):
    a, p, first = two["a"], two["p"], two["first"]
    approval = approve(a, p)  # no option: the project's current one
    done = a("POST", f"/projects/{p}/elements/rebuild", json={"approval": approval})
    assert done.status_code == 200, done.text
    assert done.json()["option"] == first


def test_v15_an_unknown_action_is_not_recorded(two, server_env):
    a, p = two["a"], two["p"]
    answer = a("POST", f"/projects/{p}/approvals", json={"action": "register.drop"})
    assert answer.status_code == 422, answer.text
    assert server_env.admin("SELECT count(*) AS n FROM app.approvals")[0]["n"] == 0


def test_v16_wrong_records_are_refused_and_the_table_is_unchanged(two, server_env):
    a, p, q, first, second = two["a"], two["p"], two["q"], two["first"], two["second"]
    before = _table(server_env, p)
    of_q = approve(a, q)
    of_second = approve(a, p, second)
    used = approve(a, p, first)
    assert _rebuild(a, p, first, used).status_code == 200
    server_env.admin(  # the rebuild's repair is undone again, so a refusal can be seen
        "DELETE FROM app.elements WHERE project_id = $1::uuid AND element = $2", p, two["zone"]
    )
    assert _table(server_env, p) == before
    cases = [
        ("a missing id", ident(), "server.approvals.not_found"),
        ("a record of another project", of_q, "server.approvals.not_found"),
        ("a record of another option", of_second, "server.approvals.not_found"),
        ("a used record", used, "server.approvals.used"),
    ]
    messages = {
        "server.approvals.not_found": "There is no approval for this action in this project",
        "server.approvals.used": "This approval was already used",
    }
    for what, approval, code in cases:
        answer = _rebuild(a, p, first, approval)
        assert answer.status_code in (404, 409), (what, answer.text)
        assert answer.json()["error"]["code"] == code, what
        assert answer.json()["error"]["message"] == messages[code], what
        assert _table(server_env, p) == before, what
    # The refused records of Q and of the second option are still unused.
    unused = server_env.admin(
        "SELECT approval_id::text AS id FROM app.approvals WHERE used_at IS NULL ORDER BY 1"
    )
    assert {r["id"].replace("-", "") for r in unused} == {of_q, of_second}


def test_b026_an_approval_holds_only_for_the_state_it_was_given_for(two, server_env):
    """Backlog 55: a change of the option after the approval makes it stale: the rebuild is
    refused, the table and the record stay as they are, and a new approval is needed. A change
    of another option does not touch it, and no time limit does."""
    a, p, first, second = two["a"], two["p"], two["first"], two["second"]
    approval = approve(a, p, first)
    a.ok("POST", f"/projects/{p}/commands", json={"command": zone(ident()), "option": first})
    before = _table(server_env, p)
    refused = _rebuild(a, p, first, approval)
    assert refused.status_code == 409, refused.text
    assert refused.json()["error"]["code"] == "server.approvals.stale"
    assert "Approve it again" in refused.json()["error"]["message"]
    assert _table(server_env, p) == before
    assert server_env.admin(
        "SELECT used_at IS NULL AS unused FROM app.approvals WHERE approval_id = $1::uuid",
        approval,
    ) == [{"unused": True}]

    again = approve(a, p, first)
    a.ok("POST", f"/projects/{p}/commands", json={"command": zone(ident()), "option": second})
    server_env.admin(  # past the guard, which lets nobody change when it was given
        "ALTER TABLE app.approvals DISABLE TRIGGER approval_guard;"
        " UPDATE app.approvals SET created_at = now() - interval '400 days';"
        " ALTER TABLE app.approvals ENABLE TRIGGER approval_guard"
    )
    assert _rebuild(a, p, first, again).status_code == 200
    # A used one says so, whatever the state is now.
    used = _rebuild(a, p, first, again)
    assert used.json()["error"]["code"] == "server.approvals.used"


def test_v16_another_account_cannot_approve_or_use_an_approval(two, person, server_env):
    a, p, first = two["a"], two["p"], two["first"]
    b = person("approvals-b")
    answer = b("POST", f"/projects/{p}/approvals", json={"action": "register.rebuild"})
    assert answer.status_code == 404
    assert answer.json()["error"]["code"] == "not_found"
    approval = approve(a, p, first)
    assert _rebuild(b, p, first, approval).status_code == 404
    # B's own project cannot use A's record either.
    own = create_project(b, "B's")
    refused = b("POST", f"/projects/{own}/elements/rebuild", json={"approval": approval})
    assert refused.json()["error"]["code"] == "server.approvals.not_found"
    assert server_env.admin(
        "SELECT used_at IS NULL AS unused FROM app.approvals WHERE approval_id = $1::uuid",
        approval,
    ) == [{"unused": True}]


def test_a_project_with_approvals_can_still_be_deleted(two, server_env):
    a, p = two["a"], two["p"]
    approve(a, p)
    a.ok("DELETE", f"/projects/{p}", json={"confirm_name": "P"})
    assert server_env.admin(
        "SELECT count(*) AS n FROM app.approvals WHERE project_id = $1::uuid", p
    ) == [{"n": 0}]


def _context(server_env, project):
    account = server_env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", project
    )[0]["a"]
    return (account, project)


def test_the_worker_role_can_neither_record_nor_use_an_approval(two, server_env):
    """Review of T7 (D-079): the job worker's role inherits the server's rights, but an approval
    is a person's act through the server. The worker cannot write a record, even one that
    claims to be a person's, and cannot mark one used."""
    from server_kit import run_sql

    a, p, first = two["a"], two["p"], two["first"]
    context = _context(server_env, p)
    worker = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    with pytest.raises(Exception, match="server.approvals.person_only"):
        run_sql(
            worker,
            "INSERT INTO app.approvals (approval_id, account_id, project_id, option_id, action,"
            " person, made_by) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,"
            " 'register.rebuild', gen_random_uuid(), 'person') RETURNING 1",
            context[0],
            p,
            first,
            context=context,
        )
    approval = approve(a, p, first)
    with pytest.raises(Exception, match="server.approvals.person_only"):
        run_sql(
            worker,
            "UPDATE app.approvals SET used_at = now() WHERE approval_id = $1::uuid RETURNING 1",
            approval,
            context=context,
        )
    assert _rebuild(a, p, first, approval).status_code == 200


def test_a_used_approval_cannot_be_made_unused_or_changed(two, server_env):
    """Review of T7: the only change an approval may have is from unused to used, once. Setting
    `used_at` back to empty would make a spent approval usable again."""
    a, p, first = two["a"], two["p"], two["first"]
    context = _context(server_env, p)
    approval = approve(a, p, first)
    assert _rebuild(a, p, first, approval).status_code == 200
    for change in ("used_at = NULL", "used_at = now()"):
        with pytest.raises(Exception, match="server.approvals.once"):
            server_env.as_app(
                f"UPDATE app.approvals SET {change} WHERE approval_id = $1::uuid RETURNING 1",
                approval,
                context=context,
            )
    assert _rebuild(a, p, first, approval).status_code == 409


def test_the_worker_is_refused_even_after_switching_to_the_servers_role(two, server_env):
    """Security review of the guard: a worker connection that runs `SET ROLE arcazar_app` still
    logged in as the worker, so it is still refused."""
    from server_kit import run_sql

    p, first = two["p"], two["first"]
    account, _ = _context(server_env, p)
    worker = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    with pytest.raises(Exception, match="server.approvals.person_only"):
        run_sql(
            worker,
            "SET LOCAL ROLE arcazar_app; INSERT INTO app.approvals (approval_id, account_id,"
            " project_id, option_id, action, person, made_by) VALUES (gen_random_uuid(),"
            f" '{account}', '{p}', '{first}', 'register.rebuild', gen_random_uuid(), 'person')",
            context=(account, p),
        )
