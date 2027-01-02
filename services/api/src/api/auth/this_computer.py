"""The one person of the installed application (B1.22 R9, R10), and how a window signs them in.

The shell that started the server shares a secret with it, given on the server's standard input.
For each window the shell makes a code from it: `<random>.<time>.<seal>`, where the seal is the
HMAC-SHA256 of the first two. The server takes each code once, within 30 seconds, and answers with
a token like any other. So nothing that could sign a person in is ever on a command line, in a
file or in a log.
"""

import hashlib
import hmac
import time
import unicodedata
import uuid
from collections.abc import Callable
from typing import Any

from api.auth.local_issuer import LocalIssuer
from api.errors import ApiError

ISSUER, AUDIENCE = "https://this-computer.invalid", "arcazar"
CODE_SECONDS = 30
TOKEN_SECONDS = 12 * 3600
NAME_RULE = "A name has 1 to 40 characters, in any script."


def make_code(secret: bytes, now: float | None = None) -> str:
    """A code as the shell makes it (`apps/desktop`). Here for the tests."""
    said = f"{uuid.uuid4().hex}.{int(time.time() if now is None else now)}"
    return f"{said}.{hmac.new(secret, said.encode(), hashlib.sha256).hexdigest()}"


def good_name(name: str) -> str:
    name = unicodedata.normalize("NFC", name).strip()
    if not 1 <= len(name) <= 40 or any(unicodedata.category(c) in ("Cc", "Cs") for c in name):
        raise ApiError(422, "server.accounts.bad_name", NAME_RULE)
    return name


class ThisComputer:
    """`read` and `write` keep the person in the data folder's settings; `about` says where the
    person's work stands (R34)."""

    def __init__(
        self,
        secret: bytes,
        read: Callable[[], dict[str, Any] | None],
        write: Callable[[dict[str, Any]], None],
        about: Callable[[], dict[str, Any]] = dict,
    ) -> None:
        self._secret = secret
        self._read, self._write, self.about = read, write, about
        self._used: dict[str, float] = {}
        self.issuer = LocalIssuer(ISSUER, AUDIENCE)

    @property
    def name(self) -> str:
        """The person's name; empty until the first start has asked for it."""
        found: str = (self._read() or {}).get("name", "")
        return found

    def rename(self, name: str) -> str:
        """Keeps the name. The person's identity is made once and is not the name."""
        name = good_name(name)
        person = self._read() or {"subject": uuid.uuid4().hex}
        self._write({**person, "name": name})
        return name

    def token(self, code: str, name: str | None) -> str:
        """The token for a good code. At the first start the code comes with a name; without one
        the answer says so, and the code stays good."""
        self._check(code)
        if name is not None and not self.name:
            self.rename(name)
        if not self.name:
            raise ApiError(409, "server.accounts.name_needed", "What is your name?")
        self._used[code] = time.time()
        person = self._read() or {}
        return self.issuer.token(
            person["subject"],
            email=f"{person['subject']}@this-computer.invalid",
            name=self.name,
            expires_at=int(time.time()) + TOKEN_SECONDS,
        )

    def _check(self, code: str) -> None:
        now = time.time()
        self._used = {c: t for c, t in self._used.items() if now - t <= 2 * CODE_SECONDS}
        said, _, seal = code.rpartition(".")
        made = said.partition(".")[2]
        good = hmac.new(self._secret, said.encode(), hashlib.sha256).hexdigest()
        if (
            not hmac.compare_digest(seal.encode(), good.encode())
            or code in self._used
            or abs(now - int(made)) > CODE_SECONDS
        ):
            raise ApiError(
                401,
                "server.accounts.code_refused",
                "This window could not sign in. Close it and open Arcazar again.",
            )
