#!/usr/bin/env python3
"""Crop-to-fill one big capture into every store image size, keeping a focus point in frame.

Usage:
  python3 fit.py capture.png --out store/ [--focus 0.5,0.45] [--only steam,poki]
Sizes are listed in SIZES below (checked 2026-12; re-check the store docs linked in SKILL.md).
Capture the source at least 1920x1080 (or 2x DPR) so nothing is upscaled; the script warns when it upscales.
Needs Pillow: python3 -m pip install pillow
"""
import argparse
import os

from PIL import Image

SIZES = {
    'steam-header': (920, 430), 'steam-small': (462, 174), 'steam-main': (1232, 706),
    'steam-vertical': (748, 896), 'steam-library-capsule': (600, 900), 'steam-library-hero': (3840, 1240),
    'poki-thumb': (628, 628),
    'play-feature': (1024, 500), 'play-icon': (512, 512),
    'itch-cover': (630, 500),
}


def fit(img, w, h, fx, fy):
    scale = max(w / img.width, h / img.height)
    rw, rh = round(img.width * scale), round(img.height * scale)
    big = img.resize((rw, rh), Image.LANCZOS)
    left = min(max(round(rw * fx - w / 2), 0), rw - w)
    top = min(max(round(rh * fy - h / 2), 0), rh - h)
    return big.crop((left, top, left + w, top + h)), scale


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src')
    ap.add_argument('--out', required=True)
    ap.add_argument('--focus', default='0.5,0.5', help='x,y of the subject in the source, 0-1')
    ap.add_argument('--only', default='', help='comma list of prefixes, e.g. steam,poki')
    a = ap.parse_args()
    fx, fy = (float(v) for v in a.focus.split(','))
    img = Image.open(a.src).convert('RGB')
    os.makedirs(a.out, exist_ok=True)
    for name, (w, h) in SIZES.items():
        if a.only and not any(name.startswith(p) for p in a.only.split(',')):
            continue
        out, scale = fit(img, w, h, fx, fy)
        path = os.path.join(a.out, f'{name}-{w}x{h}.png')
        out.save(path)
        print(f'{path}{"  (UPSCALED x%.2f: capture bigger)" % scale if scale > 1 else ""}')


if __name__ == '__main__':
    main()
