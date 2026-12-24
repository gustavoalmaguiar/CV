# CV

My CV is a small driving game on the real island of Terceira, in the Azores, where I grew up. Take the truck and have a look around.

- **Drive:** hold `↑`. The road steers until you do: `←` `→` take the wheel, `Space` while turning to drift, `H` to honk, `N` for the next song. On a phone, hold anywhere and slide; a second finger drifts.
- **Play for it:** nine places, nine short challenges, silver and gold. You cannot lose, and holding `↑` always gets you to the end.
- **Music:** the truck radio plays Vtype. The songs are theirs and are not in this repository; the game runs fine without them.
- **In a hurry:** press `CV` for the plain version, or read [cv.md](site/cv.md) or the [PDF](site/cv.pdf).
- There are six side quests. I am not telling you where.

The island is real: elevation, satellite ground, 187 km of road and 27,548 buildings, all from open data. So are the shop names, bus stops, power lines and crossings. The people, the parked cars and the washing lines are my own additions.

**Play it: [gustavoaaguiar.com](https://gustavoaaguiar.com)**

## Run it

```sh
npm install
npm run dev        # http://localhost:8000
```

`site/` is the whole website, static and without a build step. Any static host works. `npm run deploy` puts it on mine.

## Change it

| I want to | Go to |
|---|---|
| Change the words | `tools/page.py`, then `python3 tools/page.py` and `npm run pdf` |
| Change a place, its camera or its people | `site/world/stage.js` |
| Change how the truck drives | `site/world/drive.js` |
| Change shops, lamps, parked cars | `site/world/street.js` |
| Change people and traffic | `site/world/life.js` |
| Change a challenge | `site/world/ch_*.js`, interface at the top of `challenge.js` |
| Understand the design | [docs/GAME.md](docs/GAME.md) |
| Check nothing broke | `npm run check`, `npm run play`, `npm run crash`, `npm run quests` |
| Check it is still fast | `npm run perf` |

Working with a coding agent? Start it here: [AGENTS.md](AGENTS.md) has the rules and `.claude/skills/` has the recipes.

Everything borrowed is credited in [CREDITS.md](CREDITS.md).
