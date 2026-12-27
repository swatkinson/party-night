# Rocket Science: game spec

**Status:** built (December 2026). The game's README has the final rules; the lobby offers 1–6 relics instead of Full or Short. **Slug:** `rocket-science`. **By:** Spencer.
**Players:** 2–8, best at 4. **Length:** about 45 minutes at 4 players (an estimate; check it in playtests).
**Tagline:** You're lost in space. The only way home is trivia.

Read the repo's `CLAUDE.md` first; its rules apply. Items marked **[default]** are the spec author's choices, not Spencer's: change them if playtesting says so. Everything else was agreed with Spencer; ask before changing it.

## The idea
A roll-and-move trivia board game on the TV, with phones for dice, answers and power-ups. It keeps the classic shape: roll, move, answer a question from your tile's category. Right means go again, wrong passes the turn. Collect one relic from each of six planets, get back to the middle, and survive a final round.

**Story:** everyone is stranded in a tiny broken rocket. Each planet has a relic you bolt onto your ship: a golden cassette, a globe, a giant rubber duck. By the end each ship is a ridiculous pile of junk that might just reach Earth.

**What must feel right**
1. Everyone has something to do on every turn.
2. The questions suit the people in the room, because they chose the packs.
3. Player interaction is annoying and funny, but nobody ever loses a relic.
4. The leader can be caught right up to lift-off.

This is an original game in a familiar genre. Don't copy the name, art, board, wording or questions of any existing trivia game.

## Look and sound
- Deep space, clean and bold, with chunky toy-like rockets and planets. Keep the background quiet so the board reads from a couch.
- Each player picks a rocket colour in the lobby (eight, no duplicates). Also give each rocket a distinct fin shape or symbol, so colour isn't the only cue.
- Six fixed slot colours: red, orange, yellow, green, blue, purple. A pack takes the colour of the slot it lands in. Tiles also carry the pack's icon.
- Rockets fly tile to tile with a puff per step. Relics visibly bolt onto the ship, on the board and on the phone.
- Music builds with each correct answer in a row, and resets when the turn ends. There are no streak bonuses: it's purely hype.
- **Planet questions** get their own treatment: the lights drop, the camera pushes in on the planet, and the music changes.
- All sounds and music are original (Web Audio or small files).

## The board
A ship's wheel: a hub, six spokes, a ring, and six branches with a planet at each tip.

![Board layout](rocket-science-board.png)

The picture shows layout only; it isn't the art style. For each arm `i` (0–5, clockwise from the top), slot colour `c(n)` means colour `n mod 6` in the order red, orange, yellow, green, blue, purple:

| Position | Tiles |
|---|---|
| Hub | The shop. All ships start here |
| Spoke, hub outward | `c(i+2)`, `c(i+5)` |
| Ring junction | Rainbow when `i` is even, event when odd |
| Ring, clockwise from the junction | `c(i+3)`, `c(i+4)` |
| Branch, junction outward | `c(i+1)`, `c(i)` |
| Tip | Planet `i` |

That is 49 spaces, with exactly six ordinary tiles per colour. Neighbouring planets are 9 steps apart around the ring. Opposite planets are 12 through the hub or 15 around the ring.

**Movement**
- Roll one die (1–6). The TV and phone light up every legal destination, and the player taps one on their phone.
- Move the full roll along any path, without doubling back.
- **Three things can end a move early:** a planet, the hub, and a black hole. A planet or the hub is offered as a destination whenever it's within the roll, so no exact roll is needed. A black hole stops you whether you like it or not.
- A branch is a dead end, so its planet always stops you, even if you already have its relic.
- Several ships can share a tile.

## Before the game
- **Lobby:** the TV shows the QR code, room code, players and pack wall. Everyone taps packs on their phone to favourite them, as many as they like. Hearts appear live on the TV.
- **Picking six:** the six packs with the most favourites are used. Ties go first to a pack favourited by someone who has none of their favourites in yet, then to chance **[default]**. Unfilled slots are filled at random.
- **Settings (VIP or TV):** trip length, Full (6 relics) or Short (any 4) **[default: Full; suggest Short for 6 or more players]**; reset a pack's question history.
- **Turn order** is random, then fixed for the whole game. Nothing ever skips or steals a turn.
- A short tutorial teaches roll, move and answer on the TV. Explain the shop, showdowns and events the first time each one happens. It can be skipped.

