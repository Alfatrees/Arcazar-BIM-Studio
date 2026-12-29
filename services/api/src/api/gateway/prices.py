"""What each model costs (B0.29 R6, R8), as Anthropic published it on the date below. Only a model
with a price here is offered: without one its cost could not be capped. Every sum from this table
is an estimate; the bill is the provider's."""

from dataclasses import dataclass
from decimal import Decimal

PRICES_OF = "2026-12-10"
MILLION = Decimal(1_000_000)
# Work in the United States alone, which a workspace can ask for, costs this many times as much.
US = Decimal("1.1")
# One search of the web, beside the tokens; read there on 2026-12-29.
SEARCH = Decimal("0.01")
THOUGHTS = ("low", "medium", "high", "xhigh", "max")


@dataclass(frozen=True)
class Model:
    name: str
    # US dollars for a million tokens, in and out.
    into: Decimal
    out: Decimal
    # Where a longer question has another price: from how many tokens, and the prices then.
    long: tuple[int, Decimal, Decimal] | None = None


MODELS = {
    "claude-fable-5-2": Model("Claude Fable 5.2", Decimal(8), Decimal(40)),
    "claude-opus-5-6": Model("Claude Opus 5.6", Decimal(4), Decimal(20)),
    "claude-sonnet-5-6": Model("Claude Sonnet 5.6", Decimal(2), Decimal(10)),
    "claude-haiku-5-5": Model(
        "Claude Haiku 5.5",
        Decimal("0.10"),
        Decimal("0.50"),
        (100_000, Decimal("0.50"), Decimal("2.50")),
    ),
}


def dollars(
    model: str,
    tokens_in: int,
    tokens_out: int,
    times: Decimal = Decimal(1),
    searches: int = 0,
) -> Decimal:
    m = MODELS[model]
    into, out = m.into, m.out
    if m.long is not None and tokens_in > m.long[0]:
        into, out = m.long[1], m.long[2]
    return (tokens_in * into + tokens_out * out) * times / MILLION + searches * SEARCH
