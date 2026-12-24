# Dust-Up

Dust bunnies brawl with household junk on whatever is floating over the vacuum. One hit knocks you out, falling feeds the vacuum, and the last bunny left takes the round. 1–8 players (add bots to fill up), about 12 minutes. Made for controllers on the TV; phones work too, and both can play together.

## How to play
1. Open the game on the TV. Press **A** (the bottom button) on a controller to join, or scan the code with a phone. Two people can also share the keyboard.
2. The ★ VIP picks first to 3, 5 or 7 and how many bots, then starts.
3. **Draft.** Before every round, everyone grabs one of three gadgets. The first one out last round gets a choice of four. You have three pockets. Taking a gadget you own levels it up, to level 3 at most. With full pockets, a new one replaces one you choose.
4. **Fight.** Last bunny left scores a point. If the last ones go together, nobody does. After 38 seconds the vacuum starts to climb.
5. From round 3 on, about half the rounds have a **house rule**, such as low gravity or slippery floors.

## Controls
| | Controller | Keyboard 1 | Keyboard 2 | Phone |
|---|---|---|---|---|
| Move and aim | Left stick or D-pad | WASD | Arrows | Drag on the left |
| Aim only | Right stick | | | |
| Jump, and once more in the air | A (or LB, LT) | Space | Right Shift | Jump |
| Gadget 1, 2, 3 | X (RB), Y (RT), B | H, J, K | , . / | The pictures |

Lobby: X changes fur, B leaves, and for the VIP Y changes the target, LB/RB the bots, START starts. TV keyboard: Enter starts, `+`/`-` change bots, Esc returns to the lobby, F is fullscreen, M mutes.

## Gadgets
| Gadget | What it does | Levels add |
|---|---|---|
| Popcorn | A bouncing kernel that explodes, on you too | Bigger; level 3 scatters more |
| Scissors | Fly straight, knock out bunnies, cut platforms in two | One more cut each |
| Hair Dryer | Shoves bunnies, shots and platforms, and pushes you back | Time |
| Rubber Band | Pulls you to a platform, or a bunny to you | Reach |
| Umbrella | Blocks everything, returns shots, slows your fall | Time |
| Bed Spring | Launches whoever touches it | Power |
| Static Shock | Zaps everyone nearby after a short charge | Range |
| Toaster | Sticks down and fires toast | Slices |
| Balloon | Lifts a platform or a bunny away | Time |
| Marble | Rolling, untouchable, knocks out on contact | Time |
| Paper Plane | You steer it, it explodes. You stand still meanwhile | Time, blast |
| Bubble Wand | Traps a bunny in a drifting bubble | Size, time |
| Odd Sock | Teleports you to where it lands | A blast where you left |
| Flat Iron | Drops you hard, flattening what's below | Shockwave |

## Adding to it
- **A gadget:** add an entry to `public/sim/gadgets.js` and a 64×64 picture with the same id to `public/sprites.js`. That's all: it joins the draft, the bots use it and the tests cover it. The comment at the top of `sim.js` lists the helpers (`shoot`, `stick`, `blast`, `push`, `split`…).
- **An arena:** add an entry to `public/sim/arenas.js`. Platforms can glide, spin or swing. `scene` picks a backdrop from `backdrop()` in `art.js`.
- **A house rule:** add an entry to `RULES` in the same file. The sim reads `grav`, `cd`, `grip`, `size`, `vacuum` and `loose`.
- **Balance:** `node games/dust-up/design/simulate.js` plays bot matches and prints win rates per gadget, how bunnies go out, and round lengths. Bots are clumsy, so read it as a hint.

## How it works
- **The fight runs in the TV page** (`public/sim/sim.js`, no drawing or network), not on the server as in most games here. Controllers are plugged into the TV, so this keeps them free of network lag. Phones send input through the server, which cleans it up and passes it to the TV.
- **The server owns everything else**: players, offers and picks, arenas, rules, scores. It trusts the TV only for who won, who went out and knock-outs, and only from the newest TV and the current fight.
- A TV that reloads mid-fight restarts that round. Players, gadgets and scores are kept. A second TV takes over from the first.
- Controllers join as normal players through `pads.js` seats (CLAUDE.md → Controllers). Phones that drop rejoin by id (`dust-up-player` in localStorage) or by typing the same name. Late joiners play from the next draft, with a couple of random gadgets to catch up.

Fonts: Bagel Fat One and Figtree, both SIL Open Font License 1.1 (`public/fonts/BagelFatOne-OFL.txt`; the same licence text applies to Figtree). Art, sounds and music are original and made in code.
