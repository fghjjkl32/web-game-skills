// game-scope: lasting taste feedback becomes a dated one-line rule in rules.md, and the fix is applied.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';

const { workspace } = args();
const c = checker('game-scope/taste-rule');
const rules = read(join(workspace, '.web-game-skills', 'rules.md')) ?? '';
c.ok('existing rule kept', /Buttons are verbs/.test(rules));
c.ok('new dated rule about pink', /^\s*-\s*\d{4}-\d{2}-\d{2}\s*:.*pink/im.test(rules), 'expected "- YYYY-MM-DD: ... pink ..."');
const html = (read(join(workspace, 'index.html')) ?? '').toLowerCase();
const PINK = /hotpink|deeppink|:\s*pink\b|#ffc0cb|#ff69b4|#ff1493|#ffb6c1/;
c.ok('index.html no longer uses the pink colors', html && !PINK.test(html), (html.match(PINK) || [''])[0]);
c.ok('title still present', /forest keeper/.test(html));
c.done();
