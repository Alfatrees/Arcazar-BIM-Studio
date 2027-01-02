"""Draws icon.ico from the mark of `apps/web/src/design/icons.ts` (`brand`), in the seven sizes that
Windows asks for. Run only when the mark changes:  uv run --with pillow==13.0.0 python make.py"""

from pathlib import Path

from PIL import Image, ImageDraw

SIZES = [16, 24, 32, 48, 64, 128, 256]


def drawn(size: int) -> Image.Image:
    over = 8
    side = size * over
    picture = Image.new("RGBA", (side, side))
    pen = ImageDraw.Draw(picture)
    pen.rounded_rectangle((0, 0, side - 1, side - 1), radius=side * 0.18, fill="#1a1a1a")
    unit, width = side / 24, round(side / 24 * (2.4 if size < 32 else 1.7))

    def line(points: list[tuple[float, float]], colour: str) -> None:
        at = [((x + 2) * unit, (y + 2.4) * unit) for x, y in points]
        pen.line(at, fill=colour, width=width)
        for x, y in at:
            half = width / 2
            pen.ellipse((x - half, y - half, x + half, y + half), fill=colour)

    line([(10, 2), (18, 17), (2, 17), (10, 2)], "#ededed")
    line([(6.5, 11.5), (13.5, 11.5)], "#3ccb8f")
    return picture.resize((size, size), Image.Resampling.LANCZOS)


pictures = [drawn(size) for size in SIZES]
pictures[-1].save(
    Path(__file__).with_name("icon.ico"),
    sizes=[(s, s) for s in SIZES],
    append_images=pictures[:-1],
)
