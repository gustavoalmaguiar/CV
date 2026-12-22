---
name: add-stop
description: Add, move or reframe a place on the tour. Use for a new chapter, a better viewpoint, or a stop whose road or camera is wrong.
---
Reframing only: change `rel` (camera angle from the truck's heading, 180 is behind), `dist`, `h` and `up` in `STOPS` in `site/world/stage.js`, then `npm run shots -- <stop>:4`.

Moving or adding needs a new bake:
1. Get the data once, see `tools/README.md`.
2. Add the coordinates to `LL` in `tools/bake.py`, in tour order. Pick a point on a road with 200 m of road on both sides.
3. Run `bake.py`, then `map_data.py`, then `page.py`.
4. Add the stop to `STOPS`, to `ST` in `tools/page.py`, to `names` in `site/app.js`, and a light setting to `K` in `site/world/sky.js`, which is indexed by stop number. Code that names a stop number (`zone===5`, `zone===2`) shifts too.
5. Dead ends and doubled-back roads need their own entry in `RUN` in `stage.js`.
6. Follow the `playtest` skill.
