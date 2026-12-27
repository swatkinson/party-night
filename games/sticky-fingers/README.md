# Sticky Fingers

One of you is robbing a museum. Their phone shows everything. Everyone else is a guard on the TV, which shows a dark museum lit only by their flashlights. The full design, with the reasons, is in [`docs/specs/sticky-fingers.md`](../../docs/specs/sticky-fingers.md).

1–6 players, best at 4. Bots make up the numbers: there are always at least three guards.

## How to play
**The burglar** has to:
1. Cut any **2 fuse boxes** (hold for 3 seconds each).
2. Steal any **3 paintings** (hold for 4 seconds each). An interrupted job keeps its progress.
3. **Get out.** The alarm goes off, every exit opens, and everybody runs. Hold for 2 seconds at an exit.

They have three lives and 4 minutes. Sneaking is silent; running leaves ripples on the TV. From behind, they can pull a **sack** over a guard's head for 10 seconds, or until a friend pulls it off.

**The guards** have to find the burglar and tackle them.
- The burglar is on the TV only while a light is on them.
- **Fuse boxes and paintings look the way they did when a light last touched them.** Nothing says when one is cut or stolen, so check, and tell each other.
- Your light winds up as you walk and fades when you stand still.
- While *your own* light is on the burglar, you run 30% faster.
- A ring pulses round you when the burglar is within about 5 tiles.
- Miss a tackle and you're on the floor for a second.

After each heist the TV replays it with the lights on.

**Tools.** Each person picks one before the round.

| Guards | |
|---|---|
| Big Beam | A longer, narrower light |
| Taser | A catch from 4 tiles away, or a zapped friend. 20 seconds to recharge |
| Dog | Pulls the way the burglar went when you cross their last 10 seconds of trail |
| Motion Sensor | Beeps when the burglar passes. Pick it up to move it |
| Keys | Locks the nearest door for 15 seconds, one door at a time in the whole museum |

| Burglar | |
|---|---|
| Smoke Bomb ×2 | Blocks light for 5 seconds |
| Decoy ×3 | Footsteps with nobody in them |
| Statue | Pose on an empty plinth. In a light you look like any other statue, apart from a small wobble |

The TV never says which tool the burglar took, until the replay.

**Points:** 1 for each fuse box, 2 for each painting, 3 for escaping, and 1 for each life left if you escaped. The best heist wins. Ties go to whoever caught more as a guard, then to the faster heist.

**Settings (VIP):** *Take turns* (everyone is the burglar once) or *Team up* (everyone guards against a bot burglar, one round), the museum, and Easy, Normal or Mean bots.

## Controls
| | Guard's phone | Controller | Burglar's phone |
|---|---|---|---|
| Move | Left half: a stick wherever your thumb lands | Left stick | The same. Push gently to sneak |
| Main | Tackle | A | Do job (hold), when you're near one |
| Tool | Tool | X | Tool |
| Other | Hold light still | Right trigger | Sack, lit up when it would work |

- **Controllers** are for guards only, because the TV is public. Press A in the lobby: it goes to a phone player who doesn't have one, or becomes a guard of its own. X changes whose it is. Somebody with a phone and a controller can use either.
- **TV keyboard:** Enter starts and moves on, F is full screen, M is mute. Space adds a keyboard player.

## For whoever changes this next
| File | |
|---|---|
| `public/shared/tuning.js` | **Every number.** Change these after a playtest |
| `sim/heist.js` | The rules, as a pure seeded simulation: no timers, no network |
| `sim/views.js` | **What each screen may know.** Nothing about a running heist reaches a screen except through here and `h.log` |
| `sim/bots.js` | The bots. They get the same views as people and press the same buttons |
| `server.js` | The room: phases, turns, tools, controllers, reconnects, and the 30-a-second loop |
| `public/shared/geo.js`, `maps.js` | Walls, light and pathfinding (used by the server, the TV and the phones), and the museums |
| `public/draw.js`, `tv.js`, `phone.js` | Drawing, and the two pages |
| `design/simulate.js` | Plays hundreds of bot heists and prints how they went |

- **The rule that matters most:** the TV must never be *sent* anything the guards can't see, because anyone can open its console, and because it's easy to draw by accident. A new event in `h.log` is public; one in `h.whispers` is for the burglar only. `test/leaks.test.js` plays the same heist twice with different secrets and checks that the TV gets the same bytes.
- **Don't let the TV hint.** The music reacts only to what's been seen. The burglar's sack is the same size on the TV whatever is in it, so it doesn't give away how the heist is going.
- **The burglar's phone guesses its own movement** and is corrected by the server, so walking feels instant. It uses the same `walk()` as the server: change both together.
- **Only people take turns as the burglar.** With one player that's a single heist. If somebody drops out, a bot plays for them until they're back.
- **Light gets shorter with more guards** (`light.crowd`), or five of them would cover the whole museum.
- **A new museum needs no code.** Add it to `public/shared/maps.js`, where the format is explained. The tests check that everything can be reached with any one door locked, and that every room has two ways out.

### Balance
`node games/sticky-fingers/design/simulate.js 40 normal` plays 720 heists. Try a number without editing anything: `SET="light.range=5.5" node …`.

The last run, Normal bots, by number of guards (120 heists on each map per column):

| | 3 guards | 4 guards | 5 guards | All 720 |
|---|---|---|---|---|
| Burglar escapes: Old / Modern | 51% / 45% | 38% / 33% | 23% / 37% | 38% |
| Caught three times | 47% | 43% | 29% | 40% |
| Out of time | 5% | 22% | 41% | 23% |
| Average length | 2.5 min | 3.0 min | 3.4 min | 3.0 min |

Escapes by tool: smoke 44%, decoy 35%, statue 33%. Catches per round by whoever carries it: dog 0.82, taser 0.59, beam 0.37, sensor 0.36, keys 0.33. (Keys and sensors help the others, which this doesn't count.) Easy: 84% escape. Mean: 10%.

Bots aren't people. Treat this as a starting point, and trust playtests over it.

## Credits
Fonts: [Limelight](https://fonts.google.com/specimen/Limelight) and [Figtree](https://fonts.google.com/specimen/Figtree), both under the SIL Open Font License (`public/fonts/OFL.txt`). Everything else, including the art, the paintings and the music (made with Web Audio), was drawn and written for this game.
