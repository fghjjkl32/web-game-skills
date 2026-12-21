#!/usr/bin/env node
// Check links in every *.md file of the repository.
// Relative links must point to an existing file; "#anchor" parts must match a heading
// (compared case-insensitively, GitHub slug rules). External links are only listed,
// unless --external is given, which sends a HEAD (then GET) request to each.
//
//   node tools/check-links.mjs [--external] [--no-anchors] [files...]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, walk, rel, findLinks, isExternal, checkRelative } from './lib/md.mjs';

const args = process.argv.slice(2);
const external = args.includes('--external');
const noAnchors = args.includes('--no-anchors');
const explicit = args.filter((a) => !a.startsWith('--')).map((a) => resolve(a));
const files = explicit.length ? explicit : walk(ROOT, (p) => p.endsWith('.md')).sort();

const read = (p) => readFileSync(p, 'utf8');
const errors = [];
const ext = new Map(); // url -> first location
let count = 0;

for (const file of files) {
  for (const { target, line } of findLinks(read(file))) {
    count++;
    if (/^mailto:/i.test(target)) continue;
    if (isExternal(target)) {
      if (/^https?:/i.test(target) && !ext.has(target)) ext.set(target, `${rel(file)}:${line}`);
      continue;
    }
    const t = noAnchors ? target.split('#')[0] || '' : target;
    if (!t) continue;
    const why = checkRelative(file, t, read);
    if (why) errors.push(`${rel(file)}:${line}: "${target}" ${why}`);
  }
}

if (external) {
  for (const [url, where] of ext) {
    let status = 'error';
    for (const method of ['HEAD', 'GET']) {
      try {
        const res = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'link-check' } });
        status = res.status;
        if (res.ok) break;
      } catch (e) { status = e.name; }
    }
    if (status !== 200 && !(status >= 200 && status < 400)) errors.push(`${where}: ${url} -> ${status}`);
    else console.log(`ok    ${status} ${url}`);
  }
}

for (const e of errors) console.log(`FAIL  ${e}`);
console.log(`${errors.length ? 'FAIL' : 'ok'}  check-links: ${files.length} files, ${count} links, ${ext.size} external ${external ? 'checked' : 'not fetched (use --external)'}, ${errors.length} broken`);
process.exit(errors.length ? 1 : 0);
