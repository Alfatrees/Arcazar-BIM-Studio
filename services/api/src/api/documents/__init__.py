"""The documents interface (B0.8 module D1, `server.reports`): the report's PDF, its
spreadsheet, the manifest beside them, and the read-back that checks them against it.

Every figure comes from the core's report-data answer with its printed text; this package
lays out pages and copies values and texts. It does no arithmetic on a figure (V10). The core
writes the PDF from the pages laid out here (D-159); openpyxl and pypdf are imported only inside
this package (R21).
"""

from api.documents.build import (
    Report,
    build,
    builders,
    differing,
    label_measures,
    marks,
    read_back,
    unreadable,
    without_side_names,
)
from api.documents.errors import DocumentError
from api.documents.template import Template, Templates, load_template

__all__ = [
    "differing",
    "label_measures",
    "without_side_names",
    "DocumentError",
    "Report",
    "Template",
    "Templates",
    "build",
    "builders",
    "load_template",
    "marks",
    "read_back",
    "unreadable",
]
