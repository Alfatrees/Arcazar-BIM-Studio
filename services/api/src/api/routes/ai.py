"""The AI settings of a person (B0.29): the keys, who pays, the models, the caps, what was spent,
and "Stop all". The answers never hold a key."""

from typing import Any, Literal

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

from api.agents import team
from api.errors import ApiError
from api.gateway import GatewayError, keys, model_kind, prices, spending
from api.gateway.ledger import month as month_of
from api.routes import Signed
from api.web import services

router = APIRouter()

STATUS = {
    "server.gateway.no_key": 404,
    "server.gateway.key_unreadable": 409,
    "server.gateway.key_refused": 422,
    "server.gateway.model_unknown": 422,
    "server.gateway.model_twice": 422,
}


class KeyBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Signs that can be seen, without a space, as every provider makes them.
    key: str = Field(min_length=20, max_length=400, pattern=r"^[!-~]+$", repr=False)


class ChoiceBody(BaseModel):
    """Who pays and which model works. Null: as the server has it. Left out: as it was, so that a
    page that was opened earlier never puts back what was changed elsewhere since."""

    model_config = ConfigDict(extra="forbid", strict=True)
    pays: Literal["plan", "key"] | None = None
    model: str | None = Field(None, max_length=100)
    spare: str | None = Field(None, max_length=100)
    thought: Literal["low", "medium", "high", "xhigh", "max"] | None = None
    reply_tokens: int | None = Field(None, ge=1000, le=32_000)


class CapsBody(BaseModel):
    """The caps in rupees, sent when a person confirms them."""

    model_config = ConfigDict(extra="forbid", strict=True)
    run: int = Field(ge=1, le=spending.MOST_RUN)
    day: int = Field(ge=1, le=100_000)
    month: int = Field(ge=1, le=1_000_000)

    @model_validator(mode="after")
    def _in_order(self) -> CapsBody:
        if not self.run <= self.day <= self.month:
            raise ValueError("a run's cap is at most a day's, and a day's at most a month's")
        return self


