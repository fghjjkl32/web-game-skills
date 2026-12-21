// Shared helpers for the repo checks. Zero dependencies.
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

export const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..', '..');

const SKIP_DIRS = new Set(['.git', 'node_modules', '.web-game-skills', 'playtest-out', '__pycache__', '.omc']);

// Recursively list files under dir (absolute paths), skipping vendored/output folders.
export function walk(dir, filter = () => true, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, filter, out);
    else if (filter(p)) out.push(p);
  }
  return out;
}

export const rel = (p) => relative(ROOT, p);

// Remove fenced code blocks and inline code so example links inside code are not checked.
// Line count is preserved so reported line numbers stay right.
export function stripCode(md) {
  const lines = md.split('\n');
  let fence = null;
  return lines
    .map((line) => {
      const m = line.match(/^\s*(```+|~~~+)/);
      if (fence) {
        if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
        return '';
      }
      if (m) { fence = m[1]; return ''; }
      return line.replace(/(`+)[^`]*?\1/g, '');
    })
    .join('\n');
}

// Markdown links and images: [text](target "title"), plus <a href> / <img src> in HTML.
export function findLinks(md) {
  const body = stripCode(md);
  const links = [];
  body.split('\n').forEach((line, i) => {
    const re = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
    let m;
    while ((m = re.exec(line))) links.push({ target: m[1], line: i + 1 });
    const html = /<(?:a|img|source)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/gi;
    while ((m = html.exec(line))) links.push({ target: m[1], line: i + 1 });
    // Reference-style definitions: [id]: target
    const def = line.match(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/);
    if (def) links.push({ target: def[1], line: i + 1 });
  });
  return links;
}

export const isExternal = (t) => /^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('//');

// GitHub-style heading slug (lowercase, drop punctuation, spaces -> '-').
export function slug(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

export function anchorsOf(md) {
  const set = new Set();
  const counts = new Map();
  for (const line of stripCode(md).split('\n')) {
    const m = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
    if (!m) continue;
    const base = slug(m[1]);
    const n = counts.get(base) || 0;
    counts.set(base, n + 1);
    set.add(n ? `${base}-${n}` : base);
  }
  for (const m of md.matchAll(/<a\s+(?:name|id)=["']([^"']+)["']/gi)) set.add(m[1].toLowerCase());
  return set;
}

// Check one relative link from file `from`. Returns null when fine, or a reason string.
export function checkRelative(from, target, readFile) {
  const [pathPart, hash = ''] = target.split('#');
  const clean = decodeURIComponent(pathPart.split('?')[0]);
  const abs = clean === '' ? from : resolve(dirname(from), clean);
  if (!abs.startsWith(ROOT)) return `points outside the repository`;
  if (!existsSync(abs)) return `missing file ${rel(abs)}`;
  if (hash && abs.endsWith('.md') && statSync(abs).isFile()) {
    const anchors = anchorsOf(readFile(abs));
    if (!anchors.has(hash.toLowerCase())) return `missing anchor #${hash} in ${rel(abs)}`;
  }
  return null;
}
