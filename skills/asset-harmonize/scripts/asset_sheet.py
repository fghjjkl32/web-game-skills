#!/usr/bin/env python3
"""Put sprites from several asset packs on one sheet so style clashes are visible before adopting a pack.

Usage:
  python3 asset_sheet.py --out sheet.png --bg "#6b8f71" GROUP=path[,path...] [GROUP=...]
  e.g. python3 asset_sheet.py --out cmp.png current=assets/player.png,assets/tree.png candidate=dl/pack/PNG/

Each group becomes one row. Sprites keep their NATIVE pixel size times --scale (so size mismatches
show) and are drawn on the game's background color, bottoms aligned like on a floor.
Per-sprite metrics are printed and written under each sprite:
  sat   mean saturation of opaque pixels (0-1)
  val   mean brightness (0-1)
  edge  share of the silhouette edge that is dark (above ~0.5 means a dark outline)
  h     native height in px
Needs Pillow: python3 -m pip install pillow
"""
import argparse
import colorsys
import os
import sys

from PIL import Image, ImageDraw


def files_of(spec, limit):
    out = []
    for p in spec.split(','):
        p = p.strip()
        if os.path.isdir(p):
            out += [os.path.join(p, n) for n in sorted(os.listdir(p)) if n.lower().endswith(('.png', '.webp', '.gif'))]
        elif p:
            out.append(p)
    return out[:limit]


def metrics(img):
    w, h = img.size
    px = img.load()
    sat = val = n = border = dark = 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 128:
                continue
            _, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            sat += s
            val += v
            n += 1
            on_edge = x in (0, w - 1) or y in (0, h - 1) or any(
                px[x + dx, y + dy][3] < 128 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if on_edge:
                border += 1
                dark += v < 0.3
    if n == 0:
        return None
    return {'sat': sat / n, 'val': val / n, 'edge': dark / border if border else 0.0, 'h': h}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('groups', nargs='+', help='NAME=path[,path] (files or folders)')
    ap.add_argument('--out', default='asset-sheet.png')
    ap.add_argument('--bg', default='#808080', help='game background color')
    ap.add_argument('--scale', type=int, default=2, help='integer zoom, nearest-neighbor')
    ap.add_argument('--limit', type=int, default=12, help='max sprites per group')
    a = ap.parse_args()

    rows = []
    for g in a.groups:
        if '=' not in g:
            sys.exit(f'group must look like NAME=path: {g}')
        name, spec = g.split('=', 1)
        imgs = []
        for f in files_of(spec, a.limit):
            try:
                imgs.append((os.path.basename(f), Image.open(f).convert('RGBA')))
            except OSError as e:
                print(f'skip {f}: {e}', file=sys.stderr)
        rows.append((name, imgs))

    pad, label_h, text_h = 12, 18, 30
    row_h = [max([im.height * a.scale for _, im in imgs] + [16]) for _, imgs in rows]
    row_w = [sum(im.width * a.scale + pad for _, im in imgs) + pad for _, imgs in rows]
    W, H = max(row_w + [320]), sum(h + label_h + text_h + pad for h in row_h) + pad
    sheet = Image.new('RGBA', (W, H), a.bg)
    d = ImageDraw.Draw(sheet)
    y = pad
    for (name, imgs), rh in zip(rows, row_h):
        d.text((pad, y), name, fill='white', stroke_width=2, stroke_fill='black')
        y += label_h
        x = pad
        print(f'\n[{name}]')
        for fname, im in imgs:
            big = im.resize((im.width * a.scale, im.height * a.scale), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + rh - big.height))
            m = metrics(im)
            if m:
                d.text((x, y + rh + 2), f"s{m['sat']:.2f} e{m['edge']:.2f}\nh{m['h']}", fill='white', stroke_width=1, stroke_fill='black')
                print(f"  {fname:32} sat {m['sat']:.2f}  val {m['val']:.2f}  edge {m['edge']:.2f}  h {m['h']}px")
            x += big.width + pad
        y += rh + text_h + pad
    sheet.save(a.out)
    print(f'\nsaved {a.out} ({W}x{H}). Open it and compare outline, saturation and scale row by row.')


if __name__ == '__main__':
    main()
