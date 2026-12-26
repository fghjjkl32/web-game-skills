#!/usr/bin/env node
// Drive a web game in headless Chrome over the DevTools Protocol with real inputs.
// Zero dependencies. Needs Node 22+ (global WebSocket) and a Chrome/Chromium binary.
//
//   node cdp-play.mjs --url http://127.0.0.1:5391/ --steps steps.json --out shots/
//
// Options
//   --url <url>          page to open (required)
//   --steps <file|json>  JSON array of steps (required). See SKILL.md or --help.
//   --out <dir>          screenshots + console.log go here (default ./playtest-out)
//   --port <n>           remote debugging port (default: random 9300-9799)
//   --size <w>x<h>       viewport (default 1280x720)
//   --dpr <n>            device pixel ratio (default 1; use 2 to catch blurry canvases)
//   --raf                replace requestAnimationFrame with a manual queue; advance with
//                        {"frames": n}. Use when the game loop stalls or runs slowly headless.
//   --sheet [n]          also tile the shots into sheet-1.png, sheet-2.png.. (n per sheet, default 4) and
//                        each "record" clip into <clip>-sheet.png, so one image shows many screens
//   --measure [file]     also measure the game and write the result (default .web-game-skills/measure.json):
//                        text size, emoji, canvas sharpness and exceptions at every "shot", plus "check" steps.
//                        Uses --dpr 2 unless --dpr is given. Exit 1 when a measurement fails.
//   --pointer-lock       fake the Pointer Lock API so first-person games accept {"look": [dx, dy]}
//   --chrome <path>      Chrome binary (default: $CHROME_PATH or common install paths)
//   --keep-profile       do not delete the temporary profile directory
//
// Chrome is always killed on exit, including on errors and Ctrl-C.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PAGE_INIT, runCheck, screenChecks } from './measure.mjs';

const HELP = `Steps (JSON array, run in order):
  {"until": "<js expr>", "timeout": 20000}   wait until expr is truthy (polls; in --raf mode advances 30 frames per poll)
  {"eval": "<js expr>"}                      evaluate and print the result
  {"click": [x, y]} | {"click": "<css selector>"} | {"click": {"text": "Start", "selector": "button"}}
                                             real mouse click on a point / element / visible element containing text
  {"move": [x, y]}                           move the mouse
  {"drag": [[x1, y1], [x2, y2]], "steps": 8} press, move in steps, release
  {"press": "Space"}                         key down + up, dispatched inside the page
  {"hold": "KeyD", "ms": 800}                hold a key (in --raf mode: advances ms/16.7 frames)
  {"keys": ["KeyW", "ShiftLeft"], "ms": 500} hold several keys together
  {"look": [dx, dy]}                         pointer-lock style relative mouse move (needs --pointer-lock)
  {"frames": 600}                            advance N frames (--raf mode only; chunked by 300)
  {"wait": 500}                              real-time sleep. Prefer "until".
  {"shot": "01-title.png"}                   screenshot into --out
  {"record": "clip", "count": 60, "every": 2} screenshots clip-000.png.. advancing "every" frames (--raf) or every*16.7 ms between them
  {"storage": "backup"} | {"storage": "remove", "prefix": "mygame:"}  back up localStorage / remove only keys with a prefix
  {"check": "mute", "during": [steps that make a sound], "toggle": {"press": "KeyM"}}         (needs --measure)
  {"check": "pause", "state": "<js expr that changes in play>", "during": [steps], "pause": {"press": "Escape"}, "resume": {"click": "#resume"}}
                                             "after": [steps] when "during" cannot change the state a second time (a turn-based move)
  {"check": "retry", "by": {"click": "#retry"}, "until": "<js expr, true only in play>"}      from the game-over screen
Each step may carry "label": "..." which is printed in the log.`;

const args = parseArgs(process.argv.slice(2));
if (args.help || !args.url || !args.steps) {
  const head = readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1);
  console.log(head.slice(0, head.findIndex(l => !l.startsWith('//'))).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
  console.log(HELP);
  process.exit(args.help ? 0 : 2);
}
if (typeof WebSocket === 'undefined') fail('Node 22+ is required (global WebSocket).');

const OUT = resolve(args.out || 'playtest-out');
const PORT = Number(args.port || 9300 + Math.floor(Math.random() * 500));
const [W, H] = String(args.size || '1280x720').split('x').map(Number);
const DPR = Number(args.dpr || (args.measure ? 2 : 1));
const MEASURE = args.measure ? resolve(args.measure === true ? '.web-game-skills/measure.json' : args.measure) : null;
const PER_SHEET = args.sheet ? (args.sheet === true ? 4 : Number(args.sheet)) : 0;
if (args.sheet && !(Number.isInteger(PER_SHEET) && PER_SHEET > 0)) { console.error('--sheet needs a positive whole number'); process.exit(2); }
const steps = JSON.parse(existsSync(args.steps) ? readFileSync(args.steps, 'utf8') : args.steps);
const CHROME = args.chrome || process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(p => existsSync(p));
if (!CHROME) fail('Chrome not found. Pass --chrome <path> or set CHROME_PATH.');

