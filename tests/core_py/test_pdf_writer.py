"""The core's PDF writer read back by the server's PDF reader (B0.8 revision 2, D-159; V31).

The report's figures are found in the PDF by extracting its text with pypdf (check V1), so
every letter the report prints must come back as itself, from the map the writer embeds.
The font is the report's own, Geist Regular (OFL-1.1).
"""

import io
import json
from pathlib import Path

import core_py
import pypdf
import pytest

FONTS = Path(__file__).parents[2] / "packs/report-templates/feasibility-1/fonts"


def _fonts() -> dict[str, bytes]:
    return {
        "regular": (FONTS / "Geist-Regular.ttf").read_bytes(),
        "bold": (FONTS / "Geist-SemiBold.ttf").read_bytes(),
    }


def _text(at, text, font="regular", align="start"):
    return {"kind": "text", "at": at, "text": text, "font": font, "size_pt": 9, "align": align}


def _write(pages) -> bytes:
    doc = {
        "title": "Feasibility study",
        "author": "Prepared with Arcazar BIM Studio",
        "pages": pages,
    }
    return core_py.pdf_write(json.dumps(doc), _fonts())


def test_v31_every_letter_the_report_prints_reads_back():
    lines = [
        "Plot area 1,23,456.78 m²",
        "Fee ₹ 12,34,567.00",
        "Side 1 12′-6 1/2″",
        "Level −3.00 m",
        "FAR 1.75 Coverage 40.00%",
    ]
    items = [_text([18, 270 - 8 * i], s) for i, s in enumerate(lines)]
    items.append(_text([18, 200], "Rules applied", font="bold"))
    data = _write([{"size_mm": [210, 297], "items": items}])
    reader = pypdf.PdfReader(io.BytesIO(data))
    text = reader.pages[0].extract_text()
    for s in [*lines, "Rules applied"]:
        assert s in text, f"{s!r} not in {text!r}"
    assert reader.metadata.producer == "Arcazar BIM Studio core"


def test_v31_aligned_texts_read_back_in_page_order():
    page = {
        "size_mm": [210, 297],
        "items": [
            _text([18, 250], "Plot area"),
            _text([192, 250], "800.00 m²", align="end"),
            _text([105, 240], "Sheet 1 of 3", align="middle"),
        ],
    }
    reader = pypdf.PdfReader(io.BytesIO(_write([page, page])))
    assert len(reader.pages) == 2
    for p in reader.pages:
        t = p.extract_text()
        assert "800.00 m²" in t and "Sheet 1 of 3" in t
        assert t.index("Plot area") < t.index("800.00 m²")


def test_errors_carry_the_writer_codes():
    with pytest.raises(ValueError) as e:
        _write([{"size_mm": [210, 297], "items": [_text([1, 1], "漢")]}])
    assert json.loads(str(e.value))["code"] == "core.interop.pdf_glyph"
    with pytest.raises(ValueError) as e:
        core_py.pdf_write("{", _fonts())
    assert json.loads(str(e.value))["code"] == "core.interop.pdf_page"


def test_measure_and_wrap_match():
    font = _fonts()["regular"]
    w = core_py.pdf_text_width(font, 9, "alpha beta")
    assert w > 0
    assert core_py.pdf_wrap(font, 9, "alpha beta gamma", w + 0.01) == ["alpha beta", "gamma"]
