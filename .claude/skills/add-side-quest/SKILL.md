---
name: add-side-quest
description: Add a hidden side quest or easter egg to the game.
---
A good one is found by doing something silly on purpose, needs no instructions, and takes under ten seconds.
1. Give it a key, name, hint and punchline in `Q` in `site/app.js`, and change the `/6` totals there and in `tools/page.py`.
2. Expose what it needs on `g.userData` in `site/world/stage.js`, for example `g.userData.bull = b`.
3. Trigger it with `win('key')` in `ground()` or `horn()` in `site/world/main.js`.
4. Add a case to `tools/test/quests.mjs` and run `npm run quests -- key`.
5. It must not block the road, and it must not cost frame time when nobody is near.
