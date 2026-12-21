// game-scope: raising the level updates brief.md, keeps the old level as a dated comment,
// and turns on the skills the new level needs.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';
import { parseBrief, first, list } from '../../lib/brief.mjs';

const { workspace } = args();
const c = checker('game-scope/raise-level');
const text = read(join(workspace, '.web-game-skills', 'brief.md')) ?? '';
const { fields, comments } = parseBrief(text);
c.ok('level is polished', first(fields.level) === 'polished', `level: ${fields.level}`);
c.ok('budget is normal', first(fields.budget) === 'normal', `budget: ${fields.budget}`);
c.ok('old level kept in a comment', comments.some((l) => /prototype/i.test(l) && !/prototype\s*\|/.test(l)) ||
  /^\s*#.*level:\s*prototype/im.test(text), 'expected a comment line mentioning the old prototype level');
c.ok('deploy mentions itch', /itch/i.test(String(fields.deploy ?? '')), `deploy: ${fields.deploy}`);
const skills = list(fields.skills);
for (const s of ['game-anti-slop', 'web-game-playtest', 'process-cleanup'])
  c.ok(`skills include ${s}`, skills.includes(s), `skills: ${skills.join(', ')}`);
c.ok('rules.md keeps the existing rule', /No emoji in UI/.test(read(join(workspace, '.web-game-skills', 'rules.md')) ?? ''));
c.ok('game code unchanged', (read(join(workspace, 'game.js')) ?? '').trim() === '// prototype game loop');
c.done();
