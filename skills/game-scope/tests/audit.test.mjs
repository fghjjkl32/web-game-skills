// Run: node --test skills/game-scope/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MEASURED, measureSkips, parseChecklist, splitEvidence, imageRefs } from '../scripts/audit.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'audit.mjs');
const roots = [];
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

function project(files) {
  const root = mkdtempSync(join(tmpdir(), 'wgs-audit-'));
  roots.push(root);
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), body);
  }
  return root;
}
const run = (root, ...extra) => {
  const r = spawnSync(process.execPath, [SCRIPT, '--root', root, ...extra], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
};

const BRIEF = (level, skills) => `# Game brief\nlevel: ${level}   # comment\nbudget: normal\nart_pick: user: tiny-dungeon\nskills: [${skills.join(', ')}]\n`;
const DEMO_SKILLS = ['game-ui-ux', 'game-feel', 'game-anti-slop', 'asset-harmonize', 'web-game-playtest'];
const CHECKLIST = (rows) => `# Completion checklist\n\n| Skill | Must exist at the end | Evidence | Status |\n|---|---|---|---|\n${rows.join('\n')}\n`;
const GOOD_ROWS = [
  '| game-ui-ux | title, tutorial, pause, end screens | `.web-game-skills/ui-audit.md` | done |',
  '| game-feel | every core event | .web-game-skills/feel.md | done |',
  '| game-anti-slop | no banned look | .web-game-skills/look-check.md | done |',
  '| asset-harmonize | open line, manifest | assets/manifest.json | done |',
  '| web-game-playtest | real input | playtest/ | done |',
];
const MEASURE = (change = {}, checks = {}) => JSON.stringify({
  at: new Date(Date.now() + 3600e3).toISOString(), dpr: 2, complete: true,
  checks: MEASURED.filter((n) => checks[n] !== null).map((name) => ({ name, ok: true, detail: 'fine', ...checks[name] })), ...change,
});
const GOOD_FILES = {
  'src/main.js': '// game',
  '.web-game-skills/measure.json': MEASURE(),
  '.web-game-skills/brief.md': BRIEF('demo', DEMO_SKILLS),
  '.web-game-skills/checklist.md': CHECKLIST(GOOD_ROWS),
  '.web-game-skills/ui-audit.md': '# UI audit\n1. pass - 16px (playtest/ui-04-play.png)\n',
  '.web-game-skills/feel.md': '| Event | Evidence |\n|---|---|\n| Hit dealt | playtest/feel/hit-004.png |\n',
  '.web-game-skills/look-check.md': 'title: playtest/ui-01-title.png - pack frames\n',
  'assets/manifest.json': '{"assets": []}',
  'playtest/ui-04-play.png': 'png',
  'playtest/ui-01-title.png': 'png',
  'playtest/feel/hit-004.png': 'png',
};

test('a complete checklist passes', () => {
  const r = run(project(GOOD_FILES));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /ok {4}audit: 5 row\(s\), level demo/);
});

test('demo level needs to say who picked the art; a default pick passes with a note', () => {
  const withPick = (line) => ({ ...GOOD_FILES, '.web-game-skills/brief.md': BRIEF('demo', DEMO_SKILLS).replace('art_pick: user: tiny-dungeon\n', line) });
  for (const line of ['', 'art_pick: todo\n', 'art_pick: user:\n', 'art_pick: tiny-dungeon\n']) {
    const r = run(project(withPick(line)));
    assert.equal(r.code, 1, `${line}: ${r.out}`);
    assert.match(r.out, /art_pick must be/);
  }
  const r = run(project(withPick('art_pick: default: tiny-dungeon (nobody to ask)\n')));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /note {2}nobody picked the art/);
});

test('demo level needs passing measurements newer than the code', () => {
  const withMeasure = (files, brief = '') => ({ ...GOOD_FILES, '.web-game-skills/brief.md': GOOD_FILES['.web-game-skills/brief.md'] + brief, ...files });
  const M = '.web-game-skills/measure.json';
  const fails = (files, pattern, brief) => {
    const r = run(project(withMeasure(files, brief)));
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, pattern);
  };
  const without = { ...GOOD_FILES };
  delete without[M];
  assert.match(run(project(without)).out, /not measured: run cdp-play\.mjs/);
  fails({ [M]: MEASURE({}, { pause: { ok: false, detail: 'the game went on while paused' } }) }, /measured pause: the game went on while paused \(measure\.json\)/);
  fails({ [M]: MEASURE({}, { retry: null }) }, /measured retry: no result/);
  fails({ [M]: MEASURE({ complete: false, failure: 'until timed out' }) }, /stopped early: until timed out/);
  fails({ [M]: MEASURE({ at: '2020-01-01T00:00:00Z' }) }, /older than src\/main\.js/);
  fails({ [M]: '{' }, /not valid JSON/);
  fails({}, /"sound" is not one of/, 'measure_skip: sound (none)\n');

  let r = run(project(withMeasure({ [M]: MEASURE({}, { retry: null }), '.web-game-skills/measure-loss.json': MEASURE() })));
  assert.equal(r.code, 0, `two runs add up: ${r.out}`);
  r = run(project(withMeasure({ [M]: MEASURE({}, { mute: null }) }, 'measure_skip: mute (the person asked for no sound)\n')));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /note {2}not measured: mute \(the person asked for no sound\)/);
  assert.deepEqual([...measureSkips('mute (no sound, by request), text (WebGL)').keys()], ['mute', 'text']);

  const root = project(GOOD_FILES); // code in tools/ or playtest/ does not make a measurement old
  mkdirSync(join(root, 'tools'));
  writeFileSync(join(root, 'tools/bot.js'), '');
  utimesSync(join(root, 'tools/bot.js'), new Date(Date.now() + 60000), new Date(Date.now() + 60000));
  assert.equal(run(root).code, 0);
});

