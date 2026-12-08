"""The one error shape of the server: a code, a message a person can act on, and the request
identifier, which the HTTP layer adds (specification section 5)."""

import re


class ApiError(Exception):
    """An answer that is not a success. `status` is the HTTP status."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


class NotFound(ApiError):
    """Answered both for what does not exist and for what is not the caller's: the same words,
    so a caller learns nothing of another account (specification section 5, item 4)."""

    def __init__(self, what: str = "project") -> None:
        super().__init__(404, "not_found", f"No such {what} was found.")


class Invalid(ApiError):
    """A request the server will not carry out as given."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(422, code, message)


_IDENTITY = re.compile(r"^[0-9a-f]{32}$")


def identity(value: str, what: str = "project") -> str:
    """An identity from a route: 32 lower-case hex digits, or "not found"."""
    if not _IDENTITY.match(value):
        raise NotFound(what)
    return value
