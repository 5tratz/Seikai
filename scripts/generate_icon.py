"""Generate Seikai's source app icon.

Run with the bundled Python (Pillow), then generate the platform icon set:

    python scripts/generate_icon.py
    pnpm --filter @seikai/desktop exec tauri icon ../../scripts/icon-source.png

The mark is an upward path to a summit: a violet rounded square, a chevron and a
point, echoing "the path of achievement" without relying on the name's kanji.
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 1024
CORNER = 232
TOP = (167, 139, 250)  # accent-bright
BOTTOM = (109, 40, 217)  # violet-700
INK = (255, 255, 255)


def gradient(size: int) -> Image.Image:
    """Diagonal violet gradient, light at the top-left."""
    image = Image.new("RGB", (size, size))
    pixels = image.load()
    assert pixels is not None
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            t = t**1.15
            pixels[x, y] = (
                round(TOP[0] + (BOTTOM[0] - TOP[0]) * t),
                round(TOP[1] + (BOTTOM[1] - TOP[1]) * t),
                round(TOP[2] + (BOTTOM[2] - TOP[2]) * t),
            )
    return image


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def chevron(draw: ImageDraw.ImageDraw, width: int) -> None:
    """A rising trail: three waypoints and a summit marker."""
    trail = [(248, 792), (430, 596), (604, 668), (784, 292)]
    draw.line(trail, fill=INK, width=width, joint="curve")

    for point in trail[:3]:
        radius = width // 2
        draw.ellipse(
            (point[0] - radius, point[1] - radius, point[0] + radius, point[1] + radius),
            fill=INK,
        )

    # Summit: a wider marker with a cut-out so the end of the path reads clearly.
    summit = trail[-1]
    radius = 78
    draw.ellipse(
        (summit[0] - radius, summit[1] - radius, summit[0] + radius, summit[1] + radius),
        fill=INK,
    )


def main() -> None:
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    body = gradient(SIZE).convert("RGBA")
    body.putalpha(rounded_mask(SIZE, CORNER))
    canvas.alpha_composite(body)

    draw = ImageDraw.Draw(canvas)
    chevron(draw, width=62)

    out = Path(__file__).resolve().parent / "icon-source.png"
    canvas.save(out, format="PNG")
    print(f"wrote {out} ({out.stat().st_size} bytes, {math.gcd(SIZE, SIZE)}x{SIZE})")


if __name__ == "__main__":
    main()
