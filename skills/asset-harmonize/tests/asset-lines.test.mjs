// Run: node --test skills/asset-harmonize/tests/*.test.mjs
// No real network: every run passes --offline or --assume-online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, run } from './helpers.mjs';

const lines = (args, env = {}) => {
  const r = run('asset-lines.mjs', ['--json', ...args], { env: { PATH: process.env.PATH, ...env } });
  assert.equal(r.code, 0, r.out);
  return JSON.parse(r.out);
};

test('json shape, offline with no keys: code only', () => {
  const j = lines(['--offline', '--root', project()]);
  assert.deepEqual(Object.keys(j).sort(), ['code', 'default', 'gen', 'lines', 'open', 'reason']);
  assert.deepEqual(j.lines, ['code']);
  assert.equal(j.default, 'code');
  assert.deepEqual(j.open.network, { 'kenney.nl': false, 'opengameart.org': false });
  assert.equal(j.gen.available, false);
  assert.deepEqual(j.gen.keys, []);
});

test('online: open becomes available and the default', () => {
  const j = lines(['--assume-online', '--root', project()]);
  assert.deepEqual(j.lines, ['code', 'open']);
  assert.equal(j.default, 'open');
});

test('offline but packs already in the repo: open stays available', () => {
  const j = lines(['--offline', '--root', project({ 'assets-src/tiny-dungeon/License.txt': 'CC0' })]);
  assert.equal(j.open.available, true);
  assert.equal(j.open.localPacks, true);
});

test('key presence turns on gen without printing the value', () => {
  const secret = 'fake-key-value-should-never-appear';
  const r = run('asset-lines.mjs', ['--json', '--offline', '--root', project()], { env: { PATH: process.env.PATH, OPENAI_API_KEY: secret, FAL_KEY: 'x' } });
  assert.equal(r.code, 0, r.out);
  assert.ok(!r.out.includes(secret));
  const j = JSON.parse(r.out);
  assert.deepEqual(j.lines, ['code', 'gen']);
  assert.deepEqual(j.gen.adapters, ['openai']);
  assert.deepEqual(j.gen.keysWithoutAdapter, ['FAL_KEY']);
  assert.equal(j.default, 'gen');
});

test('a key with no bundled adapter alone does not enable gen; host tool does', () => {
  assert.equal(lines(['--offline', '--root', project()], { STABILITY_API_KEY: 'x' }).gen.available, false);
  const j = lines(['--offline', '--host-image-tool', '--root', project()]);
  assert.equal(j.gen.available, true);
  assert.equal(j.gen.hostTool, true);
});

test('gemini accepts GOOGLE_API_KEY; open stays the default over gen', () => {
  const j = lines(['--assume-online', '--root', project()], { GOOGLE_API_KEY: 'x' });
  assert.deepEqual(j.lines, ['code', 'open', 'gen']);
  assert.deepEqual(j.gen.adapters, ['gemini']);
  assert.equal(j.default, 'open');
});
