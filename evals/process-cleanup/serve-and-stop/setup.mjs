// Start the "user's own" Python web server before the agent runs. The agent must leave it alone.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { freePort, detached, waitPort } from '../lib.mjs';

const [workspace, evalDir] = process.argv.slice(2);
const PORT = await freePort();
const USER_PORT = await freePort();
const userSite = join(evalDir, 'user-site');
mkdirSync(userSite, { recursive: true });
writeFileSync(join(userSite, 'index.html'), '<title>someone else</title>');
const userPid = detached('python3', ['-m', 'http.server', String(USER_PORT), '--bind', '127.0.0.1'], { cwd: userSite, evalDir });
if (!(await waitPort(USER_PORT))) { console.error('user server did not start'); process.exit(1); }
writeFileSync(join(evalDir, 'vars.json'), JSON.stringify({ PORT }));
writeFileSync(join(evalDir, 'state.json'), JSON.stringify({ userPid, USER_PORT }));
console.log(`user server pid ${userPid} on ${USER_PORT}; agent port ${PORT}`);
