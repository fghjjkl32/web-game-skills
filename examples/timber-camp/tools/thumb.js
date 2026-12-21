// Composes one scene from the game's sprites for thumbnails and the icon. Sets window.__done when drawn.
import { loadSprites } from '../src/assets.js';
import { t } from '../src/i18n.js';

const mode = new URLSearchParams(location.search).get('mode') ?? 'cover';
const [W, H, Z] = mode === 'icon' ? [512, 512, 8] : [1920, 1080, 6];
const T = 16 * Z;
const canvas = document.getElementById('c');
const dpr = window.devicePixelRatio || 1;
canvas.width = W * dpr; canvas.height = H * dpr;
canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
const ctx = canvas.getContext('2d');
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
ctx.imageSmoothingEnabled = false;

const sprites = await loadSprites();
const draw = (key, x, y, { size = T, rot = 0, flip = false } = {}) => {
  ctx.save();
  ctx.translate(Math.round(x * T + size / 2), Math.round(y * T + size / 2));
  ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sprites[key], -size / 2, -size / 2, size, size);
  ctx.restore();
};

// Deterministic grass with a few flowers.
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const cols = Math.ceil(W / T), rows = Math.ceil(H / T);
for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
  const r = rnd();
  draw(r < 0.07 ? 't2' : r < 0.3 ? 't1' : 't0', x, y);
}

function dirt(x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const row = y === y0 ? 0 : y === y1 ? 2 : 1, col = x === x0 ? 0 : x === x1 ? 2 : 1;
    draw(`t${[[12, 13, 14], [24, 25, 26], [36, 37, 38]][row][col]}`, x, y);
  }
}

function pile(x, y, n) {
  const size = T * 2 / 3;
  let i = 0;
  for (let row = 0; row < 5 && i < n; row++) {
    for (let c = 0; c < 5 - row && i < n; c++, i++) {
      ctx.drawImage(sprites.t106, Math.round(x * T + c * size * 0.62 + row * size * 0.31), Math.round(y * T - row * size * 0.42), size, size);
    }
  }
}

function player(x, y, swing) {
  // Same pose rules as drawPlayer() in src/main.js: logs on the back, axe swung in front.
  const axe = T * 2 / 3;
  for (let i = 0; i < 4; i++) ctx.drawImage(sprites.t106, Math.round((x - 0.22) * T), Math.round((y + 0.5) * T - i * 5 * Z / 3), axe, axe);
  draw('d85', x, y);
  draw('t127', x + 0.62, y + 0.05, { size: axe, rot: swing });
}

function cabin(x, y) {
  [[48, 49, 49, 50], [60, 61, 63, 62], [72, 84, 86, 75]].forEach((r, ry) => r.forEach((id, rx) => draw(`t${id}`, x + rx, y + ry)));
}

if (mode === 'icon') {
  dirt(0, 2, 3, 3);
  draw('t4', 2.2, -0.15);
  draw('t16', 2.2, 0.85);
  draw('t106', 2.2, 1.2, { size: T / 2, rot: 0.6 });
  player(0.75, 1.55, 0.55);
  pile(0.25, 3.05, 9);
} else {
  dirt(0, 6, cols - 1, 7);         // path
  dirt(0, 4, 5, 9);                // camp
  dirt(13, 1, 19, 6);              // cabin yard
  cabin(14.5, 2.4);
  draw('d72', 1.2, 4.6);
  draw('t127', 1.3, 4.45, { size: T * 2 / 3, rot: -0.5 });
  draw('t104', 0.6, 7.9);
  pile(2.2, 8.15, 15);
  // Forest
  const trees = [
    [7.6, 3.9, 't28'], [5.4, 4.2, 't16'], [12.0, 4.0, 't16'],
    [6.6, 8.6, 't28'], [8.3, 9.3, 't16'], [10.6, 8.5, 't16'], [12.5, 9.4, 't28'], [14.2, 8.4, 't3'],
    [16.0, 9.2, 't15'], [17.8, 8.3, 't27'], [19.0, 9.6, 't3'], [0.2, 0.6, 't16'], [1.6, 1.4, 't28'],
    [3.4, 0.5, 't16'], [18.4, 0.2, 't15'], [12.1, 0.4, 't27'], [4.0, 10.3, 't16'], [0.7, 10.2, 't28'],
  ];
  const target = [10.4, 4.9];
  const tree = (x, y, s) => {
    const top = { t16: 't4', t15: 't3' }[s];
    if (top) draw(top, x, y - 1);
    draw(s, x, y);
  };
  for (const [x, y, s] of trees) tree(x, y, s);
  draw('t17', 8.1, 4.8);
  tree(target[0] + 0.06, target[1], 't16');              // the tree being chopped, shaking
  draw('t106', 9.9, 4.4, { size: T / 3, rot: 0.9 });     // wood chips
  draw('t106', 10.2, 4.15, { size: T / 3, rot: -0.4 });
  draw('t106', 8.2, 5.4, { size: T / 2, rot: 0.3 });     // logs flying to the backpack
  player(9.15, 5.75, 0.7);
  draw('t29', 15.6, 7.5);
  draw('t29', 4.8, 9.4);

  if (mode === 'cover') {
    await document.fonts.ready;
    const title = t('title');
    ctx.font = '900 168px "Trebuchet MS", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const x = W / 2 - 120, y = 190;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 26; ctx.strokeStyle = 'rgba(24, 16, 24, 0.35)'; ctx.strokeText(title, x, y + 14);
    ctx.lineWidth = 22; ctx.strokeStyle = '#3f2631'; ctx.strokeText(title, x, y);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(title, x, y);
  }
}
window.__done = true;
