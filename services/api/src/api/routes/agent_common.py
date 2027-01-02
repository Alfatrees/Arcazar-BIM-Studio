"""What the routes of the agents and of their tool servers share (B0.7)."""

from fastapi import Request

from api import agents
from api.routes import Signed, services

# Any text but the one character that the database cannot hold.
TEXT = r"^[^\x00]*$"


def on(request: Request, account: Signed) -> None:
    if agents.is_off(services(request).settings, account.account):
        raise agents.switched_off()
