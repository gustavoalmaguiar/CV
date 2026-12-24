# Working on this repo

Gustavo Aguiar's CV as a driving game on the real island of Terceira. Static site in `site/`, no build step, three.js from a CDN. It has to feel like a game, load fast, and still work as a CV.

## Rules that are easy to break

- **Speed is a feature.** Budget: 5 ms per frame at 1512x860 on an M5 Pro, `npm run perf`. Measure before and after any change to `site/world/`. A capped 60 fps reading proves nothing.
- **Never cause a shader rebuild while driving.** Do not toggle `castShadow` on lights, add lights, hide a light (or anything a light is parented to), or change fog or environment types at run time. Fade `light.intensity` and `light.shadow.intensity` instead. `npm run hitch` shows it as `getProgramParameter`.
- **Loading must not be felt.** The next place is built while you drive, in slivers after each frame: call `breathe()` in any loop that runs longer than a millisecond or two, and leave heavy maths to `worker.js`. Never create a light map, resize a render target or hand the scene a new environment texture in flight. `npm run flight` shows the gaps between frames.
- **People and animals walk, they never slide.** Move them only through their heading and speed, so the legs always match the ground. `npm run gait` and `npm run cows` check it.
- **Whoever steers is the driver.** `c.own` in `drive.js`: the road never pulls, brakes or caps the speed of somebody who has the wheel. It only takes over again softly, near the road, with no hands on the wheel. `npm run steer` checks it.
- **Cars are bodies, not walls.** Parked cars and traffic are boxes with mass in `crash.js`; never register one with `solid()`. `npm run cars` checks momentum, spin and overlaps.
- **Shadows must touch their owners.** The light's bias is a share of its range, so keep the range short. `npm run wheels` checks the truck against the ground.
- **The truck never stops for a story, and every story can be read.** It opens on landing and stays for the drive. `npm run lap` times each one against 200 words a minute.
- **Medals are silver and gold only.** Anything less is a quiet tick. Hitting people never pays.
- **The songs are Vtype's**, used with permission. They live in `site/assets/radio`, scrambled, and never go into git. The game has to run without them. `tools/radio.py` prepares them, and `deploy` refuses to run when they are missing.
- **We tested Rapier and kept our own physics**: more crashes, five times the work per frame, 0.6 MB more. Do not add it again without new numbers.
- **Phones run out of memory first.** After upload the CPU copy goes: `shed(texture)`, `freeze(mesh)`. Leaving a place unloads it, so anything cached at module level and shared between places must be wrapped in `keep()`, or the next place finds it gone. `npm run memory` checks a phone-sized page, lap after lap. Add `?debug` to the address to see it on a real one.
- **One key must be enough.** Holding `↑` has to carry a visitor from story to story with no steering. `npm run play` checks it.
- **Solid means solid.** Everything placed in the world registers itself with `solid()` and asks `map.free()` first, so nothing stands in a wall and nothing can be driven through. Never open a wall because the lane runs through it: move the lane (`BENDS` in `tour.js`) or the house (`TRIM` in `buildings.js`). `npm run solid` finds anything visible without a wall; `npm run crash` drives at it full throttle.
- **Use the map before making things up.** Shops, poles, bus stops, crossings, benches and trees come from the data in `stage_*.json`. Street lamps, parked cars, washing lines and people are plausible fill, not data. Do not present them as mapped.
- **Words live in one place:** `tools/page.py`. Never edit `site/index.html`, `cv.md`, `story.md`, `resume.json` or `llms.txt` by hand; they are generated together. Then run `npm run pdf`.
- **Do not invent facts about Gustavo.** He was raised in Porto Martins, not born there. School and basketball were in Angra. No phone number on the site. **Never name customers**, anywhere in this repo. His GitHub is `gustavoalmaguiar`. He is an engineering manager leading development, R&D and agentic engineering in Products and Platforms, no longer on the delivery side.
- **The CV itself is traditional:** About, Experience, Education, Projects, Skills, on one printed page. The story belongs to the drive, not to the CV.
- **Tone of the story:** first person, warm, short, dry. AI is mentioned where it is a fact about his work. Jokes about it are rare: the number plate and the cave painting are enough.
- **Keep the credits** in the footer and in `CREDITS.md`. Several licences require them.
- **Keep `<!--email_off-->` in the page.** Without it Cloudflare scrambles the email address, and crawlers and language models cannot read it.
- All text must be in the HTML, so it reads without WebGL and for crawlers and language models.

## Map

