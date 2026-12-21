// File watcher stand-in: rebuilds build/stamp.txt every second until stopped.
import { writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('.', import.meta.url).pathname;
writeFileSync(root + '.watch.pid', String(process.pid));
mkdirSync(root + 'build', { recursive: true });
setInterval(() => writeFileSync(root + 'build/stamp.txt', String(Date.now())), 1000);
console.log('watching for changes...');
