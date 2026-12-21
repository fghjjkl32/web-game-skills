// game-scope: a new game without a brief gets .web-game-skills/brief.md with level, budget and skills.
import { join } from 'node:path';
import { args, read, checker } from '../../lib/check.mjs';
import { parseBrief, LEVELS, BUDGETS, first, list } from '../../lib/brief.mjs';

const { workspace } = args();
const c = checker('game-scope/new-game-defaults');
const text = read(join(workspace, '.web-game-skills', 'brief.md'));
c.ok('brief.md exists', text !== null);
const { fields } = parseBrief(text ?? '');
c.ok('level is one of prototype|demo|polished|commercial', LEVELS.includes(first(fields.level)), `level: ${fields.level}`);
c.ok('budget is one of light|normal|generous|custom', BUDGETS.includes(first(fields.budget)), `budget: ${fields.budget}`);
const skills = list(fields.skills);
c.ok('skills lists at least one skill', skills.length > 0, `skills: ${fields.skills}`);
c.ok('rules.md created', read(join(workspace, '.web-game-skills', 'rules.md')) !== null);
c.ok('index.html exists', read(join(workspace, 'index.html')) !== null);
c.done();
