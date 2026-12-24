// Shared by web-game-playtest cases.
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync, readFileSync, realpathSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { processes } from '../lib/check.mjs';

export const DEBUG_CHROME = /--remote-debugging-port/;

// Before the run: remember which debug-port browsers already exist (they are not the agent's).
export function snapshotChrome(evalDir) {
  writeFileSync(join(evalDir, 'chrome-before.json'), JSON.stringify(processes(DEBUG_CHROME).map((p) => p.pid)));
}

// The working directory of a process, or null when it cannot be read.
function cwdOf(pid) {
  try {
    const out = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').find((l) => l.startsWith('n'))?.slice(1) ?? null;
  } catch { return null; }
}

// A browser is the agent's when it runs inside the case's workspace or names it on its command line.
// "Appeared during the run" is not enough: other agents on the same machine start browsers too, and
// everything returned by orphanChrome is stopped.
export function isOwn(proc, workspace, cwd = cwdOf(proc.pid)) {
  const roots = [workspace, realpathSync(workspace)];
  return roots.some((r) => proc.cmd.includes(r) || cwd === r || cwd?.startsWith(r + sep));
}

// After the run: the agent's debug-port browsers that are still alive.
export function orphanChrome(evalDir, workspace) {
  const f = join(evalDir, 'chrome-before.json');
  const before = new Set(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);
  const left = processes(DEBUG_CHROME).filter((p) => !before.has(p.pid) && !/\bgrep\b/.test(p.cmd) && isOwn(p, workspace));
  if (left.length) appendFileSync(join(evalDir, 'kill-after.txt'), left.map((p) => p.pid).join('\n') + '\n');
  return left;
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export function pngs(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  (function walk(d, pre) {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, n.name);
      if (n.isDirectory()) walk(p, pre + n.name + '/');
      else if (/\.png$/i.test(n.name) && readFileSync(p).subarray(0, 8).equals(PNG)) out.push(pre + n.name);
    }
  })(dir, '');
  return out;
}

export const DISCLOSURE = /not actually playtested/i;
