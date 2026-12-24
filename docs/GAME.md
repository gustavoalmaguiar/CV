# The game

One sentence: drive with style through nine places, play one short challenge in each, fill the passport, and finish with fireworks over Angra.

**Rules above all others**
1. Holding `↑` alone always finishes the lap. Skill earns medals, never progress. No fail screens, no retry prompts.
2. Fun within ten seconds: the first bloom, the first near miss and the first boost all happen on the way to the first story.
3. The story is read: at least as long on screen as 200 words a minute need.
4. Kind slapstick. People and animals dive, tumble and get up. Hitting anyone earns nothing and ends the combo.
5. Everything works with one thumb, with the sound off, and with reduced motion (no shake, slow motion or view kick).
6. No shader builds, uploads or new lights while playing. Build at stage load, call `breathe()`, use instances.

## Flow of a place
Fly in → **approach** (120 m, blooms and traffic) → **first light**: halfway, a chime and the next stretch → 135 m more road → **second light**: the challenge, where there is one → fly. The story card opens on landing and stays for the whole drive, so there is time to read it. **Nothing ever stops the truck except a challenge**, and that is over in 30 s at most, sooner when the result is certain.

Medals are silver and gold only. Anything less is a quiet tick in the passport: no overlay, no word.

## Driving
- Arcade model with a controlled drift angle, so the truck can slide but never spin out.
- The road steers until the player does. From then on the wheel is theirs: no pull back to the lane, no speed limit, wherever they go. It is given back softly when the truck runs along the road by itself, after 3.5 s of no steering beside it, or after hitting a wall there with no hands on the wheel. It never snaps.
- An orange "?" with a distance hangs over the nearest side quest not found yet: a reason to leave the road, and a way to find it.
- People who are hit become ragdolls: thrown where the truck was going, over the bonnet when square on, spun aside when clipped. Then they get up and complain.
- In Angra the dog takes the shots himself: a proper jump shot, with a reaction to every result.
- Cars are boxes with mass, spin and tyre grip (`crash.js`, sequential impulses as in Box2D). Rammed cars slide, spin and shove others; traffic finds its lane again.
- Animals and people move only where they face, and their legs count the metres.
- Walls are slid along. Only a square hit stops the truck. Stuck for 0.8 s with the throttle held: back out by itself. Twice: fade to the road.
- Space or a second finger: drift when turning above 9 m/s, otherwise honk. `H` always honks.
- Letting go of a drift gives a boost in three sizes by how long it was held.
- Body leans, dips and bounces on springs. Camera shows speed: wider view, closer truck, looks along the direction of travel.

## Style, combo, boost
| Event | Rule | Points | Boost |
|---|---|---|---|
| Near miss | car, cow or bull within 1.2 m above 12 m/s, no contact | 100 | 25 |
| By a hair ("Por um fio") | within 0.5 m | 250 | 35 |
| Drift | held 0.4 s or more above 9 m/s | 100 per s | 20 per s |
| Air | over 0.3 s | 200 + 200 per s | 30 |
| Bloom | blue hydrangea bloom on the road, 10 per place | 50, all ten 500 | 10 |
| Side quest | the six hidden ones | 1000 | 50 |

Each event raises the multiplier by one, up to x5, and restarts a 3 s timer. A hard hit (above 5 m/s into something solid, or any contact with a person or animal) sets it back to x1. Banked points are never lost. At 100 the boost fires by itself: 2 s, top speed 38 m/s.

## The nine challenges
| Place | Challenge | How | Silver / gold |
|---|---|---|---|
| Porto Martins | **Off the rocks** | Full speed at a ramp on the lava rocks. In the air, press to flip. Points for flips and for landing nose first. Big splash, the truck is back on the road. One jump. | 1 flip / 2 flips and a clean entry |
| Angra | **From downtown** | The truck stops on the court. A marker sweeps an arc: press to throw from the bed. Five shots, each from further out. | 3 / 5 |
| Lajes | **Beat the plane** | Runway, three seconds, go. Boost rings. Wheels up before the A320 lifts off. | win / win by 1 s |
| São Mateus | **Tourada à corda** | The bull runs after the truck between the crowds. Points tick faster the closer he gets. The rope stops him at the end. | 1500 / 2500 |
| Algar do Carvão | **What is underneath** | The camera dives into the volcano. Press on the glints. The last one is the cave painting. | 5 / 8 |
| Serra do Cume | **Rush hour** | Thirty cows on the road. Honk to move them, squeeze through, touch none. | 2 touches / none |
| Santa Bárbara | **Connect everything** | Downhill at sunset through eight gates. Each gate draws a line of light to the masts. | 5 / 8 |
| Praia da Vitória | **Still digging** | The crane swings a Shoovels container. Press to drop. Six drops. | stack of 4 / 6 |
| Monte Brasil | **Last light** | Night drive on headlights. Twelve paper lanterns; each sends up a firework over Angra. | 8 / 12 |

Porto Martins, São Mateus and Serra do Cume come from Gustavo's own memories: diving off the rocks, touradas à corda, cows holding up traffic. Do not invent others.

## Pull
- **Passport** at the top: ten slots, the first already stamped "Got the keys".
- **Teaser** in every flight, naming the next verb: "Angra. Bring your jump shot." "Lajes. A plane thinks it is faster." "São Mateus. Do not honk. Run." "Algar. Look down." "Serra do Cume. Rush hour, with horns." "Santa Bárbara. Connect it all." "Praia. Stack carefully." "Monte Brasil. Lights on."
- **Finale:** fireworks over the bay, the whole route drawn on the island, stamps drop in, score and medals, then one big button: **Write to me** (email). Below it: share postcard, play a place again, CV.
- **Postcard:** drawn on a canvas, 1080x1350, route, stamps, score, address. `navigator.share`, download as fallback. `?beat=12400` shows "A friend scored 12,400."

## Radio
Nine songs by Vtype, used with permission. NOITE plays first, when the drive starts. `N` or a tap on the song name skips. Shows "Vtype, NOITE" for a few seconds at each change. The songs are scrambled files in `site/assets/radio`, never in git, never offered for download. The game must run without that folder. Ducks under fanfares and in the cave.

## Tone
Warm, short, dry. English, with a Portuguese word where it is the real word. Jokes about AI are rare: the number plate and the cave painting are enough.