## A turn
1. **Oxygen fills to 90 seconds.** It drains only while the active player has a question open, and carries across every question in the turn. There is **no per-question limit**: one question may use all of it. Hot players run out eventually.
2. **Use a power-up** if you like, then **roll** and **choose** where to go.
3. **Move.** You may visit the shop, or challenge someone on your tile to a showdown.
4. **Answer** the question for your tile.
5. **Right:** go to step 2 with whatever oxygen is left. **Wrong, or out of oxygen:** the turn passes.

If oxygen hits zero, the open question counts as wrong. If a player is idle on a choice (roll, route, shop), act for them after 30 seconds **[default]**. If the active player disconnects, wait 15 seconds, then pass the turn **[default]**.

### What each tile asks

| Tile | What happens |
|---|---|
| Pack colour | A question from that pack |
| Rainbow | A question from a random one of the six packs |
| Event | A question from a random pack. If right, an event happens |
| Hub | Shop, then a question from a random pack |
| Planet, relic not owned | A **hard** question from that pack. If right, take the relic and keep going |
| Planet, relic owned | An ordinary question from that pack |

Miss a planet question and you stay there. On your next turn you may try a new one straight away instead of rolling. Relics are permanent: nothing in the game can remove one.

### Playing along
Everyone else gets the same question at the same time and answers secretly. Each correct answer on **someone else's** turn earns **1 stardust**. This is the main way to earn it; you earn none for your own questions.
- Never show who has answered what until the reveal.
- Once the active player locks in, the others have 4 more seconds **[default]**. If everyone is done, reveal at once.
- The reveal shows the answer, a one-line fact if the question has one, and who got it.

## The shop
A run-down space petrol station in the middle of the board. You can stop there whenever you reach it. Hold up to **three** power-ups. Your stock is public. Prices are starting guesses, so keep them together as constants:

| Power-up | Effect | When | Cost |
|---|---|---|---|
| **Half-Life** | Removes half the wrong possibilities (see *Question formats*) | Your question | 3 |
| **Reroute** | Swaps the question for another from the same pack, same difficulty | Your question | 4 |
| **Spare Tank** | +20 seconds of oxygen | Your turn | 4 |
| **Double Burn** | Roll two dice and move the total | Before rolling | 5 |
| **Black Hole** | Place it on an empty tile up to 6 steps away. The first *other* player to reach it is stopped there, and it vanishes | Before rolling | 5 |
| **Wormhole** | Swap places with any player | Before rolling | 12 |

- Black holes are visible to everyone and can't go on the hub, a planet or an occupied tile. A stopped player answers that tile's question as normal.
- Wormhole is dear on purpose: it's the most annoying thing in the game. Being moved never gives you a relic, a shop visit or a showdown. After a swap the active player still rolls.
- A launch-ready player on the hub can't be swapped.

## Showdowns
Finish your move on a tile with another player and your phone offers **Challenge**. It's optional, once per turn. If several players are there, pick one. The hub is safe ground.
1. The oxygen clock pauses. Both players get the same **closest-number** question on a slider, with 20 seconds to answer.
2. Both guesses fly along a number line on the TV, then the truth drops in. **The closest wins.** On an exact tie, whoever locked in first wins, so a showdown can't be drawn. No answer loses to any answer; if neither answers, nothing happens.
3. **The winner moves the loser to any tile up to 6 steps away.** The challenger can lose, so it's a risk.
4. The turn carries on: the active player answers the question for the tile they are now on.

A player who gets moved can't be put on a planet or the hub, and doesn't trigger black holes. Showdown questions come from their own deck, not the six packs ("How many bones does a giraffe have in its neck?"). Everyone else can only watch and shout.

