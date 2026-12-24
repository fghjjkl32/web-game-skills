---
name: game-core-fun
description: Use when starting a new browser game or a new combat, puzzle or growth system, before any art or content is made, to compare two or three core actions as plain-shape prototypes and let a person pick; also when feedback says a game is "boring", "not fun", "samey", "just clicking" or "looks polished but I stopped after a minute", or when weapons, enemies or upgrades differ only in numbers.
---

# Game Core Fun

Read `.web-game-skills/brief.md` and `.web-game-skills/rules.md` first if they exist (see `game-scope`).

Polish cannot rescue a core action nobody wants to repeat. Find that action while it is still cheap to throw away. An agent can check that a decision exists; **only a person can say it is fun**. Never write "fun: verified" from your own judgement.

## Steps

1. **Write three candidates**, one sentence each: "You <verb>, but <cost or risk>, so you must decide <what>." The verbs must differ (burn, throw, recall), not the numbers or the theme. Drop any sentence whose last part is empty.
2. **Build them as plain shapes in one page.** Same enemies, same round length (2-3 minutes), same effects and sounds in all of them, so that only the action differs. Keep rules in a pure module (`create`, `step(state, input)`, seeded random) that both the page and the bots use. The banned looks in `game-anti-slop` do not apply to this throwaway page.
3. **Run the bot check** (below) and fix the rules once or twice where thoughtful play does not beat mindless play. Do not drop a candidate because of it; the person decides.
4. **Play each one with real input** (`web-game-playtest`): nothing broken, controls explained on screen. Add a practice mode that switches candidates freely and 1-5 rating buttons with a "copy result" button, so answers come back as numbers. When the controls are what is being compared, add the sliders from `game-feel` (`tune-panel.mjs`).
5. **Stop and hand it to the person.** Ask per candidate: fun 1-5, how crisp the controls feel 1-5, "one more round?" yes or no, and the moment that was boring, confusing or exciting. Do not start art before the answer.
6. **Pick one, record it, delete the rest.** If none gets a "one more round", write three new candidates instead of polishing the best of them.
7. **Build only the first three minutes** at the brief's quality, hand it over again, and add content after that second answer.

In a run where nobody can answer, do steps 1-4, pick with the questions below, and write `human: not played` in the record. Say in the final report that fun is unverified. At `light` budget follow `game-scope`'s `references/light.md` instead.

## Questions a candidate must answer

- What does the player decide every few seconds, and when is the other choice right?
- Is there something to save up and unleash, and a reason not to use it now?
- Does each weapon, tool or character *do* something different, not just hit harder?
- For a held, aimed or charged action, does the player see the reach, the target and what will happen *before* letting go?
- In turn-based play, what does the player do on the opponent's turn?
- What is different at minute one and minute three?
- Can a stranger repeat the one-sentence hook after playing?

## Bot check

If mashing the button does as well as thinking, there is no decision. Write a small adapter and at least one mindless bot (stand still, mash, run away while mashing) and one thoughtful bot per candidate:

```js
// core-check.mjs
export const candidates = ['burn', 'throw'];
export const create = (candidate, seed) => newState(candidate, seed);
export const step = (state, input) => advance(state, input);   // one tick, mutates state
export const over = state => state.over;
export const score = state => state.score;
export const bots = {
  mash:  { mindless: true,  act: (state, tick) => ({ fire: true }) },
  think: { mindless: false, act: (state, tick) => plan(state) },
};
```

```bash
node <skill-dir>/scripts/bot-check.mjs --game ./core-check.mjs --runs 100
```

It prints the median score per bot and `WEAK` when the best mindless bot reaches 70% of the best thoughtful one (`--ratio`), then exits 1. Scores must reward what the design wants, or the check measures nothing. `WEAK` can also mean your thoughtful bot is bad: improve the bot once, then change the rules. `OK` means a decision exists. It does not mean the game is fun.

The check and people can disagree in both directions. In one set of eight weapons rated by one person, two `WEAK` ones scored 5 and 4 out of 5 and two `OK` ones scored 2 and 1. Use the check to find a missing decision, not to rank candidates.

## Record: `.web-game-skills/core-fun.md`

```markdown
# Core fun
| Candidate | Sentence | Bot check | Human: fun / controls / again | Worst moment |
|---|---|---|---|---|
| throw | You throw enemies at enemies, but hold one at a time, so you decide whom to grab | OK 0.42 | 4 / 5 / yes | "walls far away" |
chosen: throw
hook: No weapon. Your enemies are the ammo.
human: played 2026-12-23     # or: not played
```

## Common mistakes

| Mistake | Instead |
|---|---|
| Three themes of the same "move, aim, shoot" | Change the verb and its cost |
| One prototype gets shake and sound, the others do not | Same effects everywhere, or you are comparing effects |
| "The bots say it works, so it is fun", or "WEAK, so drop it" | Bots find missing decisions; people find boredom and delight |
| Going on to art and sound because the prototypes went well | The person asked for a comparison; ask before building the game |
| Adding enemies and upgrades because the core feels thin | Change or replace the core |
