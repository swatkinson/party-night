# Bake Off

A chaotic village baking contest for 3 to 8 players, about 15 to 20 minutes. Everyone draws on their
phone, writes silly labels, builds entries out of each other's work, and the entries battle two at a
time on the TV. Three rounds: cake toppers, ugly aprons and cookies. The best topper ends up on top
of a giant cake in the finale. It is also a Christmas game called Tree Topper: see *Christmas mode*.

## How a round goes

Every round has the same four steps, always in this order: 1. Cake Toppers, 2. Ugly
Aprons, 3. Cookies. The TV shows a short how-to card before each round.

1. **Draw** (100 s, ends early when everyone is done). Each player draws two items, one after the
   other.
   - Cake topper: any shape on a transparent square. Icing colours, three brush sizes, a paint
     bucket, eraser, undo and clear. It becomes a glossy sugar figure, and a stick is added at the
     lowest point of the drawing automatically, live on the phone too.
   - Apron: a square motif in eight thread colours with chunky brushes. It is read as a 20×20 grid
     of stitches and cross-stitched into a repeat. The phone shows a live preview.
   - Cookie: the server deals each drawing a cookie cutter shape (15 of them, in
     `public/kinds.js`). Players pipe icing in seven colours and scatter sprinkles.
2. **Write** (60 s). Each player writes three labels of up to 40 characters: little flags for
   cake toppers, slogans stitched across an apron's bib, names on a card for cookies.
   "Need an idea?" shows a random prompt (28 or so per category in `lib/content.js`).
3. **Build** (45 s). Each player gets a hand of 3 drawings and 4 labels made from other players'
   work, and picks one of each. Aprons also get a base colour and one of four patterns: grid,
   half-drop, big centre motif, fancy bands. Time running out picks at random; players who left
   still get an entry. Short hands are filled with the player's own work, then with drawings and
   labels "by the Kitchen Staff".
4. **Showdown**: king of the hill. The entries are shuffled; the first is the champion and every
   other entry challenges it in turn (N−1 matchups). Phones vote by tapping one of the two (20 s,
   ends early when every voter is in). Whoever built either entry in a matchup sits it out. A tie
   is settled by Grandma's casting vote (random, and it arrives as a pie). Anyone can send reactions that
   float up the TV.

## Scoring

All in `lib/config.js` (`SCORE`):

- Each vote: +100 to the entry's artist and +100 to its writer.
- Winning a matchup: +100 to whoever built the entry.
- The round's final champion: +300 each to its builder, artist and writer. Someone in two of
  those roles gets both.
- The Kitchen Staff don't score, and neither does the audience.

## Finale

After round 3, a 34-second scene with music: the camera starts close on a tray with the losing
cookies and their name cards, a hand takes the winning cookie away and it gets crunched off-screen
(three bites). The camera pans up to the overall points leader, "Champion of the Kitchen", wearing
the winning apron with its slogan and holding the bitten cookie up. Then it climbs a giant tiered
cake past the losing toppers to the winning one, placed on the top tier. It pulls out to the whole
contest hall in a shower of sprinkles, then the podium. Space, Enter or the VIP can skip it. "Play
again" (the VIP, or Space on the TV) goes back to the lobby with everyone.

## Christmas mode

A switch in the lobby turns the room into **Tree Topper**, the Christmas craft battle this game
started as. The VIP has it on their phone; on the TV, click it or press C. It works in the lobby
only, changes every screen at once, and stays as it is for the next game in the same room.

The rules, scoring and timing are the same. The rounds are ornaments (with a gold cap and hook at
the highest point), ugly Christmas sweaters and gingerbread cookies; the labels are gift tags; the
Elves fill short hands and Santa settles ties. In the finale the best ornament tops the tree.

## Controls

- TV: Space or Enter starts the game in the lobby, then skips or hurries the current step. T
  switches timers between Normal and Relaxed (×1.5 on draw, write, build and vote) in the lobby.
  C switches Christmas mode in the lobby. F toggles fullscreen. The first click or key press turns the sound on.
- VIP (first player in): the lobby has the timer setting, Christmas mode and Start; during the game a gold button
  in the top bar hurries or skips the current step.
- Late joiners are audience: they vote and react, and play from the next game.

## Notes for future agents

- **Two themes, one game.** `g.theme` in the engine is `'classic'` (the default) or `'christmas'`,
  every view carries it, and the `theme` event (VIP or TV, lobby only) changes it. In code the three
  crafts are always `ornament`, `sweater` and `cookie`, whatever a theme calls them. Both themes
  must have the same keys and counts: `test/theme.test.js` checks that, and that nothing in classic
  mentions Christmas. Where each theme's things live:
  - `public/kinds.js`: craft names, palettes, apron and sweater colours, patterns, cookie cutters and
    the reaction (`THEMES`). Sizes, brushes and colour counts are shared (`CRAFTS`).
  - `public/words.js`: everything else the pages say, title included.
  - `lib/content.js`: prompts, and the house's name, labels and drawings.
  - `public/themes/<theme>/`: the art. `craft.js` draws the entries, `tv.js` the room, timer, player
    tokens and tie-break, `finale.js` the finale's scenery (same places, so one camera serves both).
  - `public/sound.js` (`THEMED` and `TUNES`) and the variables at the top of `public/style.css`.
  - `cover.svg` is the menu's; `cover-christmas.svg` is Tree Topper's.
- `public/theme.js` holds the current theme in the browser: use `Theme.kinds`, `Theme.words` and
  `Theme.look`, never a theme's name, in the shared files. Changing theme clears the art caches.
- The server writes the room's theme into the page, so a reload never flashes the other one.
- `lib/engine.js` holds all the rules with no sockets, on a clock passed in by `tick(now)`, so
  `test/rules.test.js` plays it directly. `server.js` only turns engine state into views and
  sends drawings once per socket on an `art` message; views refer to drawings by id.
- Drawings are op lists validated in `lib/art.js` against `public/kinds.js`, which both the
  server and pages load (brush sizes, colour counts, and the theme's cookie shapes). Change a palette there.
- `public/art.js` renders drawings through the theme's `craft.js` and caches by the ops array, so
  the TV can redraw every frame. Aprons and sweaters are cached per (ops, colour, layout, label, stitch size).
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
  embedded in `cover.svg` and `cover-christmas.svg`.
- Patrick Hand by Patrick Wagesreiter, SIL Open Font License 1.1
  (`public/fonts/PatrickHand-OFL.txt`).

All sounds are made live with Web Audio, including the finale's two tunes, which are original. All
prompts, labels and art are original.
