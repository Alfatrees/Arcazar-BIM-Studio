"""The tokens of the agent door (B0.7 D3; R2, R26). A token names one task of one run, in one
project, for one person. The server keeps only its hash. A worker's token lives for one step;
an outside connection's until the person ends it."""

import hashlib
import secrets
import uuid
from dataclasses import dataclass

from api.db import Conn, Database

PREFIX = "arcazar_agent_"
STEP_SECONDS = 900


@dataclass(frozen=True)
class AgentCaller:
    """Who a token stands for."""

    account: str
    user: str
    project: str
    task: str
    outside: bool


def is_agents(token: str) -> bool:
    return token.startswith(PREFIX)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def make(
    c: Conn,
    account: str,
    project: str,
    task: str,
    person: str,
    label: str,
    seconds: int = STEP_SECONDS,
    outside: bool = False,
) -> tuple[str, str]:
    """A new token and its identity. The token itself is never stored or logged."""
    token, token_id = PREFIX + secrets.token_urlsafe(32), uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.agent_tokens (token_hash, token_id, account_id, project_id, task_id,"
        " person, label, outside, expires_at) VALUES ($1, $2::uuid, $3::uuid, $4::uuid, $5::uuid,"
        " $6::uuid, $7, $8, now() + make_interval(secs => $9::integer))",
        _hash(token),
        token_id,
        account,
        project,
        task,
        person,
        label,
        outside,
        seconds,
    )
    return token, token_id


async def end(c: Conn, token_id: str) -> None:
    await c.execute(
        "UPDATE app.agent_tokens SET ended_at = now() WHERE token_id = $1::uuid"
        " AND ended_at IS NULL",
        token_id,
    )


async def caller(db: Database, token: str) -> AgentCaller | None:
    """Who the token stands for; none when it is unknown, ended or past its time."""
    async with db.tx(None, token_hash=_hash(token)) as c:
        row = await c.fetchrow(
            "SELECT account_id, person, project_id, task_id, outside FROM app.agent_tokens"
            " WHERE token_hash = $1 AND ended_at IS NULL AND expires_at > now()",
            _hash(token),
        )
    if row is None:
        return None
    return AgentCaller(
        row["account_id"], row["person"], row["project_id"], row["task_id"], row["outside"]
    )
