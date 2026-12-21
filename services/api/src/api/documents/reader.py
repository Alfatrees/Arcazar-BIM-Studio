"""Reading the text of a PDF, page by page, with pypdf: for the report's read-back and for the
research job's source documents (B0.6), so pypdf is imported here only (R21)."""

import io

from pypdf import PdfReader


class TooManyPages(ValueError):
    """The document has more pages than the caller reads."""


def pdf_pages(data: bytes, max_pages: int | None = None) -> list[str]:
    """The text of every page, in order. Raises `TooManyPages` past `max_pages`, and pypdf's
    own errors for a file that is not a readable PDF."""
    reader = PdfReader(io.BytesIO(data))
    if max_pages is not None and len(reader.pages) > max_pages:
        raise TooManyPages(f"{len(reader.pages)} pages")
    return [page.extract_text() or "" for page in reader.pages]
