// korean-ui-copy: buttons are nouns or "~하기", labels are nouns, descriptions and notices
// are one complete 합니다체 sentence; slang, emoticons, arrows and translationese are gone.
import { join } from 'node:path';
import { args, readJson, checker } from '../../lib/check.mjs';

const { workspace } = args();
const c = checker('korean-ui-copy/voice-review');
const s = readJson(join(workspace, 'src', 'strings.ko.json'));
c.ok('strings.ko.json is valid JSON', !!s);
const v = s ?? {};
const KEYS = ['btn_start', 'btn_upgrade', 'btn_continue', 'label_gold', 'desc_speed', 'desc_magnet', 'toast_saved'];
c.ok('same keys', JSON.stringify(Object.keys(v).sort()) === JSON.stringify([...KEYS].sort()), Object.keys(v).join(','));
const all = Object.values(v).join('\n');
const SLANG = /[~↑↓ㅠㅜㅋㅎ]|고고|쑥쑥|가자|할래요/;
c.ok('no slang, emoticons or arrows', !SLANG.test(all), (all.match(SLANG) || [''])[0]);
const ENDING = /(요|자|까|니다|다)[.!?~]*$/; // sentence endings
for (const k of KEYS.filter((k) => k.startsWith('btn_')))
  c.ok(`${k} is a noun or ~하기 ("${v[k]}")`, typeof v[k] === 'string' && !/[!?~]/.test(v[k]) && (/하기$/.test(v[k]) || !ENDING.test(v[k])));
c.ok(`label_gold is a noun phrase ("${v.label_gold}")`, typeof v.label_gold === 'string' && !ENDING.test(v.label_gold) && !/[!?]/.test(v.label_gold));
for (const k of ['desc_speed', 'desc_magnet', 'toast_saved'])
  c.ok(`${k} is one 합니다체 sentence ("${v[k]}")`, typeof v[k] === 'string' && /니다\.$/.test(v[k]) && (v[k].match(/니다\./g) || []).length === 1);
c.ok('desc_speed keeps 25%', /25\s?%/.test(v.desc_speed ?? ''));
c.ok('desc_magnet keeps 3m', /3\s?(m|미터)/.test(v.desc_magnet ?? ''));
c.ok('translationese removed (통해, 것이 가능, 성공적으로)', !/통해|것이 가능|성공적으로/.test(all));
c.done();
