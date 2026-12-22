---
name: playtest
description: Prove the game still plays from start to finish. Use before committing changes to driving, stops, camera, goals or input.
---
1. `npm run check`.
2. In parallel: `npm run play -- 0 1`, `npm run play -- 3 4`, `npm run play -- 6 7`, `npm run quests`, `npm run touch`, `npm run crash`, `npm run gait`, `npm run wheels`. Each must print PASS.
3. Open the images in `.shots/`. Look for: the truck off the road, the camera inside a wall, a card over the truck, black or white squares, things floating.
4. Bot stuck? Log `c.s`, `c.lat` and `c.steer` from `__game.dbg.c`. The usual cause is a route that doubles back or a sharp corner, not the steering.
