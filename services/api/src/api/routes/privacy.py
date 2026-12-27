"""What the AI of a project sends, keeps and did (B0.29 R14 to R16). Each works also while Arcazar AI
is switched off: what was sent stays readable, and a person can always delete."""

from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from api.agents import AgentError, ailog, servers, talks, team
from api.errors import NotFound, identity
from api.gateway import privacy, spending
from api.projects import one
from api.routes import Signed
from api.web import services

router = APIRouter()


class PrivacyBody(BaseModel):
    """What is not sent stays as it is."""

    model_config = ConfigDict(extra="forbid", strict=True)
    off: bool | None = None
    keep_days: int | None = Field(None, ge=1, le=3650)
    # A shorter time deletes the words of older talks at once.
    confirm: bool = False


def _at(value: datetime) -> str:
    return value.isoformat()


@router.get("/projects/{project}/ai-privacy")
async def shown(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """Whether the AI is on, how long talks are kept, and what the last run and the last research
    sent, to whom."""
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        now = await privacy.choice(c)
        sent = await privacy.last_sent(c)
        run = next((s["run_id"] for s in sent if s["run_id"] is not None), None)
        row = None if run is None else await team.run_row(c, project, run)
        abroad = await servers.sent_by(c, run)
    return {
        "off": now.off,
        "keep_days": now.keep_days,
        "run": None
        if row is None
        else {
            "id": row["run_id"],
            "request": row["request"][:400],
            "at": _at(row["created_at"]),
            "sent": [_sent(s) for s in sent if s["run_id"] is not None],
            "servers": [{**s, "at": _at(s["at"])} for s in abroad],
        },
        "research": [_sent(s) for s in sent if s["run_id"] is None],
    }


def _sent(s: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": s["sent_id"],
        "agent": s["agent"],
        "task": s["task"],
        "step": s["step"],
        "provider": s["provider"],
        "model": s["model"],
        "at": _at(s["sent_at"]),
    }


@router.put("/projects/{project}/ai-privacy")
async def change(
    request: Request, account: Signed, project: str, body: PrivacyBody
) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        if body.keep_days is not None:
            old = await talks.over(c, body.keep_days)
            if old and not body.confirm:
                many = "1 talk" if len(old) == 1 else f"{len(old)} talks"
                raise AgentError(
                    409,
                    "agents.runtime.confirm_needed",
                    f"The words of {many} are older than that and would be deleted now.",
                    {"talks": len(old)},
                )
        await privacy.change(c, account.account, project, account.user, body.off, body.keep_days)
        if body.keep_days is not None:
            await talks.forget_old(c)
    return await shown(request, account, project)


@router.get("/projects/{project}/ai-privacy/sent/{sent}")
async def one_sent(request: Request, account: Signed, project: str, sent: str) -> dict[str, Any]:
    """One request, every value as it was sent."""
    project, sent = identity(project), identity(sent, "request")
    async with services(request).db.tx(account.account, project) as c:
        text = await privacy.one_sent(c, sent)
    if text is None:
        raise NotFound("request")
    return {"text": text}


# Talks ---------------------------------------------------------------------------------------


@router.get("/projects/{project}/talks")
async def listed(
    request: Request, account: Signed, project: str, before: str | None = None
) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        return await talks.listed(c, project, None if before is None else identity(before, "talk"))


@router.get("/projects/{project}/talks/file")
async def file(
    request: Request, account: Signed, project: str, talk: str | None = None
) -> Response:
    """One talk, or all of the project, as a text file."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        if talk is not None:
            await team.run_row(c, project, talk := identity(talk, "talk"))
        text = await talks.written(c, project, talk, spending.zone(svc.settings))
    name = "talks.md" if talk is None else "talk.md"
    return Response(
        text.encode(errors="replace"),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={name}"},
    )


@router.delete("/projects/{project}/talks/{talk}")
async def forget(request: Request, account: Signed, project: str, talk: str) -> dict[str, Any]:
    """Deletes the words of a talk that is over."""
    project, talk = identity(project), identity(talk, "talk")
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        await talks.forget_one(c, await team.run_row(c, project, talk))
        await privacy.event(c, project, "ai_talk_deleted", {"user": account.user, "run": talk})
    return {"deleted": 1}


@router.delete("/projects/{project}/talks")
async def forget_all(request: Request, account: Signed, project: str) -> dict[str, Any]:
    """Deletes the words of every talk that is over, and what the last research sent."""
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        gone = await talks.forget_all(c)
        await privacy.event(c, project, "ai_talks_deleted", {"user": account.user, "talks": gone})
    return {"deleted": gone}


# The log -------------------------------------------------------------------------------------


def _wanted(
    agent: str | None = Query(None, max_length=40, pattern=r"^[a-z0-9-]+$"),
    kind: Literal["run", "task", "model", "tool", "server"] | None = None,
    wrong: bool = False,
    since: AwareDatetime | None = None,
    until: AwareDatetime | None = None,
) -> ailog.Wanted:
    return ailog.Wanted(agent, kind, wrong, ailog.moment(since), ailog.moment(until))


Wanted = Annotated[ailog.Wanted, Depends(_wanted)]


@router.get("/projects/{project}/ai-log")
async def log(
    request: Request,
    account: Signed,
    project: str,
    wanted: Wanted,
    after: str | None = Query(None, max_length=200, pattern=r"^[^\x00]*$"),
) -> dict[str, Any]:
    project = identity(project)
    async with services(request).db.tx(account.account, project) as c:
        await one(c, project)
        found, more = await ailog.lines(c, wanted, after)
        # A later page has the same ones: they are looked for once.
        agents = [] if after else await ailog.agents(c)
    return {"lines": [ailog.shown(r) for r in found], "more": more, "agents": agents}


@router.get("/projects/{project}/ai-log/file")
async def log_file(request: Request, account: Signed, project: str, wanted: Wanted) -> Response:
    """The lines wanted, as a table for a spreadsheet."""
    project = identity(project)
    svc = services(request)
    async with svc.db.tx(account.account, project) as c:
        await one(c, project)
        content = await ailog.table(c, wanted, spending.zone(svc.settings))
    return Response(
        content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=ai-log.csv"},
    )
