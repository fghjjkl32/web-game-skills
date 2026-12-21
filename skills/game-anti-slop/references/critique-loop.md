# Multi-critic review loop

## Setup

Inputs for every critic: the latest playtest screenshots (DPR 1 and 2), the report from `web-game-playtest`, the game's goal in two sentences, and the repository path.

Areas (one critic each, independent, no access to the others' answers):

1. **Fun**: is there a reason to do one more run? Are choices meaningfully different? Is there a clear next goal?
2. **UI/UX**: can a new player tell what everything is and what clicking does? One instruction at a time? Text readable?
3. **Art**: do all assets share outline, saturation, scale and palette? Is anything self-drawn or emoji?
4. **Code**: dead code, duplicated state, magic numbers that belong in a data file, missing tests for formulas.
5. **Performance**: frame time on a mid laptop, garbage per frame, asset sizes, start-up time.
6. **Does it feel AI-made**: generic boxes, emoji, filler copy, symmetric empty layouts, sameness between screens.
7. **Overall quality**: would a player recommend it?

## Critic prompt

```
You are a strict reviewer for <area> of a browser game. Look at the screenshots in <dir> and the
code in <repo>. Score <area> from 1 to 10. List at most 5 problems, each with: what the player sees,
why it hurts, and a concrete fix (file or screen). Do not praise. Do not review other areas.
Answer as:
score: <n>
1. <problem> | <fix>
```

## Running the critics with different agents

- Agents that can start sub-agents (Claude Code, Codex, Gemini CLI and others): start one sub-agent per area in parallel with the prompt above, using the strongest model available. Critics report and stop; fixes go to the agent that owns the code.
- Agents without sub-agents: run the areas one at a time in fresh conversations, or ask a second agent/tool to review, so the reviewer is not anchored on your own reasoning.

## Loop

1. Collect scores. Fix every problem in areas under 8, highest impact first.
2. Re-playtest from a fresh save (new screenshots).
3. Re-run critics only for areas that were under 8, plus any area your fixes touched.
4. Stop when all areas are 8 or more. Report the final table:

```
| area | round 1 | round 2 | final |
```

Do not stop to wait for a person between rounds when they asked you to iterate until satisfied; report the result at the end.
