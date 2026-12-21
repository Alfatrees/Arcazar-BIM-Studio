"""The documents' errors, each with its `server.reports` code and a message a person can act
on."""


class DocumentError(Exception):
    """A report that cannot be made or does not match its manifest."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.detail = ""

    def __repr__(self) -> str:
        return f"DocumentError({self.code!r}, {self.message!r})"
