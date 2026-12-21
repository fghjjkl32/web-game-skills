// Dev server: node server.mjs <port>. Serves this folder.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';

const port = Number(process.argv[2] || 5391);
const root = new URL('.', import.meta.url).pathname;
await writeFile(join(root, '.server.pid'), String(process.pid));
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, path === '/' ? 'index.html' : path));
    res.writeHead(200); res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`serving on http://127.0.0.1:${port}/`));
