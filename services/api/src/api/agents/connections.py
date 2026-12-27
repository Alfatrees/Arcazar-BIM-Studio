"""The connections of outside assistants (B0.7, `agents.tool_server`; R22, D-170). A connection is
a run of source "outside" with one task: the assistant's work goes to an option of its own, by
the same door as our agents, and waits to be kept. A person makes it, sees its token once, and
ends it."""

import uuid
from typing import TYPE_CHECKING

from api.agents import (
    OUTSIDE,
    AgentError,
    checks,
    limit_reached,
    profiles,
    refuse_off,
    team,
    tokens,
    tools,
)
from api.history.store import option_row

if TYPE_CHECKING:
    from api.web import Services

OPEN = 5  # connections of one project at once
DAYS = 30  # the longest a token opens anything, if nobody ends the connection
CALLS = 2_000  # of one connection


def _assistant(label: str) -> profiles.Agent:
    return profiles.Agent(
        OUTSIDE,
        "1",
        profiles.WORKER,
        label,
        "Works from outside, for the person who connected it.",
        "",
        [t.name for t in tools.outside()],
        CALLS,
        True,
        # The person ends it, not the assistant.
        without="task.finish",
    )


async def make(
    svc: Services, account: str, project: str, person: str, label: str
) -> tuple[str, str]:
    """A new connection: its run, and the token, which is shown once and never again."""
    async with svc.db.tx(account, project) as c:
        await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 11))", project)
        await refuse_off(c)
        have = await c.fetchval(
            "SELECT count(*) FROM app.agent_runs WHERE project_id = $1::uuid"
            " AND source = 'outside' AND state = 'running'"
            # One past its days opens nothing, so it takes no place.
            f" AND created_at > now() - interval '{DAYS} days'",
            project,
        )
        if have >= OPEN:
            raise limit_reached(f"{OPEN} connections of one project. End one first")
        base = await option_row(c, project, None, lock=False)
        run = uuid.uuid4().hex
        await c.execute(
            "INSERT INTO app.agent_runs (account_id, project_id, run_id, person, request,"
            " base_option, base_sequence, source, state, round) VALUES ($1::uuid, $2::uuid,"
            " $3::uuid, $4::uuid, $5, $6::uuid, $7, 'outside', 'running', 1)",
            account,
            project,
            run,
            person,
            label,
            base["option_id"],
            base["last_sequence"],
        )
        task = await team.add_task(
            c, account, project, run, 1, 1, _assistant(label), label, {"text": label}
        )
        token, _ = await tokens.make(
            c, account, project, task, person, label, DAYS * 86_400, outside=True
        )
    return run, token


async def end(svc: Services, account: str, project: str, run: str) -> None:
    """Ends a connection: its token opens nothing from now on. Nothing that can fail on the design
    stands in the way: what it made is checked afterwards, by the closing job, and then waits for
    the person. A change on its way is stored whole before this, or not at all."""
    async with svc.db.tx(account, project) as c:
        row = await team.run_row(c, project, run, lock=True)
        task = (await team.tasks_of(c, run))[0]
        if row["state"] != "running" or task["state"] not in team.OPEN:
            raise team.not_waiting("This connection has ended")
        # A call on its way holds this row while it stores something, or finds the task ended.
        await c.fetchval(
            "SELECT 1 FROM app.agent_tasks WHERE task_id = $1::uuid FOR UPDATE", task["task_id"]
        )
        await c.execute(
            "UPDATE app.agent_tokens SET ended_at = now() WHERE task_id = $1::uuid"
            " AND ended_at IS NULL",
            task["task_id"],
        )
        await team.end_task(c, task, "done", {"summary": None, **checks.UNCHECKED})
    await svc.waker.wake()


def token_invalid() -> AgentError:
    return AgentError(
        401,
        "agents.tool_server.token_invalid",
        "This connection has ended, or its token is wrong. Make a new one in Arcazar AI.",
    )


def off() -> AgentError:
    return AgentError(
        503, "agents.tool_server.off", "Outside assistants are switched off for this account."
    )
