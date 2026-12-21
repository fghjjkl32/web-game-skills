#!/usr/bin/env python3
"""Recolor sprites to a game palette while keeping their shading.

Usage:
  python3 recolor.py --palette "#1d2b3a,#3e6b5a,#8fbf7a,#f2e8c9" [--mode ramp|nearest] [--mix 1.0] IN... --out DIR
  IN may be files or folders. Output keeps file names; originals are never overwritten. Alpha is kept.

Modes
  ramp     (default) gradient map: each pixel's brightness picks a color along the palette sorted
           dark -> light. Makes a mismatched pack share the game's color mood.
  nearest  snap every pixel to the closest palette color (pixel-art palettes).
--mix 0.6       blend 60% recolored + 40% original: tint instead of replace.
--keep-dark 0.12  leave near-black pixels (outlines) untouched.
Needs Pillow: python3 -m pip install pillow
"""
import argparse
import os

from PIL import Image


def hex_rgb(h):
    h = h.strip().lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lum(c):
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255


def ramp_color(pal, t):
    if len(pal) == 1:
        return pal[0]
    t = min(max(t, 0.0), 1.0) * (len(pal) - 1)
    i = min(int(t), len(pal) - 2)
    f = t - i
    a, b = pal[i], pal[i + 1]
    return tuple(round(a[k] + (b[k] - a[k]) * f) for k in range(3))


def nearest(pal, c):
    return min(pal, key=lambda p: (p[0] - c[0]) ** 2 * 0.3 + (p[1] - c[1]) ** 2 * 0.59 + (p[2] - c[2]) ** 2 * 0.11)


def recolor(img, pal, mode, mix, keep_dark):
    img = img.convert('RGBA')
    px = img.load()
    cache = {}
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            key = (r, g, b)
            if key not in cache:
                if lum(key) < keep_dark:
                    cache[key] = key
                else:
                    n = ramp_color(pal, lum(key)) if mode == 'ramp' else nearest(pal, key)
                    cache[key] = tuple(round(n[k] * mix + key[k] * (1 - mix)) for k in range(3))
            px[x, y] = (*cache[key], a)
    return img


def inputs(paths):
    for p in paths:
        if os.path.isdir(p):
            yield from (os.path.join(p, n) for n in sorted(os.listdir(p)) if n.lower().endswith(('.png', '.webp')))
        else:
            yield p


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('inputs', nargs='+')
    ap.add_argument('--palette', required=True)
    ap.add_argument('--mode', choices=['ramp', 'nearest'], default='ramp')
    ap.add_argument('--mix', type=float, default=1.0)
    ap.add_argument('--keep-dark', type=float, default=0.0)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    pal = sorted((hex_rgb(h) for h in a.palette.split(',')), key=lum)
    os.makedirs(a.out, exist_ok=True)
    n = 0
    for f in inputs(a.inputs):
        out = os.path.join(a.out, os.path.basename(f))
        if os.path.abspath(out) == os.path.abspath(f):
            raise SystemExit(f'refusing to overwrite the original: {f}')
        recolor(Image.open(f), pal, a.mode, a.mix, a.keep_dark).save(out)
        n += 1
    print(f'recolored {n} file(s) into {a.out}')


if __name__ == '__main__':
    main()
