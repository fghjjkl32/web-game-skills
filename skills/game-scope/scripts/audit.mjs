#!/usr/bin/env node
// Completion audit for .web-game-skills/checklist.md. Zero dependencies, Node 22+.
//
//   node audit.mjs [--root <project>] [--checklist <file>] [--brief <file>] [--json]
//
// Fails (exit 1) when:
//   - checklist.md or brief.md is missing, or the checklist has no table rows
//   - a skill listed in brief.md `skills:` has no row
//   - level is demo or above and game-ui-ux, game-feel, game-anti-slop or asset-harmonize
//     is missing from the brief or the checklist, or marked n/a
//   - level is demo or above and brief.md has no `art_pick:` saying `user: ...` or `default: ...`
//   - level is demo or above and .web-game-skills/measure*.json (written by web-game-playtest's
//     cdp-play.mjs --measure) is missing, older than the game's code, incomplete, or has a failed or
//     missing measurement. `measure_skip: mute (reason), pause (reason)` in brief.md leaves one out.
//   - a row's status is not `done` or `n/a: <reason>`
//   - a `done` row has no evidence, or an evidence path does not exist
//   - an evidence file is markdown and an image path written in it does not exist
// Exit 2 on bad arguments.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

export const REQUIRED_FROM_DEMO = ['game-ui-ux', 'game-feel', 'game-anti-slop', 'asset-harmonize'];
export const MEASURED = ['text', 'emoji', 'sharp', 'errors', 'mute', 'pause', 'retry'];
const LEVELS = ['prototype', 'demo', 'polished', 'commercial'];

