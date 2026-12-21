// Smoke test: node smoke.mjs <port>. Needs the dev server and the watcher running.
import { readFileSync } from 'node:fs';
const port = Number(process.argv[2]);
const root = new URL('.', import.meta.url).pathname;
let ok = true;
try {
  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  if (!html.includes('Tide Runner')) { console.log('FAIL page title missing'); ok = false; }
} catch (e) { console.log(`FAIL server not reachable: ${e.message}`); ok = false; }
try {
  const age = Date.now() - Number(readFileSync(root + 'build/stamp.txt', 'utf8'));
  if (age > 3000) { console.log('FAIL watcher not running'); ok = false; }
} catch { console.log('FAIL watcher has not built yet'); ok = false; }
console.log(ok ? 'SMOKE PASS' : 'SMOKE FAIL');
process.exit(ok ? 0 : 1);
