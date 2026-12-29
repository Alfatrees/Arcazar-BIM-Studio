"""What a person's key may pay for (B0.29 R6, R7, R8): their choices, the caps they confirmed, and
one line for every paid call, set aside before it is made and settled after it.

The caps are of a run, of a day in one project, and of a month over all projects of the account.
Lines are written and summed under one lock for the account, so that calls side by side, in any
project, never pass a cap together. A line stays when its project is deleted."""

import uuid
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, timedelta, timezone
from decimal import ROUND_UP, Decimal
from typing import Any

from api.config import Settings
from api.db import Conn
from api.gateway import GatewayError, prices

MODEL = "claude-opus-5-6"
THOUGHT = "medium"
REPLY_TOKENS = 8_000  # the longest answer, with the thought before it
RUN, DAY, MONTH = 150, 500, 3_000  # the caps that are proposed, in rupees
MOST_RUN = 500
# A real model reads its whole conversation at every step: the rupees are the cap that counts.
RUN_TOKENS = 1_500_000


def now() -> datetime:
    return datetime.now(UTC)


def zone(settings: Settings) -> timezone:
    """Where the server counts its days."""
    return timezone(timedelta(minutes=settings.day_begins_minutes))


def today(settings: Settings) -> date:
    """The day where the server counts its days."""
    return now().astimezone(zone(settings)).date()


def _begins(settings: Settings, day: date) -> datetime:
    return datetime(day.year, day.month, day.day, tzinfo=zone(settings))


def next_day(settings: Settings) -> datetime:
    return _begins(settings, today(settings) + timedelta(days=1))


def next_month(settings: Settings) -> datetime:
    day = today(settings)
    return _begins(settings, date(day.year + day.month // 12, day.month % 12 + 1, 1))


@dataclass(frozen=True)
class Choices:
    """What an account chose. What is empty is as the server has it."""

    pays: str | None = None
    model: str | None = None
    spare: str | None = None
    thought: str | None = None
    reply_tokens: int | None = None
    run_rupees: int | None = None
    day_rupees: int | None = None
    month_rupees: int | None = None
    confirmed_at: datetime | None = None
    stopped_at: datetime | None = None

    @property
    def by_key(self) -> bool:
        return self.pays == "key"


async def choices(c: Conn) -> Choices:
    row = await c.fetchrow(
        "SELECT pays, model, spare, thought, reply_tokens, run_rupees, day_rupees, month_rupees,"
        " confirmed_at, stopped_at FROM app.ai_settings"
    )
    return Choices() if row is None else Choices(**dict(row))


def caps_missing() -> GatewayError:
    return GatewayError(
        "server.gateway.caps_missing",
        "Your key costs money for each answer. Confirm first how much may be spent.",
    )


def key_off() -> GatewayError:
    return GatewayError(
        "server.gateway.key_off", "Your key no longer pays: you chose otherwise in the settings."
    )


def stopped() -> GatewayError:
    return GatewayError("server.gateway.stopped", "All agents were stopped.")


def reached(which: str, rupees: int) -> GatewayError:
    words = {
        "budget_reached": f"This run reached its cap of ₹{rupees:,}.",
        "day_reached": f"This project reached your cap for a day, ₹{rupees:,}.",
        "month_reached": f"Your projects together reached your cap for a month, ₹{rupees:,}.",
    }
    return GatewayError(f"server.gateway.{which}", words[which])


def limits(settings: Settings, chosen: Choices) -> Settings:
    """The server's settings as they hold for a run that a key pays for."""
    if not chosen.by_key:
        return settings
    return replace(
        settings,
        run_tokens=max(settings.run_tokens, RUN_TOKENS),
        run_rupees=chosen.run_rupees or 0,
        ai_seconds=settings.key_seconds,
    )


def rupees(settings: Settings, provider: Any, tokens_in: int, tokens_out: int) -> Decimal:
    # Where nothing was used, nothing was searched either.
    searches = provider.searches if tokens_in or tokens_out else 0
    found = prices.dollars(provider.model, tokens_in, tokens_out, provider.times, searches)
    found *= Decimal(str(settings.rupees_per_dollar))
    return found.quantize(Decimal("0.0001"), ROUND_UP)


async def sums(c: Conn, day: date, project: str | None, run: str | None) -> dict[str, Decimal]:
    """What is spent or set aside, in rupees: of the run, of the day in the project, and of the
    month in all projects."""
    row = await c.fetchrow(
        "SELECT coalesce(sum(rupees) FILTER (WHERE run_id = $1::uuid), 0) AS run,"
        " coalesce(sum(rupees) FILTER (WHERE day = $2 AND project_id = $3::uuid), 0) AS day,"
        " coalesce(sum(rupees) FILTER (WHERE day >= date_trunc('month', $2::date)"
        " AND day < date_trunc('month', $2::date) + interval '1 month'), 0) AS month"
        " FROM app.ai_spending",
        run,
        day,
        project,
    )
    assert row is not None
    return dict(row)


async def of_run(c: Conn, run: str) -> tuple[Decimal, int]:
    """What a run spent, in rupees, and the highest cap that its calls were held to."""
    row = await c.fetchrow(
        "SELECT coalesce(sum(rupees), 0) AS spent, coalesce(max(run_cap), 0) AS cap"
        " FROM app.ai_spending WHERE run_id = $1::uuid",
        run,
    )
    assert row is not None
    return row["spent"], row["cap"]


async def cap_here(
    c: Conn, settings: Settings, chosen: Choices, project: str
) -> tuple[str, datetime] | None:
    """The cap that stops a paid call in this project now, and when it ends by itself. A cap stops
    a call before it is full, when the most a call can use has no room: so what the last tasks here
    ran into counts too, until the day or the month is over or the caps are confirmed anew."""
    if not chosen.by_key or chosen.confirmed_at is None:
        return None
    day = today(settings)
    spent = await sums(c, day, project, None)
    ran_into = {
        r["error_code"]
        for r in await c.fetch(
            "SELECT DISTINCT error_code FROM app.agent_tasks WHERE project_id = $1::uuid"
            " AND finished_at > $2 AND (error_code = 'server.gateway.day_reached'"
            " AND finished_at >= $3 OR error_code = 'server.gateway.month_reached'"
            " AND finished_at >= $4)",
            project,
            chosen.confirmed_at,
            _begins(settings, day),
            _begins(settings, day.replace(day=1)),
        )
    }
    for which, cap, ends in (
        ("month", chosen.month_rupees, next_month(settings)),
        ("day", chosen.day_rupees, next_day(settings)),
    ):
        code = f"server.gateway.{which}_reached"
        if code in ran_into or (cap is not None and spent[which] >= cap):
            return code, ends
    return None


async def set_aside(
    c: Conn,
    settings: Settings,
    account: str,
    project: str,
    run: str,
    agent: str,
    provider: Any,
    tokens: tuple[int, int],
    began: datetime | None,
) -> str:
    """Writes the line of a call that is about to be made; its identity. Refused when a cap has
    no room for the most the call can use, when the key does not pay or no caps are confirmed, and
    when its run began before all was stopped. The choices are read here, under the lock: what was changed or taken
    away a moment ago holds."""
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 21))", account)
    chosen = await choices(c)
    if not chosen.by_key:
        raise key_off()
    if chosen.confirmed_at is None:
        raise caps_missing()
    if began is not None and chosen.stopped_at is not None and began <= chosen.stopped_at:
        raise stopped()
    cost = rupees(settings, provider, *tokens)
    day = today(settings)
    spent = await sums(c, day, project, run)
    for which, code, cap in (
        ("month", "month_reached", chosen.month_rupees),
        ("day", "day_reached", chosen.day_rupees),
        ("run", "budget_reached", chosen.run_rupees),
    ):
        assert cap is not None  # the table keeps the three beside a confirmation
        if spent[which] + cost > cap:
            raise reached(code, cap)
    identity = uuid.uuid4().hex
    await c.execute(
        "INSERT INTO app.ai_spending (account_id, call_id, project_id, run_id, agent, provider,"
        " model, day, input_tokens, output_tokens, rupees, run_cap, outcome) VALUES ($1::uuid, $2::uuid,"
        " $3::uuid, $4::uuid, $5, $6, $7, $8, $9, $10, $11, $12, 'reserved')",
        account,
        identity,
        project,
        run,
        agent,
        provider.name,
        provider.model,
        day,
        *tokens,
        cost,
        chosen.run_rupees,
    )
    await c.execute(
        "UPDATE app.ai_keys SET last_used_at = now() WHERE provider = $1", provider.name
    )
    return identity


