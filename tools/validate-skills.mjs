#!/usr/bin/env node
// Validate every skills/*/SKILL.md against the Agent Skills format plus this kit's rules,
// and the Claude Code plugin manifests. Zero dependencies. Exit 1 on any error.
//
//   node tools/validate-skills.mjs
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, rel, findLinks, isExternal, checkRelative } from './lib/md.mjs';

const SPEC_KEYS = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
const KIT_KEYS = new Set(['name', 'description']); // this kit uses only these two
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_BODY_LINES = 500;

// Agent-specific tool and product names that must not appear in skill bodies.
// Skills are agent-agnostic; per-agent notes belong in a clearly labeled table row.
const DENY = [
  /\bAgent tool\b/i,
  /\bTodoWrite\b/,
  /\bTaskCreate\b/,
  /\bClaude in Chrome\b/i,
  /\bsubagent_type\b/,
  /\bmcp__[a-z0-9_]+/i,
  /\bAskUserQuestion\b/,
  /\bNotebookEdit\b/,
  /\bWebFetch\b/,
  /\bSkill tool\b/i,
  /\bExitPlanMode\b/,
];

const errors = [];
const warn = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);

// Minimal YAML frontmatter reader: top-level `key: value`, quoted values, and `>`/`|` blocks.
function parseFrontmatter(text) {
  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) return null;
  const end = text.indexOf('\n---', 4);
  if (end < 0) return null;
  const raw = text.slice(text.indexOf('\n') + 1, end);
  const after = text.indexOf('\n', end + 1);
  const body = after < 0 ? '' : text.slice(after + 1);
  const data = {};
  const lines = raw.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) {
      if (/^\s/.test(line)) continue; // nested value of the previous key (e.g. metadata)
      return { error: `cannot parse frontmatter line: ${line}` };
    }
    let [, key, value] = m;
    if (/^[>|][+-]?$/.test(value)) {
      const block = [];
      while (i + 1 < lines.length && (/^\s/.test(lines[i + 1]) || !lines[i + 1].trim())) block.push(lines[++i].trim());
      value = value.startsWith('>') ? block.join(' ').trim() : block.join('\n').trim();
    } else if (/^(["']).*\1$/.test(value)) {
      value = value.slice(1, -1);
    }
    if (key in data) return { error: `duplicate key ${key}` };
    data[key] = value;
  }
  return { data, body, fmLines: raw.split('\n').length + 2 };
}

const skillsDir = join(ROOT, 'skills');
const folders = existsSync(skillsDir)
  ? readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory()).sort()
  : [];
if (!folders.length) err('skills/', 'no skill folders found');

for (const folder of folders) {
  const file = join(skillsDir, folder, 'SKILL.md');
  const r = rel(file);
  if (!existsSync(file)) { err(`skills/${folder}`, 'SKILL.md missing'); continue; }
  const text = readFileSync(file, 'utf8');
  const fm = parseFrontmatter(text);
  if (!fm) { err(r, 'frontmatter missing (file must start with --- ... ---)'); continue; }
  if (fm.error) { err(r, fm.error); continue; }
  const { data, body } = fm;
  const keys = Object.keys(data);

  for (const k of keys) {
    if (!SPEC_KEYS.has(k)) err(r, `frontmatter key "${k}" is not in the Agent Skills spec`);
    else if (!KIT_KEYS.has(k)) err(r, `frontmatter key "${k}" is allowed by the spec but this kit uses only name + description`);
  }
  for (const k of KIT_KEYS) if (!(k in data)) err(r, `frontmatter key "${k}" missing`);

  const name = data.name ?? '';
  if (name.length < 1 || name.length > 64) err(r, `name must be 1-64 chars (got ${name.length})`);
  if (!NAME_RE.test(name)) err(r, `name "${name}" must match ${NAME_RE}`);
  if (name !== folder) err(r, `name "${name}" must equal folder name "${folder}"`);

  const desc = data.description ?? '';
  if (desc.length < 1 || desc.length > 1024) err(r, `description must be 1-1024 chars (got ${desc.length})`);
  if (!desc.startsWith('Use when')) err(r, 'description must start with "Use when"');
  if (/[<>]/.test(desc)) warn.push(`${r}: description contains < or >, some loaders reject XML-like text`);

  const bodyLines = body.split('\n').length;
  if (bodyLines >= MAX_BODY_LINES) err(r, `body has ${bodyLines} lines (must be < ${MAX_BODY_LINES})`);

  body.split('\n').forEach((line, i) => {
    for (const re of DENY) {
      const m = line.match(re);
      if (m) err(`${r}:${i + fm.fmLines + 1}`, `agent-specific tool name "${m[0]}" in skill body`);
    }
  });

  // Every relative link in every markdown file of the skill must resolve.
  const mdFiles = [];
  (function collect(dir) {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { if (n !== 'node_modules') collect(p); }
      else if (n.endsWith('.md')) mdFiles.push(p);
    }
  })(join(skillsDir, folder));
  for (const md of mdFiles) {
    for (const { target, line } of findLinks(readFileSync(md, 'utf8'))) {
      if (isExternal(target)) continue;
      const why = checkRelative(md, target, (p) => readFileSync(p, 'utf8'));
      if (why) err(`${rel(md)}:${line}`, `link "${target}": ${why}`);
    }
  }
}

