---
name: korean-ui-copy
description: Use when writing or reviewing Korean text for a game or app UI (buttons, tooltips, tutorials, notifications, upgrade descriptions), when a name or number is inserted into a Korean sentence and needs the right particle (이/가, 을/를, 은/는, 와/과, 으로/로), or when Korean copy reads as translated, chatty or "AI-like".
---

# Korean UI Copy

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`): follow their level, budget and rules over the defaults here.

Two failures show up in agent-written Korean UI: particles that do not match the inserted word ("삽가", "물으로") and copy that is chatty, punny or translated ("여기서 또 1.25배 빨리!", "강화하러 가자"). Players notice both immediately.

## Particles: never hard-code them after a variable

```js
import { josa, pick, format } from '<skill-dir>/scripts/josa.js';

josa('삽', '을/를');          // '삽을'
josa('호미', '이/가');        // '호미가'
josa('물', '(으)로');         // '물로'    ㄹ 받침 + (으)로 -> 로
josa('3', '을/를');           // '3을'     numbers read as 일 이 삼 ...
josa('HP', '이/가');          // 'HP가'    acronyms read letter by letter
format('{item}을(를) 얻었습니다.', { item: '사과' });  // '사과를 얻었습니다.'
```

- Pairs: 이/가, 을/를, 은/는, 와/과, (으)로, (으)로서, (으)로써, (이)나, (이)랑, (이)라, (이)라고, (이)라도, (이)며, (이)에요, (이)었, (이)야, 아/야, (이)여. Any spelling works: `'을/를'`, `'를'`, `'을(를)'`.
- ㄹ rule: words ending in ㄹ take 로, not 으로.
- Numbers: last digit read in Sino-Korean; round numbers by unit (십 백 천 만 억 end in a consonant, 조 in a vowel). Decimals by the last digit.
- Latin: acronyms by letter names (L, M, N, R end in a consonant); English words by a spelling heuristic. Override when wrong: `pick('Steam', '이/가', '')` (`''` vowel, `'ㄹ'`, `'other'` consonant).
- Unknown characters keep the combined form `을(를)`, which is acceptable Korean UI.
- Keep translation strings with combined markers (`{name}이(가)`) and run them through `format()` at render time.

Tests: `node --test <skill-dir>/tests/josa.test.js` (Node 22+).

## Voice

| Where | Form | Good | Avoid |
|---|---|---|---|
| Buttons, menus | noun or "~하기" | 시작하기, 이어하기, 강화하기, 확인, 취소 | 강화하러 가자, 시작! |
| Labels, status, HUD | noun | 보유 젤리, 최대 크기, 구매 가능, 젤리 부족 | 젤리가 모자라요 |
| Descriptions, tooltips, notices | one complete 합니다체 sentence | 이동 속도가 25% 증가합니다. / 저장하지 못했습니다. | 이동속도 25%↑, 여기서 또 빨리, 쑥쑥 자라요~ |
| Guide cards that invite an action | "~해 봅시다" allowed | 포인트로 도구를 만들어 봅시다. | 포인트로 도구 만들기 |
| Short effect pop-ups | short exclamation | 클리어!, 신기록! | long sentences |

- Use familiar game words (보스, 도전, 획득, 출현, 신기록) over invented lore terms for system labels. Personality goes into names and art, not into sentences.
- One line per message. Longer explanations become pictures, numbers or key icons.
- No taglines or sub-copy under titles.
- `·` (가운뎃점) only between list items ("공격·방어·회피"). Elsewhere use a space, colon, parentheses, comma or period.
- Body text at least 14px; Korean at 12px is hard to read on high-DPI screens.

## Translationese and AI tells to remove

| Instead of | Write |
|---|---|
| ~을 통해 획득할 수 있습니다 | ~에서 얻습니다 |
| ~하는 것이 가능합니다 | ~할 수 있습니다 |
| 당신의 / 그것은 | drop the pronoun |
| ~에 대한 정보를 확인하세요 | ~을(를) 확인합니다 / 확인하기 |
| 성공적으로 저장되었습니다 | 저장했습니다 |
| 노력/여정/마법 같은 비유 | the literal effect |

## Review pass

1. Grep the UI strings for a variable followed directly by a particle (`}을`, `}이`, `} 을`) and replace with `format()` markers.
2. Read every button: noun or ~하기?
3. Read every description: one full 합니다체 sentence that states the effect with numbers?
4. Remove slang, puns, sub-copy, decorative `·`.
