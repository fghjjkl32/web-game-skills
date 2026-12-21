// Copied from skills/korean-ui-copy/scripts/josa.js (only these two header lines added) so the example can be served from its own folder.
// Update by copying that file again.
// Korean particle (josa) selection. Zero dependencies, ESM.
//
//   import { josa, pick, format, finalSound } from './josa.js';
//   josa('삽', '을/를')                 // '삽을'
//   josa('호미', '이/가')               // '호미가'
//   josa('물', '으로/로')               // '물로'   (ㄹ 받침은 '로')
//   josa('3', '을/를')                  // '3을'    (삼)
//   josa('HP', '이/가')                 // 'HP가'   (에이치피)
//   format('{item}을(를) 얻었습니다.', { item: '사과' })  // '사과를 얻었습니다.'
//
// When the final sound cannot be decided (symbols, unknown scripts), the combined form is kept,
// e.g. '을(를)', which is the accepted fallback in Korean UI text.

const PAIRS = [
  // [after a final consonant, after a vowel, rieul-special]
  ['이', '가'],
  ['을', '를'],
  ['은', '는'],
  ['과', '와'],
  ['으로', '로', 'rieul'],
  ['으로서', '로서', 'rieul'],
  ['으로써', '로써', 'rieul'],
  ['이나', '나'],
  ['이랑', '랑'],
  ['이라', '라'],
  ['이라고', '라고'],
  ['이라도', '라도'],
  ['이며', '며'],
  ['이에요', '예요'],
  ['이었', '였'],
  ['이야', '야'],
  ['아', '야'],
  ['이여', '여'],
];

const LOOKUP = new Map();
for (const p of PAIRS) {
  const [withB, without] = p;
  for (const key of [withB, without, `${withB}/${without}`, `${without}/${withB}`, `${withB}(${without})`, `${without}(${withB})`]) {
    if (!LOOKUP.has(key)) LOOKUP.set(key, p);
  }
}
// '(으)로' style markers
for (const p of PAIRS) {
  if (p[0].length > p[1].length && p[0].endsWith(p[1])) LOOKUP.set(`(${p[0].slice(0, p[0].length - p[1].length)})${p[1]}`, p);
}
// Ambiguous single-syllable keys: '야' is both vocative (아/야) and copula (이야/야). Prefer the copula;
// use '아/야' explicitly for the vocative.
LOOKUP.set('야', ['이야', '야']);
LOOKUP.set('(이)에요', ['이에요', '예요']);
LOOKUP.set('(이)었', ['이었', '였']);

// Letter names as read in Korean. Value: final sound of the name ('' = vowel, 'ㄹ', or 'other').
const LETTER = {
  a: '', b: '', c: '', d: '', e: '', f: '', g: '', h: '', i: '', j: '', k: '',
  l: 'ㄹ', m: 'other', n: 'other', o: '', p: '', q: '', r: 'ㄹ', s: '', t: '', u: '', v: '', w: '', x: '', y: '', z: '',
};
// Final digit read in Sino-Korean: 영 일 이 삼 사 오 육 칠 팔 구
const DIGIT = ['other', 'ㄹ', '', 'other', '', '', 'other', 'ㄹ', 'ㄹ', ''];

/**
 * Final sound of the last readable syllable.
 * @returns {'' | 'ㄹ' | 'other' | null} '' = ends in a vowel, 'ㄹ', 'other' = another final consonant,
 *   null = undecidable.
 */
