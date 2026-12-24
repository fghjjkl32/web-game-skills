#!/usr/bin/env node
// Hash asset files and add or update their manifest entries, so nobody writes sha256 by hand.
// New entry:  node asset-add.mjs <file>... --line open --source <page-url> --author "<name>" --license CC0-1.0
//             [--group characters|background|ui|effects|sound] [--title "Pack name"] [--changes "recolored to palette"] [--reason "why this source"]
// Generated:  ... --line gen --source gen:<provider> --model <id> --prompt "<full prompt>" --license LicenseRef-generated
//             --terms <terms-url> (--anchor | --derived-from <anchor path>)
// Refresh:    node asset-add.mjs <file>... --changes "..."   (existing entry: re-hash, keep other fields)
// Options:    --root . (project root; file paths are relative to it)  --manifest assets/manifest.json
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  GROUPS, IGNORED, LINES, licenseProblem, normalizeLicense, readBrief, readManifest, relPath, sha256File, sourceProblem, walk, writeManifest,
} from './lib/manifest.mjs';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string', default: '.' },
    manifest: { type: 'string', default: 'assets/manifest.json' },
    line: { type: 'string' },
    group: { type: 'string' },
    source: { type: 'string' },
    author: { type: 'string' },
    license: { type: 'string' },
    title: { type: 'string' },
    changes: { type: 'string' },
    reason: { type: 'string' },
    prompt: { type: 'string' },
    model: { type: 'string' },
    terms: { type: 'string' },
    anchor: { type: 'boolean' },
    'derived-from': { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
});
if (o.help || positionals.length === 0) {
  console.log('usage: node asset-add.mjs <file|dir>... [--line code|open|gen] [--group characters|background|ui|effects|sound] [--source ...] [--author ...] [--license SPDX] [--changes ...]');
  process.exit(o.help ? 0 : 1);
}

if (o.group && !GROUPS.includes(o.group)) {
  console.error(`asset-add: --group must be one of ${GROUPS.join(', ')}`);
  process.exit(1);
}
const root = resolve(o.root);
const manifestFile = resolve(root, o.manifest);
const m = readManifest(manifestFile);
const briefLine = readBrief(root).art_line;
if (briefLine) m.line = briefLine; // keep the manifest in step with the brief
const files = positionals.flatMap((p) => {
  const abs = resolve(root, p);
  if (!existsSync(abs)) { console.error(`asset-add: ${p} does not exist`); process.exit(1); }
  return statSync(abs).isDirectory() ? walk(abs) : [abs];
}).filter((f) => f !== manifestFile && !IGNORED.test(relPath(root, f)));

const given = {
  line: o.line, group: o.group, source: o.source, author: o.author, license: normalizeLicense(o.license), title: o.title,
  changes: o.changes, reason: o.reason, prompt: o.prompt, model: o.model, terms: o.terms,
  anchor: o.anchor || undefined, derivedFrom: o['derived-from'],
};
if (given.line === 'code') {
  given.source ??= 'code';
  given.license ??= 'LicenseRef-own';
}

let failed = false;
for (const f of files) {
  const path = relPath(root, f);
  if (path.startsWith('..')) { console.error(`asset-add: ${path} is outside --root`); failed = true; continue; }
  const old = m.assets.find((e) => e.path === path);
  const entry = { ...(old ?? {}), path };
  for (const [k, v] of Object.entries(given)) if (v !== undefined) entry[k] = v;
  entry.sha256 = sha256File(f);
  const problems = [];
  if (!LINES.includes(entry.line)) problems.push('--line code|open|gen is required for a new entry');
  else {
    const sp = sourceProblem(entry);
    if (sp) problems.push(sp);
  }
  if (entry.line !== 'code' && !entry.author) problems.push('--author is required');
  const lp = licenseProblem(entry.license);
  if (lp) problems.push(lp);
  if (problems.length) {
    console.error(`asset-add: ${path}: ${problems.join('; ')}`);
    failed = true;
    continue;
  }
  if (old) Object.assign(old, entry); else m.assets.push(entry);
  console.log(`${old ? 'updated' : 'added'} ${path} (${entry.line}, ${entry.license}, sha256 ${entry.sha256.slice(0, 12)}...)`);
}
writeManifest(manifestFile, m);
if (failed) process.exit(1);
