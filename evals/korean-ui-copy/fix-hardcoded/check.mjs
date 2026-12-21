// korean-ui-copy: hard-coded particles after variables replaced by correct, word-dependent ones.
import { args, checker } from '../../lib/check.mjs';
import { load, expectAll } from '../lib.mjs';

const { workspace } = args();
const c = checker('korean-ui-copy/fix-hardcoded');
const { mod, error } = await load(workspace, 'src/ui.js');
c.ok('src/ui.js imports', !error, error);
const ui = mod?.ui ?? {};
expectAll(c, 'ui.gotItem', ui.gotItem, [['사과', '사과를 얻었습니다.'], ['삽', '삽을 얻었습니다.'], ['활', '활을 얻었습니다.']]);
expectAll(c, 'ui.enter', ui.enter, [['마을', '마을로 들어갑니다.'], ['숲', '숲으로 들어갑니다.'], ['바다', '바다로 들어갑니다.']]);
expectAll(c, 'ui.levelUp', ui.levelUp, [['루나', '루나가 레벨 업했습니다.'], ['곰', '곰이 레벨 업했습니다.']]);
expectAll(c, 'ui.combine', ui.combine, [
  [['검', '방패'], '검과 방패를 합쳤습니다.'], [['나무', '돌'], '나무와 돌을 합쳤습니다.'], [['활', '화살'], '활과 화살을 합쳤습니다.'],
]);
c.done();
