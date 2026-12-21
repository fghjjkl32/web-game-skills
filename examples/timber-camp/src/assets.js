// Sprite keys: t = Tiny Town, d = Tiny Dungeon, p = Input Prompts Pixel (all Kenney, CC0). See CREDITS.md.
const FOLDERS = { t: 'tiny-town', d: 'tiny-dungeon', p: 'input-prompts-pixel' };

export const SPRITES = [
  't0', 't1', 't2', 't3', 't4', 't15', 't16', 't17', 't27', 't28', 't29',
  't12', 't13', 't14', 't24', 't25', 't26', 't36', 't37', 't38',
  't47', 't59', 't71', 't83', 't104', 't106', 't119', 't127', 't130',
  't48', 't49', 't50', 't60', 't61', 't62', 't63', 't72', 't75', 't84', 't86',
  'd72', 'd85',
  'p86', 'p120', 'p121', 'p122', 'p87', 'p235', 'p236', 'p237', 'p77', 'p17',
];

export function spriteUrl(key) {
  const n = String(Number(key.slice(1))).padStart(4, '0');
  return new URL(`../assets/${FOLDERS[key[0]]}/tile_${n}.png`, import.meta.url).href;
}

export async function loadSprites() {
  const entries = await Promise.all(SPRITES.map(key => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve([key, img]);
    img.onerror = () => reject(new Error(`missing sprite ${key}`));
    img.src = spriteUrl(key);
  })));
  return Object.fromEntries(entries);
}
