# Tree Topper

A Christmas craft battle for 3 to 8 players, about 15 to 20 minutes. Everyone draws on their phone,
writes silly labels, builds entries out of each other's work, and the entries battle two at a time
on the TV. Three rounds: ornaments, ugly Christmas sweaters and gingerbread cookies. The best
ornament ends up on top of the tree in the finale.

## How a round goes

Every round has the same four steps, always in this order: 1. Ornaments, 2. Ugly Christmas
Sweaters, 3. Gingerbread Cookies. The TV shows a short how-to card before each round.

1. **Draw** (100 s, ends early when everyone is done). Each player draws two items, one after the
   other.
   - Ornament: any shape on a transparent square. Shiny colours, three brush sizes, a paint
     bucket, eraser, undo and clear. A gold cap and wire hook are added at the highest point of
     the drawing automatically, live on the phone too.
   - Sweater: a square motif tile in eight yarn colours with chunky brushes. It is read as a
     20×20 grid of stitches and knitted into a repeat. The phone shows a live knitted preview.
   - Cookie: the server deals each drawing a cookie cutter shape (15 of them, in
     `public/kinds.js`). Players pipe icing in seven colours and scatter sprinkles.
2. **Write** (60 s). Each player writes three labels of up to 40 characters: gift tags for
   ornaments, slogans knitted across a sweater's chest, names on a bakery card for cookies.
   "Need an idea?" shows a random prompt (28 or so per category in `lib/content.js`).
3. **Build** (45 s). Each player gets a hand of 3 drawings and 4 labels made from other players'
   work, and picks one of each. Sweaters also get a base colour and one of four patterns: grid,
   half-drop, big centre motif, fair isle. Time running out picks at random; players who left
   still get an entry. Short hands are filled with the player's own work, then with drawings and
   labels "by the Elves".
4. **Showdown**: king of the hill. The entries are shuffled; the first is the champion and every
   other entry challenges it in turn (N−1 matchups). Phones vote by tapping one of the two (20 s,
   ends early when every voter is in). Whoever built either entry in a matchup sits it out. A tie
   is settled by Santa's casting vote (random, with a flourish). Anyone can send reactions that
   float up the TV.

## Scoring

All in `lib/config.js` (`SCORE`):

- Each vote: +100 to the entry's artist and +100 to its writer.
- Winning a matchup: +100 to whoever built the entry.
- The round's final champion: +300 each to its builder, artist and writer. Someone in two of
  those roles gets both.
- The Elves don't score, and neither does the audience.

## Finale

After round 3, a 34-second scene with music: the camera starts close on a baking tray with the
losing cookies and their name cards, a hand takes the winning cookie away and it gets crunched
off-screen (three bites). The camera pans up to the overall points leader, "Champion of
Christmas", wearing the winning sweater with its slogan and holding the bitten cookie up. Then it
pans up the tree past the losing ornaments to the winning ornament, placed on top as the tree
topper. It pulls out to the whole room in the snow, then the podium. Space, Enter or the VIP can
skip it. "Play again" (the VIP, or Space on the TV) goes back to the lobby with everyone.

## Controls

- TV: Space or Enter starts the game in the lobby, then skips or hurries the current step. T
  switches timers between Normal and Relaxed (×1.5 on draw, write, build and vote) in the lobby.
  F toggles fullscreen. The first click or key press turns the sound on.
- VIP (first player in): the lobby has the timer setting and Start; during the game a gold button
  in the top bar hurries or skips the current step.
- Late joiners are audience: they vote and react, and play from the next game.

## Notes for future agents

- `lib/engine.js` holds all the rules with no sockets, on a clock passed in by `tick(now)`, so
  `test/rules.test.js` plays it directly. `server.js` only turns engine state into views and
  sends drawings once per socket on an `art` message; views refer to drawings by id.
- Drawings are op lists validated in `lib/art.js` against `public/kinds.js`, which both the
  server and pages load (palettes, brush sizes, cookie shapes). Change a palette there.
- `public/art.js` renders everything and caches by the ops array, so the TV can redraw every
  frame. Sweaters are cached per (ops, colour, layout, label, stitch size).
- Drafts of the drawing in progress are kept on the server (`draft` events every 1.5 s), so a
  reloaded phone comes back to the same drawing slot with its work (`resume` event). Unsent
  drafts count when the timer runs out.
- A step ends early once everyone still here is done. A player whose phone drops still counts as
  here for `cfg.GRACE` seconds (15), so a locked phone or a reload doesn't cut everyone's step
  short; after that the step stops waiting for them.
- Tests shrink `cfg.TIMES` (or set `TREETOPPER_SPEED`). There is no other runtime override.
- The finale (`public/finale.js`) is a function of seconds since it began, using the server's
  clock, so a TV that reloads mid-finale picks up where it was.

## Fonts and licences

- Luckiest Guy by Astigmatic, Apache License 2.0 (`public/fonts/LuckiestGuy-LICENSE.txt`). Also
  embedded in `cover.svg`.
- Patrick Hand by Patrick Wagesreiter, SIL Open Font License 1.1
  (`public/fonts/PatrickHand-OFL.txt`).

All sounds are made live with Web Audio, including the finale's tune, which is original. All
prompts, labels and art are original.
