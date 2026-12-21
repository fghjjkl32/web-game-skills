// Run: node --test skills/web-game-deploy/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inlineBuild, BuildError } from '../scripts/inline-build.mjs';

const FIXTURE = fileURLToPath(new URL('./fixtures/dist', import.meta.url));
const SCRIPT = fileURLToPath(new URL('../scripts/inline-build.mjs', import.meta.url));
const JS = 'assets/index-B7x2kQ.js';

function copy(mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'inline-build-'));
  cpSync(FIXTURE, dir, { recursive: true });
  mutate?.(dir);
  return dir;
}
const edit = (dir, file, fn) => writeFileSync(join(dir, file), fn(readFileSync(join(dir, file), 'utf8')));

test('inlines the module and CSS, embeds referenced assets, keeps $-sequences intact', () => {
  const r = inlineBuild(FIXTURE, { embed: true });
  assert.match(r.html, /^<!doctype html>/i);
  assert.match(r.html, /<script type="module">\nconst s="a\$&b\$'c\$1";/);
  assert.doesNotMatch(r.html, /<script[^>]*src=/);
  assert.doesNotMatch(r.html, /rel="stylesheet"/);
  assert.match(r.html, /<style>\nbody\{margin:0;background:#1b1f2a url\(data:image\/png;base64,iVBOR/);
  assert.match(r.html, /img\.src="data:image\/png;base64,/);
  assert.match(r.html, /new URL\("data:audio\/ogg;base64,/);
  assert.match(r.html, /href="data:image\/svg\+xml;base64,/);
  assert.match(r.html, /"data\.png is not a file name here"/, 'a longer name is not mistaken for a file');
  assert.doesNotMatch(r.html, /\/mygame\//);
  assert.deepEqual(r.embedded.sort(), ['assets/blip-E81c.ogg', 'assets/hero-D4f0.png', 'icon.svg']);
  assert.deepEqual(r.warnings, ['not referenced, left out: robots.txt']);
});

test('referenced assets without --embed fail with the list', () => {
  assert.throws(() => inlineBuild(FIXTURE), e => e instanceof BuildError && /--embed/.test(e.message) && /hero-D4f0\.png/.test(e.message));
});

test('"</script" inside the JS fails with a location', () => {
  const dir = copy(d => edit(d, JS, s => `${s}\nconst t = "</script>";`));
  try {
    assert.throws(() => inlineBuild(dir, { embed: true }), /contains "<\/script" \(line 5/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('"</style" inside CSS fails', () => {
  const dir = copy(d => edit(d, 'assets/index-Cq91aZ.css', s => `${s}\n.x::after{content:"</style>"}`));
  try {
    assert.throws(() => inlineBuild(dir, { embed: true }), /<\/style/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('code-split builds fail with the config hint', () => {
  const dir = copy(d => {
    edit(d, 'index.html', s => s.replace('</head>', '<link rel="modulepreload" href="/mygame/assets/vendor-Z.js">\n</head>'));
  });
  try {
    assert.throws(() => inlineBuild(dir, { embed: true }), /codeSplitting = false/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const dir2 = copy(d => {
    writeFileSync(join(d, 'assets/chunk-Q1.js'), 'export const x = 1;');
    edit(d, JS, s => `import("./chunk-Q1.js");\n${s}`);
  });
  try {
    assert.throws(() => inlineBuild(dir2, { embed: true }), /other JS chunks \(assets\/chunk-Q1\.js\)/);
  } finally { rmSync(dir2, { recursive: true, force: true }); }
});

test('unknown asset types are rejected even with --embed', () => {
  const dir = copy(d => {
    writeFileSync(join(d, 'assets/physics-A1.wasm'), Buffer.from([0, 97, 115, 109]));
    edit(d, JS, s => `${s}\nfetch("/mygame/assets/physics-A1.wasm");`);
  });
  try {
    assert.throws(() => inlineBuild(dir, { embed: true }), /type this script does not embed: assets\/physics-A1\.wasm/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('classic (non-module) entry script fails', () => {
  const dir = copy(d => edit(d, 'index.html', s => s.replace('type="module" ', '')));
  try {
    assert.throws(() => inlineBuild(dir, { embed: true }), /not type="module"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('adds a missing doctype and charset', () => {
  const dir = copy(d => edit(d, 'index.html', s => s.replace('<!doctype html>\n', '').replace('<meta charset="UTF-8" />', '')));
  try {
    const r = inlineBuild(dir, { embed: true });
    assert.match(r.html, /^<!doctype html>/);
    assert.match(r.html, /<head>\n<meta charset="utf-8">/);
    assert.ok(r.warnings.includes('added missing <!doctype html>'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('CLI writes the file and returns exit codes', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'inline-out-')), 'game.html');
  const ok = spawnSync(process.execPath, [SCRIPT, FIXTURE, out, '--embed'], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.ok(existsSync(out));
  assert.match(ok.stdout, /wrote .*game\.html/);
  const bad = spawnSync(process.execPath, [SCRIPT, FIXTURE, out], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /--embed/);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' }).status, 2);
});
