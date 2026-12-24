#!/usr/bin/env node
// Bake pixel-art effects from patch-gg/pixelfx (MIT) into sprite sheets in the game's own colours.
// Needs git and Node 22+. No packages. The library is fetched once, at a pinned commit.
//
//   node fx-bake.mjs --list hit                       search the library (id, length, size, description)
//   node fx-bake.mjs --pick impacts/hit-spark,spawn/poof --palette "#3a1c28,#d9694a,#ffe0a3,#fff6dd"
//
// Options
//   --pick <ids>       effects to bake, comma separated
//   --palette <hexes>  main colours, dark to bright (default: each effect's own)
//   --out <dir>        output folder (default assets/fx)
//   --lib <dir>        where the library is kept (default ~/.cache/web-game-skills/pixelfx-<commit>)
//   --seconds <n>      keep at most n seconds of each one-shot and fade the end (default 1.2)
//   --light <n>        glow strength, 0 for none (default 1)
//   --root <dir>       project root for assets/manifest.json (default .)
//   --no-manifest      do not record the files with asset-add.mjs
//
// Writes <out>/<name>.png, <out>/fx-sheets.js (a classic script, so it also works from file://) and the
// library's licence. Look at the printed preview images before using an effect.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = 'https://github.com/patch-gg/pixelfx';
const COMMIT = '5294518ce7c72e48b6100a744596e0acf57f2826';

export function parsePalette(s) {
  const list = s.split(',').map((c) => c.trim()).filter(Boolean);
  const bad = list.filter((c) => !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c));
  if (!list.length || bad.length) throw new Error(`--palette needs hex colours like "#3a1c28,#ffe0a3"${bad.length ? `, got ${bad.join(' ')}` : ''}`);
  const luma = (h) => { const x = h.length === 4 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1); const n = parseInt(x, 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  return list.sort((a, b) => luma(a) - luma(b)); // effects index the ramp from dark to bright
}

// Tile rendered frames ({ clear: straight RGBA }) into one image. A one-shot longer than `seconds` is cut and
// its last quarter fades. Done here and not with pixelfx's own --sheet, which multiplies colour by alpha twice
// at the commit above, so glows come out as dark smudges on bright floors.
export function tile({ w, h, fps, frames }, { loop, seconds }) {
  const n = loop ? frames.length : Math.max(1, Math.min(frames.length, Math.round(seconds * fps)));
  const cols = Math.min(n, Math.max(1, Math.ceil(Math.sqrt((n * h) / w))));
  const width = cols * w;
  const height = Math.ceil(n / cols) * h;
  const data = new Uint8Array(width * height * 4);
  for (let f = 0; f < n; f++) {
    const fade = n < frames.length ? Math.min(1, (n - f) / (n * 0.25)) : 1;
    const src = frames[f].clear;
    for (let y = 0; y < h; y++) {
      const at = ((Math.floor(f / cols) * h + y) * width + (f % cols) * w) * 4;
      data.set(src.subarray(y * w * 4, (y + 1) * w * 4), at);
      if (fade < 1) for (let x = 3; x < w * 4; x += 4) data[at + x] = Math.round(data[at + x] * fade);
    }
  }
  return { width, height, data, frames: n, cols };
}

