// Run: node --test skills/asset-harmonize/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { project, run, cutout } from './helpers.mjs';

const BRIEF = (line) => `# Game brief\nlevel: demo\nart_line: ${line}\nart_style: pixel\n`;

function openProject(line = 'open') {
  const root = project({
    '.web-game-skills/brief.md': BRIEF(line),
    'assets/sprites/hero.png': cutout(),
    'assets/sprites/License.txt': 'CC0 text kept from the pack',
    'assets/fx/spark.png': cutout(8, 8),
  });
  let r = run('asset-add.mjs', ['assets/sprites/hero.png', '--root', root, '--line', 'open',
    '--source', 'https://kenney.nl/assets/tiny-dungeon', '--author', 'Kenney', '--license', 'CC0']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-add.mjs', ['assets/fx/spark.png', '--root', root, '--line', 'code', '--changes', 'baked by tools/fx.mjs']);
  assert.equal(r.code, 0, r.out);
  return root;
}
const manifestOf = (root) => JSON.parse(readFileSync(join(root, 'assets/manifest.json'), 'utf8'));
const saveManifest = (root, m) => writeFileSync(join(root, 'assets/manifest.json'), JSON.stringify(m, null, 2));

test('good manifest passes; asset-add normalises the licence and hashes the file', () => {
  const root = openProject();
  const m = manifestOf(root);
  assert.equal(m.line, 'open');
  const hero = m.assets.find((e) => e.path === 'assets/sprites/hero.png');
  assert.equal(hero.license, 'CC0-1.0');
  assert.match(hero.sha256, /^[0-9a-f]{64}$/);
  const spark = m.assets.find((e) => e.path === 'assets/fx/spark.png');
  assert.equal(spark.source, 'code');
  assert.equal(spark.license, 'LicenseRef-own');
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /asset-check: ok \(2 entries, line open\)/);
});

test('NC licence fails', () => {
  const root = openProject();
  const m = manifestOf(root);
  m.assets[1].license = 'CC-BY-NC-4.0';
  saveManifest(root, m);
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /NC\/ND/);
});

test('unknown or missing licence fails, and asset-add refuses it', () => {
  const root = openProject();
  const m = manifestOf(root);
  m.assets[1].license = 'free for any use';
  delete m.assets[0].license;
  saveManifest(root, m);
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /not an accepted SPDX id/);
  assert.match(r.out, /licence missing/);
  const add = run('asset-add.mjs', ['assets/sprites/hero.png', '--root', root, '--license', 'CC-BY-ND-4.0']);
  assert.equal(add.code, 1);
});

test('shipped file without an entry fails', () => {
  const root = openProject();
  writeFileSync(join(root, 'assets/sprites/door.png'), cutout());
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /assets\/sprites\/door\.png: shipped file has no manifest entry/);
  assert.doesNotMatch(r.out, /License\.txt/);
});

test('entry whose file is missing fails', () => {
  const root = openProject();
  const m = manifestOf(root);
  m.assets.push({ ...m.assets[1], path: 'assets/sprites/gone.png' });
  saveManifest(root, m);
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /gone\.png: listed in the manifest but the file is missing/);
});

test('sha256 mismatch fails; re-running asset-add fixes it', () => {
  const root = openProject();
  writeFileSync(join(root, 'assets/sprites/hero.png'), cutout(20, 20));
  let r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /sha256 mismatch/);
  r = run('asset-add.mjs', ['assets/sprites/hero.png', '--root', root, '--changes', 'recolored to palette']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 0, r.out);
  assert.equal(manifestOf(root).assets.find((e) => e.path === 'assets/sprites/hero.png').author, 'Kenney');
});

test('asset above the declared line fails', () => {
  const root = openProject();
  const m = manifestOf(root);
  m.assets.push({ path: 'assets/sprites/gen.png', line: 'gen', source: 'gen:openai', author: 'generated (openai)',
    license: 'LicenseRef-generated', model: 'm', prompt: 'p', anchor: true, sha256: m.assets[1].sha256 });
  saveManifest(root, m);
  writeFileSync(join(root, 'assets/sprites/gen.png'), cutout());
  let r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /line gen is above the declared line open/);
  // an open asset in a code project fails the same way (--line overrides the brief)
  r = run('asset-check.mjs', ['--root', openProject(), '--line', 'code']);
  assert.equal(r.code, 1);
  assert.match(r.out, /line open is above the declared line code/);
});

test('brief and manifest disagreeing on the line fails', () => {
  const root = openProject();
  const m = manifestOf(root);
  m.line = 'gen';
  saveManifest(root, m);
  const r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /brief\.md art_line is "open" but manifest line is "gen"/);
});

test('attribution licence needs THIRD_PARTY_NOTICES.md; --notices writes it', () => {
  const root = openProject();
  writeFileSync(join(root, 'assets/sprites/sword.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  let r = run('asset-add.mjs', ['assets/sprites/sword.svg', '--root', root, '--line', 'open', '--title', 'Broadsword icon',
    '--source', 'https://game-icons.net/1x1/lorc/broadsword.html', '--author', 'Lorc', '--license', 'CC BY 3.0', '--changes', 'recolored']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /THIRD_PARTY_NOTICES\.md is missing/);
  r = run('asset-check.mjs', ['--root', root, '--notices']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Keep each pack's original licence file/);
  const notes = readFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert.match(notes, /## Broadsword icon/);
  assert.match(notes, /Author: Lorc/);
  assert.match(notes, /\[CC-BY-3\.0\]\(https:\/\/creativecommons\.org\/licenses\/by\/3\.0\/\)/);
  assert.match(notes, /Changes: recolored/);
  assert.doesNotMatch(notes, /hero\.png/); // CC0 needs no notice
});

test('gen project: needs one anchor and derivatives pointing at it', () => {
  const root = project({ '.web-game-skills/brief.md': BRIEF('gen'), 'assets/a.png': cutout(), 'assets/b.png': cutout(12, 12) });
  const common = ['--root', root, '--line', 'gen', '--source', 'gen:host', '--author', 'generated (host tool)',
    '--license', 'LicenseRef-generated', '--model', 'host', '--terms', 'https://example.org/terms'];
  let r = run('asset-add.mjs', ['assets/a.png', ...common, '--prompt', 'hero', '--anchor']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-add.mjs', ['assets/b.png', ...common, '--prompt', 'hero jumping']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 1);
  assert.match(r.out, /b\.png: generated derivative must set derivedFrom/);
  r = run('asset-add.mjs', ['assets/b.png', '--root', root, '--derived-from', 'assets/a.png']);
  assert.equal(r.code, 0, r.out);
  r = run('asset-check.mjs', ['--root', root]);
  assert.equal(r.code, 0, r.out);
});

test('missing manifest fails with a hint', () => {
  const r = run('asset-check.mjs', ['--root', project({ 'assets/x.png': cutout() })]);
  assert.equal(r.code, 1);
  assert.match(r.out, /no manifest/);
  assert.ok(!existsSync(join(project(), 'THIRD_PARTY_NOTICES.md')));
});