export function parseBrief(text) {
  const fields = {};
  let listKey = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (/^\s*#/.test(line)) continue;
    const item = line.match(/^\s*-\s+(.+?)\s*$/);
    if (listKey && item) { fields[listKey].push(item[1].replace(/\s+#.*$/, '').trim()); continue; }
    listKey = null;
    const m = line.match(/^\s*([A-Za-z_-]+)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    let value = m[2].replace(/\s+#.*$/, '').trim();
    if (value === '') { fields[key] = []; listKey = key; continue; }
    if (/^\[.*\]$/.test(value)) value = value.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    if (!(key in fields)) fields[key] = value;
  }
  const skills = (Array.isArray(fields.skills) ? fields.skills : String(fields.skills ?? '').split(','))
    .map((s) => s.trim().toLowerCase()).filter(Boolean);
  const level = String(Array.isArray(fields.level) ? fields.level[0] ?? '' : fields.level ?? '').toLowerCase().split(/[\s:]/)[0];
  return { level, skills, fields };
}

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

// Rows of the first markdown table whose header has Skill, Evidence and Status columns.
export function parseChecklist(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|')) continue;
    const head = cells(lines[i]).map((h) => h.toLowerCase());
    const col = (name) => head.findIndex((h) => h.startsWith(name));
    const [s, e, st] = [col('skill'), col('evidence'), col('status')];
    if (s < 0 || e < 0 || st < 0 || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) continue;
    const must = head.findIndex((h) => h.startsWith('must'));
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const c = cells(lines[j]);
      rows.push({
        line: j + 1,
        skill: (c[s] ?? '').replace(/`/g, '').trim().toLowerCase(),
        must: must >= 0 ? c[must] ?? '' : '',
        evidence: splitEvidence(c[e] ?? ''),
        status: (c[st] ?? '').trim(),
      });
    }
    return rows;
  }
  return [];
}

export function splitEvidence(cell) {
  return cell.split(/[,;]|<br\s*\/?>/i).map((p) => p.replace(/`/g, '').replace(/\s+\(.*\)$/, '').trim())
    .filter((p) => p && !/^(-|none|todo|tbd)$/i.test(p));
}

// Image paths written inside a markdown evidence file (feel.md, ui-audit.md, look-check.md).
export function imageRefs(text) {
  const out = new Set();
  for (const m of text.matchAll(/(?:^|[\s(`|])((?:\.{0,2}\/)?[\w.\/-]+\.(?:png|jpe?g|webp|gif))(?=$|[\s)`|,;])/gim)) out.add(m[1]);
  return [...out];
}

// The game's own code: newest file wins. Tests, tools, captures and downloads do not change what is measured.
const SKIP_DIRS = /^(\..*|node_modules|playtest.*|dist|build|coverage|assets-src|tools?|tests?|docs|evals)$/i;
export function newestCode(dir) {
  let newest = { time: 0, file: null };
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, d.name);
    let found = null;
    if (d.isDirectory()) { if (!SKIP_DIRS.test(d.name)) found = newestCode(p); }
    else if (/\.(html?|css|[cm]?jsx?|tsx?|vue|svelte)$/i.test(d.name) && !/^(server|.*\.(test|config))\.\w+$/i.test(d.name)) found = { time: statSync(p).mtimeMs, file: p };
    if (found && found.time > newest.time) newest = found;
  }
  return newest;
}

export function measureSkips(value) {
  const text = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  return new Map([...text.matchAll(/([a-z]+)\s*\(([^)]+)\)/gi)].map((m) => [m[1].toLowerCase(), m[2].trim()]));
}

function measureProblems(root, skips) {
  const dir = join(root, '.web-game-skills');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^measure[\w-]*\.json$/.test(f)) : [];
  const missing = MEASURED.filter((n) => !skips.has(n));
  if (!missing.length) return [];
  if (!files.length) return ['not measured: run cdp-play.mjs (web-game-playtest) with --measure and the mute, pause and retry checks'];
  const problems = [];
  const code = newestCode(root);
  const passed = new Set();
  for (const f of files) {
    let m;
    try { m = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { problems.push(`${f} is not valid JSON; measure again`); continue; }
    if (!(Date.parse(m.at) >= code.time)) problems.push(`${f} is older than ${relative(root, code.file ?? '') || 'the code'}; measure again after the last change`);
    if (m.complete !== true) problems.push(`${f} stopped early: ${m.failure ?? 'unknown'}`);
    for (const c of Array.isArray(m.checks) ? m.checks : []) {
      if (skips.has(c.name)) continue;
      if (c.ok === true) passed.add(c.name);
      else problems.push(`measured ${c.name}: ${c.detail} (${f})`);
    }
  }
  const failed = (n) => problems.some((p) => p.startsWith(`measured ${n}:`));
  for (const n of missing) if (!passed.has(n) && !failed(n)) problems.push(`measured ${n}: no result; add it to the measuring run`);
  return problems;
}

export function audit({ root, checklistPath, briefPath }) {
  const problems = [];
  const briefText = existsSync(briefPath) ? readFileSync(briefPath, 'utf8') : null;
  if (briefText === null) problems.push(`brief missing: ${briefPath}`);
  const text = existsSync(checklistPath) ? readFileSync(checklistPath, 'utf8') : null;
  if (text === null) { problems.push(`checklist missing: ${checklistPath}`); return { problems, rows: [] }; }
  const rows = parseChecklist(text);
  if (!rows.length) problems.push('checklist has no table with Skill, Evidence and Status columns');

  const brief = parseBrief(briefText ?? '');
  const byName = new Map(rows.map((r) => [r.skill, r]));
  for (const s of brief.skills) if (!byName.has(s)) problems.push(`skill in brief has no checklist row: ${s}`);
  const demoUp = LEVELS.indexOf(brief.level) >= 1;
  if (briefText !== null && !LEVELS.includes(brief.level)) problems.push(`brief level is not one of ${LEVELS.join('|')}: "${brief.level}"`);
  if (demoUp) {
    for (const s of REQUIRED_FROM_DEMO) {
      if (!brief.skills.includes(s)) problems.push(`level ${brief.level} requires ${s} in brief skills`);
      const r = byName.get(s);
      if (!r) { if (brief.skills.includes(s)) continue; problems.push(`level ${brief.level} requires a checklist row for ${s}`); continue; }
      if (/^n\/a/i.test(r.status)) problems.push(`line ${r.line}: ${s} cannot be n/a at level ${brief.level}`);
    }
  }

  const notes = [];
  if (demoUp) {
    const pick = String(brief.fields.art_pick ?? '');
    if (!/^(user|default)\s*:\s*\S/i.test(pick)) problems.push(`brief art_pick must be "user: <what the person chose>" or "default: <what was taken without asking>"; it is "${pick || '(missing)'}"`);
    else if (/^default/i.test(pick)) notes.push('nobody picked the art; say so in the report and offer the candidates page');
    const skips = measureSkips(brief.fields.measure_skip);
    for (const n of skips.keys()) if (!MEASURED.includes(n)) problems.push(`brief measure_skip: "${n}" is not one of ${MEASURED.join(', ')}`);
    problems.push(...measureProblems(root, skips));
    for (const [n, why] of skips) notes.push(`not measured: ${n} (${why}); say so in the report`);
  }

  for (const r of rows) {
    const where = `line ${r.line} (${r.skill || 'no skill'})`;
    if (!r.skill) problems.push(`${where}: skill name empty`);
    if (/^n\/a\s*[:-]\s*\S/i.test(r.status)) continue;
    if (/^n\/a/i.test(r.status)) { problems.push(`${where}: n/a needs a reason ("n/a: <reason>")`); continue; }
    if (!/^done\b/i.test(r.status)) { problems.push(`${where}: status "${r.status || '(empty)'}" is not done`); continue; }
    if (!r.evidence.length) { problems.push(`${where}: done without evidence`); continue; }
    for (const ev of r.evidence) {
      const p = resolve(root, ev);
      if (!existsSync(p)) { problems.push(`${where}: evidence not found: ${ev}`); continue; }
      if (statSync(p).isFile() && /\.md$/i.test(p)) {
        const body = readFileSync(p, 'utf8');
        if (!body.trim()) { problems.push(`${where}: evidence file is empty: ${ev}`); continue; }
        for (const img of imageRefs(body)) {
          if (!existsSync(resolve(root, img)) && !existsSync(resolve(dirname(p), img)))
            problems.push(`${where}: ${ev} names a missing image: ${img}`);
        }
      }
    }
  }
  return { problems, notes, rows, level: brief.level, skills: brief.skills };
}

function main(argv) {
  const opt = { root: '.', checklist: null, brief: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opt.root = argv[++i];
    else if (a === '--checklist') opt.checklist = argv[++i];
    else if (a === '--brief') opt.brief = argv[++i];
    else if (a === '--json') opt.json = true;
    else if (a === '-h' || a === '--help') { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 19).join('\n')); return 0; }
    else { console.error(`unknown argument: ${a}`); return 2; }
    if (argv[i] === undefined) { console.error(`${a} needs a value`); return 2; }
  }
  const root = resolve(opt.root);
  const r = audit({
    root,
    checklistPath: resolve(root, opt.checklist ?? join('.web-game-skills', 'checklist.md')),
    briefPath: resolve(root, opt.brief ?? join('.web-game-skills', 'brief.md')),
  });
  if (opt.json) console.log(JSON.stringify({ ok: !r.problems.length, ...r }, null, 2));
  else {
    for (const p of r.problems) console.log(`FAIL  ${p}`);
    for (const n of r.notes ?? []) console.log(`note  ${n}`);
    console.log(r.problems.length ? `FAIL  audit: ${r.problems.length} problem(s), ${r.rows.length} row(s)` : `ok    audit: ${r.rows.length} row(s), level ${r.level}`);
  }
  return r.problems.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(main(process.argv.slice(2)));