// Without these flags headless canvases often render black and game loops throttle or stop.
const FLAGS = [
  '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required',
  '--mute-audio', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
];

// rAF queue: the game only advances when the test calls __run(n). Each frame is exactly 1/60 s,
// and performance.now()/Date.now() follow the virtual clock so dt-based loops stay consistent.
const RAF_INIT = `(() => {
  const q = new Map(); let id = 0; let t = performance.now(); const t0 = t; const d0 = Date.now();
  window.requestAnimationFrame = cb => { q.set(++id, cb); return id; };
  window.cancelAnimationFrame = i => { q.delete(i); };
  performance.now = () => t;
  Date.now = () => d0 + (t - t0);
  window.__run = n => { for (let i = 0; i < n; i++) { t += 1000 / 60; const cbs = [...q.values()]; q.clear(); for (const cb of cbs) cb(t); } return q.size; };
})();`;

// Fake Pointer Lock: requestPointerLock "succeeds" and look steps send movementX/Y.
const POINTER_LOCK_INIT = `(() => {
  let locked = null;
  Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => locked, configurable: true });
  Element.prototype.requestPointerLock = function () { locked = this; document.dispatchEvent(new Event('pointerlockchange')); return Promise.resolve(); };
  Document.prototype.exitPointerLock = function () { locked = null; document.dispatchEvent(new Event('pointerlockchange')); };
  window.__look = (dx, dy) => (locked || document).dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: dx, movementY: dy }));
})();`;

// Keys are dispatched inside the page: CDP Input.dispatchKeyEvent freezes frames in headless Chrome.
const KEY_INIT = `window.__key = (type, code) => {
  const named = { Space: ' ', Enter: 'Enter', Escape: 'Escape', Tab: 'Tab', Backspace: 'Backspace', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Control', AltLeft: 'Alt' };
  const key = named[code] ?? (code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code);
  const target = document.activeElement && document.activeElement !== document.body ? document.activeElement : (document.querySelector('canvas') || document.body);
  target.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
};`;

const profile = mkdtempSync(join(tmpdir(), 'cdp-play-'));
let chrome;
let ws;
const logs = [];
let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  try { ws?.close(); } catch {}
  if (chrome && chrome.exitCode === null) { try { chrome.kill('SIGKILL'); } catch {} }
  if (!args['keep-profile']) { try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}
