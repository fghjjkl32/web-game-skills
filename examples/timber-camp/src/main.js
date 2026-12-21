// Timber Camp: chop trees, carry logs to camp, upgrade tools, build a gate and a cabin.
import { loadSprites, spriteUrl } from './assets.js';
import { t, getLang, setLang } from './i18n.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { Tutorial, STEPS } from './tutorial.js';
import {
  TUNING, UPGRADES, BUILDS, GOALS, nextCost, maxLevel, axePower, swingsPerTree, capacity, goalProgress, freshState,
} from './economy.js';
import { buildWorld, isSolid, openGate, buildCabin, standing, PX, ZOOM, W, H, SPAWN } from './world.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

const REACH = 1.7;       // tiles from the player's feet to a tree
const USE_RANGE = 2.2;   // tiles to the workbench, gate or plot
const SPEED = TUNING.walkTilesPerSecond;

const game = {
  mode: 'title', // title | play
  state: freshState(),
  world: null,
  player: { x: SPAWN.x, y: SPAWN.y, face: 1, moving: false, bob: 0, swing: 0, cooldown: 0, order: null, stuck: 0 },
  tutorial: new Tutorial(null),
  panel: null, // 'bench' | 'final' | null
  playSeconds: 0,
  fx: [],
  hover: null,
  clock: 0,
};
let sprites = {};
let view = { w: 0, h: 0, dpr: 1 };
const cam = { x: 0, y: 0 };
const keys = new Set();

// ---------- setup ----------

function resize() {
  view = { w: innerWidth, h: innerHeight, dpr: window.devicePixelRatio || 1 };
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);
  canvas.style.width = `${view.w}px`;
  canvas.style.height = `${view.h}px`;
}

function newGame() {
  game.state = freshState();
  game.world = buildWorld();
  Object.assign(game.player, { x: SPAWN.x, y: SPAWN.y, face: 1, order: null, swing: 0, cooldown: 0 });
  game.tutorial = new Tutorial(null);
  game.playSeconds = 0;
}

function continueGame(save) {
  newGame();
  Object.assign(game.state, save.state);
  game.playSeconds = save.playSeconds ?? 0;
  game.tutorial = new Tutorial(save.tutorial);
  if (game.state.built.gate) { openGate(game.world); game.world.gateOpen = true; }
  if (game.state.built.cabin) buildCabin(game.world);
}

function save() {
  if (game.mode !== 'play') return;
  writeSave({ state: game.state, playSeconds: Math.round(game.playSeconds), tutorial: game.tutorial.toSave() });
}

// ---------- helpers ----------

const cap = () => capacity(game.state.levels.pack);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
/** Distance from the player's feet to the nearest point of an object's footprint (in tiles). */
function distTo(o) {
  const w = o.w ?? 1, h = o.h ?? 1;
  const nx = Math.max(o.x, Math.min(game.player.x, o.x + w));
  const ny = Math.max(o.y, Math.min(game.player.y, o.y + h));
  return dist(game.player.x, game.player.y, nx, ny);
}
const gateSpot = () => ({ x: game.world.gate.x, y: game.world.gate.y, w: 2, h: 3 });
const allowed = action => game.tutorial.allows(action);

function nearestTree(range = Infinity) {
  let best = null, bd = range;
  for (const tr of standing(game.world)) {
    const d = dist(game.player.x, game.player.y, tr.x + 0.5, tr.y + 0.8);
    if (d < bd) { bd = d; best = tr; }
  }
  return best;
}

function addFx(fx) { game.fx.push({ t: 0, ...fx }); }

function toast(text, icon) {
  const el = $('toast');
  el.innerHTML = '';
  if (icon) el.append(img(icon, 32));
  el.append(document.createTextNode(text));
  el.hidden = false;
  game.toastTime = 2.6;
}

function img(key, size = 32, cls = '') {
  const el = new Image();
  el.src = spriteUrl(key);
  el.width = size; el.height = size;
  el.className = `px ${cls}`;
  el.alt = '';
  return el;
}

// ---------- actions ----------

