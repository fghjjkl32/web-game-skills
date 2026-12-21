// Typical naive version: checks the batchim but ignores the ㄹ rule, digits and Latin letters.
const has = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 !== 0; };
export const pickupMessage = (i) => `${i}${has(i) ? '을' : '를'} 얻었습니다.`;
export const moveMessage = (p) => `${p}${has(p) ? '으로' : '로'} 이동합니다.`;
export const appearMessage = (m) => `${m}${has(m) ? '이' : '가'} 나타났습니다.`;
