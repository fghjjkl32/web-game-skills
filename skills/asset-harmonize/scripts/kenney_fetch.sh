#!/usr/bin/env bash
# Download a Kenney (CC0) asset pack zip by its page slug, e.g. "tiny-dungeon".
# The zip link is not on the page; it comes from an API that rejects requests without a Referer.
# Usage: kenney_fetch.sh <slug> <out-dir> [--url-only]
set -euo pipefail
slug="${1:?usage: kenney_fetch.sh <slug> <out-dir> [--url-only]}"
out="${2:?usage: kenney_fetch.sh <slug> <out-dir> [--url-only]}"
ua='Mozilla/5.0'
page="https://kenney.nl/assets/$slug"
id="$(curl -fsSL -A "$ua" "$page" | sed -n "s/.*data-download-id=['\"]\([^'\"]*\)['\"].*/\1/p" | head -1)"
[ -n "$id" ] || { echo "no data-download-id on $page (slug wrong or page changed)" >&2; exit 1; }
json="$(curl -fsSL -A "$ua" -H "Referer: $page" "https://kenney.nl/download-link/$id")"
url="$(printf '%s' "$json" | sed -n 's/.*"url"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | sed 's#\\/#/#g')"
[ -n "$url" ] || { echo "download-link answered: $json" >&2; exit 1; }
if [ "${3:-}" = "--url-only" ]; then echo "$url"; exit 0; fi
mkdir -p "$out"
curl -fsSL -A "$ua" -o "$out/$slug.zip" "$url"
(cd "$out" && unzip -q -o "$slug.zip" -d "$slug")
sum="$( (shasum -a 256 "$out/$slug.zip" 2>/dev/null || sha256sum "$out/$slug.zip") | cut -d' ' -f1)"
echo "saved $out/$slug (license file: $(cd "$out/$slug" && ls | grep -i -m1 licen || echo 'none found, check the page'))"
echo "zip sha256 $sum  source $page  (record both; keep the zip or the unpacked files in the repo as the offline copy)"
