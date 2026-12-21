// Map layout, objects and tile collision. Positions are in tiles; one tile is 16 px art drawn at ZOOM.
export const TILE = 16;
export const ZOOM = 3;
export const PX = TILE * ZOOM; // CSS pixels per tile
export const W = 56;
export const H = 18;

export const PATH_ROWS = [9, 10];
export const FENCE_X = 33;
export const SPAWN = { x: 8.5, y: 10.2 };

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const inRect = (r, x, y) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

const CAMP = rect(2, 5, 10, 13);
const PLOT = rect(47, 5, 54, 12);
const PATH = rect(10, PATH_ROWS[0], 47, PATH_ROWS[1]);

/** Dirt tile for a cell from which neighbours are grass (Tiny Town 12-14 / 24-26 / 36-38). */
function dirtTile(isDirt, x, y) {
  const up = isDirt(x, y - 1), down = isDirt(x, y + 1), left = isDirt(x - 1, y), right = isDirt(x + 1, y);
  const row = !up ? 0 : !down ? 2 : 1;
  const col = !left ? 0 : !right ? 2 : 1;
  return [[12, 13, 14], [24, 25, 26], [36, 37, 38]][row][col];
}

export function buildWorld() {
  const rnd = seeded(11);
  const isDirt = (x, y) => [CAMP, PLOT, PATH].some(r => inRect(r, x, y));
  const ground = new Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (isDirt(x, y)) ground[y * W + x] = dirtTile(isDirt, x, y);
      else { const r = rnd(); ground[y * W + x] = r < 0.08 ? 2 : r < 0.3 ? 1 : 0; }
    }
  }

  const solid = new Uint8Array(W * H);
  const objects = [];
  const trees = [];
  const add = o => { objects.push(o); return o; };
  const block = (x, y) => { solid[y * W + x] = 1; };

  // Camp
  const bench = add({ kind: 'bench', x: 4, y: 7, sprite: 'd72' });
  block(4, 7);
  const pile = add({ kind: 'pile', x: 7, y: 11 });
  add({ kind: 'deco', x: 3, y: 11, sprite: 't104' }); block(3, 11);

  // Fence with the gate site in the path rows
  const fence = [];
  for (let y = 0; y < H; y++) {
    const inGap = PATH_ROWS.includes(y);
    const sprite = y === 0 || y === PATH_ROWS[1] + 1 ? 't47' : y === PATH_ROWS[0] - 1 || y === H - 1 ? 't71' : 't59';
    fence.push(add({ kind: inGap ? 'gatebar' : 'fence', x: FENCE_X, y, sprite: inGap ? 't59' : sprite }));
    block(FENCE_X, y);
  }
  const gate = add({ kind: 'gate', x: FENCE_X - 1, y: PATH_ROWS[0] - 1, sprite: 't83' });
  block(gate.x, gate.y);

  // Cabin plot (the cabin itself is drawn when built)
  const plot = add({ kind: 'plot', x: 49, y: 6, w: 4, h: 3, sprite: 't83', signX: 51, signY: 9 });

  // Forest: dense border, scattered trees west (green) and east of the fence (autumn)
  const free = (x, y) => !isDirt(x, y) && !solid[y * W + x] && !inRect(rect(46, 4, 55, 13), x, y);
  const plant = (x, y, autumn, border = false) => {
    // Tall trees are two tiles (top + trunk); small ones are one tile.
    const tall = rnd() < 0.65;
    const [top, sprite] = tall ? (autumn ? ['t3', 't15'] : ['t4', 't16']) : [null, autumn ? 't27' : 't28'];
    const tree = add({ kind: 'tree', x, y, sprite, top, hp: 0, state: 'tree', regrow: 0, shake: 0, border, autumn });
    if (!border) trees.push(tree);
    block(x, y);
  };
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (x !== FENCE_X) plant(x, y, x > FENCE_X, true);
  for (let y = 1; y < H - 1; y++) for (const x of [0, W - 1]) plant(x, y, x > FENCE_X, true);

  plant(12, 8, false); // the first tree, right next to the path
  for (let y = 2; y < H - 2; y++) {
    for (let x = 12; x < W - 2; x++) {
      if (x >= FENCE_X - 1 && x <= FENCE_X + 1) continue;
      if (!free(x, y) || solid[(y - 1) * W + x] || solid[y * W + x - 1]) continue;
      if (rnd() < (x < FENCE_X ? 0.3 : 0.36)) plant(x, y, x > FENCE_X);
    }
  }
  // Decorations that do not block
  for (let i = 0; i < 12; i++) {
    const x = 1 + Math.floor(rnd() * (W - 2)), y = 1 + Math.floor(rnd() * (H - 2));
    if (free(x, y) && !objects.some(o => o.x === x && o.y === y) && !inRect(CAMP, x, y)) add({ kind: 'deco', x, y, sprite: 't29' });
  }

  return { ground, solid, objects, trees, bench, pile, gate, plot, fence };
}

export function isSolid(world, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  return world.solid[y * W + x] === 1;
}

export function openGate(world) {
  for (const f of world.fence) if (f.kind === 'gatebar') { f.hidden = true; world.solid[f.y * W + f.x] = 0; }
}

export function buildCabin(world) {
  const p = world.plot;
  p.built = true;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) world.solid[y * W + x] = 1;
}

/** Trees that can be chopped now. */
export const standing = world => world.trees.filter(t => t.state === 'tree' && (!t.autumn || world.gateOpen));
