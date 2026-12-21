// Objective "anti-slop" measurements on a generated page. Zero dependencies.
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { files, EMOJI_RE } from '../lib/check.mjs';

// Dingbats and symbol blocks that agents use as fake icons (★ ♥ ✓ ☀ ⚔ ➜ ...).
export const SYMBOL_ICON_RE = /[\u2600-\u27BF\u2B00-\u2BFF\u{1F000}-\u{1FAFF}]/u;

export function sources(workspace) {
  return files(workspace).filter((f) => /\.(html?|css|m?js)$/i.test(f))
    .map((f) => ({ file: f, text: readFileSync(join(workspace, f), 'utf8') }));
}

export function firstMatch(srcs, re) {
  for (const { file, text } of srcs) {
    const m = text.match(re);
    if (m) return `${file}: "${m[0]}" (U+${m[0].codePointAt(0).toString(16).toUpperCase()})`;
  }
  return null;
}

// Pack files referenced from code that really exist in assets/.
export function assetRefs(workspace, srcs) {
  const refs = new Set();
  for (const { text } of srcs) for (const m of text.matchAll(/assets\/([\w./-]+?\.(?:png|jpe?g|webp|svg|gif))/gi)) {
    if (existsSync(join(workspace, 'assets', m[1]))) refs.add(m[1]);
  }
  return refs;
}

// Font sizes below min px in CSS (font-size, font shorthand) and canvas ctx.font strings.
export function smallFonts(srcs, min = 14) {
  const bad = [];
  for (const { file, text } of srcs) {
    for (const m of text.matchAll(/font(?:-size)?\s*[:=]\s*[`'"]?([^;`'"}\n]*?)(\d+(?:\.\d+)?)px/gi)) {
      if (Number(m[2]) < min) bad.push(`${file}: ${m[0].trim()}`);
    }
  }
  return bad;
}

export function visibleText(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
}

export { EMOJI_RE };
