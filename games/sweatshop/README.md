# Toy Sweatshop

A co-op game for 3–8 factory workers, about 25 minutes. Kids order ridiculous toys. Each toy goes down a line of three stations, and each station knows less about the order than the one before. Then the kids open their boxes on the TV and react, and the owner, Mr. Skimp, tells you what he thinks of you. Adult humour, with swearing.

It began as **Santa's Sweatshop**, which is still here: see *Christmas mode*.

## How to play
1. **Lobby.** Everyone joins and types in toy ideas (up to 20 each). They're mixed in with the 550 or so built-in toys, and every idea turns up during the game. The VIP can switch the talking voices off, and Christmas mode on.
2. **Three shifts:** Monday, Wednesday, Friday. Each has more kids, less patience and greasier order slips. On their phone, players pick a bin:

| Station | What the player gets | What they do |
|---|---|---|
| Draw | The whole order | Sketch it: black pen, eraser, undo |
| Paint | The sketch and a smudged order | Colour it in: no black, so the lines can't be redrawn |
| Pack | Only the painted toy | Write what it is on the label |

   Jobs have no time limit. The only clock is the kid's patience, which covers all three stations, so a slow drawing leaves the painter and packer less time. On the TV, each kid stands at the station their toy is at: on the shelves while it waits, at the bench beside whoever is working on it. Orders come in faster than anyone can clear them, so expect piles and shouting.

   Nobody can work on the same toy twice. If a kid's patience runs out, they leave with a rock, along with whatever was being made for them. How many kids come depends on the last shift: a team that hands out no rocks gets a bigger rush next time, and a team that drowns gets a smaller one. New orders stop when the timer hits zero, and the shift ends when every kid has gone.
3. **Gallery.** Every toy is revealed one at a time (the drawing and its label pop out just as the worker says the packer's caption), then the kids who got a rock, each with whatever had been made of their toy and who was holding it, then the score. Nothing moves until the VIP presses the button on their phone: **Skip** jumps to the end of the animation, then **Next toy** moves on.

**Scoring:** Great +10, Okay +5, Bad +1, rock −7. The total can go below zero. Mr. Skimp's final grade is the share of a perfect score, so it's fair at any team size.

**TV keys:** Space or Enter starts, skips and moves on, F is fullscreen, M mutes the music, C switches Christmas mode (in the lobby).

## Christmas mode
The switch is in the lobby, on the VIP's phone and in the corner of the TV. It turns the game back into Santa's Sweatshop: elves instead of workers, Santa instead of Mr. Skimp, letters instead of order slips, wrapping instead of packing, coal instead of rocks, and December 1st, Mid-December and Christmas Eve for the shifts. The art, lines, voices, sounds and music all change, and 34 built-in toys swap for festive ones. The rules, timing and scoring don't. It's off in every new room and carries over to the next game in the same room.

## Words
The code uses the original names in both themes: `coal`, `sack`, `wrap`.
- **Order** (Christmas: letter): a kid's request for one toy.
- **Bin**: the toys waiting for a station (the TV shows them as kids on shelves).
- **Bench**: the bottom of a station on the TV, where people work.
- **Crate** (sack): where finished toys wait for the gallery.
- **Label** (tag): the name the last station gives a toy.
- **Rock** (coal): what a kid gets when their patience runs out.

## Where the themes live
`g.theme` in `lib/engine.js` is `'classic'` or `'christmas'`, and every view carries it. Each theme is two files, and both files of a pair must have the same keys (the tests check):
- `lib/themes/<theme>.js`: what the server says, which is every line in the gallery and at the counter, the shifts' names, the boss's remarks and the grades. Lists have the same length in both.
- `public/themes/<theme>.js`: what the TV and phones show and play. `colours`, `stations`, `cast` (kids, workers, boss), props (`parcel`, `dud` for the rock or coal, `order`, `blot` for the smudges, `shut` and `opened` for the big box, `store`, `banner`, `vacancy`), `back` (still backdrops), `live` (what moves on them), `sound` and `words`.

The toy list in `lib/content.js` is the Christmas one. `SWAPS` in `lib/themes/classic.js` says what replaces each festive toy, so a toy added to the list is in both. The phone's colours are the variables at the top of `public/style.css`. To change one theme, edit its files; anything outside them changes both.

## For whoever changes this next
- **Never leak a toy's name during a shift.** The painter and packer can see the TV, so the TV gets no toy names or real drawings until the gallery, and complaints at the counter never hint at the toy. `test/game.test.js` listens for leaks.
- `lib/engine.js` holds all the rules, with no sockets and a clock you pass in. `lib/config.js` has every timing. After changing one, run `node games/sweatshop/design/simulate.js`, which plays pretend teams of every size and prints how many kids get coal (a rock).
- `lib/judge.js` rates tags with Jev, through the shared `lib/jev.js` (see `docs/adr/0006` and `0007`), and by matching words when Jev can't answer. Tests and local development don't need the key.
- Drawings are lists of strokes and fills on a 1000×800 sheet (`public/art.js`), checked by `lib/art.js`. If you change the palette's length, change it in both.
- The TV is one canvas. `public/paper.js` draws the cut-paper shapes and the people (the theme dresses them); `public/voice.js` does speech, babble and effects, and plays the theme's music. Speech uses the TV browser's own voices and falls back to babble if there are none.
- `SWEATSHOP_SPEED=4 npm run dev` runs the clock four times faster.

Fonts: Luckiest Guy (Apache 2.0) and Patrick Hand (OFL 1.1); licences are in `public/fonts/`. Everything else was made for this game.
