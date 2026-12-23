class Project:
    """One open project option. Every method takes and returns JSON text; the shapes are
    in `services/api/generated/core_api.py`."""

    @staticmethod
    def open(request: str) -> Project:
        """Open a project option. Raises ValueError with the error JSON text."""

    def opened(self) -> str:
        """The answer to `open`."""

    def apply(self, request: str) -> str:
        """Apply one command."""

    def submit(self, request: str) -> str:
        """Submit one command made on a base, through the authority (B0.14)."""

    def undo(self, request: str) -> str:
        """Undo the last command still in effect."""

    def redo(self, request: str) -> str:
        """Redo the last undone command."""

    def query(self, request: str) -> str:
        """Answer a named question."""

    def state_hash(self) -> str:
        """The state hash: 64 hex digits."""

    def save_state(self) -> str:
        """A saved state."""

    def branch(self, request: str) -> str:
        """A new option from the present state."""

def run_script(request: str) -> str:
    """Run a command script on an empty model; answer with the step count and state hash."""

def check_layers(request: str) -> str:
    """Check a catalogue's office and project layers over the standard (B0.11, D-095)."""

def standard_bundle() -> str:
    """The shipped catalogue bundle and its fingerprint, for the server to store (B0.14, R40)."""

def preview_layers(request: str) -> str:
    """The preview of a catalogue layer upgrade, with its fingerprint (B0.14, R33)."""

def engine() -> str:
    """The engine version and every command version it writes (B0.14, R18)."""

def accepts(request: str) -> str:
    """Whether this engine works with a peer's (B0.14, R18)."""

def audit(request: str) -> str:
    """The core's audit of an option as the server stores it (B0.9): the request and the answer
    are JSON; see `core_api::audit`."""

def params_hash(request: str) -> str:
    """The parameter hash of a command's arguments as sent, as an entry records it (B0.14)."""

def rules(request: str) -> str:
    """A rule question asked without a project, such as `rules.load` (B0.6 module D); the
    server's sheet library checks a sheet with it."""

def pdf_write(document: str, fonts: dict[str, bytes]) -> bytes:
    """Write a PDF from the JSON text of a document of pages (B0.8 revision 2, D-159), with
    each named font's TrueType bytes. Raises `ValueError` with the error JSON text."""

def pdf_text_width(font: bytes, size_pt: float, text: str) -> float:
    """The width in mm of `text` set in `font` at `size_pt`."""

def pdf_wrap(font: bytes, size_pt: float, text: str, width_mm: float) -> list[str]:
    """`text` broken at spaces into lines no wider than `width_mm`."""
