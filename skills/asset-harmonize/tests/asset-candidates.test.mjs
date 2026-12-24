// Run: node --test skills/asset-harmonize/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { project, run, cutout, SCRIPTS } from './helpers.mjs';
import { metaContent, parseCandidate } from '../scripts/asset-candidates.mjs';

const runAsync = (args, cwd) => new Promise((done) => {
  const p = spawn(process.execPath, [join(SCRIPTS, 'asset-candidates.mjs'), ...args], { cwd });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out }));
});

test('candidates: slug, URL with "=", group, reason and rejects', () => {
  assert.deepEqual(parseCandidate('ui=ui-pack|frames'), { group: 'ui', why: 'frames', page: 'https://kenney.nl/assets/ui-pack', slug: 'ui-pack' });
  assert.equal(parseCandidate('https://example.com/p?id=3').page, 'https://example.com/p?id=3');
  assert.equal(parseCandidate('drafts/hero.png').file, 'drafts/hero.png');
  assert.throws(() => parseCandidate('hats=tiny-dungeon'), /unknown group/);
  assert.throws(() => parseCandidate('Tiny Dungeon'), /not a Kenney slug/);
});

test('og:image is read in either attribute order and with entities', () => {
  assert.equal(metaContent('<meta content="https&#x3A;//a.b/x.png?a=1&amp;b=2" property="og:image"/>', 'og:image'), 'https://a.b/x.png?a=1&b=2');
  assert.equal(metaContent("<meta property='og:image' content='/x.png'>", 'og:image'), '/x.png');
  assert.equal(metaContent('<meta property="og:image:width" content="9">', 'og:image'), null);
});

test('page shows every candidate, escapes remote text and flags a missing preview', async (t) => {
  const server = createServer((req, res) => {
    if (req.url === '/pack') res.end('<meta property="og:title" content="&lt;script&gt;Pack"><meta property="og:image" content="/p.png">');
    else if (req.url === '/p.png') { res.setHeader('content-type', 'image/png'); res.end(cutout()); }
    else { res.statusCode = 404; res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const root = project({ 'draft.png': cutout() });

  let r = await runAsync([`characters=${base}/pack|잘 맞음`, 'ui=draft.png', '--lang', 'ko'], root);
  assert.equal(r.code, 0, r.out);
  const dir = join(root, '.web-game-skills/candidates');
  const html = readFileSync(join(dir, 'pick.html'), 'utf8');
  assert.ok(!html.includes('<script>'), 'remote title is escaped');
  for (const s of ['캐릭터', '잘 맞음', 'candidate-1.png', 'candidate-2.png']) assert.ok(html.includes(s), s);
  assert.match(r.out, /1\. 캐릭터: .*잘 맞음[\s\S]*"직접 그리기"/, 'chat lines offer drawing in code');
  assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), '*\n');

  r = await runAsync([join(root, 'draft.png')], SCRIPTS);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /skill's own folder/);
  assert.ok(!existsSync(join(SCRIPTS, '.web-game-skills')));

  r = await runAsync([`${base}/gone`], root);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /NO PREVIEW: HTTP 404/);
  assert.ok(!existsSync(join(dir, 'candidate-2.png')), 'old previews are removed');
});

test('art_groups: files must match the line chosen for their group', () => {
  const brief = (groups) => `level: demo\nart_line: open\nart_groups: ${groups}   # split by the person\n`;
  const root = project({ '.web-game-skills/brief.md': brief('characters=open, background=code'), 'assets/hero.png': cutout(), 'assets/bg.png': cutout() });
  const open = ['--line', 'open', '--source', 'https://kenney.nl/assets/tiny-dungeon', '--author', 'Kenney', '--license', 'CC0'];
  const add = (...a) => run('asset-add.mjs', [...a, '--root', root]);
  const check = () => run('asset-check.mjs', ['--root', root]);

  add('assets/hero.png', ...open);
  add('assets/bg.png', ...open, '--group', 'background');
  let r = check();
  assert.equal(r.code, 1);
  assert.match(r.out, /hero\.png: the brief has art_groups, so the entry needs a group/);
  assert.match(r.out, /bg\.png: line open, but the brief says background=code/);
  assert.match(r.out, /characters=open, but no open asset is recorded for characters/);

  add('assets/hero.png', '--group', 'characters');
  add('assets/bg.png', '--group', 'background', '--line', 'code', '--source', 'code', '--license', 'own');
  r = check();
  assert.equal(r.code, 0, r.out);
  assert.equal(add('assets/hero.png', '--group', 'hats').code, 1);

  const bad = project({ '.web-game-skills/brief.md': brief('hats=open, ui=gen'), 'assets/manifest.json': '{"assets":[]}' });
  r = run('asset-check.mjs', ['--root', bad]);
  assert.match(r.out, /"hats" is not one of/);
  assert.match(r.out, /ui=gen is above art_line open/);
});
