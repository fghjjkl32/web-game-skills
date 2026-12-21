#!/usr/bin/env node
// Check the checks: for every case with golden/ (must pass) and bad/ (must fail) overlays,
// build the workspace from fixture/ + overlay and run check.mjs. No agent, no network.
//
//   node evals/selftest.mjs [case-path...]
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { listCases, caseName, prepare, overlay, setup, check, teardown, cleanup } from './lib/case.mjs';

const only = process.argv.slice(2).map((p) => resolve(p));
const cases = only.length ? only : listCases();
let failed = 0, ran = 0;
const verbose = process.env.VERBOSE === '1';

for (const c of cases) {
  for (const [kind, want] of [['golden', true], ['bad', false]]) {
    const dir = join(c, kind);
    if (!existsSync(dir)) continue;
    ran++;
    const { root, workspace, evalDir } = prepare(c, 'selftest');
    let line;
    try {
      const s = setup(c, workspace, evalDir);
      if (!s.ok) { line = `FAIL  ${caseName(c)} [${kind}] setup failed\n${s.out}`; failed++; continue; }
      overlay(dir, workspace, evalDir);
      const r = check(c, workspace, evalDir);
      const good = r.pass === want;
      if (!good) failed++;
      line = `${good ? 'ok  ' : 'FAIL'}  ${caseName(c)} [${kind}] check ${r.pass ? 'passed' : 'failed'} (expected ${want ? 'pass' : 'fail'})`;
      if (!good || verbose) line += '\n' + r.out.replace(/^/gm, '      ');
    } finally {
      teardown(evalDir);
      cleanup(root);
      if (line) console.log(line);
    }
  }
}
console.log(`${failed ? 'FAIL' : 'ok'}  evals selftest: ${ran} overlays, ${failed} unexpected`);
process.exit(failed ? 1 : 0);
