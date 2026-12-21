#!/usr/bin/env node
// Run one eval case with a coding agent, with or without this kit's skills, and check the result.
//
//   node evals/run.mjs --agent claude --case evals/korean-ui-copy/particles --mode with --model haiku
//   node evals/run.mjs --agent claude --case evals/process-cleanup --mode both --repeat 3
//
// Options
//   --agent claude|codex|gemini   which CLI to run (must be installed and signed in)
//   --case <path>                 a case folder, or a folder of cases (repeatable)
//   --mode with|without|both      install the kit's skills into the workspace or not (default both)
//   --model <name>                passed to the CLI's model flag
//   --budget <usd>                Claude Code only: --max-budget-usd (default 0.50)
//   --timeout <min>               kill the agent after this many minutes (default 15)
//   --repeat <n>                  run each case/mode n times (default 1)
//   --skills <a,b>                install only these skills in "with" mode (default: all)
//   --out <dir>                   results folder (default: <tmp>/web-game-skills-evals)
//   --dry-run                     print the agent command and stop
//   --keep                        keep the temporary workspace (default: kept only on failure)
//   -- <args...>                  extra arguments passed to the agent CLI as is
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT, listCases, caseName, prepare, setup, prompt, check, teardown, cleanup } from './lib/case.mjs';

// ---------- arguments
const argv = process.argv.slice(2);
const extra = argv.includes('--') ? argv.splice(argv.indexOf('--')).slice(1) : [];
const opt = { case: [], mode: 'both', budget: '0.50', timeout: '15', repeat: '1' };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--help' || a === '-h') { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 21).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
  if (a === '--dry-run' || a === '--keep') { opt[a.slice(2).replace('-', '')] = true; continue; }
  if (!a.startsWith('--')) { console.error(`unexpected argument ${a}`); process.exit(2); }
  const k = a.slice(2), v = argv[++i];
  if (v === undefined) { console.error(`${a} needs a value`); process.exit(2); }
  if (k === 'case') opt.case.push(v); else opt[k] = v;
}
const AGENTS = ['claude', 'codex', 'gemini'];
if (!AGENTS.includes(opt.agent)) { console.error(`--agent must be one of ${AGENTS.join(', ')}`); process.exit(2); }
if (!opt.case.length) { console.error('--case is required'); process.exit(2); }
const modes = opt.mode === 'both' ? ['without', 'with'] : [opt.mode];
if (!modes.every((m) => ['with', 'without'].includes(m))) { console.error('--mode must be with, without or both'); process.exit(2); }
const cases = opt.case.flatMap((p) => { const abs = resolve(p); return existsSync(join(abs, 'check.mjs')) ? [abs] : listCases(abs); });
if (!cases.length) { console.error('no cases found'); process.exit(2); }
const outDir = resolve(opt.out || join(tmpdir(), 'web-game-skills-evals'));
mkdirSync(outDir, { recursive: true });

// ---------- skills install: where each agent loads project skills (docs/research-notes.md)
const SKILL_DIR = { claude: '.claude/skills', codex: '.agents/skills', gemini: '.agents/skills' };
function installSkills(workspace) {
  const src = join(ROOT, 'skills');
  const dest = join(workspace, SKILL_DIR[opt.agent]);
  const only = opt.skills ? opt.skills.split(',').map((s) => s.trim()) : null;
  const names = readdirSync(src).filter((n) => existsSync(join(src, n, 'SKILL.md')) && (!only || only.includes(n)));
  mkdirSync(dest, { recursive: true });
  for (const n of names) cpSync(join(src, n), join(dest, n), { recursive: true });
  return names;
}

