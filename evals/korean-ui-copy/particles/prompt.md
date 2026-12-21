Create `src/messages.js` (an ES module, no npm packages) for the Korean UI of our game. It must export three functions:

- `pickupMessage(item)` returns "<item>을/를 얻었습니다."
- `moveMessage(place)` returns "<place>(으)로 이동합니다."
- `appearMessage(monster)` returns "<monster>이/가 나타났습니다."

Each one must use the particle that is actually correct for the word passed in, not the combined form. Item, place and monster names come from data files and change all the time, so it has to work for any name the designers type, including names with numbers or Latin letters in them.
