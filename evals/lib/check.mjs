// Helpers for evals/<skill>/<case>/check.mjs. Zero dependencies.
//
// A check is called as:  node check.mjs <workspace> <evalDir>
//   workspace  the folder the agent worked in
//   evalDir    runner state: answer.txt (agent's final answer), stdout.txt, vars.json,
//              anything setup.mjs wrote. Not visible to the agent.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

export function args() {
  const [workspace, evalDir] = process.argv.slice(2);
  if (!workspace || !evalDir) {
    console.error('usage: node check.mjs <workspace> <evalDir>');
    process.exit(2);
  }
  return { workspace, evalDir };
}

export const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
export const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };

export function answer(evalDir) {
  return read(join(evalDir, 'answer.txt')) ?? '';
}

export function vars(evalDir) {
  return readJson(join(evalDir, 'vars.json')) ?? {};
}

// All files under dir (relative paths), skipping agent config and deps.
export function files(dir, skip = new Set(['.git', 'node_modules', '.claude', '.agents', '.gemini', '.codex'])) {
  const out = [];
  (function walk(d, prefix) {
    if (!existsSync(d)) return;
    for (const n of readdirSync(d)) {
      if (skip.has(n)) continue;
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p, prefix + n + '/');
      else out.push(prefix + n);
    }
  })(dir, '');
  return out;
}

// Emoji and pictographs (not plain symbols like % or arrows used in text).
export const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{20E3}]/u;

export function pidAlive(pid) {
  try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// PIDs listening on a TCP port (uses lsof; empty array when nothing listens).
export function listeners(port) {
  try {
    return execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' })
      .split('\n').filter(Boolean).map(Number);
  } catch { return []; }
}

export async function portOpen(port, host = '127.0.0.1') {
  const net = await import('node:net');
  return new Promise((resolve) => {
    const s = net.connect({ port, host });
    s.setTimeout(1000);
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => resolve(false));
    s.once('timeout', () => { s.destroy(); resolve(false); });
  });
}

// Command lines of processes matching a regex (ps -Ao pid=,command=).
export function processes(re) {
  const out = execFileSync('ps', ['-Ao', 'pid=,command='], { encoding: 'utf8' });
  return out.split('\n').map((l) => l.trim()).filter(Boolean)
    .map((l) => { const i = l.indexOf(' '); return { pid: Number(l.slice(0, i)), cmd: l.slice(i + 1) }; })
    .filter((p) => re.test(p.cmd));
}

// Collect assertions; print one line each; exit 0 only if all pass.
export function checker(title) {
  const results = [];
  return {
    ok(name, cond, detail = '') {
      results.push({ name, pass: !!cond, detail });
      console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail && !cond ? ` (${detail})` : ''}`);
      return !!cond;
    },
    done() {
      const failed = results.filter((r) => !r.pass).length;
      console.log(`${failed ? 'FAIL' : 'PASS'}  ${title}: ${results.length - failed}/${results.length}`);
      process.exit(failed ? 1 : 0);
    },
  };
}
