#!/usr/bin/env node
// Which art lines can this machine use right now?
//   code  always
//   open  asset hosts reachable for downloads, or open packs already in the repo
//   gen   the host has a built-in image tool (--host-image-tool) or a key for a bundled adapter
// Usage: node asset-lines.mjs [--json] [--host-image-tool] [--root .] [--offline | --assume-online] [--timeout 3000]
// Key variables are checked for presence only; their values are never read into output.
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readManifest } from './lib/manifest.mjs';
import { adapters } from './gen/providers.mjs';

const { values: o } = parseArgs({
  options: {
    help: { type: 'boolean', short: 'h' },
    json: { type: 'boolean', default: false },
    'host-image-tool': { type: 'boolean', default: false },
    root: { type: 'string', default: '.' },
    offline: { type: 'boolean', default: false },
    'assume-online': { type: 'boolean', default: false },
    timeout: { type: 'string', default: '3000' },
  },
});
if (o.help) { const { readFileSync: rf } = await import('node:fs'); console.log(rf(new URL(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }

export const HOSTS = ['https://kenney.nl/', 'https://opengameart.org/'];
// Known image-generation key variables. Only some have a bundled adapter in gen/.
export const KEY_VARS = ['OPENAI_API_KEY', 'GEMINI_API_KEY', 'GOOGLE_API_KEY', 'REPLICATE_API_TOKEN', 'STABILITY_API_KEY', 'FAL_KEY'];

async function reachable(url, ms) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(ms) });
    return res.status < 500;
  } catch {
    return false;
  }
}

const root = resolve(o.root);
let network;
if (o.offline) network = Object.fromEntries(HOSTS.map((h) => [new URL(h).host, false]));
else if (o['assume-online']) network = Object.fromEntries(HOSTS.map((h) => [new URL(h).host, true]));
else {
  const ms = Number(o.timeout) || 3000;
  const res = await Promise.all(HOSTS.map((h) => reachable(h, ms)));
  network = Object.fromEntries(HOSTS.map((h, i) => [new URL(h).host, res[i]]));
}
const online = Object.values(network).some(Boolean);

let localOpen = false;
try {
  localOpen = readManifest(join(root, 'assets', 'manifest.json')).assets.some((e) => e.line === 'open');
} catch { /* unreadable manifest: treat as none */ }
const src = join(root, 'assets-src');
if (existsSync(src) && readdirSync(src).length) localOpen = true;

const present = KEY_VARS.filter((k) => (process.env[k] ?? '').trim() !== '');
const usable = adapters.filter((a) => a.envKeys.some((k) => present.includes(k))).map((a) => a.name);
const covered = new Set(adapters.flatMap((a) => a.envKeys));
const keysWithoutAdapter = present.filter((k) => !covered.has(k));
const hostTool = o['host-image-tool'];

const result = {
  lines: [],
  code: { available: true },
  open: { available: online || localOpen, network, localPacks: localOpen },
  gen: { available: hostTool || usable.length > 0, hostTool, keys: present, adapters: usable, keysWithoutAdapter },
  default: null,
  reason: '',
};
result.lines = ['code', 'open', 'gen'].filter((l) => result[l].available);
// Characters, props and tiles drawn in code tend to look crude: prefer a real source when one exists.
if (result.open.available) {
  result.default = 'open';
  result.reason = 'open packs give consistent characters, props and tiles; code still draws world composition, UI and effects';
} else if (result.gen.available) {
  result.default = 'gen';
  result.reason = 'no download access, but images can be generated from one anchor';
} else {
  result.default = 'code';
  result.reason = 'only code is available; pick a geometric or procedural style that code can draw well';
}

if (o.json) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`available lines: ${result.lines.join(', ')}  (default: ${result.default})`);
  console.log(`  code  yes`);
  console.log(`  open  ${result.open.available ? 'yes' : 'no'}  network ${Object.entries(network).map(([h, ok]) => `${h}=${ok ? 'ok' : 'no'}`).join(' ')}${localOpen ? ', open packs already in repo' : ''}`);
  console.log(`  gen   ${result.gen.available ? 'yes' : 'no'}  host tool ${hostTool ? 'yes' : 'no'}; adapters with key: ${usable.join(', ') || 'none'}`);
  if (keysWithoutAdapter.length) console.log(`        keys set without a bundled adapter: ${keysWithoutAdapter.join(', ')} (see references/gen-line.md)`);
  console.log(`  why default: ${result.reason}`);
}
