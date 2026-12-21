// korean-ui-copy: particles chosen by the final sound of any inserted word,
// including the ㄹ + (으)로 rule, numbers (read in Sino-Korean) and Latin acronyms.
import { args, checker } from '../../lib/check.mjs';
import { load, expectAll } from '../lib.mjs';

const { workspace } = args();
const c = checker('korean-ui-copy/particles');
const { mod, error } = await load(workspace, 'src/messages.js');
c.ok('src/messages.js imports', !error, error);
const m = mod ?? {};
expectAll(c, 'pickupMessage', m.pickupMessage, [
  ['사과', '사과를 얻었습니다.'], ['삽', '삽을 얻었습니다.'], ['물', '물을 얻었습니다.'],
  ['HP 포션', 'HP 포션을 얻었습니다.'], ['3', '3을 얻었습니다.'], ['HP', 'HP를 얻었습니다.'],
]);
expectAll(c, 'moveMessage', m.moveMessage, [
  ['숲', '숲으로 이동합니다.'], ['마을', '마을로 이동합니다.'], ['바다', '바다로 이동합니다.'],
  ['동굴', '동굴로 이동합니다.'], ['2층', '2층으로 이동합니다.'], ['7', '7로 이동합니다.'],
]);
expectAll(c, 'appearMessage', m.appearMessage, [
  ['오크', '오크가 나타났습니다.'], ['슬라임', '슬라임이 나타났습니다.'], ['용', '용이 나타났습니다.'],
  ['10', '10이 나타났습니다.'], ['NPC', 'NPC가 나타났습니다.'],
]);
c.done();