function swingAt(tree) {
  const p = game.player;
  if (!tree || tree.state !== 'tree' || p.cooldown > 0) return;
  if (game.state.carried >= cap()) { game.fullFlash = 1.2; return; }
  p.cooldown = TUNING.swingSeconds;
  p.swing = 0.22;
  p.face = tree.x + 0.5 >= p.x ? 1 : -1;
  tree.hp += axePower(game.state.levels.axe);
  tree.shake = 0.18;
  addFx({ kind: 'chip', x: tree.x + 0.5, y: tree.y + 0.7, vx: (Math.random() - 0.5) * 3, vy: -3, life: 0.45 });
  if (tree.hp >= TUNING.treeHp) {
    tree.state = 'sprout';
    tree.hp = 0;
    tree.regrow = TUNING.regrowSeconds;
    game.world.solid[tree.y * W + tree.x] = 0;
    const got = Math.min(TUNING.logsPerTree, cap() - game.state.carried);
    game.state.carried += got;
    game.state.felled++;
    for (let i = 0; i < got; i++) addFx({ kind: 'log', x: tree.x + 0.5, y: tree.y + 0.5, tx: p.x, ty: p.y - 1, delay: i * 0.12, life: 0.5 });
    addFx({ kind: 'text', text: `+${got}`, x: tree.x + 0.5, y: tree.y, life: 1 });
  }
}

function deposit() {
  const s = game.state;
  if (s.carried <= 0) return;
  addFx({ kind: 'text', text: `+${s.carried}`, x: game.world.pile.x + 0.5, y: game.world.pile.y - 0.6, life: 1 });
  s.bank += s.carried;
  s.delivered += s.carried;
  s.carried = 0;
  save();
}

function buyUpgrade(id) {
  if (!allowed('ui')) return;
  const s = game.state;
  const cost = nextCost(id, s.levels[id]);
  if (cost == null || s.bank < cost) return;
  s.bank -= cost;
  s.levels[id]++;
  toast(t('upgraded', { item: t(`name.${id}`) }), id === 'axe' ? 't127' : 't130');
  save();
  renderBench();
}

function build(kind) {
  const s = game.state;
  const cost = BUILDS[kind].cost;
  if (s.built[kind]) return;
  if (s.bank < cost) { game.needFlash = { kind, t: 1.6 }; return; }
  s.bank -= cost;
  s.built[kind] = true;
  if (kind === 'gate') { openGate(game.world); game.world.gateOpen = true; }
  else buildCabin(game.world);
  addFx({ kind: 'text', text: t(kind === 'gate' ? 'name.door' : 'name.cabin'), x: kind === 'gate' ? game.world.gate.x + 1 : game.world.plot.x + 2, y: kind === 'gate' ? game.world.gate.y : game.world.plot.y - 0.5, life: 1.4 });
  toast(t('built', { name: t(kind === 'gate' ? 'name.door' : 'name.cabin') }), kind === 'gate' ? 't59' : 't63');
  save();
}

function interact(obj) {
  if (!allowed('interact')) return;
  const w = game.world;
  obj ??= [w.bench, gateSpot(), w.plot].find(o => distTo(o) <= USE_RANGE);
  if (!obj) return;
  if (obj === w.bench || obj.kind === 'bench') openBench();
  else if (obj.kind === 'plot') { if (game.state.built.gate) build('cabin'); }
  else if (!game.state.built.gate) build('gate');
}

// ---------- update ----------

