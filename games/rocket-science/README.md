# Rocket Science

A trivia board game in space for 2–8 players, best at 4. You're lost in a tiny broken rocket. Fly to planets, answer hard questions to win their relics, bolt them onto your ship, get back to the hub and survive the launch home. The design is in `docs/specs/rocket-science.md`.

## Before the game
- Everyone joins on a phone, picks a rocket and hearts the question packs they like. The six packs with the most hearts are used. Ties go to someone who has no pack in yet, then to chance.
- **Relics to collect:** 1–6, set by the VIP's phone or the TV. Six is the full game, about an hour with 4 players; three takes about half that. Choose fewer with 6 or more players.
- The pack wall shows how much of each pack this TV has seen. The VIP can reset a pack's history.

## A turn
1. You get **90 seconds of oxygen** for the whole turn. It drains only while you have a question open.
2. Use a power-up if you like, then roll and tap where to go. A planet or the hub needs no exact roll. You can fly through the hub or stop there. You can't visit a tile twice in one move.
3. Answer the tile's question. **Right: go again. Wrong, or out of oxygen: your turn ends.**

| Tile | Question |
|---|---|
| Colour | From that pack |
| Rainbow | From any of the six packs |
| Event | From any pack. If you're right, an event happens |
| Hub | Visit the shop first, then a question from any pack |
| Planet | A hard one. If you're right, you get its relic. Miss, and next turn you can try a new one without rolling |

**Playing along:** everyone else answers the same question in secret. Each right answer on someone else's turn earns **1 stardust**. Nothing can take a relic from you.

**Shop** (at the hub, hold up to three):

| Power-up | Cost | What it does |
|---|---|---|
| Half-Life | 3 | Removes half the wrong possibilities |
| Reroute | 4 | Swaps your question for another from the same pack |
| Spare Tank | 4 | 20 more seconds of oxygen |
| Double Burn | 5 | Roll two dice |
| Black Hole | 5 | Placed up to 6 steps away. It stops the next other player to reach it |
| Wormhole | 12 | Swap places with any player |

**Showdowns:** land on someone's tile and you can challenge them. Both guess a number, the closest wins, and the winner throws the loser up to 6 steps.

**Events:** Salvage (a free power-up), Lightning Round (three quick questions, 2 stardust each), Meteor Shower (miss and get knocked back 2 steps), Stardust Storm (playing along pays double for a lap), Space Junk (three black holes that catch anyone).

## Winning
With enough relics, get back to the hub to blast off. The launch has **ten lights and 60 seconds**: one true-or-false statement per light. Light all ten and you win on the spot. If not, the lit ones stay lit, and next turn you try only the rest. Final standings go by relics, then lights, then right answers.

## Controls
- **Phone:** everything. The VIP starts the game and changes settings.
- **TV:** Space or Enter starts, skips explanations and plays again; 1–6 sets the relics; F is fullscreen; any click or key turns the sound on. Without sound on the TV, song questions aren't asked.
- Nobody can freeze the game: an idle choice is made for you after 30 seconds, and a disconnected player's turn passes after 15. Late joiners watch until the next game.

## For whoever changes this next
- `lib/engine.js` is all the rules, with an injected clock and no sockets. Prices (`POWERS`), timings (`TIMING`) and the event bag are constants at the top.
- `node games/rocket-science/tools/simulate.js [games] [players] [relics]` plays whole games between bots and reports length, stardust and how often the halfway leader wins. Run it after changing a price or a timing. How long bots think is a guess.
- `lib/formats/` has one module per question format. Adding one means a module there and its controls in `public/formats.js`; the rules don't change.
- **History** belongs to the TV: it keeps a random id in localStorage, and the server keeps what that id has been asked in `ctx.dataDir/history/`. Unseen questions come first, then missed ones, then the pack starts over.
- **Songs** are Apple previews, fetched by the server and cached in `ctx.dataDir/audio/` (ADR 0009). If one can't be fetched, another question is asked.
- `cover.svg` is generated from the game's own art by `tools/make-cover.js`.

Fonts: Bagel Fat One and Figtree, both SIL Open Font License 1.1 (`public/fonts/BagelFatOne-OFL.txt`; the same licence text applies to Figtree). Art, sounds and music are original and made in code.

## How to write a pack

A pack is **one JSON file** in `packs/`, named after its id (`packs/geography.json`). The game finds it by itself: adding a pack needs no code. Two small pictures go with it, both SVG: the tile icon `public/icons/<icon>.svg` and the relic `public/relics/<art>`.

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
    { "id": "geo-003", "format": "slider", "level": 3, "q": "What year did … ?", "answer": 1867, "min": 1700, "max": 1900, "step": 1, "within": 10, "unit": "year" }
  ],
  "statements": [
    { "id": "geo-t01", "q": "…", "answer": true }
  ]
}
```

**Size.** Exactly 100 questions (about 30 at level 1, 35 at level 2, 35 at level 3) and 20 true-or-false statements, 10 of them false. About 70% `choice`, 12% `match` and 18% `slider`, spread over all three levels.

**Levels.** Level 1: most adults get it. Level 2: about half do. Level 3 is for planets: hard but fair, so one person in the room might know it or work it out. Never trivia nobody could know.

**Formats**
- `choice`: `answer` and exactly three `wrong` answers. The game shuffles them. Optional `image` (a file in `public/pictures/`) or `audio` (`"apple:<track id>"`, an Apple song preview played on the TV).
- `match`: four `pairs`. Each left item must fit only its own right item.
- `slider`: `min`, `max` and `step`, with the answer on a step. `within` is how far off still counts, and players are told it. Together it must cover less than a third of the range. Keep the answer away from the middle of the range, and vary which side it's on. `unit` is optional: `"year"` for a calendar year (shown as 1867, not 1,867), or something like `"km"`, `"%"`, `"$"`, `"minutes"`.
- True-or-false is only for `statements`, which must be clear enough to judge in five seconds.

**Quality**
- Check every fact against a reliable source. Cut anything disputed or that depends on the definition.
- Nothing that goes stale. If a fact can change, date it ("As of 2025, …").
- Original wording. Don't copy questions from other games or quiz sites.
- Wrong answers must be plausible and clearly wrong, and look like the right one: similar length, style and era. The right answer must not be the longest every time.
- Don't let the question, or another question's fact, give the answer away.
- Written for a mixed group of adults, Canadian and international. Be funny where it fits: a mildly adult joke is welcome, a crude one isn't.
- `q` is at most 140 characters, answers at most 40 and `fact` at most 170: they have to fit a TV. `fact` is optional: use it when there's something fun to say, on about half.
- Ids never change once a pack is live, and are never reused, because each TV's question history depends on them. To drop a question, replace it with a new one under a new id.

**Check it** with `node games/rocket-science/tools/check-pack.js <id>`. It must show ✓, and look at every `!` line. With no id it checks every pack, and lists questions that look alike across packs.

**The showdown deck** is `showdown.json`: `{ "questions": [ … ] }` with sliders that have no `within`, `format` or `level`, because the closest guess wins. Use answers people can reason about but rarely know exactly.