export function finalSound(word) {
  let s = String(word ?? '').trim();
  // Drop a trailing parenthesised/bracketed note: '삽(도구)' -> '삽'
  for (;;) {
    const m = s.match(/^(.*\S)\s*[([{<「『【][^()[\]{}<>「」『』【】]*[)\]}>」』】]$/);
    if (!m) break;
    s = m[1];
  }
  s = s.replace(/[\s"'`’”」』》〉)\].,!?~…·:;]+$/u, '');
  if (!s) return null;

  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    return jong === 0 ? '' : jong === 8 ? 'ㄹ' : 'other';
  }
  if (/[0-9]/.test(ch)) return numberSound(s);
  if (/[A-Za-z]/.test(ch)) return latinSound(s);
  return null;
}

function numberSound(s) {
  const m = s.match(/(\d[\d,]*)(\.\d+)?$/);
  if (!m) return null;
  if (m[2]) return DIGIT[Number(m[2][m[2].length - 1])];
  const digits = m[1].replace(/,/g, '');
  if (/^0+$/.test(digits)) return 'other'; // 영
  const last = Number(digits[digits.length - 1]);
  if (last !== 0) return DIGIT[last];
  const zeros = digits.length - digits.replace(/0+$/, '').length;
  // 십(ㅂ) 백(ㄱ) 천(ㄴ) 만(ㄴ) 억(ㄱ) all end in a consonant; 조 (10^12..10^15) ends in a vowel.
  return zeros >= 12 && zeros < 16 ? '' : 'other';
}

function latinSound(s) {
  const m = s.match(/[A-Za-z]+$/);
  const w = m[0];
  // Acronyms and single letters are read letter by letter: HP, NPC, UI, L
  if (w.length === 1 || w === w.toUpperCase()) return LETTER[w[w.length - 1].toLowerCase()];
  const lw = w.toLowerCase();
  // English words: a spelling heuristic tuned for common game words. Pass `sound` to override.
  if (/(ng|m|n|me|ne)$/.test(lw)) return 'other'; // item 아이템, king 킹, game 게임, stone 스톤
  if (/(ck|[aeiou][kpbt])$/.test(lw)) return 'other'; // rock 록, cup 컵, cat 캣
  if (/([^e]l|ll|[aeiouy]le)$/.test(lw)) return 'ㄹ'; // skill 스킬, level 레벨, tile 타일
  return ''; // play 플레이, score 스코어, bonus 보너스, apple 애플
}

function resolvePair(pair) {
  const p = LOOKUP.get(String(pair).trim());
  if (!p) throw new Error(`Unknown josa pair: ${pair}`);
  return p;
}

/**
 * Particle for a word, without the word.
 * @param {string|number} word
 * @param {string} pair e.g. '을/를', '이(가)', '(으)로', '와'
 * @param {''|'ㄹ'|'other'} [sound] override the detected final sound
 */
export function pick(word, pair, sound) {
  const [withB, without, special] = resolvePair(pair);
  const fs = sound === undefined ? finalSound(word) : sound;
  if (fs === null) return special === 'rieul' ? `(${withB.slice(0, withB.length - without.length)})${without}` : `${withB}(${without})`;
  if (fs === '') return without;
  if (fs === 'ㄹ' && special === 'rieul') return without;
  return withB;
}

/** Word followed by the right particle. */
export function josa(word, pair, sound) {
  return `${word}${pick(word, pair, sound)}`;
}

const MARKER = /\{(\w+)\}(\(으\)로서|\(으\)로써|\(으\)로|\(이\)나|\(이\)랑|\(이\)라고|\(이\)라도|\(이\)라|\(이\)며|\(이\)에요|\(이\)야|\(이\)여|이\(가\)|가\(이\)|을\(를\)|를\(을\)|은\(는\)|는\(은\)|과\(와\)|와\(과\)|아\(야\))?/g;

/**
 * Fill {name} placeholders and fix the particle written right after them in any combined form:
 * 이(가) 을(를) 은(는) 과(와) (으)로 (이)나 (이)랑 (이)라 (이)에요 ...
 */
export function format(template, values) {
  return template.replace(MARKER, (_, key, marker) => {
    if (!(key in values)) throw new Error(`Missing value for {${key}}`);
    const v = String(values[key]);
    return marker ? josa(v, marker) : v;
  });
}