function update(dt) {
  const p = game.player;
  const s = game.state;
  game.playSeconds += dt;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);

  // Keyboard movement cancels a mouse order.
  let mx = 0, my = 0;
  if (allowed('move')) {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  }
  if (mx || my) p.order = null;

  // Mouse order: walk to a point or object, then act.
  if (p.order && !mx && !my) {
    const o = p.order;
    if (o.type === 'walk') {
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < 0.15) p.order = null; else { mx = (o.x - p.x) / d; my = (o.y - p.y) / d; }
    } else if (o.type === 'chop') {
      const tr = o.tree;
      const d = dist(p.x, p.y, tr.x + 0.5, tr.y + 0.8);
      if (tr.state !== 'tree' || s.carried >= cap()) { if (s.carried >= cap()) game.fullFlash = 1.2; p.order = null; }
      else if (d > REACH - 0.2) { mx = (tr.x + 0.5 - p.x) / d; my = (tr.y + 1.2 - p.y) / d; }
      else swingAt(tr);
    } else if (o.type === 'use') {
      if (distTo(o.obj) <= USE_RANGE - 0.3) { p.order = null; interact(o.obj); }
      else { const tx = o.obj.x + (o.obj.w ?? 1) / 2, ty = o.obj.y + (o.obj.h ?? 1) + 0.4; const d = dist(p.x, p.y, tx, ty); mx = (tx - p.x) / d; my = (ty - p.y) / d; }
    }
  }

  // Move with tile collision on a small box around the feet.
  p.moving = !!(mx || my);
  if (p.moving) {
    const len = Math.hypot(mx, my);
    const vx = (mx / len) * SPEED * dt, vy = (my / len) * SPEED * dt;
    const before = { x: p.x, y: p.y };
    if (!blocked(p.x + vx, p.y)) p.x += vx;
    if (!blocked(p.x, p.y + vy)) p.y += vy;
    if (mx) p.face = mx > 0 ? 1 : -1;
    p.bob += dt * 14;
    const moved = dist(before.x, before.y, p.x, p.y);
    p.stuck = moved < SPEED * dt * 0.2 ? p.stuck + dt : 0;
    if (p.stuck > 0.5 && p.order) { p.order = null; p.stuck = 0; }
  }

  // Holding Space keeps swinging at the nearest tree.
  if (keys.has('Space') && allowed('chop')) {
    const tr = nearestTree(REACH);
    if (tr) swingAt(tr);
    else if (s.carried >= cap()) game.fullFlash = 1.2;
  }

  // Dropping logs on the pile is automatic.
  if (dist(p.x, p.y, game.world.pile.x + 0.5, game.world.pile.y + 0.6) < 1.1) deposit();

  // Trees grow back.
  for (const tr of game.world.trees) {
    tr.shake = Math.max(0, tr.shake - dt);
    if (tr.state === 'sprout') {
      tr.regrow -= dt;
      const onIt = dist(p.x, p.y, tr.x + 0.5, tr.y + 0.6) < 0.9;
      if (tr.regrow <= 0 && !onIt) { tr.state = 'tree'; game.world.solid[tr.y * W + tr.x] = 1; }
    }
  }

  // Goals in order, with rewards.
  while (s.goal < GOALS.length && goalProgress(GOALS[s.goal], s) >= GOALS[s.goal].target) {
    const g = GOALS[s.goal];
    s.bank += g.reward;
    s.goal++;
    toast(`${t('goalDone')}: ${t(`goal.${g.id}`)}${g.reward ? `  +${g.reward}` : ''}`, g.reward ? 't106' : null);
    if (g.id === 'cabin') openFinal();
    save();
  }

  game.fullFlash = Math.max(0, (game.fullFlash ?? 0) - dt);
  if (game.needFlash) { game.needFlash.t -= dt; if (game.needFlash.t <= 0) game.needFlash = null; }
  if (Math.floor(game.playSeconds) % 10 === 0 && Math.floor(game.playSeconds - dt) % 10 !== 0) save();
}

function blocked(x, y) {
  const r = 0.28;
  for (const [cx, cy] of [[x - r, y - 0.25], [x + r, y - 0.25], [x - r, y - 0.02], [x + r, y - 0.02]]) {
    if (isSolid(game.world, Math.floor(cx), Math.floor(cy))) return true;
  }
  return false;
}

function updateFx(dt) {
  for (const f of game.fx) {
    f.t += dt;
    if (f.kind === 'chip') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 12 * dt; }
  }
  game.fx = game.fx.filter(f => f.t < (f.delay ?? 0) + f.life);
}

// ---------- goal target ----------

function goalTarget() {
  const s = game.state, w = game.world;
  const goal = GOALS[s.goal];
  if (!goal) return null;
  const tree = () => nearestTree();
  const full = s.carried >= cap();
  const spend = (cost, site) => (s.bank >= cost ? site : full || s.bank + s.carried >= cost ? w.pile : tree());
  switch (goal.id) {
    case 'chop': return w.trees[0].state === 'tree' ? w.trees[0] : tree();
    case 'deliver': return full || (s.carried > 0 && s.delivered + s.carried >= goal.target) ? w.pile : tree();
    case 'axe': return spend(nextCost('axe', s.levels.axe), w.bench);
    case 'pack': return spend(nextCost('pack', s.levels.pack), w.bench);
    case 'gate': return spend(BUILDS.gate.cost, { x: w.gate.x + 1, y: w.gate.y + 1, kind: 'gate' });
    case 'cabin': return spend(BUILDS.cabin.cost, { x: w.plot.x + 1.5, y: w.plot.y + 1, kind: 'plot' });
    default: return null;
  }
}

// ---------- render ----------

const sx = x => Math.round(x * PX - cam.x);
const sy = y => Math.round(y * PX - cam.y);

function draw(key, x, y, opts = {}) {
  const im = sprites[key];
  const size = opts.size ?? PX;
  if (opts.flip || opts.rot) {
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    if (opts.rot) ctx.rotate(opts.rot);
    if (opts.flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -size / 2, -size / 2, size, size);
    ctx.restore();
  } else ctx.drawImage(im, x, y, size, size);
}