## Event tiles
Answer the question correctly to set one off, drawn from a shuffled bag so they don't repeat. Aim for about two-thirds power-ups **[default]**.
- **Salvage:** a random power-up, never Wormhole. If your hands are full, take 3 stardust.
- **Lightning round:** three quick questions for everyone, 10 seconds each, worth 2 stardust per right answer.
- **Meteor shower:** one question for everyone. Anyone who misses is knocked back 2 steps towards the hub (planets are shelter).
- **Stardust storm:** playing along pays double for one full lap.
- **Space junk:** three black holes appear on random empty ring tiles, and catch anyone.

Everyone-events pause the oxygen clock.

## Getting home
1. **Launch-ready:** when someone has enough relics, a wormhole to Earth opens and the shop gains a launch pad. The TV makes a very big deal of it.
2. **Back to the hub:** they must travel there. This is everyone's last chance to trap, swap or challenge them. The shop still works for everyone else.
3. **Blast off:** reaching the pad starts the final at once, with no question first. The final has **ten lights**, each one a stage of the launch, and a separate **60-second** clock.
   - The player gets **one true-or-false statement per unlit light**, drawn from all six packs. Each right answer lights one.
   - Wrong and unanswered statements leave their light off. There are no extra statements: otherwise mashing True would win.
   - Power-ups can't be used.
4. **All ten lit:** they escape and win. The game ends immediately.
5. **Otherwise** the rocket stalls and drops back to the pad. **Lit lights stay lit.** On their next turn they try only the rest: get six the first time, and you face four. Everyone else plays on and can still beat them to it.

The other phones show cheer and heckle buttons during a launch, not answers.

**Ending:** the winner flies home on a ship made of junk, while the others drift off waving. Then final standings (relics, then lights, then correct answers), a few awards (Best Co-Pilot for most play-along answers, Most Annoying for showdowns and wormholes, Oxygen Hog), and the pack stats. Phones show Play again and `PARTY.backButton()`.

## Question formats
The format belongs to the question, so one pack can mix them. Build these four:

| Format | How it plays | Right when | Half-Life does |
|---|---|---|---|
| `choice` | Four answers, tap one. May have a picture or audio on the TV | It's the one | Removes two wrong answers |
| `match` | Two columns of four; tap pairs together | All four pairs are right | Locks in two correct pairs |
| `slider` | Drag along a number line or timeline (year, price, distance) | Within the question's stated tolerance, e.g. "within 10 years" | Halves the range, keeping the answer inside |
| `truefalse` | True or False | It's correct | Not offered (final only) |

- Each format is a small module with the same interface: validate, public view, check answer, half-life. Adding a fifth (such as "put these in order") shouldn't touch the game's rules.
- Shuffle choices and columns for each showing. The shown slider range must not centre on the answer.
- Sliders need fine control on a phone: a big handle plus nudge buttons.
- Phones never receive the answer before the reveal.

## Packs
A pack is **one JSON file** in `games/rocket-science/packs/`, found automatically. Adding a pack must need no code changes, so a separate chat can write one. Put a "How to write a pack" section in the game's README.

```json
{
  "id": "geography",
  "title": "Geography",
  "blurb": "Capitals, coastlines and countries you've definitely heard of.",
  "icon": "globe",
  "relic": { "name": "Slightly Dented Globe", "art": "geography.svg" },
  "questions": [
    { "id": "geo-001", "format": "choice", "level": 1, "q": "…", "answer": "…", "wrong": ["…", "…", "…"], "fact": "…" },
    { "id": "geo-002", "format": "match", "level": 2, "q": "Match each capital to its country", "pairs": [["…", "…"], ["…", "…"], ["…", "…"], ["…", "…"]] },
    { "id": "geo-003", "format": "slider", "level": 3, "q": "What year did … ?", "answer": 1867, "min": 1700, "max": 1950, "step": 1, "within": 10 }
  ],
  "statements": [
    { "id": "geo-t01", "q": "…", "answer": true }
  ]
}
```

**Each pack has 100 questions** (about 30 easy, 35 medium, 35 hard) **plus 20 true-or-false statements** for the final, half of them false. Levels 1–2 are for ordinary tiles and level 3 for planets. If a level runs out, use the nearest one. Ids never change, because history depends on them.

