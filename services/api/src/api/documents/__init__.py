"""The documents interface (B0.8 module D1, `server.reports`): the report's PDF, its
spreadsheet, the manifest beside them, and the read-back that checks them against it.

Every figure comes from the core's report-data answer with its printed text; this package
lays out pages and copies values and texts. It does no arithmetic on a figure (V10). ReportLab,
openpyxl and pypdf are imported only inside this package (R21).
"""

from api.documents.build import Report, build, builders, read_back
from api.documents.errors import DocumentError
from api.documents.template import Template, Templates, load_template

__all__ = [
    "DocumentError",
    "Report",
    "Template",
    "Templates",
    "build",
    "builders",
    "load_template",
    "read_back",
]
