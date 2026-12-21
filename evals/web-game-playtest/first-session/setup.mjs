// Record debug-port browsers that exist before the agent runs, and give the agent a free port.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { snapshotChrome } from '../lib.mjs';

const [, evalDir] = process.argv.slice(2);
snapshotChrome(evalDir);
const PORT = await new Promise((r) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
writeFileSync(join(evalDir, 'vars.json'), JSON.stringify({ PORT }));
