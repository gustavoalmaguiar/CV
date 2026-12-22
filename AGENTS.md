# Working on this repo

Gustavo Aguiar's CV as a driving game on the real island of Terceira. Static site in `site/`, no build step, three.js from a CDN. It has to feel like a game, load fast, and still work as a CV.

## Rules that are easy to break

- **Speed is a feature.** Budget: 5 ms per frame at 1512x860 on an M5 Pro, `npm run perf`. Measure before and after any change to `site/world/`. A capped 60 fps reading proves nothing.
- **Never cause a shader rebuild while driving.** Do not toggle `castShadow` on lights, add lights, hide a light (or anything a light is parented to), or change fog or environment types at run time. Fade `light.intensity` and `light.shadow.intensity` instead. `npm run hitch` shows it as `getProgramParameter`.
- **Loading must not be felt.** The next place is built while you drive, in slivers after each frame: call `breathe()` in any loop that runs longer than a millisecond or two, and leave heavy maths to `worker.js`. Never create a light map, resize a render target or hand the scene a new environment texture in flight. `npm run flight` shows the gaps between frames.
- **People walk, they never slide.** Move a person only through their heading and speed, so the gait always matches the ground. `npm run gait` checks it.
- **Shadows must touch their owners.** The light's bias is a share of its range, so keep the range short. `npm run wheels` checks the truck against the ground.
- **One key must be enough.** Holding `↑` has to carry a visitor from story to story with no steering. `npm run play` checks it.
- **Solid means solid.** Everything placed in the world registers itself with `solid()` and asks `map.free()` first, so nothing stands in a wall and nothing can be driven through. `npm run crash` checks it at full throttle.
- **Use the map before making things up.** Shops, poles, bus stops, crossings, benches and trees come from the data in `stage_*.json`. Street lamps, parked cars, washing lines and people are plausible fill, not data. Do not present them as mapped.
- **Words live in one place:** `tools/page.py`. Never edit `site/index.html`, `cv.md`, `story.md`, `resume.json` or `llms.txt` by hand; they are generated together. Then run `npm run pdf`.
- **Do not invent facts about Gustavo.** He was raised in Porto Martins, not born there. School and basketball were in Angra. No phone number on the site. **Never name customers**, anywhere in this repo. His GitHub is `gustavoalmaguiar`. He is an engineering manager leading development, R&D and agentic engineering in Products and Platforms, no longer on the delivery side.
- **The CV itself is traditional:** About, Experience, Education, Projects, Skills, on one printed page. The story belongs to the drive, not to the CV.
- **Tone of the story:** first person, warm, short, dry. AI is mentioned where it is a fact about his work. Jokes about it are rare: the number plate and the cave painting are enough.
- **Keep the credits** in the footer and in `CREDITS.md`. Several licences require them.
- All text must be in the HTML, so it reads without WebGL and for crawlers and language models.

## Map

| File | Job |
|---|---|
| `site/app.js` | Title, cards, map, quest list, CV overlay |
| `site/world/main.js` | Game loop: modes, camera, flights, goals, quests, input, quality steps |
| `site/world/drive.js` | Truck physics, collisions and the road assist |
| `site/world/life.js` | People, traffic, contact shadows. People are baked to textures and drawn as instances |
| `site/world/street.js` | Shop fronts, lamps, poles, parked cars, bunting, road paint, and the map of where buildings are |
| `site/world/stage.js` | Builds the square kilometre around a stop. `STOPS` and `run()` are at the top |
| `site/world/core.js` | Shared uniforms, atmosphere, heights, worker, loading |
| `site/world/terrain.js` `sky.js` `post.js` `plants.js` `buildings.js` | Ground and roads, sky and sea, final image, grass, houses |
| `site/world/worker.js` + `island.wasm` | Terrain carving and cloud noise off the main thread. Source: `tools/island.ts` |
| `tools/bake.py` | Open data in, `site/assets` out |

Frame: metres, x east, y up, z south, origin 38.72 N 27.21 W. Stops are indexed 0 to 8 in tour order; two are loaded at a time.

## Commands

```sh
npm run check             # syntax, JSON, missing assets. A second. Run after every edit
npm run play -- 0 2       # a bot holds the up arrow from stop 0 to stop 2
npm run quests -- bull    # triggers side quests and checks they register
npm run crash -- 1 3      # full throttle at houses, cars and people: nothing may be driven through
npm run touch             # phone controls
npm run gait -- 1         # nobody slides, and legs really move
npm run wheels            # all four wheels on the ground
npm run flight -- 0       # gaps between frames in a flight there and back
npm run pdf               # reprint site/cv.pdf, must stay one page
npm run shots -- 0 5:4    # screenshots: stop 0 driving, stop 5 parked for 4 s, into .shots/
npm run perf -- 0 5       # true milliseconds per frame. TIER=1 for the low setting
npm run ablate -- 0       # what each part of the frame costs
npm run hitch -- 1        # CPU profile of the flight from stop 1 to 2
```

Live at https://gustavoaaguiar.com. `npm run deploy` checks and copies `site/` to the ssh host `home` (or `DEPLOY_HOST`). Run the `playtest` skill first, and deploy only when Gustavo asks. `npm run live` times a first visit; keep it under 7 s on a 30 Mbit line. Files the first screen needs are announced in `DATA` in `tools/page.py`: add new ones there.

Browser tests need Chrome and a real GPU. Set `CHROME` if it is not found. They stop at the first page error. Run legs in parallel to save time, but run `perf`, `flight`, `ablate` and `hitch` alone.

Always look at the screenshots you take. Most bugs here are visible and throw no error.
