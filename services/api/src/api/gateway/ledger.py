"""What the agents used, by day, project, agent and model (B0.29 R8). The rupees come from the
lines of spending, which a key paid for, and stay when a project is deleted; the tokens of a
person's plan come from the record of calls, which has no price. All rupees are estimates: from a
table of prices and one rate for the dollar."""

from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from api.config import Settings
from api.db import Conn, Database
from api.gateway import spending

# From so many hundredths of the month's cap on, the person is warned.
NEAR = 80


def money(sum_: Decimal) -> str:
    return str(sum_.quantize(Decimal("0.01"), ROUND_HALF_UP))


async def of_run(c: Conn, run: str) -> str:
    return money((await spending.of_run(c, run))[0])


def _row(r: Any, project: str, name: str | None, by_key: bool) -> dict[str, Any]:
    return {
        "day": r["day"].isoformat(),
        "project": project,
        "project_name": name,
        "agent": r["agent"],
        "model": r["model"],
        "pays": "key" if by_key else "plan",
        "calls": r["calls"],
        "tokens": r["tokens"],
        # How many of the calls never said what they used: the most they could is counted.
        "not_told": r["not_told"],
        "rupees": money(r["rupees"]) if by_key else None,
        "estimate": by_key,
    }


async def month(
    db: Database, settings: Settings, account: str, which: str | None
) -> dict[str, Any]:
    today = spending.today(settings)
    first = today.replace(day=1) if which is None else date.fromisoformat(f"{which}-01")
    after = date(first.year + first.month // 12, first.month % 12 + 1, 1)
    async with db.tx(account, None) as c:
        names = {
            r["id"]: r["name"]
            for r in await c.fetch("SELECT project_id::text AS id, name FROM app.projects")
        }
        by_key = await c.fetch(
            "SELECT day, project_id::text AS project, agent, model, count(*) AS calls,"
            " sum(input_tokens + output_tokens) AS tokens, sum(rupees) AS rupees,"
            " count(*) FILTER (WHERE outcome IN ('reserved', 'counted')) AS not_told"
            " FROM app.ai_spending WHERE day >= $1 AND day < $2 GROUP BY 1, 2, 3, 4",
            first,
            after,
        )
        spent = (await spending.sums(c, first, None, None))["month"]
        chosen = await spending.choices(c)
    rows = [_row(r, r["project"], names.get(r["project"]), True) for r in by_key]
    for project, name in names.items():
        async with db.tx(account, project) as c:
            found = await c.fetch(
                "SELECT (u.created_at AT TIME ZONE 'UTC' + make_interval(mins => $3))::date AS day,"
                " coalesce(t.agent_id, 'research') AS agent, u.model, count(*) AS calls,"
                " sum(u.input_tokens + u.output_tokens) AS tokens,"
                " count(*) FILTER (WHERE u.outcome IN ('reserved', 'lost')) AS not_told"
                " FROM app.ai_usage u LEFT JOIN app.agent_tasks t USING (task_id)"
                " WHERE u.provider = 'claude-code'"
                " AND (u.created_at AT TIME ZONE 'UTC' + make_interval(mins => $3))::date >= $1"
                " AND (u.created_at AT TIME ZONE 'UTC' + make_interval(mins => $3))::date < $2"
                " GROUP BY 1, 2, 3",
                first,
                after,
                settings.day_begins_minutes,
            )
        rows += [_row(r, project, name, False) for r in found]
    rows.sort(key=lambda r: (r["day"], r["project_name"] or "", r["agent"], r["model"]))
    rows.reverse()
    cap = chosen.month_rupees if chosen.by_key else None
    return {
        "month": first.isoformat()[:7],
        "month_rupees": money(spent),
        # The month's cap where a key pays, and whether it is nearly reached: a warning before it.
        "cap": cap,
        "near": cap is not None and spent * 100 >= cap * NEAR,
        "sums": {what: _sums(rows, what) for what in ("day", "agent", "project_name")},
        "rows": rows,
    }


def _sums(rows: list[dict[str, Any]], what: str) -> list[dict[str, Any]]:
    """The rows added up by the day, the agent or the project; what a key paid for in rupees, a
    plan's in tokens only. The order is that of the rows."""
    found: dict[Any, dict[str, Any]] = {}
    for r in rows:
        # Two projects may have one name: each has its own line.
        which = r["project"] if what == "project_name" else r[what]
        first = {"id": which, "name": r[what] or which, "calls": 0, "tokens": 0}
        one = found.setdefault(which, {**first, "rupees": Decimal(0)})
        one["calls"] += r["calls"]
        one["tokens"] += r["tokens"]
        one["rupees"] += Decimal(r["rupees"] or 0)
    return [{**one, "rupees": money(one["rupees"])} for one in found.values()]
