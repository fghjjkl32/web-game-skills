#!/usr/bin/env node
// Check that every shipped asset has provenance and an allowed licence.
// Usage: node asset-check.mjs [--root .] [--manifest assets/manifest.json] [--assets-dir assets]
//                             [--line code|open|gen] [--notices]
// Exit 0 when clean, 1 on any problem (all problems are listed).
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  GROUPS, IGNORED, LICENSES, LINES, lineRank, licenseProblem, readBrief, readManifest, relPath, sha256File,
  sourceProblem, walk,
} from './lib/manifest.mjs';

const { values: o } = parseArgs({
  options: {
    root: { type: 'string', default: '.' },
    manifest: { type: 'string', default: 'assets/manifest.json' },
    'assets-dir': { type: 'string', default: 'assets' },
    line: { type: 'string' },
    notices: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h' },
  },
});
if (o.help) {
  console.log('node asset-check.mjs [--root .] [--manifest assets/manifest.json] [--assets-dir assets] [--line code|open|gen] [--notices]');
  process.exit(0);
}

const root = resolve(o.root);
const manifestFile = resolve(root, o.manifest);
const errors = [];
const warnings = [];

if (!existsSync(manifestFile)) {
  console.error(`asset-check: no manifest at ${relPath(root, manifestFile)}. Create entries with asset-add.mjs.`);
  process.exit(1);
}
let m;
try {
  m = readManifest(manifestFile);
} catch (err) {
  console.error(`asset-check: cannot read manifest: ${err.message}`);
  process.exit(1);
}

// Declared line: --line, then brief.md art_line, then manifest.line.
const brief = readBrief(root);
const declared = o.line ?? brief.art_line ?? m.line;
if (!declared) errors.push('no art line declared: set art_line in .web-game-skills/brief.md, "line" in the manifest, or pass --line');
else if (!LINES.includes(declared)) errors.push(`declared line "${declared}" is not one of ${LINES.join(', ')}`);
if (brief.art_line && m.line && brief.art_line !== m.line) {
  errors.push(`brief.md art_line is "${brief.art_line}" but manifest line is "${m.line}"; make them the same`);
}

// Lines chosen per asset group (art_groups in the brief). Groups not named there follow art_line.
const groups = brief.art_groups ?? {};
const grouped = Object.keys(groups).length > 0;
for (const [g, line] of Object.entries(groups)) {
  if (!GROUPS.includes(g)) errors.push(`brief.md art_groups: "${g}" is not one of ${GROUPS.join(', ')}`);
  if (!LINES.includes(line)) errors.push(`brief.md art_groups: ${g} has line "${line}", not one of ${LINES.join(', ')}`);
  else if (LINES.includes(declared) && lineRank(line) > lineRank(declared)) errors.push(`brief.md art_groups: ${g}=${line} is above art_line ${declared}; set art_line to the highest line used`);
  else if (line !== 'code' && !m.assets.some((e) => e.group === g && e.line === line)) errors.push(`the brief says ${g}=${line}, but no ${line} asset is recorded for ${g} (asset-add.mjs --group ${g})`);
}