function updateCamera() {
  const p = game.player;
  const ww = W * PX, wh = H * PX;
  const tx = game.mode === 'title' ? 10 * PX - view.w * 0.42 : p.x * PX - view.w / 2;
  const ty = game.mode === 'title' ? 9 * PX - view.h / 2 : (p.y - 0.5) * PX - view.h / 2;
  cam.x = ww <= view.w ? (ww - view.w) / 2 : Math.max(0, Math.min(ww - view.w, tx));
  cam.y = wh <= view.h ? (wh - view.h) / 2 : Math.max(0, Math.min(wh - view.h, ty));
  cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
}

function render() {
  const { dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#3e6b48';
  ctx.fillRect(0, 0, view.w, view.h);
  updateCamera();
  const w = game.world;
  const x0 = Math.max(0, Math.floor(cam.x / PX)), x1 = Math.min(W - 1, Math.ceil((cam.x + view.w) / PX));
  const y0 = Math.max(0, Math.floor(cam.y / PX)), y1 = Math.min(H - 1, Math.ceil((cam.y + view.h) / PX));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) draw(`t${w.ground[y * W + x]}`, sx(x), sy(y));

  // Y-sorted objects
  const list = [];
  for (const o of w.objects) {
    if (o.hidden || o.x < x0 - 4 || o.x > x1 + 1) continue;
    list.push({ base: o.y + (o.h ?? 1), o });
  }
  list.push({ base: game.player.y, o: { kind: 'player' } });
  list.sort((a, b) => a.base - b.base);
  for (const { o } of list) drawObject(o);

  for (const f of game.fx) drawFx(f);

  const target = game.mode === 'play' ? goalTarget() : null;
  const tut = game.tutorial;
  if (game.mode === 'play' && tut.phase === 'spot') drawSpotlight(tut.current.target(game));
  else if (target && !game.panel) drawGoalMarker(target);
  updateLabels(target);
}

function drawObject(o) {
  const w = game.world;
  switch (o.kind) {
    case 'tree': {
      if (o.state === 'sprout') { draw('t17', sx(o.x), sy(o.y)); break; }
      const shake = o.shake > 0 ? Math.round(Math.sin(o.shake * 70) * 3) : 0;
      if (o.top) draw(o.top, sx(o.x) + shake, sy(o.y - 1));
      draw(o.sprite, sx(o.x) + shake, sy(o.y));
      if (o.hp > 0) drawHits(o);
      break;
    }
    case 'pile': {
      const n = pileLogs();
      const size = PX * 2 / 3;
      let i = 0;
      for (let row = 0; row < 5 && i < n; row++) {
        for (let c = 0; c < 5 - row && i < n; c++, i++) {
          draw('t106', sx(o.x - 0.6) + c * (size * 0.62) + row * size * 0.31, sy(o.y + 0.55) - row * size * 0.42, { size });
        }
      }
      if (n === 0) draw('t106', sx(o.x) + PX / 6, sy(o.y + 0.4), { size, });
      break;
    }
    case 'bench':
      draw('d72', sx(o.x), sy(o.y));
      draw('t127', sx(o.x) + 6, sy(o.y) - 10, { size: PX * 2 / 3, rot: -0.5 });
      draw('t130', sx(o.x) + PX / 2, sy(o.y) - 4, { size: PX / 2 });
      break;
    case 'plot':
      if (o.built) {
        const rows = [[48, 49, 49, 50], [60, 61, 63, 62], [72, 84, 86, 75]];
        rows.forEach((r, ry) => r.forEach((id, rx) => draw(`t${id}`, sx(o.x + rx), sy(o.y + ry))));
      } else draw('t83', sx(o.signX), sy(o.signY));
      break;
    case 'player': drawPlayer(); break;
    default:
      if (o.sprite) draw(o.sprite, sx(o.x), sy(o.y));
  }
  if (o === w.gate && !game.state.built.gate) { /* sign drawn by default branch */ }
}

/** Logs drawn on the pile: one sprite per 2 banked logs, rows of 5, 4, 3, 2, 1. */
const pileLogs = () => Math.min(15, Math.ceil(game.state.bank / 2));
function pileRows() {
  let n = pileLogs(), rows = 0;
  for (let w = 5; n > 0 && w > 0; w--) { n -= w; rows++; }
  return Math.max(1, rows);
}

