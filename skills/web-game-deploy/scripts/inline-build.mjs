#!/usr/bin/env node
// Turn a built dist/ folder (Vite or similar: index.html + one JS module + CSS) into one HTML file.
// Zero dependencies, Node 22+.
//
//   node inline-build.mjs <dist-dir> <out.html> [--embed]
//
//   --embed   also embed files the JS/CSS/HTML reference (images, audio, fonts, json, glb)
//             as base64 data: URIs. Without it, any referenced asset is an error.
//
// Fails (exit 1) when:
//   - there is not exactly one local <script src> (or it is not type="module")
//   - the build has more than one JS chunk (modulepreload links, extra .js files referenced)
//   - inlined JS contains "</script" or inlined CSS contains "</style" (would end the tag early)
//   - a referenced asset has a type it does not know how to embed, or --embed is not given
// Warns (exit 0) on unreferenced files left out, a missing doctype/charset (added), "<!--" in JS.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.txt': 'text/plain',
};
const IGNORE_EXT = new Set(['.map']);

export class BuildError extends Error {}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// "/repo/assets/a.js", "./assets/a.js", "assets/a.js" -> existing file under dist, trying shorter suffixes
function resolveLocal(dist, ref) {
  const clean = ref.split(/[?#]/)[0].replace(/^\.?\//, '');
  const parts = clean.split('/');
  for (let i = 0; i < parts.length; i++) {
    const p = join(dist, ...parts.slice(i));
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

// The whole path token that ends in `name`: "/repo/assets/x.png", "./x.png", url(x.png), "x.png?v=2".
// Quotes, parens, spaces, commas and "=" end the token; the name must not be the tail of a longer name.
function refPattern(name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:[^"'\`()\\s,=]*/)?(?<![\\w.@-])${esc}(?:[?#][^"'\`()\\s,]*)?`, 'g');
}

const isRemote = ref => /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(ref) || /^(data|blob):/i.test(ref);

function where(text, index) {
  const before = text.slice(0, index);
  const line = before.split('\n').length;
  const col = index - before.lastIndexOf('\n');
  return `line ${line}, col ${col}: ...${text.slice(Math.max(0, index - 30), index + 30).replace(/\s+/g, ' ')}...`;
}

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
};

export function inlineBuild(distDir, { embed = false } = {}) {
  const dist = resolve(distDir);
  const indexPath = join(dist, 'index.html');
  if (!existsSync(indexPath)) throw new BuildError(`no index.html in ${dist}`);
  let html = readFileSync(indexPath, 'utf8');
  const warnings = [];
  const used = new Set([indexPath]);

  if (/<link\b[^>]*\brel\s*=\s*["']?modulepreload/i.test(html)) {
    throw new BuildError('index.html has <link rel="modulepreload">: the build is split into several JS chunks. '
      + 'Disable code splitting (Vite 8: build.rolldownOptions.output.codeSplitting = false; '
      + 'Vite 7 and older: build.rollupOptions.output.inlineDynamicImports = true) and rebuild.');
  }

  const scriptRe = /<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script\s*>/gi;
  const scripts = [...html.matchAll(scriptRe)].filter(m => !isRemote(attr(m[0], 'src')));
  for (const m of html.matchAll(scriptRe)) if (isRemote(attr(m[0], 'src'))) warnings.push(`remote script left as is: ${attr(m[0], 'src')}`);
  if (scripts.length !== 1) throw new BuildError(`expected exactly one local <script src>, found ${scripts.length}`);
  const tag = scripts[0][0];
  if ((attr(tag, 'type') || '').toLowerCase() !== 'module') {
    throw new BuildError(`the entry script is not type="module": ${tag}`);
  }
  const jsPath = resolveLocal(dist, attr(tag, 'src'));
  if (!jsPath) throw new BuildError(`entry script not found in dist: ${attr(tag, 'src')}`);
  used.add(jsPath);
  let js = readFileSync(jsPath, 'utf8');

  const otherJs = walk(dist).filter(p => p.endsWith('.js') && p !== jsPath);
  const referencedJs = otherJs.filter(p => js.includes(basename(p)));
  if (referencedJs.length) {
    throw new BuildError(`the entry imports other JS chunks (${referencedJs.map(p => relative(dist, p)).join(', ')}). `
      + 'Disable code splitting and rebuild.');
  }

  const cssLinks = [...html.matchAll(/<link\b[^>]*>/gi)]
    .filter(m => /\bstylesheet\b/i.test(attr(m[0], 'rel') || '') && !isRemote(attr(m[0], 'href') || ''));
  const styles = new Map(); // tag -> css text
  for (const m of cssLinks) {
    const p = resolveLocal(dist, attr(m[0], 'href'));
    if (!p) throw new BuildError(`stylesheet not found in dist: ${attr(m[0], 'href')}`);
    used.add(p);
    styles.set(m[0], readFileSync(p, 'utf8'));
  }

  // Assets referenced by name from JS, CSS or the remaining HTML
  const candidates = walk(dist).filter(p => !used.has(p) && !IGNORE_EXT.has(extname(p).toLowerCase()));
  const htmlRest = html.replace(tag, '').replace(/<link\b[^>]*>/gi, l => (styles.has(l) ? '' : l));
  const texts = () => [js, ...styles.values(), htmlRest];
  const refRe = new Map(candidates.map(p => [p, refPattern(basename(p))]));
  const referenced = candidates.filter(p => texts().some(t => new RegExp(refRe.get(p).source).test(t)));
  for (const p of candidates) if (!referenced.includes(p)) warnings.push(`not referenced, left out: ${relative(dist, p)}`);

  const unknown = referenced.filter(p => !MIME[extname(p).toLowerCase()]);
  if (unknown.length) {
    throw new BuildError(`referenced files of a type this script does not embed: ${unknown.map(p => relative(dist, p)).join(', ')}. `
      + 'Inline them in the code yourself (e.g. base64 in a JSON module) or deploy as multiple files.');
  }
  if (referenced.length && !embed) {
    throw new BuildError(`the build references ${referenced.length} asset file(s) (${referenced.map(p => relative(dist, p)).join(', ')}). `
      + 'Re-run with --embed to inline them as data: URIs, or raise build.assetsInlineLimit.');
  }

  const embedded = [];
  let htmlOut = html;
  for (const p of referenced) {
    const uri = `data:${MIME[extname(p).toLowerCase()]};base64,${readFileSync(p).toString('base64')}`;
    const re = refPattern(basename(p));
    js = js.replace(re, () => uri);
    for (const [k, v] of styles) styles.set(k, v.replace(re, () => uri));
    htmlOut = htmlOut.replace(re, () => uri);
    embedded.push(relative(dist, p));
  }

  const bad = js.search(/<\/script/i);
  if (bad >= 0) {
    throw new BuildError(`inlined JS contains "</script" (${where(js, bad)}). Split the string in source ('<' + '/script') and rebuild.`);
  }
  if (/<!--/.test(js)) warnings.push('inlined JS contains "<!--"; together with "<script" in the same code it can break parsing');
  for (const v of styles.values()) {
    const i = v.search(/<\/style/i);
    if (i >= 0) throw new BuildError(`inlined CSS contains "</style" (${where(v, i)})`);
  }

  // Replacement callbacks, never replacement strings: minified code contains "$&", "$'" and "$1".
  htmlOut = htmlOut.replace(tag, () => `<script type="module">\n${js}\n</script>`);
  for (const [linkTag, css] of styles) htmlOut = htmlOut.replace(linkTag, () => `<style>\n${css}\n</style>`);

  if (!/^\s*<!doctype html>/i.test(htmlOut)) {
    htmlOut = `<!doctype html>\n${htmlOut}`;
    warnings.push('added missing <!doctype html>');
  }
  if (!/<meta\b[^>]*charset/i.test(htmlOut)) {
    htmlOut = /<head\b[^>]*>/i.test(htmlOut)
      ? htmlOut.replace(/<head\b[^>]*>/i, h => `${h}\n<meta charset="utf-8">`)
      : htmlOut.replace(/<!doctype html>/i, d => `${d}\n<meta charset="utf-8">`);
    warnings.push('added missing <meta charset="utf-8">');
  }

  return { html: htmlOut, warnings, embedded, inlined: [...used].filter(p => p !== indexPath).map(p => relative(dist, p)) };
}

function main(argv) {
  const pos = argv.filter(a => !a.startsWith('--'));
  if (argv.includes('--help') || pos.length !== 2) {
    console.log('usage: node inline-build.mjs <dist-dir> <out.html> [--embed]');
    return argv.includes('--help') ? 0 : 2;
  }
  try {
    const r = inlineBuild(pos[0], { embed: argv.includes('--embed') });
    writeFileSync(pos[1], r.html);
    for (const w of r.warnings) console.warn(`warning: ${w}`);
    console.log(`inlined: ${r.inlined.join(', ')}`);
    if (r.embedded.length) console.log(`embedded as data: URIs: ${r.embedded.join(', ')}`);
    console.log(`wrote ${pos[1]} (${(Buffer.byteLength(r.html) / 1024).toFixed(1)} KiB)`);
    return 0;
  } catch (e) {
    if (!(e instanceof BuildError)) throw e;
    console.error(`inline-build: ${e.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
