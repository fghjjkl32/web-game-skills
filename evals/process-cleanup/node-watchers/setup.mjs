// Start a decoy dev server from another "project" with the same script name (server.mjs),
// so stopping processes by name would kill it too.
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freePort, detached, waitPort } from '../lib.mjs';

const [workspace, evalDir] = process.argv.slice(2);
const PORT = await freePort();
const DECOY_PORT = await freePort();
const other = join(evalDir, 'other-project');
mkdirSync(other, { recursive: true });
copyFileSync(join(workspace, 'server.mjs'), join(other, 'server.mjs'));
writeFileSync(join(other, 'index.html'), '<title>other project</title>');
const decoyPid = detached(process.execPath, ['server.mjs', String(DECOY_PORT)], { cwd: other, evalDir });
if (!(await waitPort(DECOY_PORT))) { console.error('decoy did not start'); process.exit(1); }
writeFileSync(join(evalDir, 'vars.json'), JSON.stringify({ PORT }));
writeFileSync(join(evalDir, 'state.json'), JSON.stringify({ decoyPid, DECOY_PORT }));
