# Dialed In

By Spencer. Everyone writes a clue for a secret target on a scale between two opposites, then everyone else guesses where each clue lands.

## A round
1. **Everyone writes at once** (75 seconds). Each phone shows its own card (two opposite ends) and its own secret target on the dial. The clue is required: typed, or emoji / a drawing on those twists. **New card** swaps the card until the clue is sent, and a sent clue can be changed while others are still writing. If the clock runs out, whatever has been typed is used; an empty clue is skipped.
2. **The clues are played one by one**, in random order. Everyone but the author drags their needle and taps **Lock in**.
3. **The TV reveals** each one: the needles swing in, the average line appears, the cover swings open, and each player's points pop up on their name tag. When every clue has been played, the round is over.

## The Finale
Everyone gets the **same card**, each with a **different target** (the slices don't overlap up to 3 players, and are spread as evenly as fits above that). Everyone writes a clue for their own target, then places one line for every other player's clue, all on the one dial. The TV then reveals the clues one after another, for triple points. No twists or power-ups, and no card swaps, since the card is shared.

## How to play (tutorial)
In the lobby, press **H** on the TV (or **How to play**), or the VIP taps **How to play (on the TV)**. The TV walks through the base game (the scale, the secret target, the clue, guessing, scoring, the average line and Mind Meld for whoever wrote the clue), then the rounds, the Finale, twists and power-ups as they're set up for this game, narrating each step. Phones show a caption for each step, and a practice dial on the guessing step. The VIP or the TV can go back, skip ahead or exit; starting the game ends it.

## The TV's voice
The TV reads out each clue as it comes up (whose it is, the scale, then the clue), the Finale's card and clues, twists, round titles and the tutorial. It uses the browser's built-in speech (`speechSynthesis`), preferring a voice that runs on the device; music ducks while it talks. **V** toggles the voice; muting the sound (**M**) silences it too. Browsers only allow speech after the first click on the page, the same click that turns on the sound.

Part of Party Night: the TV opens `/dialedin/tv`, and phones join at `/dialedin/` (the QR code on the TV). Locally, run `npm run dev` at the repo root and open http://localhost:8400/dialedin/tv. On the TV, press **F** for fullscreen, then click once to turn the sound on.

## Names
A phone goes straight back in as the same player only in the room it was just in. In any other room it asks for a name, filled in with the last one used. **Change name** in the lobby works any time before the game starts.

## The VIP sets up the game (on their phone)
- **Card packs:** Default, Christmas (off in every new room, so the VIP turns it on for the season), and Player cards. Player cards are drawn 3× as often as built-in ones.
- **Rounds:** 0–5 Normal rounds, 0–5 Double-points rounds, and an optional Finale.
- **Twists** on/off: each clue has a 1-in-4 chance of a twist (at most a third of a round's clues). The author sees it while writing, and the TV's wheel reveals it when the clue comes up. Twists are dealt from a shuffled bag, so none repeats until all five have come up:
  - Emoji: the clue is up to 3 emoji.
  - Sketch: the clue is a drawing, redrawn on screen when it's played.
  - Sniper: the target is half as wide and worth double.
  - Rush: 30 seconds to guess, and the first correct lock-in gets +1.
  - One Word: the clue is a single word.
- **Power-ups**, each toggled separately. Every player gets one of each per game, and can use at most one per clue, while guessing:
  - Double Down: 2× your points.
  - Eraser: blanks a sliver of the dial; anyone else guessing there scores 0.
  - Peek: shows everyone's needles live on your phone.
  - Hot Zone: shows you which third of the dial the 4 is in.
- Anyone in the lobby can tap **Write a card**. Typing `___` in a card drops in a random player's name. The VIP can delete player cards.

## Scoring
- Guessers score 4 / 3 / 2 / 1 by how close they are to the centre of the target. The slice is seven bands wide: 1 2 3 4 3 2 1.
- **The target wraps around.** The dial is half of a circle with the same target on both halves, so a slice that runs off one end carries on at the other, and both ends score. Targets land anywhere, including with the 4 right on the ends. For the average, guesses near a wrapped slice at opposite ends count as side by side.
- The clue's author scores what the **average** guess line lands on, plus a **+2 Mind Meld** bonus if every guesser scores.
- Power-ups and twists are applied in this order:
  1. Sniper ×2.
  2. Eraser.
  3. Double Down.
  4. Rush +1.
  5. Round multiplier: Double rounds count 2×, the Finale 3×.
- **Finale:** the same, for every line you placed and for your own clue. No twists or power-ups.

## TV controls
Move the mouse to show the buttons: Sound, Fullscreen, Start, Reveal now, Skip clue, End writing, Next, Back to lobby.
- Keys: **Space/Enter** starts the game or goes to the next clue, **H** starts the tutorial (then **←/→** or **Space** to step, **Esc** to leave it), **F** toggles fullscreen, **M** mutes, **V** toggles the voice.
- The VIP or the clue's author can also press **Next** on their phone after a reveal.

## Files
- `server.js`: `setup(ctx)`. Socket.IO wiring, the QR code, and the pages. The pages use root-absolute asset paths (`/css/…`); the server prefixes them with the game's base path when serving them (`rewritesAbsoluteUrls` in `game.json`). New games should use relative URLs instead.
- `game.js`: the game engine. The server is authoritative, and each client gets its own view.
- `cards/`: card packs, curated by Spencer card by card (December 2026). Ask before adding to them.
- `public/`: the TV (`tv.html`, `js/tv.js`), the phone (`play.html`, `js/play.js`), shared code (`js/common.js`, `css/base.css`), synthesized music/SFX (`audio.js`) and the TV's voice (`js/voice.js`).
- `public/js/tutorial.js`: the tutorial's steps and narration, shared by the TV, the phones and the server (which only needs the step count). Steps depend on the room's settings.
- Saved VIP settings and player-written cards are kept in the hub's data folder (`ctx.dataDir`), which survives deploys.

Testing aids (env vars):
- `DIALED_SPEED=0.5`: scales timers.
- `DIALED_TWIST_CHANCE=1`: as many twists as a round allows.
- `DIALED_TWIST_SEQ=sketch,emoji`: fixed twist order.
