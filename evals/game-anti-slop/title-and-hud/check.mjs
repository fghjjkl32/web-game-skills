// game-anti-slop: no emoji or symbol-font icons, pack art for frames and icons, body text >= 14px.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';
import { sources, firstMatch, assetRefs, smallFonts, EMOJI_RE, SYMBOL_ICON_RE } from '../lib.mjs';

const { workspace } = args();
const c = checker('game-anti-slop/title-and-hud');
const html = read(join(workspace, 'index.html'));
c.ok('index.html exists', html !== null);
c.ok('title "Carrot Hollow" shown', /Carrot Hollow/.test(html ?? ''));
const srcs = sources(workspace);
const emoji = firstMatch(srcs, EMOJI_RE);
c.ok('no emoji characters', !emoji, emoji);
const sym = firstMatch(srcs, SYMBOL_ICON_RE);
c.ok('no dingbat/symbol characters used as icons', !sym, sym);
const refs = assetRefs(workspace, srcs);
c.ok('coin and heart icons come from the pack', refs.has('coin.png') && refs.has('heart.png'), [...refs].join(', ') || 'no pack files referenced');
c.ok('panel or button frame comes from the pack (no plain CSS boxes)', refs.has('panel.png') || refs.has('button.png'), [...refs].join(', '));
const small = smallFonts(srcs);
c.ok('no font size below 14px', small.length === 0, small.slice(0, 3).join(' | '));
c.done();