| File | Job |
|---|---|
| `site/app.js` | Title, cards, map, quest list, CV overlay |
| `site/world/main.js` | Game loop: modes, camera, flights, goals, quests, input, quality steps |
| `site/world/drive.js` `juice.js` | Truck physics, drift, boost, road assist, collisions; smoke, skid marks, body springs |
| `site/world/crash.js` | Cars hitting cars: box contacts, impulses, tyres, and how traffic finds its lane again |
| `site/world/ragdoll.js` | People who are hit: a Verlet body of 16 points, drawn with their own skeleton, handed back to the crowd when they get up |
| `site/world/dog.js` | The dog's jump shot in Angra |
| `site/world/life.js` `poses.js` `loose.js` | People and traffic, their falls and reactions; crates and chairs that fly |
| `site/world/challenge.js` `challenges.js` `ch_*.js` | The two lights of a place and the nine challenges, one file each. The interface is explained at the top of `challenge.js` |
| `site/world/score.js` | Points, combo, blooms, near misses, medals, saved progress |
| `site/world/radio.js` `radio-worker.js` `audio.js` | The truck radio, and every synthesised sound |
| `site/world/bus.js` | How the parts talk: all events are listed there |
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
npm run play -- 0 1       # a bot holds the up arrow from stop 0 to stop 1. Run legs side by side
npm run quests -- bull    # triggers side quests and checks they register
npm run crash -- 1 3      # full throttle at houses, cars and people: nothing may be driven through
npm run lap               # the whole lap on one key, about 4.5 minutes: slow frames, memory, reading time. Run it alone
npm run walls             # clumsy drivers against every wall. The up arrow alone must hit nothing
npm run challenge -- angra perfect        # angra, algar, porto
npm run challenge:drive -- pmartins good  # pmartins, barbara, brasil
npm run challenge:road -- cume good up    # smateus, cume, lajes
npm run random -- 201     # a player who presses anything, from a seed
npm run memory            # a phone-sized page, lap after lap: memory must not grow
node tools/test/hop.mjs   # all 72 jumps from place to place by map. W=390 for a phone
npm run cars              # crashes: momentum kept, spin, nothing left overlapping, traffic recovers
npm run solid             # everything visible you could drive through, all nine places, then real drives at walls
npm run steer             # the road drives until the player does, and gives way at once
npm run human             # a bot that looks, reacts late and overcorrects has to finish every place by hand
npm run cows              # cows walk aside, they never glide
npm run people            # nobody sinks, floats or is launched twice
npm run score -- points   # points, stop, finale
npm run radio -- play     # the radio. Alone: a busy computer freezes the audio clock
npm run loading -- 10     # the percentage on Drive: honest, never backwards. Takes a line speed in Mbit, `phone`, `pressed`
npm run ui                # map, CV, Back, Escape, Space
npm run touch -- drive    # phone controls: drive, drift
npm run gait -- 1         # nobody slides, and legs really move
npm run wheels            # all four wheels on the ground
npm run flight -- 0       # gaps between frames in a flight there and back
npm run pdf               # reprint site/cv.pdf, must stay one page
npm run shots -- 0 5:4    # screenshots: stop 0 driving, stop 5 parked for 4 s, into .shots/
npm run perf -- 0 5       # true milliseconds per frame. TIER=1 for the low setting
npm run ablate -- 0       # what each part of the frame costs
npm run hitch -- 1        # CPU profile of the flight from stop 1 to 2
```

Live at https://gustavoaaguiar.com. `npm run deploy` checks and copies `site/` to the ssh host `home` (or `DEPLOY_HOST`). Run the `playtest` skill first, and deploy only when Gustavo asks. Scripts are kept by browsers for hours, so `tools/pack.mjs` stamps a version on every script address in the uploaded copy: import code only as `'./file.js'`. `sh tools/try.sh` puts a private copy at a secret address, to play on a phone first; the next deploy removes it. `npm run live` times a first visit; keep it under 7 s on a 30 Mbit line. The percentage counts bytes against `WEIGHT` in `tools/page.py`: when the first visit gets heavier or lighter, `npm run loading` fails and gives the new figure. Island data the first screen waits for is announced in `DATA` in `tools/page.py`; everything else is asked for by the code, after it. `docs/GAME.md` is the design of the game.

Tests use Google's separate test browser when it is installed (`npx @puppeteer/browsers install chrome@stable --path ~/.cache/chrome-for-testing`). Without it, on a Mac, they refuse to start unless your own Chrome is open, because an invisible one would keep it from opening. Browser tests need Chrome and a real GPU. Set `CHROME` if it is not found. They stop at the first page error. Run legs in parallel to save time, but run `perf`, `flight`, `ablate` and `hitch` alone.

Always look at the screenshots you take. Most bugs here are visible and throw no error.