const seen = new Set();
const anchors = [];
for (const [i, e] of m.assets.entries()) {
  const at = e.path ? `${e.path}` : `assets[${i}]`;
  if (!e.path) { errors.push(`${at}: entry has no path`); continue; }
  if (seen.has(e.path)) errors.push(`${at}: listed twice`);
  seen.add(e.path);
  if (!LINES.includes(e.line)) errors.push(`${at}: line "${e.line}" is not one of ${LINES.join(', ')}`);
  else if (LINES.includes(declared) && lineRank(e.line) > lineRank(declared)) {
    errors.push(`${at}: line ${e.line} is above the declared line ${declared} (a ${declared} project ships ${LINES.slice(0, lineRank(declared) + 1).join(' + ')} only)`);
  }
  if (grouped && !e.group) errors.push(`${at}: the brief has art_groups, so the entry needs a group (asset-add.mjs <file> --group ${GROUPS.join('|')})`);
  else if (LINES.includes(e.line) && LINES.includes(groups[e.group]) && lineRank(e.line) > lineRank(groups[e.group])) {
    errors.push(`${at}: line ${e.line}, but the brief says ${e.group}=${groups[e.group]}`);
  }
  const sp = LINES.includes(e.line) ? sourceProblem(e) : null;
  if (sp) errors.push(`${at}: ${sp}`);
  if (e.line !== 'code' && !e.author) errors.push(`${at}: author missing`);
  const lp = licenseProblem(e.license);
  if (lp) errors.push(`${at}: ${lp}`);
  else if (LICENSES[e.license].shareAlike) warnings.push(`${at}: ${e.license} is share-alike; changed versions of this file must keep the same licence`);
  if (e.license === 'LicenseRef-generated' && !e.terms) warnings.push(`${at}: record the provider terms URL in "terms"`);
  if (e.anchor) anchors.push(e.path);

  const file = join(root, e.path);
  if (!existsSync(file)) { errors.push(`${at}: listed in the manifest but the file is missing`); continue; }
  if (!e.sha256) errors.push(`${at}: sha256 missing (run asset-add.mjs on it)`);
  else {
    const actual = sha256File(file);
    if (actual !== e.sha256) errors.push(`${at}: sha256 mismatch (manifest ${e.sha256.slice(0, 12)}..., file ${actual.slice(0, 12)}...). If the change was deliberate, re-run asset-add.mjs and describe it in "changes"`);
  }
}

const gens = m.assets.filter((e) => e.line === 'gen');
if (gens.length) {
  if (anchors.length !== 1) errors.push(`gen assets need exactly one anchor (anchor: true); found ${anchors.length}`);
  for (const e of gens) {
    if (!e.anchor && e.derivedFrom !== anchors[0]) errors.push(`${e.path}: generated derivative must set derivedFrom to the anchor ${anchors[0] ?? '(none)'}`);
  }
}

const assetsDir = resolve(root, o['assets-dir']);
for (const f of walk(assetsDir)) {
  const p = relPath(root, f);
  if (f === manifestFile || IGNORED.test(p)) continue;
  if (!seen.has(p)) errors.push(`${p}: shipped file has no manifest entry (add it with asset-add.mjs)`);
}

const attributed = m.assets.filter((e) => LICENSES[e.license]?.notice);
if (o.notices) {
  if (attributed.length) {
    const rows = attributed.map((e) => [
      `## ${e.title ?? e.path}`, '',
      `- File: \`${e.path}\``,
      `- Author: ${e.author}`,
      `- Source: ${e.source}`,
      `- Licence: [${e.license}](${LICENSES[e.license].url})`,
      `- Changes: ${e.changes || 'none'}`, '',
    ].join('\n'));
    const text = `# Third-party notices\n\nGenerated by asset-check.mjs from ${relPath(root, manifestFile)}. Do not edit by hand.\n\n${rows.join('\n')}`;
    writeFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), text);
    console.log(`wrote THIRD_PARTY_NOTICES.md (${attributed.length} entr${attributed.length === 1 ? 'y' : 'ies'}). Keep each pack's original licence file next to its assets and show the credits in the game.`);
  } else console.log('no attribution licences in the manifest; THIRD_PARTY_NOTICES.md not needed');
} else if (attributed.length && !existsSync(join(root, 'THIRD_PARTY_NOTICES.md'))) {
  errors.push(`${attributed.length} asset(s) need attribution but THIRD_PARTY_NOTICES.md is missing; run with --notices`);
}

for (const w of warnings) console.log(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  console.error(`asset-check: ${errors.length} problem(s) in ${m.assets.length} manifest entries`);
  process.exit(1);
}
console.log(`asset-check: ok (${m.assets.length} entries, line ${declared})`);
