# Sandcastle Siege

A co-op tower defense for 1–10 players, about 10 minutes. Zombie crabs climb out of the sea and scuttle along the beach toward the sandcastle. Everyone builds the defences together from their phones, throws water balloons by hand, and calls in the Big Wave when the team holds on together. Ten waves, ending with the Crab King. (Its folder and URL are still `frostbite`, from its Christmas version, Frostbite Fort.)

## How to play
1. **Lobby.** Scan the QR code and type a name. The VIP (the first player, 👑) picks Breezy, Normal or Hurricane and starts. The TV can do the same with Space, and 1/2/3 pick the difficulty.
2. **Build breaks.** Before each wave there's a short break. The TV shows the next wave's name and any new kind of crab. When everyone taps Ready, the wave starts early. The VIP can send it at once from the Castle tab.
3. **Waves.** Crabs follow the trail. Each one that reaches the castle takes a bite out of it (Shufflers 1, Brutes 3, the King 20). The castle has 30. At 0 the game is lost; surviving wave 10 wins.

### The phone
The phone shows the field turned on its side: the sea at the top, the castle at the bottom, and the same numbered pads as the TV. Three tabs:

| Tab | What it does |
|---|---|
| Throw | Tap anywhere on the map to lob a water balloon there. It lands after half a second and splashes everything nearby. Reloads in under a second. The phone switches here when a wave starts. |
| Build | Tap a pad. On an empty pad, buy a tower. On a tower, upgrade it (anyone can, with their own shells) or scrap it (only its builder, for 60% back). |
| Castle | Patch the castle (+5 for 50 shells), upgrade your throwing arm, buy a Lemonade Rush, and for the VIP, send the next wave now. |

When the Big Wave meter is full, a big button appears on every phone. Once three quarters of the connected players hold it together for 1.5 seconds, a wall of surf hits every crab on the field and leaves the survivors stuck in bubbles for a moment.

### Towers (three levels each)
| Tower | Cost | Good at |
|---|---|---|
| Balloon Launcher | 60 | Steady water balloons at the lead crab |
| Beach Fan | 80 | Slows everything in range, chips at it |
| Coconut Mortar | 110 | Slow, big splash damage on crowds |
| Sunbeam Glass | 150 | A beam that cooks the toughest crab in range and ignores armour |

### Crabs
Shuffler (slow and many), Sand Skitter (fast), Hermlet (tiny, in swarms), Barnacle Brute (big, armoured, balloons barely dampen it) and the Crab King (the final boss).

## Scoring
It's co-op, so there's one result: win or lose, and on a win 1–3 stars for the castle left (25+ is three stars, 12+ two). Every kill pays its bounty in seashells to every player, so nobody has to fight over last hits. Each cleared wave pays everyone a bonus. The end screen gives every player a title: Crab Cracker, Balloon Sniper, Master Builder, Heavy Hitter, Busy Arm, Shell Collector or Moral Support.

**TV keys:** Space or Enter starts, skips the break, and goes back to the lobby at the end. F is fullscreen, M turns the music on or off, and C switches Christmas mode in the lobby. Clicking or pressing any key turns the sound on.

## Christmas mode
A switch in the lobby (on the VIP's phone, or C or a click on the TV) turns the game back into the original, **Frostbite Fort**: zombie penguins, an igloo in the snow, and its own art, words, sounds and music. It's off in every new room and stays as it was for "play again". The rules and every number are the same.

| Classic | Christmas mode |
|---|---|
| Sandcastle, seashells | Igloo, fish |
| Balloon Launcher, Beach Fan, Coconut Mortar, Sunbeam Glass | Snowballer, Frost Fan, Snow Mortar, Aurora Lamp |
| Shuffler, Sand Skitter, Hermlet, Barnacle Brute, Crab King | Shambler, Belly Slider, Puffling, Emperor Brute, Thawed King |
| Big Wave, Lemonade Rush | Avalanche, Cocoa Rush |
| Breezy, Normal, Hurricane | Cozy, Normal, Blizzard |

## Real life
- A phone that reloads or drops out comes back as the same player with the same shells and towers (its id is kept in localStorage under `frostbite-player-<ROOM>`). Someone who lost that id can type the same name again to get their player back. A phone that dropped out in the lobby goes back to the join form.
- People can join in the middle of a game. They get shells to catch up (150 + 45 per wave already played).
- The game pauses while the TV is disconnected, and carries on when it comes back.
- Nothing waits on a single player: breaks have a timer, and the Big Wave needs three quarters of the team, not everyone.

## For whoever changes this next
- `lib/engine.js` holds all the rules with no sockets, and `lib/config.js` holds every number: the map, towers, enemies, waves and difficulty. The server (`server.js`) runs `step()` 20 times a second and sends the TV every enemy 10 times a second; phones get a lighter copy 5 times a second.
- After changing a number, run `node games/frostbite/design/simulate.js`. It plays bot teams of every size on each difficulty and prints win rates, castle left and game length. When this game was tuned, a sensible team on Normal won most games but took damage, Hurricane beat small teams about half the time, and a team that only throws and never builds lost by wave 4.
- Enemy health scales with the wave and with the team size (`RULES.teamHp`), so the game works from 1 to 10 players.
- The map is in TV stage units (1600×900). The phone draws the same map rotated a quarter turn, so a pad's number matches on both screens. If you move pads, keep them at least 100 units from the trail and away from the HUD at the top and the player bar at the bottom.
- **Themes.** The code uses the original's ids everywhere (`igloo`, `fish`, `snowballer`, `aurora`, `cocoa`, `avalanche`, `cozy`), whichever theme is on. What players see is kept per theme, with the same keys in both:
  - `public/words.js`: every name, blurb, icon and sentence. The server uses it too, for error messages, wave names and awards.
  - `public/art-classic.js` and `public/art-christmas.js`: everything on the TV's canvas and the phone's map. Shared helpers are in `public/art.js`.
  - `public/audio.js`: each theme's sound effects and tune.
  - `public/style.css`: the colours, as two sets of variables at the top.
- The server owns `theme` and sends it in every view, plus in a `theme` event for phones that haven't joined yet. `setTheme()` in `tv.js` and `phone.js` swaps everything at once. If you add something to one theme, add it to the other: `test/themes.test.js` checks that they match and that nothing wintry is in the classic one.
- There are no image or sound files: the art is canvas shapes and the sounds are Web Audio. The Christmas cover is kept as `cover-christmas.svg`.
- `FROSTBITE_SPEED=4 npm run dev` runs the game clock four times faster.

Font: Luckiest Guy (Apache 2.0); the licence is in `public/fonts/`. Everything else was made for this game.
