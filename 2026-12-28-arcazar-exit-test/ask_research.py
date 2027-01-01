import asyncio, sys, types
sys.path.insert(0, r"C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/services/api/src")
sys.stdout.reconfigure(encoding="utf8")
from api import research as r
from api.gateway.claude_code import ClaudeCode
from api.config import Settings
import dataclasses
d = {f.name: f.default for f in dataclasses.fields(Settings) if f.default is not dataclasses.MISSING}
s = types.SimpleNamespace(**d); s.ai_seconds = 300.0
print("model", s.claude_model, "topics", len(r.TOPICS))
ask = r.ResearchAsk(state="Rajasthan", city="Jaipur", category="Residential plotted house", authority=None) if "authority" in r.ResearchAsk.__dataclass_fields__ else None
async def one(t):
    a = await ClaudeCode(s).complete([r.prompt(ask, t, None)], 1)
    print("=====", t[0], "| parsed:", r.parse(a.text) is not None, a.output_tokens); print(a.text[:1500])
async def main(): await asyncio.gather(*(one(t) for t in r.TOPICS[:2]))
asyncio.run(main())
