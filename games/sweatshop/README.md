# Santa's Sweatshop

A co-op game for 3–8 elves, about 25 minutes. Kids order ridiculous toys. Each toy goes down a line of three stations, and each station knows less about the order than the one before. Then the kids open their presents on the TV and react. Adult humour, with swearing.

## How to play
1. **Lobby.** Everyone joins and types in toy ideas (up to 20 each). They're mixed in with the 500 or so built-in toys, and every idea turns up during the game. The VIP can switch the talking voices off.
2. **Three shifts:** December 1st, Mid-December, Christmas Eve. Each has more kids, less patience and soggier letters. On their phone, players pick a bin:

| Station | What the player gets | What they do |
|---|---|---|
| Draw | The whole letter | Sketch it: black pen, eraser, undo |
| Paint | The sketch and a smudged letter | Colour it in: no black, so the lines can't be redrawn |
| Wrap | Only the painted toy | Write what it is on the gift tag |

   Jobs have no time limit. The only clock is the kid's patience, which covers all three stations, so a slow drawing leaves the painter and wrapper less time. On the TV, each kid stands at the station their present is at: on the shelves while it waits, at the bench beside whoever is working on it. Letters come in faster than anyone can clear them, so expect piles and shouting.

   Nobody can work on the same toy twice. If a kid's patience runs out, they leave with nothing, along with whatever was being made for them. How many kids come depends on the last shift: a team that hands out no coal gets a bigger rush next time, and a team that drowns gets a smaller one. New letters stop when the timer hits zero, and the shift ends when every kid has gone.
3. **Gallery.** Every toy is revealed one at a time (the drawing and its tag pop out just as the elf says the wrapper's caption), then the kids who got coal, each with whatever had been made of their toy and who was holding it, then the score. Nothing moves until the VIP presses the button on their phone: **Skip** jumps to the end of the animation, then **Next toy** moves on.

**Scoring:** Great +10, Okay +5, Bad +1, coal −7. The total can go below zero. Santa's final grade is the share of a perfect score, so it's fair at any team size.

**TV keys:** Space or Enter starts, skips and moves on, F is fullscreen, M mutes the music.

## Words
- **Letter**: a kid's request for one toy.
- **Bin**: the toys waiting for a station (the TV shows them as kids on shelves).
- **Bench**: the bottom of a station on the TV, where elves work.
- **Sack**: where wrapped toys wait for the gallery.
- **Tag**: the name the wrapper gives a toy.
- **Coal**: what a kid gets when their patience runs out.

## For whoever changes this next
- **Never leak a toy's name during a shift.** The painter and wrapper can see the TV, so the TV gets no toy names or real drawings until the gallery, and complaints at the counter never hint at the toy. `test/game.test.js` listens for leaks.
- `lib/engine.js` holds all the rules, with no sockets and a clock you pass in. `lib/config.js` has every timing. After changing one, run `node games/sweatshop/design/simulate.js`, which plays pretend teams of every size and prints how many kids get coal.
- `lib/judge.js` rates tags with Jev, through the shared `lib/jev.js` (see `docs/adr/0006` and `0007`), and by matching words when Jev can't answer. Tests and local development don't need the key.
- Drawings are lists of strokes and fills on a 1000×800 sheet (`public/art.js`), checked by `lib/art.js`. If you change the palette's length, change it in both.
- The TV is one canvas. `public/paper.js` draws the cut-paper shapes and the cast; `public/voice.js` does speech, babble, effects and music. Speech uses the TV browser's own voices and falls back to babble if there are none.
- `SWEATSHOP_SPEED=4 npm run dev` runs the clock four times faster.

Fonts: Luckiest Guy (Apache 2.0) and Patrick Hand (OFL 1.1); licences are in `public/fonts/`. Everything else was made for this game.