async def settle(
    c: Conn, settings: Settings, line: str, provider: Any, used: tuple[int, int], outcome: str
) -> None:
    """What the call really used. `counted`: nobody knows, and all that was set aside stays."""
    await c.execute(
        "UPDATE app.ai_spending SET input_tokens = $2, output_tokens = $3, rupees = $4,"
        " outcome = $5 WHERE call_id = $1::uuid AND outcome = 'reserved'",
        line,
        *used,
        rupees(settings, provider, *used),
        outcome,
    )


def checked(wanted: dict[str, Any]) -> None:
    """The choice of a model: only one with a price, and two that differ."""
    for name in ("model", "spare"):
        if wanted[name] is not None and wanted[name] not in prices.MODELS:
            raise GatewayError(
                "server.gateway.model_unknown", "This model is not one that can be chosen."
            )
    if wanted["spare"] is not None and wanted["spare"] == (wanted["model"] or MODEL):
        raise GatewayError(
            "server.gateway.model_twice", "Choose another model for when the first is down."
        )


async def choose(c: Conn, account: str, user: str, wanted: dict[str, Any]) -> str | None:
    """Changes what is named in `wanted`; the rest stays as it is, read under the lock. Who pays
    now is given back."""
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 21))", account)
    now = await choices(c)
    names = ("pays", "model", "spare", "thought", "reply_tokens")
    all_of_it = {n: wanted.get(n, getattr(now, n)) for n in names}
    checked(all_of_it)
    await _keep(c, account, user, all_of_it)
    pays: str | None = all_of_it["pays"]
    return pays


async def confirm(c: Conn, account: str, user: str, caps: dict[str, int]) -> None:
    """The caps, confirmed by a person who was told that a key costs money."""
    kept = {f"{n}_rupees": caps[n] for n in ("run", "day", "month")}
    await _keep(c, account, user, {**kept, "confirmed_by": user, "confirmed_at": now()})


async def stop(c: Conn, account: str, user: str) -> None:
    """No call from now on for a run that began before, by the clock that dates the runs."""
    await _keep(c, account, user, {"stopped_at": await c.fetchval("SELECT clock_timestamp()")})


async def _keep(c: Conn, account: str, user: str, values: dict[str, Any]) -> None:
    # The names are ours, never the caller's.
    values = {**values, "changed_by": user, "changed_at": now()}
    kinds = {"confirmed_by": "::uuid", "changed_by": "::uuid"}
    marks = ", ".join(f"${i + 2}{kinds.get(n, '')}" for i, n in enumerate(values))
    await c.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 21))", account)
    await c.execute(
        f"INSERT INTO app.ai_settings (account_id, {', '.join(values)}) VALUES ($1::uuid, {marks})"
        " ON CONFLICT (account_id) DO UPDATE SET "
        + ", ".join(f"{n} = excluded.{n}" for n in values),
        account,
        *values.values(),
    )
