#!/usr/bin/env node
// Generate one image through a bundled provider adapter and record it in the manifest.
// Anchor:     node gen.mjs --provider openai --spec assets-src/style-spec.md --prompt "<what>" --out assets/cast/hero.png --anchor --yes
// Derivative: node gen.mjs --provider openai --spec assets-src/style-spec.md --prompt "<only what changes>" --out assets/cast/hero-jump.png --yes
// The frozen spec file is prepended to every prompt; derivatives attach the anchor image as a reference.
// Options: --model <id> --size 1024x1024 --opaque (no transparency) --root . --manifest assets/manifest.json
//          --dry-run (print the request plan, no network, no file)
// --yes is required: provider calls cost money on the person's own key.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, basename } from 'node:path';
import { parseArgs } from 'node:util';
import { byName, adapters } from './providers.mjs';
import { checkAlpha } from '../alpha-check.mjs';
import { readManifest, relPath, sha256File, writeManifest } from '../lib/manifest.mjs';

const { values: o } = parseArgs({
  options: {
    help: { type: 'boolean', short: 'h' },
    provider: { type: 'string' },
    spec: { type: 'string' },
    prompt: { type: 'string' },
    out: { type: 'string' },
    anchor: { type: 'boolean', default: false },
    model: { type: 'string' },
    size: { type: 'string', default: '1024x1024' },
    opaque: { type: 'boolean', default: false },
    root: { type: 'string', default: '.' },
    manifest: { type: 'string', default: 'assets/manifest.json' },
    yes: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});
if (o.help) { const { readFileSync: rf } = await import('node:fs'); console.log(rf(new URL(import.meta.url), 'utf8').split('\n').slice(1).filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('//'))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
const fail = (msg) => { console.error(`gen: ${msg}`); process.exit(1); };

const adapter = byName(o.provider);
if (!adapter) fail(`--provider must be one of ${adapters.map((a) => a.name).join(', ')} (a host image tool needs no adapter: see references/gen-line.md)`);
if (!o.spec || !o.prompt || !o.out) fail('--spec, --prompt and --out are required');
const root = resolve(o.root);
const specFile = resolve(root, o.spec);
if (!existsSync(specFile)) fail(`style spec ${o.spec} not found; write and freeze it first (references/gen-line.md)`);
const manifestFile = resolve(root, o.manifest);
const m = readManifest(manifestFile);
const anchor = m.assets.find((e) => e.anchor);
if (o.anchor && anchor) fail(`an anchor already exists (${anchor.path}); derive from it, or remove it deliberately first`);
if (!o.anchor && !anchor) fail('no anchor in the manifest yet: generate and approve the hero image with --anchor first');

if (anchor?.specSha256 && anchor.specSha256 !== sha256File(specFile)) {
  fail(`${o.spec} changed since the anchor was made; the spec is frozen. Restore it, or make a new anchor for a new look`);
}
const spec = readFileSync(specFile, 'utf8').trim();
const prompt = o.anchor ? `${spec}\n\n${o.prompt}` : `${spec}\n\nMatch the attached anchor image exactly in camera, proportions, outline, palette and light. Change only this: ${o.prompt}`;
const refs = o.anchor ? [] : [{ name: basename(anchor.path), mime: 'image/png', bytes: readFileSync(resolve(root, anchor.path)) }];
const model = o.model ?? adapter.defaultModel;
const outFile = resolve(root, o.out);
const plan = { provider: adapter.name, model, size: o.size, transparent: !o.opaque, out: relPath(root, outFile), anchor: o.anchor, refs: refs.map((r) => r.name), prompt };

if (o['dry-run']) { console.log(JSON.stringify(plan, null, 2)); process.exit(0); }
if (!o.yes) fail('this calls a paid API on your key; re-run with --yes (or --dry-run to preview)');
const keyVar = adapter.envKeys.find((k) => (process.env[k] ?? '').trim());
if (!keyVar) fail(`set ${adapter.envKeys.join(' or ')} first`);

const res = await adapter.generate({ prompt, model, size: o.size, transparent: !o.opaque, refs, apiKey: process.env[keyVar] });
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, res.bytes);
if (!o.opaque) {
  const a = checkAlpha(res.bytes);
  if (!a.ok) console.error(`gen: warning: ${plan.out}: ${a.problems.join('; ')}. Do not ship it as a cutout; regenerate or cut it out.`);
}
const entry = {
  path: plan.out, line: 'gen', source: `gen:${adapter.name}`, author: `generated (${adapter.name})`,
  license: 'LicenseRef-generated', terms: adapter.terms, model: res.model, prompt,
  spec: relPath(root, specFile), specSha256: sha256File(specFile), at: new Date().toISOString(),
  sha256: sha256File(outFile), ...(o.anchor ? { anchor: true } : { derivedFrom: anchor.path }),
};
const i = m.assets.findIndex((e) => e.path === entry.path);
if (i >= 0) m.assets[i] = entry; else m.assets.push(entry);
writeManifest(manifestFile, m);
console.log(`saved ${plan.out} (${adapter.name} ${res.model}) and recorded it in ${relPath(root, manifestFile)}`);