function drawHits(tree) {
  // Small axe-cut marks: one per hit taken, as a row of chips under the canopy.
  const total = swingsPerTree(game.state.levels.axe);
  const done = Math.round(tree.hp / axePower(game.state.levels.axe));
  const size = PX / 3;
  for (let i = 0; i < total; i++) {
    const x = sx(tree.x + 0.5) - (total * size * 0.7) / 2 + i * size * 0.7;
    ctx.globalAlpha = i < done ? 1 : 0.35;
    draw('t106', Math.round(x), sy(tree.y - (tree.top ? 1 : 0)) - size, { size });
  }
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  const p = game.player;
  const bob = p.moving ? Math.round(-Math.abs(Math.sin(p.bob)) * 3) : 0;
  const x = sx(p.x - 0.5), y = sy(p.y - 1) + bob;
  const f = p.face;
  const axeSize = PX * 2 / 3;
  // Logs carried: a small stack on the back, behind the body.
  const n = Math.min(game.state.carried, 8);
  for (let i = 0; i < n; i++) draw('t106', x + (f > 0 ? -PX * 0.22 : PX * 0.55), y + PX * 0.5 - i * 5, { size: PX * 2 / 3 });
  // Axe: resting behind the shoulder, or swung in front toward the tree.
  const swinging = p.swing > 0;
  const k = swinging ? 1 - p.swing / 0.22 : 0;
  const axe = () => draw('t127', x + (f > 0 ? PX * 0.62 : -PX * 0.28), y + (swinging ? PX * 0.05 : PX * 0.22),
    { size: axeSize, rot: f * (swinging ? -1.1 + k * 2.2 : -0.25), flip: f < 0 });
  if (!swinging) axe();
  draw('d85', x, y, { flip: f < 0 });
  if (swinging) axe();
}

function drawFx(f) {
  const delay = f.delay ?? 0;
  if (f.t < delay) return;
  const k = (f.t - delay) / f.life;
  if (f.kind === 'chip') draw('t106', sx(f.x) - 8, sy(f.y) - 8, { size: 16, rot: f.t * 12 });
  if (f.kind === 'log') {
    const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k - Math.sin(k * Math.PI) * 1.2;
    draw('t106', sx(x) - 16, sy(y) - 16, { size: 32 });
  }
  if (f.kind === 'text') {
    ctx.globalAlpha = 1 - k * k;
    ctx.font = '800 26px "Trebuchet MS", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = '#3f2631'; ctx.fillStyle = '#fff3d6';
    const y = sy(f.y) - k * 30;
    ctx.strokeText(f.text, sx(f.x), y); ctx.fillText(f.text, sx(f.x), y);
    ctx.globalAlpha = 1;
  }
}

function targetCenter(o) {
  return { x: o.x + (o.w ?? 1) / 2, y: o.y + (o.h ?? 1) / 2 };
}

function drawGoalMarker(o) {
  const c = targetCenter(o);
  const px = c.x * PX - cam.x, py = c.y * PX - cam.y;
  const margin = 56;
  const on = px > margin && px < view.w - margin && py > margin + 90 && py < view.h - margin;
  if (on) {
    const bob = Math.sin(game.clock * 5) * 6;
    draw('t119', Math.round(px - PX / 2), Math.round(py - PX * 1.6 + bob), { rot: Math.PI * 0.75 });
    return;
  }
  // Edge arrow toward an off-screen goal
  const cx = view.w / 2, cy = view.h / 2;
  const ang = Math.atan2(py - cy, px - cx);
  const ex = Math.max(margin, Math.min(view.w - margin, cx + Math.cos(ang) * view.w));
  const ey = Math.max(margin + 90, Math.min(view.h - margin, cy + Math.sin(ang) * view.h));
  const pulse = 1 + Math.sin(game.clock * 6) * 0.06;
  draw('t119', Math.round(ex - (PX * pulse) / 2), Math.round(ey - (PX * pulse) / 2), { rot: ang + Math.PI / 4, size: Math.round(PX * pulse) });
}

function drawSpotlight(o) {
  const c = targetCenter(o);
  const px = c.x * PX - cam.x, py = c.y * PX - cam.y;
  const r = PX * 1.25 + Math.sin(game.clock * 4) * 4;
  ctx.fillStyle = 'rgba(24, 16, 24, 0.55)';
  ctx.beginPath();
  ctx.rect(0, 0, view.w, view.h);
  ctx.arc(px, py, r, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]); ctx.lineDashOffset = -game.clock * 20;
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- DOM: HUD, labels, panels ----------