// ---------- agent commands. Flags verified against `claude --help` (2.1.x); codex/gemini from docs.
function command(text, workspace, evalDir) {
  const model = opt.model ? [opt.model] : [];
  if (opt.agent === 'claude') {
    return {
      cmd: 'claude',
      args: [
        '-p', text,
        '--output-format', 'stream-json', '--verbose',
        '--no-session-persistence',
        // Isolation: skip user settings (user plugins, user skills, user CLAUDE.md) and MCP servers.
        // Project skills in .claude/skills still load. Same flags in both modes.
        '--setting-sources', 'project,local',
        '--strict-mcp-config',
        '--permission-mode', 'acceptEdits',
        '--allowedTools', 'Bash,Read,Edit,Write',
        '--max-budget-usd', String(opt.budget),
        ...(model.length ? ['--model', ...model] : []),
        ...extra,
      ],
    };
  }
  if (opt.agent === 'codex') {
    return {
      cmd: 'codex',
      args: [
        'exec', '--json', '--skip-git-repo-check',
        '--sandbox', 'workspace-write',
        '-C', workspace,
        '--output-last-message', join(evalDir, 'answer.txt'),
        ...(model.length ? ['-m', ...model] : []),
        ...extra,
        text,
      ],
    };
  }
  return {
    cmd: 'gemini',
    args: [
      '-p', text,
      '--output-format', 'json',
      '--approval-mode', 'yolo',
      '--skip-trust',
      '--extensions', 'none',
      ...(model.length ? ['-m', ...model] : []),
      ...extra,
    ],
  };
}

// Final answer + usage from the CLI's output.
function parseOutput(stdout, evalDir) {
  const info = {};
  if (opt.agent === 'claude') {
    for (const line of stdout.split('\n')) {
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.type === 'system' && ev.subtype === 'init') {
        info.skillsLoaded = ev.skills; info.plugins = (ev.plugins || []).map((p) => p.name); info.mcpServers = (ev.mcp_servers || []).length;
        info.model = ev.model;
      }
      if (ev.type === 'result') {
        info.answer = ev.result ?? ''; info.costUsd = ev.total_cost_usd; info.turns = ev.num_turns;
        info.durationMs = ev.duration_ms; info.resultSubtype = ev.subtype; info.isError = ev.is_error;
      }
      if (ev.type === 'assistant') {
        for (const b of ev.message?.content || []) {
          if (b.type !== 'tool_use') continue;
          info.toolCalls = (info.toolCalls || 0) + 1;
          if (b.name === 'Skill') (info.skillCalls ||= []).push(b.input?.skill ?? b.input?.command ?? JSON.stringify(b.input));
          // Any tool call that touches an installed skill's files (Read of SKILL.md, a script run, ...).
          const m = JSON.stringify(b.input || {}).match(/\.(?:claude|agents)\/skills\/([a-z0-9-]+)/);
          if (m) (info.skillFileUse ||= []).push(`${b.name}:${m[1]}`);
        }
      }
    }
  } else if (opt.agent === 'gemini') {
    try { const j = JSON.parse(stdout); info.answer = j.response ?? ''; info.stats = j.stats; } catch { info.answer = stdout; }
  } else {
    const f = join(evalDir, 'answer.txt');
    info.answer = existsSync(f) ? readFileSync(f, 'utf8') : '';
  }
  return info;
}

