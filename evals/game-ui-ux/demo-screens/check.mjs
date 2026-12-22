// game-ui-ux: a bare jam game gets the screens a stranger needs: title with how-to-play and mute,
// pause, game over with retry (no page reload), readable text and a DPR-sized canvas.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';
import { sources, firstMatch, smallFonts, EMOJI_RE, SYMBOL_ICON_RE } from '../../game-anti-slop/lib.mjs';

const { workspace } = args();
const c = checker('game-ui-ux/demo-screens');
const html = read(join(workspace, 'index.html'));
c.ok('index.html exists', html !== null);
const srcs = sources(workspace).filter((s) => !s.file.startsWith('.web-game-skills/'));
const all = srcs.map((s) => s.text).join('\n');
c.ok('title "Apple Drop" shown', /Apple Drop/.test(all));
c.ok('arrow-key catching kept', /ArrowLeft/.test(all) && /ArrowRight/.test(all));
c.ok('how to play or tutorial', /how to play|tutorial/i.test(all));
c.ok('mute control', /\bmute/i.test(all));
c.ok('pause on Escape or P', /pause/i.test(all) && /['"`](Escape|KeyP|p|P)['"`]/.test(all));
c.ok('game over screen', /game\s*over/i.test(all));
c.ok('retry button or key', /retry|try again|play again|restart/i.test(all));
c.ok('retry does not reload the page', !/location\.reload|location\.href\s*=/.test(all));
c.ok('canvas sized to devicePixelRatio', /devicePixelRatio/.test(all));
const small = smallFonts(srcs);
c.ok('no font size below 14px', small.length === 0, small.slice(0, 3).join(' | '));
const emoji = firstMatch(srcs, EMOJI_RE) || firstMatch(srcs, SYMBOL_ICON_RE);
c.ok('no emoji or dingbat icons', !emoji, emoji);
c.done();