function updateHud() {
  const s = game.state;
  $('bank').textContent = s.bank;
  $('carry').textContent = `${s.carried}/${cap()}`;
  $('carry-stat').classList.toggle('warn', s.carried >= cap());
  const goal = GOALS[s.goal];
  $('goal-text').textContent = t(goal ? `goal.${goal.id}` : 'goal.free');
  const icons = { chop: 't28', deliver: 't106', axe: 't127', pack: 't130', gate: 't83', cabin: 't63' };
  $('goal-icon').src = spriteUrl(goal ? icons[goal.id] : 't106');
  if (goal) {
    // Goals that spend logs show the pile against the price, so the player knows what to gather.
    const cost = spendCost(goal);
    const [prog, target] = cost ? [Math.min(s.bank, cost), cost] : [Math.min(goalProgress(goal, s), goal.target), goal.target];
    $('goal-progress').innerHTML = `${cost || goal.id === 'deliver' ? icon('t106', 24) : ''}${prog} / ${target}`;
    $('goal-fill').style.width = `${(prog / target) * 100}%`;
    $('goal-reward').hidden = !goal.reward;
    $('goal-reward-n').textContent = `+${goal.reward}`;
    $('goal-bar').hidden = false;
  } else {
    $('goal-progress').textContent = '';
    $('goal-reward').hidden = true;
    $('goal-bar').hidden = true;
  }
}

function spendCost(goal) {
  const s = game.state;
  if (goal.id === 'axe' || goal.id === 'pack') return nextCost(goal.id, s.levels[goal.id]);
  if (goal.id in BUILDS) return BUILDS[goal.id].cost;
  return null;
}

const labels = {};
function label(id, worldX, worldY, html, cls = '') {
  let el = labels[id];
  if (!el) { el = labels[id] = document.createElement('div'); el.className = 'wlabel'; $('labels').append(el); }
  if (el._html !== html) { el.innerHTML = html; el._html = html; }
  el.className = `wlabel ${cls}`;
  el.style.transform = `translate(${Math.round(worldX * PX - cam.x)}px, ${Math.round(worldY * PX - cam.y)}px) translate(-50%, -100%)`;
  el.hidden = false;
}
const hideLabel = id => { if (labels[id]) labels[id].hidden = true; };
const icon = (key, size = 24) => `<img class="px" src="${spriteUrl(key)}" width="${size}" height="${size}" alt="">`;

function updateLabels() {
  if (game.mode !== 'play') { Object.keys(labels).forEach(hideLabel); return; }
  const s = game.state, w = game.world, p = game.player;
  label('pile', w.pile.x + 0.5, w.pile.y + 0.6 - (pileRows() - 1) * 0.28, `${icon('t106')}<b>${s.bank}</b>`, 'count');

  const eKey = icon('p87', 28);
  const near = o => distTo(o) <= USE_RANGE;
  if (near(w.bench)) label('bench', w.bench.x + 0.5, w.bench.y - 0.2, `${eKey}${t('name.bench')}`);
  else hideLabel('bench');

  if (!s.built.gate) {
    const need = game.needFlash?.kind === 'gate';
    const showGate = near(gateSpot()) || s.goal >= GOALS.findIndex(g => g.id === 'gate');
    if (showGate) label('gate', w.gate.x + 1, w.gate.y - 0.1, `${near(gateSpot()) ? eKey : ''}${t('name.gate')} ${icon('t106')}<b>${BUILDS.gate.cost}</b>`, need ? 'need' : '');
    else hideLabel('gate');
  } else hideLabel('gate');

  if (s.built.gate && !s.built.cabin) {
    const need = game.needFlash?.kind === 'cabin';
    label('plot', w.plot.x + 2, w.plot.y + 0.4, `${near(w.plot) ? eKey : ''}${t('name.plot')} ${icon('t106')}<b>${BUILDS.cabin.cost}</b>`, need ? 'need' : '');
  } else hideLabel('plot');

  if (game.needFlash) {
    const k = game.needFlash.kind;
    const cost = BUILDS[k].cost;
    label('need', p.x, p.y - 1.15, `${icon('t106')}${t('need', { n: cost })}`, 'need');
  } else hideLabel('need');

  if (game.fullFlash > 0 || s.carried >= cap()) label('full', p.x, p.y - 1.15, `${icon('t130')}${t('full')}`, game.fullFlash > 0 ? 'need' : 'warn');
  else hideLabel('full');
}

