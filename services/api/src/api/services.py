"""What the routes use, one set per application, and the addresses the HTTP layer knows by name.
The routes take it from here; `api.web`, which knows every route, fills it (B1.22 R37)."""

from dataclasses import dataclass

from api.auth.this_computer import ThisComputer
from api.auth.tokens import Verifier
from api.config import Settings
from api.db import Database
from api.history.cache import ModelCache
from api.jobs.waker import Waker
from api.storage import Storage

PREFIX = "/api/v1"
# The address of outside assistants (B0.7 R22): the only one a connection's token opens.
MCP_PATH = f"{PREFIX}/mcp"


@dataclass
class Services:
    """What the routes use, one set per application."""

    settings: Settings
    db: Database
    storage: Storage
    verifier: Verifier
    models: ModelCache
    waker: Waker
    # The fingerprint of the standard catalogue bundle built in, which a new project pins; kept
    # in the file store at start (B0.14 R40).
    standard: str = ""
    # The one person of the installed application; none in the other editions (B1.22).
    this_computer: ThisComputer | None = None
