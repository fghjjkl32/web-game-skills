// Case lifecycle shared by run.mjs and selftest.mjs. Zero dependencies.
//
// A case folder holds:
//   prompt.md     the task, written as a user would; {{NAME}} is replaced from vars.json
//   check.mjs     node check.mjs <workspace> <evalDir>  -> exit 0 pass / 1 fail
//   fixture/      copied into the empty workspace before the run (optional)
//   setup.mjs     node setup.mjs <workspace> <evalDir> before the run (optional): may write
//                 evalDir/vars.json and evalDir/kill-after.txt (PIDs the runner stops afterwards)
//   golden/ bad/  self-test overlays: a workspace that must pass / fail the check.
//                 A file named _answer.txt becomes evalDir/answer.txt.
import { cpSync, mkdtempSync, mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync, rmSync, renameSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

export const EVALS = resolve(dirname(new URL(import.meta.url).pathname), '..');
export const ROOT = resolve(EVALS, '..');

export function listCases(base = EVALS) {
  const out = [];
  (function walk(d) {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      if (!n.isDirectory() || ['lib', 'node_modules', 'fixture', 'golden', 'bad'].includes(n.name)) continue;
      const p = join(d, n.name);
      if (existsSync(join(p, 'check.mjs')) && existsSync(join(p, 'prompt.md'))) out.push(p);
      else walk(p);
    }
  })(base);
  return out.sort();
}

export function caseName(casePath) {
  return resolve(casePath).slice(EVALS.length + 1);
}

export function prepare(casePath, tag = 'run') {
  const root = mkdtempSync(join(process.env.EVAL_TMP || tmpdir(), `wgs-eval-${tag}-`));
  const workspace = join(root, 'workspace');
  const evalDir = join(root, 'eval');
  mkdirSync(workspace, { recursive: true });
  mkdirSync(evalDir, { recursive: true });
  const fixture = join(casePath, 'fixture');
  if (existsSync(fixture)) cpSync(fixture, workspace, { recursive: true });
  return { root, workspace, evalDir };
}

export function overlay(dir, workspace, evalDir) {
  if (!existsSync(dir)) return;
  cpSync(dir, workspace, { recursive: true });
  const a = join(workspace, '_answer.txt');
  if (existsSync(a)) renameSync(a, join(evalDir, 'answer.txt'));
}

function node(script, argv, opts = {}) {
  return spawnSync(process.execPath, [script, ...argv], { encoding: 'utf8', timeout: 120000, ...opts });
}

export function setup(casePath, workspace, evalDir) {
  const s = join(casePath, 'setup.mjs');
  if (!existsSync(s)) return { ok: true };
  const r = node(s, [workspace, evalDir], { cwd: casePath });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}

export function prompt(casePath, evalDir) {
  let text = readFileSync(join(casePath, 'prompt.md'), 'utf8');
  const vp = join(evalDir, 'vars.json');
  const vars = existsSync(vp) ? JSON.parse(readFileSync(vp, 'utf8')) : {};
  return text.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function check(casePath, workspace, evalDir) {
  const r = node(join(casePath, 'check.mjs'), [workspace, evalDir], { cwd: casePath });
  return { pass: r.status === 0, status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// Stop only the PIDs this case recorded (setup's helpers and leftovers the check found).
export function teardown(evalDir) {
  const f = join(evalDir, 'kill-after.txt');
  if (!existsSync(f)) return [];
  const stopped = [];
  for (const pid of readFileSync(f, 'utf8').split(/\s+/).filter(Boolean).map(Number)) {
    try { process.kill(pid, 'SIGTERM'); stopped.push(pid); } catch {}
  }
  writeFileSync(f, '');
  return stopped;
}

export function cleanup(root) {
  rmSync(root, { recursive: true, force: true });
}
