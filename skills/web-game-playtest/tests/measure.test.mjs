// Run: node --test skills/web-game-playtest/tests/   (needs Chrome; skipped without it)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { screenChecks } from '../scripts/measure.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, '..', 'scripts', 'cdp-play.mjs');
const GAME = pathToFileURL(join(HERE, 'fixtures', 'mini-game.html')).href;
const chrome = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => existsSync(p));
const STEPS = [
  { frames: 5 }, { shot: 'play.png' }, { press: 'KeyP' },
  { check: 'pause', state: 'game.t', during: [{ frames: 20 }] },
  { check: 'mute', during: [{ press: 'Space' }] },
  { eval: 'game.lose()' }, { frames: 2 }, { shot: 'over.png' },
  { check: 'retry', by: { click: '#retry' }, until: "game.mode === 'play'" },
];

async function measure(query) {
  const dir = mkdtempSync(join(tmpdir(), 'wgs-measure-'));
  try {
    const p = spawn(process.execPath, [SCRIPT, '--url', GAME + query, '--steps', JSON.stringify(STEPS), '--out', dir, '--raf', '--measure', join(dir, 'm.json')]);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    const code = await new Promise((r) => p.on('close', r));
    const file = join(dir, 'm.json');
    assert.ok(existsSync(file), out);
    const m = JSON.parse(readFileSync(file, 'utf8'));
    return { code, out, m, failed: m.checks.filter((c) => !c.ok).map((c) => c.name) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

for (const audio of ['webaudio', 'element']) {
  test(`a sound game passes every measurement (${audio})`, { skip: !chrome && 'no Chrome' }, async () => {
    const r = await measure(`?audio=${audio}`);
    assert.deepEqual(r.failed, [], r.out);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(r.m.checks.map((c) => c.name).sort(), ['emoji', 'errors', 'mute', 'pause', 'retry', 'sharp', 'text']);
    assert.equal(r.m.dpr, 2);
    assert.equal(r.m.complete, true);
    const canvasText = r.m.screens[0].smallest;
    assert.equal(canvasText.px, 16, 'font size follows the canvas transform and the DPR');
  });
}

for (const name of ['text', 'emoji', 'sharp', 'errors', 'mute', 'pause', 'retry']) {
  test(`a broken game fails exactly "${name}"`, { skip: !chrome && 'no Chrome' }, async () => {
    const r = await measure(`?bad=${name}`);
    assert.deepEqual(r.failed, [name], r.out);
    assert.equal(r.code, 1, r.out);
  });
}

test('a muted <audio> element that still plays aloud is caught', { skip: !chrome && 'no Chrome' }, async () => {
  assert.deepEqual((await measure('?bad=mute&audio=element')).failed, ['mute']);
});

test('no screens, DPR 1 and unreadable text do not count as passing', () => {
  const by = (list, name) => list.find((c) => c.name === name);
  assert.equal(by(screenChecks([], { dpr: 2, exceptions: [] }), 'text').ok, false);
  const blank = [{ shot: 'a.png', small: [], smallest: null, emoji: [], canvases: [{ ratio: 0.5, pixelated: true, text: false, size: '320x180' }] }];
  assert.match(by(screenChecks(blank, { dpr: 2, exceptions: [] }), 'text').detail, /by eye/);
  assert.equal(by(screenChecks(blank, { dpr: 2, exceptions: [] }), 'sharp').ok, true, 'pixelated sprite canvas is fine');
  assert.equal(by(screenChecks(blank, { dpr: 1, exceptions: [] }), 'sharp').ok, false);
});