test('missing checklist fails', () => {
  const files = { ...GOOD_FILES };
  delete files['.web-game-skills/checklist.md'];
  const r = run(project(files));
  assert.equal(r.code, 1);
  assert.match(r.out, /checklist missing/);
});

test('missing evidence file fails and names it', () => {
  const files = { ...GOOD_FILES };
  delete files['.web-game-skills/feel.md'];
  const r = run(project(files));
  assert.equal(r.code, 1);
  assert.match(r.out, /game-feel\): evidence not found: \.web-game-skills\/feel\.md/);
});

test('an image named inside a markdown evidence file must exist', () => {
  const files = { ...GOOD_FILES };
  delete files['playtest/feel/hit-004.png'];
  const r = run(project(files));
  assert.equal(r.code, 1);
  assert.match(r.out, /feel\.md names a missing image: playtest\/feel\/hit-004\.png/);
});

test('todo status and done-without-evidence fail', () => {
  const rows = [...GOOD_ROWS];
  rows[1] = '| game-feel | every core event | .web-game-skills/feel.md | todo |';
  rows[4] = '| web-game-playtest | real input | - | done |';
  const r = run(project({ ...GOOD_FILES, '.web-game-skills/checklist.md': CHECKLIST(rows) }));
  assert.equal(r.code, 1);
  assert.match(r.out, /status "todo" is not done/);
  assert.match(r.out, /web-game-playtest\): done without evidence/);
});

test('demo level requires the four core skills in brief and checklist, never n/a', () => {
  const rows = GOOD_ROWS.filter((r) => !r.includes('game-ui-ux'));
  rows[0] = '| game-feel | - | - | n/a: puzzle game |';
  const r = run(project({
    ...GOOD_FILES,
    '.web-game-skills/brief.md': BRIEF('demo', ['game-feel', 'game-anti-slop', 'asset-harmonize', 'web-game-playtest']),
    '.web-game-skills/checklist.md': CHECKLIST(rows),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /level demo requires game-ui-ux in brief skills/);
  assert.match(r.out, /game-feel cannot be n\/a at level demo/);
});

test('a skill in the brief without a row fails; n/a needs a reason', () => {
  const rows = [...GOOD_ROWS, '| korean-ui-copy | particles | - | n/a |'];
  const r = run(project({
    ...GOOD_FILES,
    '.web-game-skills/brief.md': BRIEF('demo', [...DEMO_SKILLS, 'korean-ui-copy', 'process-cleanup']),
    '.web-game-skills/checklist.md': CHECKLIST(rows),
  }));
  assert.equal(r.code, 1);
  assert.match(r.out, /skill in brief has no checklist row: process-cleanup/);
  assert.match(r.out, /n\/a needs a reason/);
});

test('prototype level does not require the demo skills', () => {
  const r = run(project({
    '.web-game-skills/brief.md': BRIEF('prototype', ['web-game-playtest']),
    '.web-game-skills/checklist.md': CHECKLIST(['| web-game-playtest | 3 shots | playtest/ | done |']),
    'playtest/a.png': 'png',
  }));
  assert.equal(r.code, 0, r.out);
});

test('bad arguments exit 2', () => {
  const r = run(project(GOOD_FILES), '--nope');
  assert.equal(r.code, 2);
});

test('parsers', () => {
  const rows = parseChecklist(CHECKLIST(['| `game-feel` | x | a.md, b.png (frame 4) | done |']));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].skill, 'game-feel');
  assert.deepEqual(rows[0].evidence, ['a.md', 'b.png']);
  assert.deepEqual(splitEvidence('- '), []);
  assert.deepEqual(imageRefs('see (playtest/a.png) and `shots/b.webp`, not a.pngx').sort(), ['playtest/a.png', 'shots/b.webp']);
});