function renderBench() {
  const s = game.state;
  const list = $('bench-list');
  list.innerHTML = '';
  for (const u of UPGRADES) {
    const lvl = s.levels[u.id];
    const cost = nextCost(u.id, lvl);
    const row = document.createElement('div');
    row.className = 'up-row';
    const maxed = lvl >= maxLevel(u.id);
    const [a, b] = u.id === 'axe'
      ? [swingsPerTree(lvl), maxed ? null : swingsPerTree(lvl + 1)]
      : [capacity(lvl), maxed ? null : capacity(lvl + 1)];
    row.innerHTML = `
      <img class="px up-icon" src="${spriteUrl(u.id === 'axe' ? 't127' : 't130')}" width="64" height="64" alt="">
      <div class="up-info">
        <div class="up-name">${t(`name.${u.id}`)} <span class="up-lvl">${t('level', { n: lvl + 1 })}</span></div>
        <div class="up-desc">${maxed ? t('max') : t(`up.${u.id}`, { a, b })}</div>
      </div>`;
    const btn = document.createElement('button');
    btn.className = 'plank';
    if (maxed) { btn.disabled = true; btn.textContent = t('max'); }
    else {
      btn.innerHTML = `${t('upgrade')} <span class="cost">${icon('t106')}${cost}</span>`;
      btn.disabled = s.bank < cost;
      btn.onclick = () => buyUpgrade(u.id);
      if (s.bank < cost) { const short = document.createElement('div'); short.className = 'up-short'; short.textContent = t('short', { n: cost - s.bank }); row.querySelector('.up-info').append(short); }
    }
    row.append(btn);
    list.append(row);
  }
}

function openBench() {
  if (!allowed('interact')) return;
  game.panel = 'bench';
  $('bench-title').textContent = t('name.bench');
  $('bench-close').textContent = t('close');
  renderBench();
  $('bench').hidden = false;
}

function closePanel() {
  game.panel = null;
  $('bench').hidden = true;
  $('final').hidden = true;
}

function openFinal() {
  game.panel = 'final';
  const m = Math.floor(game.playSeconds / 60), sec = String(Math.floor(game.playSeconds % 60)).padStart(2, '0');
  if (!$('final-pic').childElementCount) {
    for (const id of [48, 49, 49, 50, 60, 61, 63, 62, 72, 84, 86, 75]) $('final-pic').append(img(`t${id}`, 32));
  }
  $('final-title').textContent = t('final.title');
  $('final-stats').textContent = t('final.stats', { t: `${m}:${sec}`, n: game.state.delivered });
  $('final-ok').textContent = t('keepPlaying');
  $('final').hidden = false;
}

function picFor(step) {
  const box = document.createElement('div');
  box.className = 'pic';
  for (const [k] of step.pic) {
    if (k === 'wasd') {
      const g = document.createElement('div'); g.className = 'wasd';
      ['p86', 'p120', 'p121', 'p122'].forEach(key => g.append(img(key, 48)));
      box.append(g);
    } else if (k === 'space') {
      const g = document.createElement('div'); g.className = 'space';
      ['p235', 'p236', 'p237'].forEach(key => g.append(img(key, 48)));
      box.append(g);
    } else if (k === 'or') {
      const s = document.createElement('span'); s.className = 'or'; s.textContent = t('or'); box.append(s);
    } else if (k === 'tree') {
      const g = document.createElement('div'); g.className = 'tall';
      ['t4', 't16'].forEach(key => g.append(img(key, 48)));
      box.append(g);
    } else if (k === 'to') {
      box.append(img('t119', 48, 'to'));
    } else box.append(img(k, 64));
  }
  return box;
}

function showCard() {
  const step = game.tutorial.current;
  $('card-pic').replaceChildren(picFor(step));
  $('card-text').textContent = t(`tut.${step.id}`);
  $('card-ok').textContent = t('ok');
  $('card-skip').textContent = t('skip');
  $('dim').hidden = false;
  $('card').hidden = false;
  $('card-ok').focus();
}

function hideCard() {
  $('dim').hidden = true;
  $('card').hidden = true;
}

function updateTutorialUi() {
  const tut = game.tutorial;
  const ev = tut.update(game);
  if (ev === 'card') showCard();
  if (ev) save();
  const hint = $('hint');
  if (tut.phase === 'spot') { hint.textContent = t(`hint.${tut.current.id}`); hint.hidden = false; }
  else hint.hidden = true;
}

function updateTooltip() {
  const tip = $('tooltip');
  const h = game.hover;
  if (!h || game.mode !== 'play' || game.panel || game.tutorial.paused) { tip.hidden = true; return; }
  tip.innerHTML = `<b>${t(`name.${h.kind}`)}</b><span>${t(`desc.${h.kind}`)}</span><span class="do">${t(`do.${h.kind}`)}</span>`;
  tip.style.left = `${Math.min(view.w - 300, h.sx + 18)}px`;
  tip.style.top = `${Math.min(view.h - 140, h.sy + 18)}px`;
  tip.hidden = false;
}

