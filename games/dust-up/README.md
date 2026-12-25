# Dust-Up

Dust bunnies brawl with household junk in a level they build themselves, one nasty piece at a time. One hit knocks you out, falling feeds the vacuum, and the last bunny left takes the round. 1–8 players (add bots to fill up), about 12 minutes. Made for controllers on the TV; phones work too, and both can play together.

## How to play
1. Open the game on the TV. Press **A** (the bottom button) on a controller to join, or scan the code with a phone. Two people can also share the keyboard.
2. The ★ VIP picks the level, first to 5, 10 or 15, bots, and Extra Fluff, then starts.
3. **Grab.** A pile of junk appears, two items more than there are players. Everyone grabs one at the same time, first come first served. The three gadgets everyone gets this round are shown here, so you can build for them.
4. **Place.** Everyone puts their piece in the level at the same time. The starting spots stay clear. When the clock runs out, a piece lands as close as it fits.
5. **Fight.** Last bunny left survives the round. Traps are harmless for the first moment and a half. After 38 seconds the vacuum starts to climb.
6. Again, in the same level, which keeps filling up. Pieces can break in a fight, but they're back next round. The level's own platforms are bolted down and never break.

### Scoring
| | Points |
|---|---|
| Last bunny standing | 3 |
| Knocking someone out (a fall soon after your shove counts) | 1 |
| Someone going out to a piece you placed | 1 |
| Going out to your own piece | 0, and the TV tells everyone |

Reaching the target isn't enough: you have to survive a round to finish. After ten rounds the most points wins.

### Nozzles
Once the level has 8 pieces, vacuum nozzles turn up in the pile, and more of them the fuller it gets. Place one and every piece it touches is gone for good: **Crumb** clears 1×1, **Hose** 2×2 and **Big Gulp** 3×3. At 40 pieces the pile is all nozzles.

### Extra Fluff
Off by default. When it's on, everyone starts a fight with a layer of fluff that takes the first hit. Falling still ends you.

## Controls
| | Controller | Keyboard 1 | Keyboard 2 | Phone |
|---|---|---|---|---|
| Move and aim, or move a piece | Left stick or D-pad | WASD | Arrows | Drag on the left |
| Aim only | Right stick | | | |
| Jump (and once more in the air), grab, drop | A | Space | Right Shift | Jump, Drop |
| Gadgets | X (RB), Y (RT), B | H, J, K | , . / | The pictures |
| Turn a piece | LB, RB (or X) | H | , | Turn |

LB and LT also jump. Lobby: X changes fur, B leaves, and for the VIP ▲ changes the level, ▼ Extra Fluff, Y the target, LB/RB the bots, START starts. TV keyboard: Enter starts, `L` level, `X` fluff, `T` target, `+`/`-` bots, Esc returns to the lobby, F is fullscreen, M mutes.

## Pieces
| Piece | Size | What it does |
|---|---|---|
| Plank | 3×1 | Somewhere to stand |
| Cushion | 2×1 | Bouncy |
| Gliding Tray | 2×1 | Slides back and forth, along or up and down |
| Mousetrap | 1×1 | Knocks out whoever touches it, then resets |
| Toast Turret | 1×1 | Fires toast the way it points, all fight long |
| Desk Fan | 1×1 | Blows bunnies and shots away |

## Gadgets
Everyone gets the same three each round, one of each kind.

| Attack | Move | Wild |
|---|---|---|
| **Popcorn**: a bouncing kernel that explodes, on you too | **Hair Dryer**: shoves bunnies and shots, and pushes you back | **Umbrella**: blocks everything, returns shots, slows your fall |
| **Scissors**: fly straight and cut placed pieces in two | **Rubber Band**: pulls you to a platform, or a bunny to you | **Balloon**: lifts a placed piece or a bunny away |
| **Static Shock**: zaps everyone nearby after a short charge | **Bed Spring**: launches whoever touches it | **Bubble Wand**: traps a bunny in a drifting bubble |
| **Marble**: rolling, untouchable, knocks out on contact | **Odd Sock**: teleports you to where it lands | |
| **Paper Plane**: you steer it, it explodes. You stand still meanwhile | | |
| **Flat Iron**: drops you hard, flattening what's below | | |

## Adding to it
- **A piece:** add an entry to `PIECES` in `public/sim/pieces.js` (the comment at the top explains the fields) and a drawing for it in `plat()` in `public/art.js`. It joins the pile, bots place it, and the tests cover it.
- **A level:** add an entry to `public/sim/levels.js`: bolted-down platforms, eight starting spots, and a `scene` from `backdrop()` in `art.js`.
- **A gadget:** add an entry to `public/sim/gadgets.js` and a 64×64 picture with the same id to `public/sprites.js`. The comment at the top of `sim.js` lists the helpers (`shoot`, `stick`, `blast`, `push`, `split`…).
- **Balance:** `node games/dust-up/design/simulate.js 30 4` plays bot matches and prints fight length, pieces and trap knock-outs round by round. Bots are clumsy and place at random, so read it as a hint.

## How it works
- **The fight and the building cursors run in the TV page** (`public/sim/`, no drawing or network), not on the server as in most games here. Controllers are plugged into the TV, so this keeps them free of network lag. Phones send input through the server, which cleans it up and passes it to the TV.
- **The server owns everything else**: players, the pile, the placed pieces, scores. It checks every placement with the same `pieces.js`. It trusts the TV only for who won, who went out and knock-outs, and only from the newest TV and the current fight.
- A TV that reloads mid-fight restarts that fight. Players, pieces and scores are kept. A second TV takes over from the first.
- Controllers join as normal players through `pads.js` seats (CLAUDE.md → Controllers). Phones that drop rejoin by id (`dust-up-player` in localStorage) or by typing the same name. Late joiners play from the next round.

Fonts: Bagel Fat One and Figtree, both SIL Open Font License 1.1 (`public/fonts/BagelFatOne-OFL.txt`; the same licence text applies to Figtree). Art, sounds and music are original and made in code.
