# Dialed In

By Spencer. One player gives a clue, and everyone else guesses where it lands on a scale between two opposites.

## A turn
1. The clue-giver's phone shows the card (two opposite ends) and a secret target on the dial. They **must type a clue** (or pick emoji / draw, on those twists). Until they do, nobody can lock in. They can swap the card with **New card** until the clue is sent, and fix the clue until the first guess is locked.
2. Everyone else drags their needle and taps **Lock in**.
3. The TV reveals: the needles swing in, the average line appears, the cover swings open, and each player's points pop up on their name tag.

## How to play (tutorial)
In the lobby, press **H** on the TV (or **How to play**), or the VIP taps **How to play (on the TV)**. The TV walks through the base game (the scale, the secret target, the clue, guessing, scoring, the clue-giver's average line and Mind Meld), then the rounds, twists and power-ups as they're set up for this game, narrating each step. Phones show a caption for each step, and a practice dial on the guessing step. The VIP or the TV can go back, skip ahead or exit; starting the game ends it.

## The TV's voice
The TV reads the scale out at the start of each turn (and when the card is swapped), the clue when it arrives, twists, round titles and the tutorial. It uses the browser's built-in speech (`speechSynthesis`), preferring a voice that runs on the device; music ducks while it talks. **V** toggles the voice; muting the sound (**M**) silences it too. Browsers only allow speech after the first click on the page, the same click that turns on the sound.

Part of Party Night: the TV opens `/dialedin/tv`, and phones join at `/dialedin/` (the QR code on the TV). Locally, run `npm run dev` at the repo root and open http://localhost:8400/dialedin/tv. On the TV, press **F** for fullscreen, then click once to turn the sound on.

## The VIP sets up the game (on their phone)
- **Card packs:** Default, Christmas, and Player cards. Player cards are drawn 3× as often as built-in ones.
- **Rounds:** 0–5 Normal rounds, 0–5 Double-points rounds, and an optional Finale.
- **Twists** on/off: each turn has a 1-in-4 chance of a twist (never two in a row). The TV spins a wheel to pick one:
  - Emoji: the clue is up to 3 emoji.
  - Sketch: the clue is a live drawing.
  - Sniper: the target is half as wide and worth double.
  - Rush: 30 seconds from the moment the clue is sent, and the first correct lock-in gets +1.
  - One Word: the clue is a single word.
- **Power-ups**, each toggled separately. Every player gets one of each per game, and can use at most one per turn:
  - Double Down: 2× your points.
  - Eraser: blanks a sliver of the dial; anyone else guessing there scores 0.
  - Peek: shows everyone's needles live on your phone.
  - Steal: pick a victim and take half their points this turn.
- Anyone in the lobby can tap **Write a card**. Typing `___` in a card drops in a random player's name. The VIP can delete player cards.

## Scoring
- Guessers score 4 / 3 / 2 by how close they are to the centre of the target.
- The clue-giver scores what the **average** guess line lands on, plus a **+2 Mind Meld** bonus if every guesser scores.
- Power-ups and twists are applied in this order:
  1. Sniper ×2.
  2. Eraser.
  3. Double Down.
  4. Rush +1.
  5. Steals.
  6. Round multiplier: Double rounds and the Finale count 2×.
- **Finale:** everyone gets a secret target at once and writes a clue. The clues then play one by one, and everyone guesses. No twists or power-ups.

## TV controls
Move the mouse to show the buttons: Sound, Fullscreen, Start, Reveal now, Skip turn, Next, Back to lobby.
- Keys: **Space/Enter** starts the game or goes to the next turn, **H** starts the tutorial (then **←/→** or **Space** to step, **Esc** to leave it), **F** toggles fullscreen, **M** mutes, **V** toggles the voice.
- The VIP or the clue-giver can also press **Next** on their phone after a reveal.

## Files
- `server.js`: `setup(ctx)`. Socket.IO wiring, the QR code, and the pages. The pages use root-absolute asset paths (`/css/…`); the server prefixes them with the game's base path when serving them (`rewritesAbsoluteUrls` in `game.json`). New games should use relative URLs instead.
- `game.js`: the game engine. The server is authoritative, and each client gets its own view.
- `cards/`: card packs.
- `public/`: the TV (`tv.html`, `js/tv.js`), the phone (`play.html`, `js/play.js`), shared code (`js/common.js`, `css/base.css`), synthesized music/SFX (`audio.js`) and the TV's voice (`js/voice.js`).
- `public/js/tutorial.js`: the tutorial's steps and narration, shared by the TV, the phones and the server (which only needs the step count). Steps depend on the room's settings.
- Saved VIP settings and player-written cards are kept in the hub's data folder (`ctx.dataDir`), which survives deploys.

Testing aids (env vars):
- `DIALED_SPEED=0.5`: scales timers.
- `DIALED_TWIST_CHANCE=1`: twist on every other turn.
- `DIALED_TWIST_SEQ=sketch,emoji`: fixed twist order.
