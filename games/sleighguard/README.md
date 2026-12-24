# Sleighguard

A co-op Christmas bullet hell for 1 to 8 players, about 10 minutes with the lobby and the ending.
Santa's reindeer are all out on escort duty, so the sleigh flies on a candy-cane rocket and every
player is an elf commando riding a reindeer alongside it. The Coal Baron wants every stocking full of
coal, and his crew wants the sleigh in pieces.

Everyone watches the TV. Each phone is a joystick.

## How to play

- Drag anywhere on the phone's pad to fly. Let go to hover. The candy-cane blaster fires by itself.
- Keep Santa's sleigh in one piece. His health bar is top left on the TV and on every phone.
- An enemy bullet that hits an elf is a bullet that didn't hit Santa. A hit knocks the elf off for
  3 seconds, then they come back beside the sleigh and blink safely for 2 seconds. Elves never die,
  so throwing yourself in front of a snowball is a real tactic.
- Only the white dot ringed in the elf's colour can be hit, not the whole reindeer.
- Each elf has their own outfit and hat (Cranberry, Evergreen, Frostbite, Gingersnap, Sugarplum,
  Goldie, Peppermint, Midnight), shown on the TV name tags, the roster and the phone.

## The flight

A briefing, then four legs, each with a title card:

1. Over the North Pole: Coal Imps (flap in, lob coal) and a few Gingerbread Divers.
2. Into the Blizzard: Snowman Gunners arrive on storm clouds and fire snowball fans.
3. Chimney Town: Bauble Mines drift in with a countdown. Shoot them before zero or they burst.
4. The Coal Baron: a furnace airship with three phases (aimed coal fans and imps, then a spiral of
   embers and gingerbread, then rings and spirals and mines). Beat him and Christmas is saved.

Gingerbread Divers stop, shake and glow red, then dive straight at the sleigh.

Win: the airship goes down, dawn breaks, Santa does a victory lap, fireworks.
Lose: Santa says his last words, the sleigh spirals down, and the elves gather at a snowy memorial
to a music-box funeral march. Christmas is cancelled.

## Presents (power-ups)

Presents float in from the right every 18 seconds and sometimes drop from enemies. Fly through one.

| Present | Effect |
|---|---|
| Gold box, ×3 | Triple Tinsel: a fan of three shots for 12 s (lost on a knock-out) |
| Ice-blue box | Snow Globe Shield: a bubble that eats bullets for 10 s |
| Red box, bell | Jingle Bomb: stored (up to 3). Tap the big button on the phone: clears every bullet and blasts every enemy |
| Milk & Cookies | Heals Santa by 15. More likely when he's hurt |

## Scoring

Imp 10, Gingerbread 15, Bauble 25, Snowman 40, the Coal Baron's final blow 500, plus 200 to every
elf when he goes down. 2 points per bullet a shield eats, 5 per present. The results screen gives
MVP, Bodyguard (most bullets taken for Santa), Gift Grabber and Most Faceplants.

## Settings and controls

- The VIP (first to join, ★) picks the difficulty in the lobby: Cozy, Merry (default) or Naughty,
  and takes off. Afterwards: Fly again or Lobby. The VIP can also end a flight early (tap twice).
- The TV: Space starts from the lobby; on the results, Enter flies again and Space goes to the
  lobby. F is fullscreen, M mutes. Click or press any key once for sound.
- A phone also takes arrow keys or WASD, and Space for a bomb, for playing from a laptop.
- People can join mid-flight and appear beside the sleigh. If every phone disconnects, the flight
  pauses until someone comes back. A phone that drops rejoins as the same elf.

## For agents

- `sim.js` is the whole game: a pure simulation with no sockets, seeded for tests. `server.js` owns
  the room, ticks the sim at 30 Hz, streams compact snapshots (`'f'`, volatile) to the TV only and
  sends phones a small `'state'` view 4 times a second. Phones send `'in'` `{x, y}` joystick input
  (no ack) and `'bomb'`.
- The TV interpolates riders, enemies and presents between the last two snapshots by id, and draws
  bullets back along their velocity, so motion is smooth at any frame rate.
- All art is canvas paths in `public/art.js` (shared with the phone avatar). All audio is Web Audio in
  `public/audio.js`: chiptune arrangements of public-domain melodies (Deck the Halls, Jingle Bells,
  We Wish You a Merry Christmas, God Rest Ye Merry Gentlemen, Carol of the Bells / Shchedryk,
  Joy to the World, Chopin's funeral march) and synthesised sound effects. No fonts or files.
- Balance lives in the constants at the top of `sim.js` (`DIFFICULTY`, `STAGES` rates, damage). It
  was tuned with scripted bots: on Merry, three elves who aim and dodge win every time with roughly
  half of Santa left, and a group that stands still loses. Real people will differ, so expect tuning.
