#!/usr/bin/env bash
# Turn a numbered PNG sequence (e.g. from cdp-play's "record" step) into GIF, animated WebP and MP4.
# Usage: clip.sh <frames-dir> <prefix> <out-basename> [fps=30] [width=640]
#   clip.sh shots clip promo 30 640   ->  promo.gif promo.webp promo.mp4
set -euo pipefail
dir="${1:?frames dir}"; prefix="${2:?prefix}"; out="${3:?out basename}"; fps="${4:-30}"; width="${5:-640}"
in="$dir/${prefix}-%03d.png"
command -v ffmpeg >/dev/null || { echo "ffmpeg not found (macOS: brew install ffmpeg, Debian/Ubuntu: apt install ffmpeg)" >&2; exit 1; }
scale="fps=$fps,scale=$width:-1:flags=lanczos"
# GIF with a generated palette: without it gradients band and the file gets large.
ffmpeg -v error -y -framerate "$fps" -i "$in" -vf "$scale,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" -loop 0 "$out.gif"
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libwebp; then
  ffmpeg -v error -y -framerate "$fps" -i "$in" -vf "$scale" -c:v libwebp -lossless 0 -q:v 75 -loop 0 "$out.webp"
else
  # Some ffmpeg builds ship without libwebp; Pillow can write animated WebP too.
  python3 - "$dir" "$prefix" "$out.webp" "$fps" "$width" <<'PY'
import glob, sys
from PIL import Image
d, prefix, out, fps, width = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
frames = [Image.open(f).convert('RGB') for f in sorted(glob.glob(f'{d}/{prefix}-[0-9][0-9][0-9].png'))]
frames = [f.resize((width, round(f.height * width / f.width)), Image.LANCZOS) for f in frames]
frames[0].save(out, save_all=True, append_images=frames[1:], duration=round(1000 / fps), loop=0, quality=75)
PY
fi
ffmpeg -v error -y -framerate "$fps" -i "$in" -vf "$scale,pad=ceil(iw/2)*2:ceil(ih/2)*2" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "$out.mp4"
ls -l "$out.gif" "$out.webp" "$out.mp4"
