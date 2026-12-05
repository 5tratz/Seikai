"""Generate Seikai's source app icon from the same geometry as the in-app mark.

The React `LogoMark` component draws, in a 32x32 view box:

  rounded square, radius 9, gradient #a78bfa -> #6d28d9
  chevron  M8.5 23 L16 9.5 L23.5 23, stroke #fff, width 2.1, round caps
  dot      centre (16, 9.5), radius 2.3, #fff

This script renders exactly that at 1024x1024 so the window, taskbar, executable
and installer all use the same logo as the interface.

    python scripts/generate_icon.py
    pnpm --filter @seikai/desktop exec tauri icon ../../scripts/icon-source.png
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 1024
SCALE = SIZE / 32

CORNER = round(9 * SCALE)
TOP = (167, 139, 250)  # a78bfa
BOTTOM = (109, 40, 217)  # 6d28d9
INK = (255, 255, 255)

CHEVRON = [(8.5, 23.0), (16.0, 9.5), (23.5, 23.0)]
STROKE = round(2.1 * SCALE)
DOT_CENTRE = (16.0, 9.5)
DOT_RADIUS = round(2.3 * SCALE)


def gradient(size: int) -> Image.Image:
    image = Image.new("RGB", (size, size))
    pixels = image.load()
    assert pixels is not None

    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            pixels[x, y] = (
                round(TOP[0] + (BOTTOM[0] - TOP[0]) * t),
                round(TOP[1] + (BOTTOM[1] - TOP[1]) * t),
                round(TOP[2] + (BOTTOM[2] - TOP[2]) * t),
            )

    return image


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def main() -> None:
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    body = gradient(SIZE).convert("RGBA")
    body.putalpha(rounded_mask(SIZE, CORNER))
    canvas.alpha_composite(body)

    draw = ImageDraw.Draw(canvas)
    points = [(round(x * SCALE), round(y * SCALE)) for x, y in CHEVRON]
    draw.line(points, fill=INK, width=STROKE, joint="curve")

    # Round caps, matching strokeLinecap="round" in the SVG.
    for point in (points[0], points[-1]):
        half = STROKE // 2
        draw.ellipse((point[0] - half, point[1] - half, point[0] + half, point[1] + half), fill=INK)

    centre = (round(DOT_CENTRE[0] * SCALE), round(DOT_CENTRE[1] * SCALE))
    draw.ellipse(
        (
            centre[0] - DOT_RADIUS,
            centre[1] - DOT_RADIUS,
            centre[0] + DOT_RADIUS,
            centre[1] + DOT_RADIUS,
        ),
        fill=INK,
    )

    out = Path(__file__).resolve().parent / "icon-source.png"
    canvas.save(out, format="PNG")
    print(f"wrote {out} ({out.stat().st_size} bytes, {SIZE}x{SIZE})")


if __name__ == "__main__":
    main()
