"""The table of agents and tools (B0.29 R10): for each pair whether the agent has the tool, may be
given it, or never has it, and then why. It holds no rule of its own: what it says is worked out
from the labels of the tools and the roles of the agents, by which every call is judged. A tool is
given or taken in the agent's workspace."""

from typing import Any

from api.agents import OUTSIDE, profiles
from api.agents import tools as toolbox

ALWAYS, ON, OFF = "always", "on", "off"
# Why an agent never has a tool: the label of the tool, else what the agent is.
REASONS = {
    toolbox.PERSON: "Only a person decides this.",
    toolbox.GEOMETRY: "It takes sizes or coordinates. Our agents choose, and the core works out"
    " the shape.",
    toolbox.SCREEN: "Only the screen asks this.",
    toolbox.TEAM: "This is the supervisor's own step.",
    toolbox.WORK: "This is how a worker of the team ends its task.",
    "leads": "The supervisor gives out the work and does none of it itself.",
    "checker": "A checker is a part of the program, so that it cannot be talked round.",
    "brief": "It reads the words of a brief given to our own agents.",
}


def _ours(agent: profiles.Agent, tool: toolbox.Tool, has: set[str]) -> str:
    if tool.name in has:
        return ALWAYS if tool.name in profiles.OF_ROLE[agent.role] else ON
    if agent.fixed:
        return "checker"
    if tool.label != toolbox.PARAMETER:
        return tool.label
    return OFF if agent.role == profiles.WORKER else "leads"


def _outside(tool: toolbox.Tool, has: set[str]) -> str:
    if tool.name in has:
        return ALWAYS
    return "brief" if tool.name == toolbox.FROM_BRIEF else tool.label


def table(team: dict[str, profiles.Agent]) -> dict[str, Any]:
    known = list(toolbox.registry().values())
    rows = []
    for a in team.values():
        has = {t.name for t in a.offered()}
        rows.append(
            {
                "id": a.id,
                "name": a.name,
                "enabled": a.enabled,
                "number": a.number,
                "may": {t.name: _ours(a, t, has) for t in known},
            }
        )
    has = {t.name for t in toolbox.outside()}
    rows.append(
        {
            "id": OUTSIDE,
            "name": "Outside assistants",
            "enabled": True,
            "number": 1,
            "may": {t.name: _outside(t, has) for t in known},
        }
    )
    return {
        "agents": rows,
        "tools": [
            {
                "name": t.name,
                "description": t.description,
                "proposes": t.writes,
                "screen": t.label == toolbox.SCREEN,
            }
            for t in known
        ],
        "reasons": REASONS,
    }
