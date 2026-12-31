#!/usr/bin/env python3
"""Generate assets/apple-touch-icon.png (180x180) and assets/og-image.png
(1200x630) from the colours/shapes of the hand-coded SVG logo
(assets/logo.svg / favicon.svg): lime tile #c8f169, deep green #0b3d1e,
wordmark #14261a with "one" in green #0c831f, sun dot #f7c948.

Requires Pillow:  pip install Pillow
Usage:            python3 scripts/generate-brand-images.py
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LIME = (200, 241, 105)
GREEN = (11, 61, 30)
WORD_DARK = (20, 38, 26)
WORD_GREEN = (12, 131, 31)
CREAM = (255, 247, 214)
SUN = (247, 201, 72)
BG = (255, 253, 245)
MUTED = (51, 80, 60)

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
]


def font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit("No bold TTF found; install DejaVu Sans (fonts-dejavu-core).")


def draw_mark(draw, cx, cy, s):
    """Grocery-bag mark from favicon.svg, drawn in a 64-unit box centred
    at (cx, cy) with scale s (canvas px per SVG unit)."""
    def P(x, y):
        return (cx + (x - 32) * s, cy + (y - 32) * s)

    def W(w):
        return max(1.5, w * s)

    ink = GREEN
    # speed ticks (paths M10 27h7 / M8 35h7 / M11 43h6)
    for (x1, y1, x2) in [(10, 27, 17), (8, 35, 15), (11, 43, 17)]:
        draw.line([P(x1, y1), P(x2, y1)], fill=ink, width=int(W(3.4)))
    # handle arc (M25 23a7.5 7.5 0 0 1 15 0)
    draw.arc([P(25, 15.5), P(40, 30.5)], start=180, end=360, fill=ink, width=int(W(4)))
    # bag body (M20.5 24h24l-2.2 25.2a4 4 0 0 1-4 3.8H26.7a4 4 0 0 1-4-3.8L20.5 24Z)
    bag = [P(20.5, 24), P(44.5, 24), P(42.3, 49.2), P(40.5, 52),
           P(24.5, 52), P(22.7, 49.2)]
    draw.polygon(bag, fill=ink)
    draw.line(bag + [bag[0]], fill=ink, width=int(W(1.5)))
    for (x, y) in [(42.3, 49.2), (40.5, 52), (24.5, 52), (22.7, 49.2)]:
        r = 2.0 * s
        draw.ellipse([P(x, y)[0] - r, P(x, y)[1] - r, P(x, y)[0] + r, P(x, y)[1] + r], fill=ink)
    # cream leaf (M39.5 31.5c-6.8.4-10.8 3.8-11.4 10 6.7-.4 10.7-3.8 11.4-10Z)
    leaf_layer = Image.new("RGBA", (max(4, int(14 * s)), max(4, int(12 * s))), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leaf_layer)
    lw, lh = leaf_layer.size
    ld.ellipse([0, 0, lw, lh], fill=CREAM + (255,))
    leaf_layer = leaf_layer.rotate(-38, expand=True, resample=Image.BICUBIC)
    lx, ly = P(35.5, 37)
    draw._image.paste(leaf_layer, (int(lx - leaf_layer.width / 2), int(ly - leaf_layer.height / 2)),
                      leaf_layer)
    # stem line (M29.2 40.6c2.8-3.4 5.7-6 9-8)
    stem = [P(29.2, 40.6), P(32, 37.2), P(35.2, 34.2), P(38.2, 32.6)]
    draw.line(stem, fill=(127, 191, 63), width=int(W(2)))
    # sun dot
    sx, sy = P(47.5, 17.5)
    r = 3.2 * s
    draw.ellipse([sx - r, sy - r, sx + r, sy + r], fill=SUN)


def rounded_tile(size, radius_frac=0.23):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=size * radius_frac, fill=LIME + (255,))
    return img


def apple_touch_icon():
    size = 180
    img = Image.new("RGB", (size, size), LIME)  # iOS applies its own mask
    d = ImageDraw.Draw(img)
    draw_mark(d, size / 2, size / 2, size * 0.72 / 64)
    out = os.path.join(ROOT, "assets", "apple-touch-icon.png")
    img.save(out, "PNG")
    print("wrote", out, img.size)


def og_image():
    Wd, Ht = 1200, 630
    img = Image.new("RGB", (Wd, Ht), BG)
    d = ImageDraw.Draw(img)
    # soft lime blob, bottom-right
    blob = Image.new("RGBA", (520, 520), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blob)
    bd.ellipse([0, 0, 519, 519], fill=LIME + (70,))
    img.paste(blob, (Wd - 330, Ht - 330), blob)
    d = ImageDraw.Draw(img)
    # logo tile, left
    tile = 240
    tx, ty = 90, (Ht - tile) // 2
    img.paste(rounded_tile(tile), (tx, ty), rounded_tile(tile))
    d = ImageDraw.Draw(img)
    draw_mark(d, tx + tile / 2, ty + tile / 2, tile * 0.74 / 64)
    # wordmark + tagline (shrink fonts until each line fits the canvas)
    x = tx + tile + 55
    avail = Wd - x - 50

    def fit(text, size):
        while size > 10 and d.textlength(text, font=font(size)) > avail:
            size -= 2
        return font(size)

    f_word = fit("devapatlaone", 88)
    f_tag = fit("Groceries & Daily Essentials, Delivered Fast", 37)
    f_small = fit("Fresh produce  ·  Dairy & bakery  ·  Snacks  ·  Household", 27)
    y = 205
    d.text((x, y), "devapatla", font=f_word, fill=WORD_DARK)
    w1 = d.textlength("devapatla", font=f_word)
    d.text((x + w1, y), "one", font=f_word, fill=WORD_GREEN)
    d.text((x + 4, y + 118), "Groceries & Daily Essentials, Delivered Fast", font=f_tag, fill=MUTED)
    d.text((x + 4, y + 185),
           "Fresh produce  ·  Dairy & bakery  ·  Snacks  ·  Household",
           font=f_small, fill=(110, 135, 115))
    out = os.path.join(ROOT, "assets", "og-image.png")
    img.save(out, "PNG")
    print("wrote", out, img.size)


if __name__ == "__main__":
    apple_touch_icon()
    og_image()
