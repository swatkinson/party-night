# Sliceguard

A co-op bullet hell for 1 to 8 players, about 10 minutes with the lobby and the ending. Nonna's
rocket-powered pizza van has one last pizza to deliver, and every player is a courier riding a giant
pigeon alongside it. The Pineapple Baron wants every pizza covered in pineapple, and his crew wants
the van in pieces.

Everyone watches the TV. Each phone is a joystick.

(It began as Sleighguard, a Christmas game, and still is one: see *Christmas mode*.)

## How to play

- Drag anywhere on the phone's pad to fly. Let go to hover. The pepperoni popper fires by itself.
- Keep Nonna's van in one piece. Her health bar is top left on the TV and on every phone.
- An enemy bullet that hits a courier is a bullet that didn't hit Nonna. A hit knocks the courier off
  for 3 seconds, then they come back beside the van and blink safely for 2 seconds. Couriers never
  die, so throwing yourself in front of a pineapple chunk is a real tactic.
- Only the white dot ringed in the courier's colour can be hit, not the whole pigeon.
- Each courier is dressed as a topping (Pepperoni, Basil, Anchovy, Chilli, Red Onion, Parmesan,
  Mozzarella, Olive), shown on the TV name tags, the roster and the phone.

## The flight

A briefing, then four legs, each with a title card:

1. Rush Hour Heights: Pineapple Imps (flap in, lob chunks) and a few Breadstick Divers.
2. Storm on the Bay: Soda Gunners arrive on their own fizz and fire fans of it.
3. Rooftop Row: Meatball Mines drift in with a countdown. Shoot them before zero or they burst.
4. The Pineapple Baron: a pineapple airship with three phases (aimed chunk fans and imps, then a spiral
   of hot juice and breadsticks, then rings and spirals and mines). Beat him and dinner is saved.

Breadstick Divers stop, shake and glow red, then dive straight at the van.

Win: the airship goes down, the sun comes up, Nonna does a victory lap over the party that ordered.
Lose: Nonna bails out under a tablecloth, the van spirals down, and the couriers gather at a rainy
rooftop memorial to a music-box funeral march. Nonna is fine. The pizza went cold.

## Takeout (power-ups)

Takeout floats in from the right every 18 seconds and sometimes drops from enemies. Fly through it.

| Takeout | Effect |
|---|---|
| Gold box, ×3 | Triple Cheese: a fan of three shots for 12 s (lost on a knock-out) |
| Ice-blue box | Dough Dome: a bubble that eats bullets for 10 s |
| Red box | Cheese Bomb: stored (up to 3). Tap the big button on the phone: clears every bullet and blasts every enemy |
| Garlic Bread | Heals Nonna by 15. More likely when she's hurt |

## Scoring

Imp 10, Breadstick 15, Meatball 25, Soda 40, the Baron's final blow 500, plus 200 to every courier
when he goes down. 2 points per bullet a dome eats, 5 per takeout box. The results screen gives MVP,
Bodyguard (most bullets taken for Nonna), Takeout Taker and Most Faceplants.

## Settings and controls

- The VIP (first to join, ★) picks the difficulty in the lobby: Mild, Medium (default) or Extra Spicy,
  and takes off. Afterwards: Fly again or Lobby. The VIP can also end a flight early (tap twice).
- The TV: Space starts from the lobby; on the results, Enter flies again and Space goes to the
  lobby. F is fullscreen, M mutes, C switches Christmas mode in the lobby. Click or press any key once
  for sound.
- A phone also takes arrow keys or WASD, and Space for a bomb, for playing from a laptop.
- People can join mid-flight and appear beside the van. If every phone disconnects, the flight
  pauses until someone comes back. A phone that drops rejoins as the same courier.

## Christmas mode

A switch in the lobby, on the VIP's phone and on the TV (click it or press C), turns the game back into
Sleighguard, exactly as it first shipped: Santa's rocket sleigh, elf commandos on reindeer, the Coal
Baron's crew, a blizzard, carols. It's off in every new room and stays as set when you play again.
It changes the art, words, music and sounds only. Rules, numbers, timing and hitboxes are the same.

| | Regular | Christmas |
|---|---|---|
| Protect | Nonna's van | Santa's sleigh |
| Riders | couriers on pigeons | elves on reindeer |
| Crew | Pineapple Imp, Breadstick Diver, Soda Gunner, Meatball Mine, the Pineapple Baron | Coal Imp, Gingerbread Diver, Snowman Gunner, Bauble Mine, the Coal Baron |
| Legs | Rush Hour Heights, Storm on the Bay, Rooftop Row, The Pineapple Baron | Over the North Pole, Into the Blizzard, Chimney Town, The Coal Baron |
| Pick-ups | Triple Cheese, Dough Dome, Cheese Bomb, Garlic Bread | Triple Tinsel, Snow Globe Shield, Jingle Bomb, Milk & Cookies |
| Difficulty | Mild, Medium, Extra Spicy | Cozy, Merry, Naughty |

## For agents

- `sim.js` is the whole game: a pure simulation with no sockets, seeded for tests. `server.js` owns
  the room, ticks the sim at 30 Hz, streams compact snapshots (`'f'`, volatile) to the TV only and
  sends phones a small `'state'` view 4 times a second. Phones send `'in'` `{x, y}` joystick input
  (no ack) and `'bomb'`.
- The TV interpolates riders, enemies and presents between the last two snapshots by id, and draws
  bullets back along their velocity, so motion is smooth at any frame rate.
- **Themes.** The server owns `theme` (`'classic'` or `'christmas'`), sends it in every view and stamps it
  on the pages it serves. Each theme is data the pages swap in one go (`applyTheme` in `tv.js` and
  `phone.js`), so there is no `if (christmas)` in the game. In `public/`:
  - `words.js`: every word, both themes with the same keys (the server uses it too, for leg names and errors).
  - `art-classic.js`, `art-christmas.js`: outfits and sprites, the same functions in each, on `art.js`'s
    drawing kit.
  - `scene-classic.js`, `scene-christmas.js`: the TV's skies, bullets, shield, shots and ending sets.
  - `songs.js`: both song lists. `audio.js` plays them and has the sound effects, with the regular
    theme's own in `THEMED`.
  - `style.css`: one block of colour and type variables per theme, picked by `<html data-theme>`.
  Change one theme and check the other. The tests compare them.
- The sim and the messages keep their original Christmas names in both themes: `santa` is whoever is being
  protected, `ginger` dives, `snowman` is the gunner, `bauble` the mine, `cozy/merry/naughty` the
  difficulties.
- All art is canvas paths and all audio is Web Audio, with no image or sound files. The songs are chiptune
  arrangements of public-domain melodies. Regular: Funiculì Funiculà (Denza), Tarantella Napoletana
  (traditional), La donna è mobile and Libiamo (Verdi), the William Tell finale (Rossini), In the Hall of
  the Mountain King (Grieg). Christmas: Deck the Halls, Jingle Bells, We Wish You a Merry Christmas, God
  Rest Ye Merry Gentlemen, Carol of the Bells / Shchedryk, Joy to the World. Both: Chopin's funeral march.
- The titles use Shrikhand by Jonny Pinhorn (SIL Open Font License, `public/fonts/Shrikhand-OFL.txt`).
  The cover embeds a subset of it. `cover-christmas.svg` is the original cover, kept but not shown.
- Balance lives in the constants at the top of `sim.js` (`DIFFICULTY`, `STAGES` rates, damage). It
  was tuned with scripted bots: on Medium, three riders who aim and dodge win every time with roughly
  half of the health left, and a group that stands still loses. Real people will differ, so expect tuning.
