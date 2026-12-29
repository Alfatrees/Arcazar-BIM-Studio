"""Reading the text of a PDF, page by page, with pypdf: for the report's read-back and for the
research job's source documents (B0.6), so pypdf is imported here only (R21)."""

import io
from collections.abc import Iterator

from pypdf import PdfReader


class TooManyPages(ValueError):
    """The document has more pages than the caller reads."""


def each_page(data: bytes, max_pages: int | None = None) -> Iterator[str]:
    """The text of one page after the other, read as it is asked for. Raises `TooManyPages` past
    `max_pages`, and pypdf's own errors for a file that is not a readable PDF."""
    reader = PdfReader(io.BytesIO(data))
    if max_pages is not None and len(reader.pages) > max_pages:
        raise TooManyPages(f"{len(reader.pages)} pages")
    for page in reader.pages:
        yield page.extract_text() or ""


def pdf_pages(data: bytes) -> list[str]:
    """The text of every page, in order."""
    return list(each_page(data))