export const PLAYER = `// Play a baked effect. t = seconds since it started, k = the game's pixel scale (whole number).
// Returns false when a one-shot is over. Images load on first use; call FX.load() on the title screen.
(function (g) {
  const images = {};
  const image = (name) => {
    if (!images[name]) { images[name] = new Image(); images[name].src = g.FX_BASE + g.FX_SHEETS[name].src; }
    return images[name];
  };
  g.FX = {
    load() { for (const name in g.FX_SHEETS) image(name); },
    draw(ctx, name, x, y, t, k, flip) {
      const s = g.FX_SHEETS[name];
      let f = Math.floor(t * s.fps);
      if (s.loop) f %= s.frames; else if (f >= s.frames) return false;
      const img = image(name);
      if (!img.complete || !img.naturalWidth) return true;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(x), Math.round(y));
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(img, (f % s.cols) * s.w, Math.floor(f / s.cols) * s.h, s.w, s.h, -s.px * k, -s.py * k, s.w * k, s.h * k);
      ctx.restore();
      return true;
    },
  };
})(globalThis);
`;

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
  if (r.error || r.status !== 0) throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} failed: ${(r.error?.message ?? r.stderr ?? '').trim().slice(-600)}`);
  return r.stdout;
}

function library(dir) {
  if (!existsSync(join(dir, 'tools', 'render.mjs'))) {
    if (existsSync(dir)) throw new Error(`${dir} exists but is not pixelfx; pass another --lib`);
    mkdirSync(dir, { recursive: true });
    run('git', ['init', '-q', dir]);
    run('git', ['-C', dir, 'fetch', '-q', '--depth', '1', REPO, COMMIT]);
    run('git', ['-C', dir, 'checkout', '-q', 'FETCH_HEAD']);
  }
  const head = run('git', ['-C', dir, 'rev-parse', 'HEAD']).trim();
  if (head !== COMMIT) console.log(`note: ${dir} is at ${head.slice(0, 7)}, this script was tested with ${COMMIT.slice(0, 7)}`);
  return head;
}

async function main(argv) {
  const o = { out: 'assets/fx', lib: join(homedir(), '.cache', 'web-game-skills', `pixelfx-${COMMIT.slice(0, 7)}`), seconds: '1.2', light: '1', root: '.' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (['help', 'no-manifest'].includes(k)) { o[k] = true; continue; }
    if (!argv[i].startsWith('--') || !['pick', 'palette', 'out', 'lib', 'seconds', 'light', 'root', 'list'].includes(k) || argv[i + 1] === undefined) throw new Error(`bad argument: ${argv[i]}`);
    o[k] = argv[++i];
  }
  if (o.help || (!o.pick && !o.list)) {
    const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1);
    console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    return o.help ? 0 : 2;
  }
  const seconds = Number(o.seconds);
  if (!(seconds > 0)) throw new Error('--seconds needs a positive number');
  const light = Number(o.light);
  if (!(light >= 0)) throw new Error('--light needs 0 or more');
  const palette = o.palette ? parsePalette(o.palette) : null;
  const ids = (o.pick ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const wrong = ids.filter((id) => !/^[a-z]+\/[a-z0-9-]+$/.test(id));
  if (wrong.length) throw new Error(`effect ids look like impacts/hit-spark, got: ${wrong.join(' ')}`);

  const root = resolve(o.root);
  const lib = resolve(root, o.lib);
  const out = resolve(root, o.out);
  const head = library(lib);
  if (o.list) { process.stdout.write(run(process.execPath, ['tools/list.mjs', ...o.list.split(/\s+/)], { cwd: lib })); if (!ids.length) return 0; }

  const missing = ids.filter((id) => !existsSync(join(lib, 'src', 'fx', `${id}.js`)));
  if (missing.length) throw new Error(`no such effect: ${missing.join(' ')} (search with --list <word>)`);
  const { loadEffect, renderFrames, contactSheet } = await import(pathToFileURL(join(lib, 'tools', 'lib', 'fxlib.mjs')).href);
  const { encodePNG } = await import(pathToFileURL(join(lib, 'tools', 'lib', 'png.mjs')).href);
  const previews = join(root, 'assets-src', 'fx-preview');
  mkdirSync(previews, { recursive: true });

  mkdirSync(out, { recursive: true });
  const table = join(out, 'fx-sheets.js');
  const old = existsSync(table) ? readFileSync(table, 'utf8').match(/FX_SHEETS = (\{[\s\S]*?\n\});/) : null;
  const sheets = old ? JSON.parse(old[1]) : {};
  const files = [];
  for (const id of ids) {
    const name = basename(id);
    const png = join(out, `${name}.png`);
    const fx = await loadEffect(id);
    const r = renderFrames(fx, { actor: false, options: { light, ...(palette ? { palette } : {}) } });
    const s = tile(r, { loop: !!fx.meta.loop, seconds });
    writeFileSync(png, encodePNG(s.width, s.height, s.data));
    writeFileSync(join(previews, `${name}.png`), contactSheet(fx, { ...r, n: s.frames, frames: r.frames.slice(0, s.frames) }, { max: 16 }));
    sheets[name] = { src: `${name}.png`, w: r.w, h: r.h, px: fx.meta.origin[0], py: fx.meta.origin[1], cols: s.cols, frames: s.frames, fps: r.fps, loop: !!fx.meta.loop };
    files.push(png);
    const kb = Math.round(statSync(png).size / 1024);
    console.log(`${name}: ${s.frames} frames, ${r.w}x${r.h}, ${kb} KB${kb > 400 ? ' (large: choose a smaller effect for a frequent event)' : ''}, preview ${relative(root, join(previews, `${name}.png`))}`);
  }
  // Paths resolve against this script, so the page can live in any folder.
  writeFileSync(table, `// Generated by fx-bake.mjs from ${REPO} (${head.slice(0, 7)}, MIT). Load with a normal <script> tag.\n`
    + `globalThis.FX_BASE = new URL('.', document.currentScript.src).href;\nglobalThis.FX_SHEETS = ${JSON.stringify(sheets, null, 1)};\n${PLAYER}`);
  writeFileSync(join(out, 'LICENSE.txt'), `${readFileSync(join(lib, 'LICENSE'), 'utf8')}\n${readFileSync(join(lib, 'NOTICE.md'), 'utf8')}`);
  files.push(table);
  if (!o['no-manifest']) {
    const add = join(dirname(fileURLToPath(import.meta.url)), 'asset-add.mjs');
    run(process.execPath, [add, ...files.map((f) => relative(root, f)), '--line', 'open', '--group', 'effects', '--title', 'pixelfx', '--source', REPO,
      '--author', 'Patch, Hugo Duprez', '--license', 'MIT', '--reason', 'pixel effects in the game palette',
      '--changes', `baked at ${head.slice(0, 7)}${palette ? `, palette ${palette.join(' ')}` : ''}`], { cwd: root });
    console.log('recorded in assets/manifest.json (MIT: run asset-check.mjs --notices before shipping)');
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.exitCode = await main(process.argv.slice(2)); } catch (e) { console.error(`fx-bake: ${e.message}`); process.exitCode = 1; }
}
