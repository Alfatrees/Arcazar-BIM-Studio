"""The answers of `server.audit` that are not a success (R23)."""

from typing import Any

from api.errors import ApiError

MODULE = "server.audit"


class AuditError(ApiError):
    """A problem answer that names this module."""

    module = MODULE

    def __init__(
        self, status: int, code: str, message: str, details: dict[str, Any] | None = None
    ) -> None:
        super().__init__(status, f"{MODULE}.{code}", message, details)


def not_found(what: str = "project") -> AuditError:
    error = AuditError(404, "not_found", f"No such {what} was found.")
    if what == "project":
        error.code = "not_found"  # as every route answers for a project that is not the caller's
    return error


def not_waiting(why: str) -> AuditError:
    return AuditError(409, "not_waiting", why)


def busy() -> AuditError:
    return AuditError(409, "busy", "The self-audit is writing this issue. Press it again.")


def switched_off() -> AuditError:
    return AuditError(409, "switched_off", "The self-audit is switched off.")


def repair_stale(why: str) -> AuditError:
    return AuditError(
        409,
        "repair_stale",
        f"The elements changed since the repair was made, and it no longer applies: {why}",
    )