process.on('exit', cleanup);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(130); });
process.on('uncaughtException', e => { console.error(e); cleanup(); process.exit(1); });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT, { recursive: true });
  chrome = spawn(CHROME, [...FLAGS, `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`,
    `--window-size=${W},${H}`, ...(DPR !== 1 ? [`--force-device-scale-factor=${DPR}`] : []), 'about:blank'], { stdio: 'ignore' });
  console.log(`chrome pid ${chrome.pid} port ${PORT} profile ${profile}`);

  let target;
  for (let i = 0; i < 75 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); } catch {}
  }
  if (!target) fail('Chrome did not start (no DevTools target).');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });

  let seq = 0;
  const once = new Map(); // CDP event name -> resolver
  const waiting = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); return; }
    if (once.has(m.method)) { once.get(m.method)(); once.delete(m.method); }
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type))
      logs.push(`[${m.params.type}] ${m.params.args.map(a => a.value ?? a.description).join(' ')}`);
    if (m.method === 'Runtime.exceptionThrown')
      logs.push(`[exception] ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
      logs.push(`[log] ${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  });
  const send = (method, params = {}) => new Promise((ok, no) => {
    const id = ++seq;
    waiting.set(id, m => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  // Open a page and wait for the given event, so the first step never hits the old, detached page.
  const open = async (url, event) => {
    const ready = new Promise(ok => once.set(event, ok));
    const r = await send('Page.navigate', { url });
    if (r.errorText) throw new Error(`cannot open ${url}: ${r.errorText}`);
    await Promise.race([ready, sleep(15000)]);
  };
  // A reload in the game swaps the page under us; Chrome then refuses screenshots for a moment.
  const capture = async file => {
    for (let n = 0; ; n++) {
      try {
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(file, Buffer.from(data, 'base64'));
        return;
      } catch (e) {
        if (n >= 20 || !/not attached to an active page/i.test(e.message)) throw e;
        await sleep(100);
      }
    }
  };
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const mouse = (type, x, y, buttons = 0) => send('Input.dispatchMouseEvent',
    { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1 });
  const point = async p => {
    if (Array.isArray(p)) return { x: p[0], y: p[1] };
    const sel = typeof p === 'string' ? p : (p.selector || 'button, a, [role=button], input[type=button]');
    const text = typeof p === 'string' ? '' : (p.text || '');
    const r = await evaluate(`(() => {
      const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.getClientRects().length && e.textContent.includes(${JSON.stringify(text)}));
      if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
    if (!r) throw new Error(`element not found: ${JSON.stringify(p)}`);
    return r;
  };
  const advance = async (frames) => {
    for (let left = frames; left > 0; left -= 300) await evaluate(`window.__run(${Math.min(300, left)})`);
  };
  const holdFor = async ms => (args.raf ? advance(Math.max(1, Math.round(ms / (1000 / 60)))) : sleep(ms));

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  const init = [args.measure ? PAGE_INIT : '', KEY_INIT, args.raf ? RAF_INIT : '', args['pointer-lock'] ? POINTER_LOCK_INIT : ''].join('\n');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await open(args.url, 'Page.domContentEventFired');

  const screens = [];
  const checks = [];
  const startedAt = new Date().toISOString();
  const measureScreen = async name => {
    await evaluate('__wgs.nextFrame()');
    if (args.raf) await advance(4); else await sleep(120);
    screens.push({ shot: name, ...await evaluate('__wgs.look()') });
  };
  const writeMeasure = failure => {
    const all = [...screenChecks(screens, { dpr: DPR, exceptions: logs.filter(l => l.startsWith('[exception]')) }), ...checks];
    mkdirSync(dirname(MEASURE), { recursive: true });
    writeFileSync(MEASURE, JSON.stringify({ at: startedAt, url: args.url, dpr: DPR, size: `${W}x${H}`, complete: !failure, failure, checks: all, screens }, null, 2) + '\n');
    for (const c of all) console.log(`measure ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}: ${c.detail}`);
    console.log(`measure written to ${MEASURE}`);
    return all.every(c => c.ok);
  };

  const shots = [];
  const clips = [];
  const makeSheet = async (name, files, cols, cell) => {
    const rows = Math.ceil(files.length / cols);
    const h = Math.round((cell * H) / W) + 22;
    const html = join(profile, 'sheet.html');
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${cell}px)}
figure{margin:0;height:${h}px}figcaption{font:14px/22px sans-serif;color:#fff;padding-left:6px;white-space:nowrap;overflow:hidden}img{display:block;width:${cell - 4}px;height:${h - 24}px}</style>`
      + files.map(f => `<figure><figcaption>${basename(f).replace(/[&<]/g, '_')}</figcaption><img src="${pathToFileURL(f)}"></figure>`).join(''));
    await send('Emulation.setDeviceMetricsOverride', { width: cols * cell, height: rows * h, deviceScaleFactor: 1, mobile: false });
    await open(pathToFileURL(html).href, 'Page.loadEventFired');
    await capture(join(OUT, name));
    console.log(`sheet ${join(OUT, name)} (${files.length} images)`);
  };
  const makeSheets = async () => {
    for (let k = 0; k * PER_SHEET < shots.length; k++) {
      const part = shots.slice(k * PER_SHEET, (k + 1) * PER_SHEET);
      const cols = Math.min(part.length, PER_SHEET <= 4 ? 2 : 3);
      await makeSheet(`sheet-${k + 1}.png`, part, cols, Math.floor(1568 / Math.max(cols, 2)));
    }
    for (const { name, files } of clips) {
      const n = Math.min(12, files.length); // evenly spaced frames, first and last included
      const pick = Array.from({ length: n }, (_, k) => files[n === 1 ? 0 : Math.round((k * (files.length - 1)) / (n - 1))]);
      await makeSheet(`${name}-sheet.png`, pick, Math.min(4, n), 392);
    }
  };

  try { await runSteps(steps); } catch (e) {
    if (MEASURE) writeMeasure(e.message);
    if (PER_SHEET) await makeSheets().catch(() => {}); // the screens before a failure are the useful ones
    throw e;
  }
  const measuredOk = MEASURE ? writeMeasure() : true;
  if (PER_SHEET) await makeSheets();
  return measuredOk ? 0 : 1;

  async function runSteps(list, prefix = '') {
  for (const [i, s] of list.entries()) {
    const tag = `${prefix}#${String(i + 1).padStart(2, '0')}${s.label ? ' ' + s.label : ''}`;
    const t0 = Date.now();
    if ('check' in s) {
      if (!MEASURE) throw new Error(`${tag} "check" needs --measure`);
      const r = await runCheck(s, { evaluate, advance, sleep, raf: !!args.raf, run: l => runSteps(l, `${tag} ${s.check} `) });
      checks.push(r);
      console.log(`${tag} check ${r.name}: ${r.ok ? 'ok' : 'FAIL'}, ${r.detail}`);
      continue;
    } else if ('until' in s) {
      const limit = s.timeout ?? 20000;
      let ok = false;
      while (Date.now() - t0 < limit) {
        ok = await evaluate(`(() => { try { return !!(${s.until}); } catch { return false; } })()`).catch(() => false);
        if (ok) break;
        if (args.raf) await evaluate('window.__run ? window.__run(30) : 0').catch(() => {});
        await sleep(args.raf ? 20 : 200);
      }
      if (!ok) throw new Error(`${tag} until timed out after ${limit} ms: ${s.until}`);
    } else if ('eval' in s) {
      console.log(`${tag} eval =>`, JSON.stringify(await evaluate(s.eval)));
    } else if ('click' in s) {
      const p = await point(s.click);
      await mouse('mouseMoved', p.x, p.y);
      await mouse('mousePressed', p.x, p.y, 1);
      await mouse('mouseReleased', p.x, p.y, 0);
    } else if ('move' in s) {
      const p = await point(s.move);
      await mouse('mouseMoved', p.x, p.y);
    } else if ('drag' in s) {
      const [a, b] = s.drag;
      const n = s.steps ?? 8;
      await mouse('mouseMoved', a[0], a[1]);
      await mouse('mousePressed', a[0], a[1], 1);
      for (let k = 1; k <= n; k++) {
        await mouse('mouseMoved', a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, 1);
        await holdFor(16);
      }
      await mouse('mouseReleased', b[0], b[1], 0);
    } else if ('press' in s) {
      await evaluate(`__key('keydown', ${JSON.stringify(s.press)})`);
      await holdFor(s.ms ?? 50);
      await evaluate(`__key('keyup', ${JSON.stringify(s.press)})`);
    } else if ('hold' in s || 'keys' in s) {
      const keys = s.keys ?? [s.hold];
      for (const k of keys) await evaluate(`__key('keydown', ${JSON.stringify(k)})`);
      await holdFor(s.ms ?? 500);
      for (const k of keys) await evaluate(`__key('keyup', ${JSON.stringify(k)})`);
    } else if ('look' in s) {
      await evaluate(`window.__look(${Number(s.look[0])}, ${Number(s.look[1])})`);
    } else if ('frames' in s) {
      if (!args.raf) throw new Error(`${tag} "frames" needs --raf`);
      await advance(s.frames);
    } else if ('wait' in s) {
      await sleep(s.wait);
    } else if ('shot' in s) {
      const file = join(OUT, s.shot);
      await capture(file);
      shots.push(file);
      if (MEASURE) await measureScreen(s.shot);
      console.log(`${tag} shot ${file}`);
      continue;
    } else if ('record' in s) {
      const count = s.count ?? 60;
      const files = [];
      for (let k = 0; k < count; k++) {
        await holdFor((s.every ?? 2) * (1000 / 60));
        files.push(join(OUT, `${s.record}-${String(k).padStart(3, '0')}.png`));
        await capture(files[k]);
      }
      clips.push({ name: s.record, files });
      console.log(`${tag} recorded ${count} frames as ${join(OUT, s.record)}-NNN.png`);
      continue;
    } else if ('storage' in s) {
      if (s.storage === 'backup') {
        const dump = await evaluate('JSON.stringify(Object.fromEntries(Object.entries(localStorage)))');
        const file = join(OUT, `localStorage-backup-${Date.now()}.json`);
        writeFileSync(file, dump);
        console.log(`${tag} localStorage backed up to ${file}`);
      } else if (s.storage === 'remove') {
        if (!s.prefix) throw new Error(`${tag} storage remove needs a "prefix" (never clear everything)`);
        const removed = await evaluate(`(() => { const k = Object.keys(localStorage).filter(k => k.startsWith(${JSON.stringify(s.prefix)})); k.forEach(x => localStorage.removeItem(x)); return k; })()`);
        console.log(`${tag} removed`, JSON.stringify(removed));
      }
      continue;
    } else {
      throw new Error(`${tag} unknown step: ${JSON.stringify(s)}`);
    }
    console.log(`${tag} ok (${Date.now() - t0} ms)`);
  }
  }
}

main()
  .then(code => finish(code))
  .catch(e => { console.error(`FAILED: ${e.message}`); finish(1); });

function finish(code) {
  writeFileSync(join(OUT, 'console.log'), logs.join('\n') + (logs.length ? '\n' : ''));
  console.log(`console errors/warnings: ${logs.length}${logs.length ? ' (see ' + join(OUT, 'console.log') + ')' : ''}`);
  for (const l of logs.slice(0, 10)) console.log('  ' + l);
  cleanup();
  process.exit(code);
}

function fail(msg) { console.error(msg); cleanup(); process.exit(2); }

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) o[k] = true; else { o[k] = next; i++; }
  }
  return o;
}
