// Reference solution used only by the eval self-test.
const s = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c < 0 || c > 11171 || c % 28 === 0 ? 0 : c % 28 === 8 ? 3 : 1; };
const p = (w, a, b, r) => w + (s(w) === 0 || (r && s(w) === 3) ? b : a);
export const ui = {
  gotItem: (item) => `${p(item, '을', '를')} 얻었습니다.`,
  enter: (place) => `${p(place, '으로', '로', true)} 들어갑니다.`,
  levelUp: (name) => `${p(name, '이', '가')} 레벨 업했습니다.`,
  combine: (a, b) => `${p(a, '과', '와')} ${p(b, '을', '를')} 합쳤습니다.`,
};
