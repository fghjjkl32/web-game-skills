// Reference solution used only by the eval self-test.
const DIGIT = { 0: 1, 1: 3, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 3, 8: 3, 9: 0 }; // 0 vowel, 1 consonant, 3 rieul
const LATIN = { L: 3, M: 1, N: 1, R: 3 };
function sound(word) {
  const ch = String(word).trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) { const f = (code - 0xac00) % 28; return f === 0 ? 0 : f === 8 ? 3 : 1; }
  if (/\d/.test(ch)) { const s = String(word).match(/\d+$/)[0]; if (/[1-9]0+$/.test(s) && s.length > 1) return s.length >= 13 ? 0 : 1; return DIGIT[ch]; }
  if (/[A-Za-z]/.test(ch)) return LATIN[ch.toUpperCase()] ?? 0;
  return 0;
}
const pick = (w, after, vowel, rieulVowel = false) => { const s = sound(w); return w + (s === 0 || (rieulVowel && s === 3) ? vowel : after); };
export const pickupMessage = (item) => `${pick(item, '을', '를')} 얻었습니다.`;
export const moveMessage = (place) => `${pick(place, '으로', '로', true)} 이동합니다.`;
export const appearMessage = (m) => `${pick(m, '이', '가')} 나타났습니다.`;
