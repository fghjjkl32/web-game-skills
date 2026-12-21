"""Compose the UI 9-slice frames from Tiny Town tiles (no new art, only tiles placed side by side).

  python3 tools/make_frames.py      # run from examples/timber-camp

panel.png  48x48  stone wall tiles 96-98 / 108-110 / 120-122 (CSS border-image, slice 16)
plank.png  48x16  wooden wall tiles 72 / 73 / 75 (CSS border-image, slice 0 16)
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
town = root / 'assets' / 'tiny-town'
out = root / 'assets' / 'ui'
out.mkdir(exist_ok=True)


def tile(i):
    return Image.open(town / f'tile_{i:04d}.png').convert('RGBA')


def compose(rows, name):
    h, w = len(rows), len(rows[0])
    img = Image.new('RGBA', (w * 16, h * 16))
    for y, row in enumerate(rows):
        for x, i in enumerate(row):
            img.paste(tile(i), (x * 16, y * 16))
    img.save(out / name)
    print('wrote', out / name, img.size)


compose([[96, 97, 98], [108, 109, 110], [120, 121, 122]], 'panel.png')
compose([[72, 73, 75]], 'plank.png')
