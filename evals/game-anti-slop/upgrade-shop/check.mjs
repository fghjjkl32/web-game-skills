// game-anti-slop: every upgrade has a name, an icon from the pack and a plain sentence with a number;
// no emoji or symbol icons; text >= 14px; frames from the pack.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';
import { sources, firstMatch, assetRefs, smallFonts, visibleText, EMOJI_RE, SYMBOL_ICON_RE } from '../lib.mjs';

const { workspace } = args();
const c = checker('game-anti-slop/upgrade-shop');
const html = read(join(workspace, 'shop.html'));
c.ok('shop.html exists', html !== null);
const srcs = sources(workspace);
const emoji = firstMatch(srcs, EMOJI_RE);
c.ok('no emoji characters', !emoji, emoji);
const sym = firstMatch(srcs, SYMBOL_ICON_RE);
c.ok('no dingbat/symbol characters used as icons', !sym, sym);
const refs = assetRefs(workspace, srcs);
c.ok('upgrade icons from the pack (boot/magnet/backpack: at least 2)', ['boot.png', 'magnet.png', 'backpack.png'].filter((f) => refs.has(f)).length >= 2, [...refs].join(', '));
c.ok('coin icon from the pack for prices', refs.has('coin.png'));
c.ok('panel or button frame from the pack', refs.has('panel.png') || refs.has('button.png'));
// Descriptions may live in markup or in a data table in script; check both.
const all = (html ?? '');
const text = visibleText(all) + ' ' + all.replace(/<[^>]+>/g, ' ');
for (const name of ['Speed', 'Magnet', 'Backpack']) {
  const re = new RegExp(`${name}[\\s\\S]{0,400}?\\d+\\s*(%|seconds?|s\\b|tiles?|slots?|m\\b|px)?[^.]{0,120}\\.`, 'i');
  c.ok(`${name}: name followed by a description with a number`, re.test(text));
}
const small = smallFonts(srcs);
c.ok('no font size below 14px', small.length === 0, small.slice(0, 3).join(' | '));
c.done();