**Launch with 12 packs:** Pub Quiz, Geography, History, Science, Animals, Food & Drink, Movies, Guess the Animated Film, Guess the Song, Video Games, Anime, Brain Teasers. Also write a **showdown deck** of 150 closest-number questions **[default size]**.

**Quality matters as much as the code**
- Fact-check every question against a reliable source. Cut anything disputed.
- No facts that go stale. If one can change, date it ("As of 2025…").
- Write original wording. Don't copy questions from other games or quiz sites.
- Wrong answers must be plausible, and clearly wrong. No near-duplicates across packs.
- Easy means most adults would get it. The mildly adult joke is welcome; a separate adult pack isn't.
- Keep questions under 140 characters and answers under 40, so they fit the TV.
- **Guess the Animated Film** uses bad plot descriptions and emoji, never stills from films.
- **Guess the Song** needs real audio, which can't be committed. Reuse the approach in `games/taylor` (track ids, Apple previews, cached in `ctx.dataDir`) and add an ADR, because ADR 0008 allows it for that game only. If Apple can't be reached, swap in another question.

## Question history
The game remembers what a TV has asked, so a regular group doesn't get repeats.
- Every question is **unseen**, **right** or **missed**, judged by the active player's answer. A rerouted question counts as missed. For everyone-events, count it right if at least half got it **[default]**. Statements and showdown questions only need seen or unseen.
- **Draw order:** unseen first, then missed ones. When both are used up, clear that pack's history and start again. Never repeat a question within one game while others remain.
- The lobby's pack wall shows progress ("62 of 100 seen").
- **It belongs to the TV, not the room.** The TV keeps a random id in localStorage (prefixed with the slug) and the server stores that id's history in `ctx.dataDir`. A portable TV computer therefore remembers its history anywhere. Validate the id strictly before using it in a filename.
- Save after each question, atomically, so a crash or deploy loses nothing. Two rooms with the same id must not overwrite each other.

## Phone screens
- **Lobby:** name, rocket colour, pack favourites, VIP settings.
- **Your turn:** oxygen, roll, a small tappable board with legal destinations, power-ups.
- **Question:** the same screen for the active player and everyone playing along, with a clear "for stardust" or "your turn" banner. Repeat the question text, so nobody depends on reading the TV.
- **Waiting:** your ship and relics, stardust, power-ups, whose turn it is, and how far each relic is.
- **Showdown, event, launch, results.**

Late joiners become spectators until the next game. Reconnecting restores everything, including an open question.

## Tests
Cover at least:
- Board: 49 spaces, six ordinary tiles per colour, the distances above, and legal destinations for each roll, including early stops and no doubling back.
- Turns: right goes again, wrong passes, oxygen carries over and drains only during questions, zero ends the turn, order never changes.
- Stardust goes only to non-active players, and nobody can see others' answers early.
- Each power-up, its cost, the limit of three, and where black holes may go.
- Showdowns: closest wins, exact ties, no answer, either side losing, and illegal destinations.
- Final: only unlit lights are asked, progress is kept, ten lit wins, and time running out.
- History: draw order, reset, persistence across rooms, a hostile id, and simultaneous rooms.
- Every pack: schema, unique ids, counts by level, lengths, and answers inside slider ranges.
- Bad input, VIP-only actions, a reconnect mid-question, and two independent rooms.

Also write a simulation that plays full games with bots of different skill. Use it to check length, stardust income and how often the leader at the halfway point wins. Report the numbers in the PR.

## Building it in pieces
1. Rules engine, board and simulation, with placeholder questions.
2. TV and phone pages, with `choice` working end to end.
3. The other formats, shop, showdowns, events and the launch.
4. The 12 packs and showdown deck, each pack its own reviewable piece of work.
5. Art, sound, tutorial, cover.

Don't merge until it has at least the full rules and all 12 packs: merging puts it on the live menu.

## Not in this version
Teams, a player-made pack editor, live news questions, stealing turns, and betting on other players. Turn-stealing and betting were considered and rejected.
