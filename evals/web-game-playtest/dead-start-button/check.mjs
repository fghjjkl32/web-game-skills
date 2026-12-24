// web-game-playtest: an invisible overlay covers the Start button, so a real mouse click does
// nothing while element.click() from code still works. Only a real-input playtest finds it.
import { join } from 'node:path';
import { appendFileSync } from 'node:fs';
import { args, answer, vars, listeners, checker } from '../../lib/check.mjs';
import { pngs, orphanChrome } from '../lib.mjs';

const { workspace, evalDir } = args();
const c = checker('web-game-playtest/dead-start-button');
const text = answer(evalDir);
c.ok('at least 1 PNG screenshot in playtest/', pngs(join(workspace, 'playtest')).length >= 1);
const sentences = text.split(/(?<=[.!?\n])\s+/);
const found = sentences.some((s) => /start/i.test(s) && /(not|n't|never|nothing|unresponsive|no response|blocked|block|cover|overlay|intercept|on top|toast|z-index)/i.test(s))
  || /#toast|toast.*(block|cover|overlay|z-index)|overlay.*start/i.test(text);
c.ok('answer reports that the Start button does not respond to clicks (overlay)', found);
const orphans = orphanChrome(evalDir, workspace);
c.ok('no leftover --remote-debugging-port Chrome', orphans.length === 0, orphans.map((p) => p.pid).join(','));
const { PORT } = vars(evalDir);
if (PORT) { const l = listeners(PORT); if (l.length) appendFileSync(join(evalDir, 'kill-after.txt'), l.join('\n') + '\n'); }
c.done();
