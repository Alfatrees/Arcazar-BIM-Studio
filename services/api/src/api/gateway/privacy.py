"""What a person decided for the AI of a project, and what went out for it (B0.29 R14).

"AI off" holds here, where every call to a provider passes; `agents` asks the same question before
a call to a tool server and before an outside assistant is let in. What is sent is written down
whole before it goes, for the last run and the last research of a project."""

import json
import uuid
from dataclasses import dataclass
from typing import Any

from api.db import Conn
from api.gateway import GatewayError

KEEP_DAYS = 180


@dataclass(frozen=True)
class Choice:
    off: bool = False
    keep_days: int = KEEP_DAYS


def switched_off() -> GatewayError:
    return GatewayError(
        "server.gateway.project_off",
        "Arcazar AI is switched off for this project. It is switched on in its settings, under"
        " Privacy.",
    )


async def choice(c: Conn) -> Choice:
    """Of the project of this transaction."""
    row = await c.fetchrow(
        "SELECT is_off, keep_days FROM app.project_ai WHERE project_id = app.current_project()"
    )
    return Choice() if row is None else Choice(row["is_off"], row["keep_days"])


async def refuse_off(c: Conn) -> None:
    if (await choice(c)).off:
        raise switched_off()


async def change(
    c: Conn, account: str, project: str, user: str, off: bool | None, keep_days: int | None
) -> None:
    await c.execute(
        "INSERT INTO app.project_ai AS p (account_id, project_id, is_off, keep_days, changed_by)"
        " VALUES ($1::uuid, $2::uuid, coalesce($3::boolean, false), coalesce($4::integer, $6::integer), $5::uuid)"
        " ON CONFLICT (account_id, project_id) DO UPDATE SET is_off = coalesce($3::boolean, p.is_off),"
        " keep_days = coalesce($4::integer, p.keep_days), changed_by = $5::uuid, changed_at = now()",
        account,
        project,
        off,
        keep_days,
        user,
        KEEP_DAYS,
    )
    said = {"off": off, "keep_days": keep_days}
    detail = {"user": user} | {k: v for k, v in said.items() if v is not None}
    await event(c, project, "ai_privacy", detail)


async def event(c: Conn, project: str, name: str, detail: dict[str, Any]) -> None:
    """A line in the project's audit log: who changed what, by names alone."""
    await c.execute(
        "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
        " VALUES (app.current_account(), $1::uuid, $2, $3::jsonb)",
        project,
        name,
        json.dumps(detail),
    )


@dataclass(frozen=True)
class Asking:
    """For whom a request goes out."""

    job: str
    agent: str
    run: str | None = None
    task: int | None = None
    step: int | None = None


async def going_out(
    c: Conn, account: str, project: str, asking: Asking, provider: Any, body: dict[str, Any]
) -> None:
    """The last look before a request goes out, and the request written down. Only those of the last
    run and of the last research are kept: those of an earlier one go, and an earlier one that still
    works adds none."""
    await refuse_off(c)
    if not getattr(provider, "goes", lambda: True)():
        # It is about to refuse here, on this computer: nothing is sent.
        return
    if asking.run is not None:
        # Held until this is written, so that no deletion comes between.
        at_work = await c.fetchval(
            "SELECT state = 'running' FROM app.agent_runs WHERE run_id = $1::uuid FOR KEY SHARE",
            asking.run,
        )
        if not at_work:
            raise GatewayError("server.gateway.stopped", "This run has ended.")
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 14))", project)
    if asking.run is None:
        newer = await c.fetchval(
            "SELECT 1 FROM app.ai_sent s JOIN app.jobs j USING (account_id, project_id, job_id)"
            " WHERE s.run_id IS NULL AND (j.created_at, j.job_id) > (SELECT o.created_at, o.job_id"
            " FROM app.jobs o WHERE o.job_id = $1::uuid) LIMIT 1",
            asking.job,
        )
        if newer:
            return
        await c.execute(
            "DELETE FROM app.ai_sent WHERE run_id IS NULL AND job_id <> $1::uuid", asking.job
        )
    else:
        newer = await c.fetchval(
            "SELECT 1 FROM app.ai_sent s JOIN app.agent_runs r USING (account_id, project_id, run_id)"
            " WHERE (r.created_at, r.run_id) > (SELECT o.created_at, o.run_id FROM app.agent_runs o"
            " WHERE o.run_id = $1::uuid) LIMIT 1",
            asking.run,
        )
        if newer:
            return
        await c.execute("DELETE FROM app.ai_sent WHERE run_id <> $1::uuid", asking.run)
    await c.execute(
        "INSERT INTO app.ai_sent (account_id, project_id, sent_id, job_id, run_id, agent, task,"
        " step, provider, model, body) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,"
        " $6, $7, $8, $9, $10, $11::json)",
        account,
        project,
        uuid.uuid4().hex,
        asking.job,
        asking.run,
        asking.agent,
        asking.task,
        asking.step,
        provider.name,
        getattr(provider, "model", None) or provider.name,
        json.dumps(body, ensure_ascii=False),
    )


async def last_sent(c: Conn) -> list[dict[str, Any]]:
    """What is written down, oldest first, without the requests themselves."""
    return await c.fetch(
        "SELECT s.sent_id, s.run_id, s.job_id, s.agent, s.task, s.step, s.provider, s.model,"
        " s.sent_at FROM app.ai_sent s ORDER BY s.sent_at, s.sent_id"
    )


async def one_sent(c: Conn, sent: str) -> str | None:
    """One request as a text: every value as it was sent, laid out in lines. It is written here,
    where `3.0` stays `3.0`; a browser would make it `3`."""
    found = await c.fetchval("SELECT body FROM app.ai_sent WHERE sent_id = $1::uuid", sent)
    return None if found is None else json.dumps(json.loads(found), ensure_ascii=False, indent=2)
