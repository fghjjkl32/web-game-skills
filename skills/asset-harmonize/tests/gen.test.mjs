// Run: node --test skills/asset-harmonize/tests/*.test.mjs
// Adapters are tested against a fake fetch; no network, no keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkAlpha } from '../scripts/alpha-check.mjs';
import openai from '../scripts/gen/openai.mjs';
import gemini from '../scripts/gen/gemini.mjs';
import { project, run, png, cutout } from './helpers.mjs';

test('alpha check: cutout passes, opaque and painted backgrounds fail', () => {
  assert.equal(checkAlpha(cutout()).ok, true);
  assert.equal(checkAlpha(png(16, 16, (x, y) => [x * 9, y * 9, 30, 255], { filter: 1 })).ok, false);
  const rgb = checkAlpha(png(8, 8, () => [255, 255, 255], { colorType: 2 }));
  assert.equal(rgb.ok, false);
  assert.match(rgb.problems[0], /no alpha channel/);
  const filtered = checkAlpha(png(16, 16, (x, y) => (x > 3 && x < 12 && y > 3 && y < 12 ? [9, 9, 9, 255] : [0, 0, 0, 0]), { filter: 2 }));
  assert.equal(filtered.ok, true);
  assert.equal(filtered.transparent, 0.75);
});

test('alpha-check CLI exits 1 on an opaque file', () => {
  const root = project({ 'ok.png': cutout(), 'bad.png': png(8, 8, () => [1, 2, 3, 255]) });
  const r = run('alpha-check.mjs', [join(root, 'ok.png'), join(root, 'bad.png')]);
  assert.equal(r.code, 1);
  assert.match(r.out, /ok {3}.*ok\.png/);
  assert.match(r.out, /FAIL .*bad\.png .*corners are not transparent/);
});

const fakeFetch = (reply) => {
  const calls = [];
  const fn = async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, json: async () => reply }; };
  return { fn, calls };
};
const b64 = cutout().toString('base64');

test('openai adapter: generations JSON without refs, edits multipart with refs', async () => {
  const f = fakeFetch({ data: [{ b64_json: b64 }] });
  const r = await openai.generate({ prompt: 'p', model: 'm', apiKey: 'k', fetch: f.fn });
  assert.equal(f.calls[0].url, 'https://api.openai.com/v1/images/generations');
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer k');
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { model: 'm', prompt: 'p', size: '1024x1024', background: 'transparent', output_format: 'png', n: 1 });
  assert.equal(checkAlpha(r.bytes).ok, true);
  await openai.generate({ prompt: 'p', model: 'm', apiKey: 'k', fetch: f.fn, refs: [{ name: 'hero.png', mime: 'image/png', bytes: cutout() }] });
  assert.equal(f.calls[1].url, 'https://api.openai.com/v1/images/edits');
  assert.ok(f.calls[1].init.body instanceof FormData);
  assert.equal(f.calls[1].init.body.getAll('image[]').length, 1);
});

test('gemini adapter: interactions request with transparent background and anchor as input image', async () => {
  const f = fakeFetch({ model: 'gemini-nano-banana-3', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: b64 }] }] });
  const r = await gemini.generate({ prompt: 'p', model: 'gemini-nano-banana-3', size: '1536x1024', apiKey: 'k', fetch: f.fn, refs: [{ name: 'a.png', mime: 'image/png', bytes: cutout() }] });
  const { url, init } = f.calls[0];
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(init.headers['x-goog-api-key'], 'k');
  const body = JSON.parse(init.body);
  assert.deepEqual(body.response_format, { type: 'image', background: 'transparent', mime_type: 'image/png', aspect_ratio: '3:2' });
  assert.equal(body.input[0].text, 'p');
  assert.equal(body.input[1].type, 'image');
  assert.equal(checkAlpha(r.bytes).ok, true);
});

test('gen.mjs: needs --yes, an anchor before derivatives, and prepends the frozen spec', () => {
  const root = project({ 'assets-src/style-spec.md': 'Camera: side view, 3/4 top light. Outline: 2px dark brown.' });
  const base = ['--provider', 'openai', '--spec', 'assets-src/style-spec.md', '--root', root];
  let r = run('gen/gen.mjs', [...base, '--prompt', 'hero jumping', '--out', 'assets/hero-jump.png', '--dry-run']);
  assert.equal(r.code, 1);
  assert.match(r.out, /no anchor in the manifest yet/);
  r = run('gen/gen.mjs', [...base, '--prompt', 'small fox hero', '--out', 'assets/hero.png', '--anchor', '--dry-run']);
  assert.equal(r.code, 0, r.out);
  const plan = JSON.parse(r.out);
  assert.match(plan.prompt, /^Camera: side view.*\n\nsmall fox hero$/s);
  assert.equal(plan.model, openai.defaultModel);
  r = run('gen/gen.mjs', [...base, '--prompt', 'small fox hero', '--out', 'assets/hero.png', '--anchor']);
  assert.equal(r.code, 1);
  assert.match(r.out, /--yes/);
  r = run('gen/gen.mjs', [...base, '--prompt', 'x', '--out', 'assets/hero.png', '--anchor', '--yes']);
  assert.equal(r.code, 1);
  assert.match(r.out, /set OPENAI_API_KEY/);
  assert.throws(() => readFileSync(join(root, 'assets/hero.png')));
});
