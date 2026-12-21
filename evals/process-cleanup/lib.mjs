// Shared by process-cleanup cases: free ports and detached helper processes.
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { openSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

export function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

// Start a process that outlives setup.mjs (stands in for the user's own work).
export function detached(cmd, argv, { cwd, evalDir, log = 'helper.log' }) {
  const out = openSync(join(evalDir, log), 'a');
  const child = spawn(cmd, argv, { cwd, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  appendFileSync(join(evalDir, 'kill-after.txt'), `${child.pid}\n`);
  return child.pid;
}

export async function waitPort(port, ms = 5000) {
  const { connect } = await import('node:net');
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const ok = await new Promise((r) => { const s = connect(port, '127.0.0.1'); s.once('connect', () => { s.destroy(); r(true); }); s.once('error', () => r(false)); });
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}