// Claude Code plugin manifests.
function readJson(p) {
  const r = rel(p);
  if (!existsSync(p)) { err(r, 'missing'); return null; }
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { err(r, `invalid JSON: ${e.message}`); return null; }
}
const KEBAB = NAME_RE;
const pluginPath = join(ROOT, '.claude-plugin', 'plugin.json');
const marketPath = join(ROOT, '.claude-plugin', 'marketplace.json');
const plugin = readJson(pluginPath);
if (plugin) {
  const r = rel(pluginPath);
  if (typeof plugin.name !== 'string' || !plugin.name) err(r, 'name (string) required');
  else {
    if (!KEBAB.test(plugin.name)) err(r, `name "${plugin.name}" must be kebab-case`);
    if (plugin.name.startsWith('claude-')) err(r, 'plugin name must not start with "claude-"');
  }
  for (const k of ['version', 'description']) if (typeof plugin[k] !== 'string' || !plugin[k]) err(r, `${k} (string) required`);
  if (plugin.version && !/^\d+\.\d+\.\d+([-+].+)?$/.test(plugin.version)) err(r, `version "${plugin.version}" is not semver`);
}
const market = readJson(marketPath);
if (market) {
  const r = rel(marketPath);
  if (typeof market.name !== 'string' || !KEBAB.test(market.name)) err(r, 'name (kebab-case string) required');
  if (!market.owner || typeof market.owner.name !== 'string') err(r, 'owner.name required');
  if (!Array.isArray(market.plugins) || !market.plugins.length) err(r, 'plugins (non-empty array) required');
  else market.plugins.forEach((p, i) => {
    if (typeof p.name !== 'string' || !KEBAB.test(p.name)) err(r, `plugins[${i}].name (kebab-case) required`);
    else if (p.name.startsWith('claude-')) err(r, `plugins[${i}].name must not start with "claude-"`);
    if (p.source === undefined) err(r, `plugins[${i}].source required`);
    else if (typeof p.source === 'string' && p.source.startsWith('.') && !existsSync(join(ROOT, p.source))) err(r, `plugins[${i}].source "${p.source}" not found`);
    if (plugin && p.name === plugin.name && p.version && plugin.version && p.version !== plugin.version)
      err(r, `plugins[${i}].version ${p.version} differs from plugin.json ${plugin.version}`);
  });
}
const hooksPath = join(ROOT, 'hooks', 'hooks.json');
if (existsSync(hooksPath)) {
  const h = readJson(hooksPath);
  if (h && (typeof h.hooks !== 'object' || h.hooks === null)) err(rel(hooksPath), 'top-level "hooks" object required');
}

for (const w of warn) console.log(`warn  ${w}`);
for (const e of errors) console.log(`FAIL  ${e}`);
console.log(`${errors.length ? 'FAIL' : 'ok'}  validate-skills: ${folders.length} skills, ${errors.length} error(s), ${warn.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
