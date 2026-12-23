// Run: node --test skills/game-core-fun/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, median } from '../scripts/bot-check.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'bot-check.mjs');
// Each tick pays 1 for "go"; in the "charge" game, waiting raises the next payout.
const src = `
export const candidates = CANDIDATES;
export const create = (c, seed) => ({ c, t: 0, charge: 0, score: seed % 2 });
export const step = (s, go) => { s.t++; if (!go) s.charge++; else { s.score += s.c === 'charge' ? s.charge ** 2 : 1; s.charge = 0; } };
export const over = s => s.t >= 20;
export const score = s => s.score;
export const bots = { mash: { mindless: true, act: () => true }, think: { act: (s, n) => s.c === 'mash' || n % 5 === 4 } };`;
function cli(candidates, body = src, ...extra) {
  const dir = mkdtempSync(join(tmpdir(), 'wgs-core-'));
  try {
    writeFileSync(join(dir, 'g.mjs'), body.replace('CANDIDATES', JSON.stringify(candidates)));
    const r = spawnSync(process.execPath, [SCRIPT, '--game', join(dir, 'g.mjs'), '--runs', '4', ...extra], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('median handles odd and even lists without changing them', () => {
  const a = [3, 1, 2];
  assert.equal(median(a), 2); assert.deepEqual(a, [3, 1, 2]); assert.equal(median([1, 2, 3, 4]), 2.5);
});
test('passes when saving up beats mashing', () => { const r = cli(['charge']); assert.equal(r.code, 0, r.out); assert.match(r.out, /OK\s+charge/); });
test('one weak candidate fails the run', () => { const r = cli(['charge', 'mash']); assert.equal(r.code, 1, r.out); assert.match(r.out, /WEAK\s+mash: mindless play reaches 100%/); });
test('a thoughtful score of zero is weak, not a crash', () => {
  const g = { candidates: ['x'], create: () => ({}), step() {}, over: () => true, score: () => 0, bots: { a: { mindless: true, act() {} }, b: { act() {} } } };
  assert.equal(check(g, { runs: 2 })[0].ok, false);
});
test('missing bots, endless rounds and bad usage exit 2', () => {
  assert.equal(cli(['charge'], src.replace('mindless: true, ', '')).code, 2);
  const r = cli(['charge'], src.replace('s.t >= 20', 'false'), '--max-ticks', '50'); assert.equal(r.code, 2); assert.match(r.out, /did not end/);
  assert.equal(spawnSync(process.execPath, [SCRIPT]).status, 2);
});
