# Frostbite Fort

A co-op tower defense for 1–10 players, about 10 minutes. Zombie penguins climb out of the sea and waddle along the trail toward the igloo. Everyone builds the snow fort together from their phones, throws snowballs by hand, and drops an avalanche when the team holds on together. Ten waves, ending with the Thawed King.

## How to play
1. **Lobby.** Scan the QR code and type a name. The VIP (the first player, 👑) picks Cozy, Normal or Blizzard and starts. The TV can do the same with Space, and 1/2/3 pick the difficulty.
2. **Build breaks.** Before each wave there's a short break. The TV shows the next wave's name and any new kind of penguin. When everyone taps Ready, the wave starts early. The VIP can send it at once from the Fort tab.
3. **Waves.** Penguins walk the trail. Each one that reaches the igloo bites it (Shamblers 1, Brutes 3, the King 20). The igloo has 30. At 0 the game is lost; surviving wave 10 wins.

### The phone
The phone shows the field turned on its side: the sea at the top, the igloo at the bottom, and the same numbered pads as the TV. Three tabs:

| Tab | What it does |
|---|---|
| Throw | Tap anywhere on the map to lob a snowball there. It lands after half a second and splats everything nearby. Reloads in under a second. The phone switches here when a wave starts. |
| Build | Tap a pad. On an empty pad, buy a tower. On a tower, upgrade it (anyone can, with their own fish) or scrap it (only its builder, for 60% back). |
| Fort | Patch the igloo (+5 for 50 fish), upgrade your throwing arm, buy a Cocoa Rush, and for the VIP, send the next wave now. |

When the avalanche meter is full, a big button appears on every phone. Once three quarters of the connected players hold it together for 1.5 seconds, an avalanche hits every penguin on the field and freezes the survivors.

### Towers (three levels each)
| Tower | Cost | Good at |
|---|---|---|
| Snowballer | 60 | Steady snowballs at the lead penguin |
| Frost Fan | 80 | Slows everything in range, chips at it |
| Snow Mortar | 110 | Slow, big splash damage on crowds |
| Aurora Lamp | 150 | A beam that melts the toughest penguin in range and ignores armour |

### Penguins
Shambler (slow and many), Belly Slider (fast), Puffling (tiny, in swarms), Emperor Brute (big, armoured, snowballs barely dent it) and the Thawed King (the final boss).

## Scoring
It's co-op, so there's one result: win or lose, and on a win 1–3 stars for the igloo left (25+ is three stars, 12+ two). Every kill pays its bounty to every player, so nobody has to fight over last hits. Each cleared wave pays everyone a bonus. The end screen gives every player a title: Penguin Pulverizer, Snowball Sniper, Master Builder, Heavy Hitter, Busy Arm, Fish Hoarder or Moral Support.

**TV keys:** Space or Enter starts, skips the break, and goes back to the lobby at the end. F is fullscreen, M turns the music on or off. Clicking or pressing any key turns the sound on.

## Real life
- A phone that reloads or drops out comes back as the same player with the same fish and towers (its id is kept in localStorage under `frostbite-player-<ROOM>`). Someone who lost that id can type the same name again to get their player back. A phone that dropped out in the lobby goes back to the join form.
- People can join in the middle of a game. They get fish to catch up (150 + 45 per wave already played).
- The game pauses while the TV is disconnected, and carries on when it comes back.
- Nothing waits on a single player: breaks have a timer, and the avalanche needs three quarters of the team, not everyone.

## For whoever changes this next
- `lib/engine.js` holds all the rules with no sockets, and `lib/config.js` holds every number: the map, towers, penguins, waves and difficulty. The server (`server.js`) runs `step()` 20 times a second and sends the TV every penguin 10 times a second; phones get a lighter copy 5 times a second.
- After changing a number, run `node games/frostbite/design/simulate.js`. It plays bot teams of every size on each difficulty and prints win rates, igloo left and game length. When this game was tuned, a sensible team on Normal won most games but took damage, Blizzard beat small teams about half the time, and a team that only throws and never builds lost by wave 4.
- Penguin health scales with the wave and with the team size (`RULES.teamHp`), so the game works from 1 to 10 players.
- The map is in TV stage units (1600×900). The phone draws the same map rotated a quarter turn, so a pad's number matches on both screens. If you move pads, keep them at least 100 units from the trail and away from the HUD at the top and the player bar at the bottom.
- Everything on the TV is drawn on one canvas in `public/art.js`, and every sound is made with Web Audio in `public/audio.js`. There are no image or sound files.
- `FROSTBITE_SPEED=4 npm run dev` runs the game clock four times faster.

Font: Luckiest Guy (Apache 2.0); the licence is in `public/fonts/`. Everything else was made for this game.