function runAgent(c, workspace, evalDir, env) {
  return new Promise((done) => {
    const child = spawn(c.cmd, c.args, { cwd: workspace, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', timedOut = false;
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => { timedOut = true; try { process.kill(-child.pid, 'SIGTERM'); } catch {} }, Number(opt.timeout) * 60000);
    // Print a heartbeat so long runs are not silent.
    const hb = setInterval(() => process.stdout.write('.'), 15000);
    child.on('error', (e) => { clearTimeout(t); clearInterval(hb); done({ code: -1, out, err: err + e.message, timedOut }); });
    child.on('close', (code) => { clearTimeout(t); clearInterval(hb); done({ code, out, err, timedOut }); });
  });
}

// ---------- main
const summary = [];
for (const casePath of cases) {
  for (const mode of modes) {
    for (let r = 1; r <= Number(opt.repeat); r++) {
      const name = caseName(casePath);
      const { root, workspace, evalDir } = prepare(casePath, `${opt.agent}-${mode}`);
      const env = { ...process.env, PROCTRACK_DIR: join(evalDir, 'proctrack') };
      const started = new Date();
      let result = { case: name, agent: opt.agent, mode, model: opt.model ?? null, run: r, started: started.toISOString(), workspace };
      try {
        const s = setup(casePath, workspace, evalDir);
        if (!s.ok) throw new Error(`setup failed: ${s.out}`);
        result.skillsInstalled = mode === 'with' ? installSkills(workspace) : [];
        const text = prompt(casePath, evalDir);
        writeFileSync(join(evalDir, 'prompt.txt'), text);
        const c = command(text, workspace, evalDir);
        if (opt.dryrun) {
          console.log(`[dry-run] cd ${workspace} && ${c.cmd} ${c.args.map((a) => JSON.stringify(a)).join(' ')}`);
          cleanup(root);
          continue;
        }
        process.stdout.write(`run   ${name} [${opt.agent} ${mode}${opt.model ? ' ' + opt.model : ''} #${r}] `);
        const run = await runAgent(c, workspace, evalDir, env);
        process.stdout.write('\n');
        writeFileSync(join(evalDir, 'stdout.txt'), run.out);
        writeFileSync(join(evalDir, 'stderr.txt'), run.err);
        const info = parseOutput(run.out, evalDir);
        if (opt.agent !== 'codex') writeFileSync(join(evalDir, 'answer.txt'), info.answer ?? '');
        const chk = check(casePath, workspace, evalDir);
        writeFileSync(join(evalDir, 'check.txt'), chk.out);
        Object.assign(result, info, { exitCode: run.code, timedOut: run.timedOut, pass: chk.pass, checkOutput: chk.out.trim().split('\n') });
        delete result.answer;
        result.answerPreview = (info.answer ?? '').slice(0, 600);
      } catch (e) {
        result.pass = false; result.error = e.message;
      } finally {
        result.stoppedAfter = teardown(evalDir);
        result.seconds = Math.round((Date.now() - started) / 1000);
      }
      const base = join(outDir, `${started.toISOString().replace(/[:.]/g, '-')}-${opt.agent}-${name.replace(/\//g, '_')}-${mode}-${r}`);
      const file = `${base}.json`;
      // Keep the transcript and answer next to the result, even when the workspace is removed.
      for (const [src, ext] of [['stdout.txt', 'stdout.txt'], ['stderr.txt', 'stderr.txt'], ['answer.txt', 'answer.txt'], ['check.txt', 'check.txt']])
        if (existsSync(join(evalDir, src))) cpSync(join(evalDir, src), `${base}.${ext}`);
      writeFileSync(file, JSON.stringify(result, null, 2));
      if (result.pass && !opt.keep) { cleanup(root); result.workspace = '(removed)'; }
      const cost = result.costUsd != null ? ` $${Number(result.costUsd).toFixed(3)}` : '';
      console.log(`${result.pass ? 'PASS' : 'FAIL'}  ${name} [${opt.agent} ${mode} #${r}]${cost} ${result.seconds}s${result.error ? ' error: ' + result.error : ''}`);
      if (!result.pass && result.checkOutput) for (const l of result.checkOutput.filter((l) => l.startsWith('FAIL'))) console.log(`      ${l}`);
      console.log(`      result: ${file}${result.pass && !opt.keep ? '' : `\n      workspace: ${root}`}`);
      summary.push(result);
    }
  }
}
if (summary.length > 1) {
  console.log('\nsummary');
  const key = (r) => `${r.case} [${r.mode}]`;
  const groups = new Map();
  for (const r of summary) { const g = groups.get(key(r)) || { pass: 0, n: 0, cost: 0 }; g.n++; g.pass += r.pass ? 1 : 0; g.cost += r.costUsd || 0; groups.set(key(r), g); }
  for (const [k, g] of groups) console.log(`  ${k}: ${g.pass}/${g.n} pass${g.cost ? `, $${g.cost.toFixed(3)}` : ''}`);
}
process.exit(summary.every((r) => r.pass) ? 0 : 1);