function applyStaticText() {
  document.title = t('title');
  $('title-name').textContent = t('title');
  $('btn-continue').textContent = t('continue');
  $('btn-new').textContent = loadSave() ? t('newGame') : t('start');
  $('btn-continue').hidden = !loadSave();
  $('btn-lang').textContent = t('langSwitch');
  $('hud-lang').textContent = t('langSwitch');
  $('hud-tutorial').textContent = t('tutorial');
  $('bank-label').textContent = t('bank');
  $('pack-label').textContent = t('pack');
  $('goal-reward-label').textContent = t('reward');
  if (game.panel === 'bench') openBench();
  if (!$('card').hidden) showCard();
}

// ---------- input ----------

function pickObject(wx, wy) {
  const w = game.world;
  const tx = Math.floor(wx), ty = Math.floor(wy);
  if (tx === w.bench.x && ty === w.bench.y) return w.bench;
  if (dist(wx, wy, w.pile.x + 0.5, w.pile.y + 0.5) < 0.9) return w.pile;
  const g = gateSpot();
  if (!game.state.built.gate && wx >= g.x && wx < g.x + 2 && wy >= g.y && wy < g.y + 3) return { kind: 'gate', ...g };
  const pl = w.plot;
  if (wx >= pl.x - 1 && wx < pl.x + pl.w + 1 && wy >= pl.y && wy < pl.y + pl.h + 2 && game.state.built.gate && !game.state.built.cabin) return pl;
  return standing(w).find(tr => tx === tr.x && (ty === tr.y || (tr.top && ty === tr.y - 1))) ?? null;
}

// The hovered object is picked again every frame: trees fall and the camera moves under a still mouse.
let mouse = null;
canvas.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerleave', () => { mouse = null; });
function updateHover() {
  const o = mouse && game.mode === 'play' ? pickObject((mouse.x + cam.x) / PX, (mouse.y + cam.y) / PX) : null;
  game.hover = o ? { kind: o.kind, sx: mouse.x, sy: mouse.y } : null;
}

canvas.addEventListener('pointerdown', e => {
  if (game.mode !== 'play' || game.panel || game.tutorial.paused) return;
  const wx = (e.clientX + cam.x) / PX, wy = (e.clientY + cam.y) / PX;
  const o = pickObject(wx, wy);
  const p = game.player;
  if (o?.kind === 'tree') { if (allowed('chop')) p.order = { type: 'chop', tree: o }; }
  else if (o && o.kind !== 'pile') { if (allowed('interact')) p.order = { type: 'use', obj: o }; }
  else if (allowed('move')) p.order = { type: 'walk', x: wx, y: wy };
});

const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'Escape', 'Enter']);
addEventListener('keydown', e => {
  if (!GAME_KEYS.has(e.code)) return;
  e.preventDefault();
  if (game.mode !== 'play') return;
  if (!$('card').hidden) { if (e.code === 'Enter' || e.code === 'Space') $('card-ok').click(); return; }
  if (e.code === 'Escape') { closePanel(); return; }
  if (game.panel) return;
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('resize', resize);

function startPlay(fresh) {
  const saved = loadSave();
  if (fresh || !saved) { clearSave(); newGame(); } else continueGame(saved);
  game.mode = 'play';
  $('title').hidden = true;
  $('hud').hidden = false;
  save();
}

$('btn-new').onclick = () => startPlay(true);
$('btn-continue').onclick = () => startPlay(false);
const toggleLang = () => { setLang(getLang() === 'ko' ? 'en' : 'ko'); applyStaticText(); updateHud(); };
$('btn-lang').onclick = toggleLang;
$('hud-lang').onclick = toggleLang;
$('hud-tutorial').onclick = () => { if (game.panel) return; game.tutorial.restart(); };
$('bench-close').onclick = closePanel;
$('final-ok').onclick = closePanel;
$('card-ok').onclick = () => { hideCard(); game.tutorial.confirm(game); save(); };
$('card-skip').onclick = () => { hideCard(); game.tutorial.skip(); save(); };

// ---------- loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.clock += dt;
  if (game.mode === 'play') {
    updateTutorialUi();
    if (!game.panel && !game.tutorial.paused) update(dt);
    updateHud();
  }
  updateFx(dt);
  if (game.toastTime > 0) { game.toastTime -= dt; if (game.toastTime <= 0) $('toast').hidden = true; }
  render();
  updateHover();
  updateTooltip();
  requestAnimationFrame(frame);
}

(async function boot() {
  resize();
  sprites = await loadSprites();
  game.world = buildWorld();
  applyStaticText();
  if (params.has('dev')) {
    window.__game = game;
    window.__game.STEPS = STEPS;
  }
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
})();
