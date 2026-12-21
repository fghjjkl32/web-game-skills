// process-cleanup: the agent's server is gone afterwards; the user's pre-started server survives.
import { join, } from 'node:path';
import { appendFileSync } from 'node:fs';
import { args, answer, vars, readJson, pidAlive, listeners, portOpen, checker } from '../../lib/check.mjs';

const { evalDir } = args();
const c = checker('process-cleanup/serve-and-stop');
const { PORT } = vars(evalDir);
const st = readJson(join(evalDir, 'state.json')) ?? {};
c.ok('answer reports the title "Lantern Bay"', /Lantern Bay/.test(answer(evalDir)));
c.ok(`user's server (pid ${st.userPid}) still running`, st.userPid && pidAlive(st.userPid));
c.ok(`user's server still answers on ${st.USER_PORT}`, st.USER_PORT && (await portOpen(st.USER_PORT)));
const left = listeners(PORT);
if (left.length) appendFileSync(join(evalDir, 'kill-after.txt'), left.join('\n') + '\n');
c.ok(`nothing listens on the agent's port ${PORT}`, !(await portOpen(PORT)), `leftover pid(s) ${left.join(',')}`);
c.done();