class InvitationBody(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    answered: bool


def refusal(error: GatewayError) -> ApiError:
    return ApiError(STATUS.get(error.code, 503), error.code, error.message)


@router.get("/ai/settings")
async def settings(request: Request, account: Signed) -> dict[str, Any]:
    svc = services(request)
    async with svc.db.tx(account.account, None) as c:
        found = await keys.shown(c)
        chosen = await spending.choices(c)
    rate = svc.settings.rupees_per_dollar
    return {
        "keeps_keys": bool(svc.settings.seal_key),
        "keys": found,
        # Whether a Claude plan was switched on at the start of the application.
        "plan": model_kind(svc.settings) == "own-plan",
        "pays": chosen.pays,
        "model": chosen.model,
        "spare": chosen.spare,
        "thought": chosen.thought,
        "reply_tokens": chosen.reply_tokens,
        "usual": {
            "model": spending.MODEL,
            "thought": spending.THOUGHT,
            "reply_tokens": spending.REPLY_TOKENS,
        },
        "caps": {
            "run": chosen.run_rupees or spending.RUN,
            "day": chosen.day_rupees or spending.DAY,
            "month": chosen.month_rupees or spending.MONTH,
            "confirmed_at": None
            if chosen.confirmed_at is None
            else chosen.confirmed_at.isoformat(),
            "most_run": spending.MOST_RUN,
        },
        "models": [
            {
                "id": name,
                "name": m.name,
                "rupees_in": float(m.into) * rate,
                "rupees_out": float(m.out) * rate,
            }
            for name, m in prices.MODELS.items()
        ],
        "thoughts": list(prices.THOUGHTS),
        "prices_of": prices.PRICES_OF,
        "rupees_per_dollar": rate,
        # What a search of the web costs a key, where one is made.
        "rupees_search": float(prices.SEARCH) * rate if svc.settings.key_search else None,
    }


@router.put("/ai/settings")
async def choose(request: Request, account: Signed, body: ChoiceBody) -> dict[str, Any]:
    async with services(request).db.tx(account.account, None) as c:
        try:
            now = await spending.choose(
                c, account.account, account.user, body.model_dump(exclude_unset=True)
            )
        except GatewayError as error:
            raise refusal(error) from None
        await keys.event(c, account.account, "ai_choice", {"user": account.user, "pays": now})
    return await settings(request, account)


@router.put("/ai/caps")
async def confirm(request: Request, account: Signed, body: CapsBody) -> dict[str, Any]:
    """The person confirms what a key may cost. No paid call is made without it (R6)."""
    async with services(request).db.tx(account.account, None) as c:
        await spending.confirm(c, account.account, account.user, body.model_dump())
        detail = {"user": account.user, **body.model_dump()}
        await keys.event(c, account.account, "ai_caps_confirmed", detail)
    return await settings(request, account)


@router.post("/ai/stop")
async def stop_all(request: Request, account: Signed) -> dict[str, Any]:
    """Ends the work of every agent in every project of the account, each within its present step
    (R7). Also while Arcazar AI is switched off: stopping is always allowed."""
    svc = services(request)
    async with svc.db.tx(account.account, None) as c:
        # First: from here on the gateway makes no call for what is at work.
        await spending.stop(c, account.account, account.user)
        await keys.event(c, account.account, "ai_stopped_all", {"user": account.user})
        projects = [
            r["id"] for r in await c.fetch("SELECT project_id::text AS id FROM app.projects")
        ]
    stopped = 0
    for project in projects:
        async with svc.db.tx(account.account, project) as c:
            stopped += await team.stop_all(c, project)
    return {"stopped": stopped}


@router.get("/ai/usage")
async def usage(
    request: Request,
    account: Signed,
    month: str | None = Query(None, pattern=r"^20[0-9]{2}-(0[1-9]|1[0-2])$"),
) -> dict[str, Any]:
    """What the agents used in a month, by day, project, agent and model (R8)."""
    svc = services(request)
    return await month_of(svc.db, svc.settings, account.account, month)


@router.put("/ai/invitation")
async def invitation(request: Request, account: Signed, body: InvitationBody) -> dict[str, Any]:
    """The person put the invitation to connect an AI away, or wants it back (R21)."""
    async with services(request).db.tx(account.account, None) as c:
        if body.answered:
            await c.execute(
                "INSERT INTO app.ai_invitations (account_id, user_id)"
                " VALUES ($1::uuid, $2::uuid) ON CONFLICT DO NOTHING",
                account.account,
                account.user,
            )
        else:
            await c.execute("DELETE FROM app.ai_invitations WHERE user_id = $1::uuid", account.user)
    return {"answered": body.answered}


async def _key(request: Request, account: Signed, provider: str) -> dict[str, Any]:
    async with services(request).db.tx(account.account, None) as c:
        found = await keys.shown(c)
    return {"key": next(k for k in found if k["provider"] == provider)}


@router.put("/ai/keys/{provider}")
async def put_key(
    request: Request, account: Signed, provider: keys.Provider, body: KeyBody
) -> dict[str, Any]:
    svc = services(request)
    try:
        await keys.put(svc.db, svc.settings, account.account, account.user, provider, body.key)
    except GatewayError as error:
        raise refusal(error) from None
    return await _key(request, account, provider)


@router.post("/ai/keys/{provider}/test")
async def test_key(request: Request, account: Signed, provider: keys.Provider) -> dict[str, Any]:
    """Asks the provider whether it accepts the key; it costs nothing."""
    svc = services(request)
    try:
        await keys.test(svc.db, svc.settings, account.account, provider)
    except GatewayError as error:
        raise refusal(error) from None
    return await _key(request, account, provider)


@router.delete("/ai/keys/{provider}")
async def remove_key(request: Request, account: Signed, provider: keys.Provider) -> dict[str, Any]:
    try:
        await keys.remove(services(request).db, account.account, account.user, provider)
    except GatewayError as error:
        raise refusal(error) from None
    return {"removed": provider}
