# Trap Tank

It's a warm summer night, the family is away on vacation, and two burglars, Rocco and Dwayne, hit the house at midnight. Every player is an inventor with one room to defend. Draw a trap, pitch it to the Den (everyone else), and hope they build yours.

## How a round goes

1. **Brief.** The TV shows the house cut away with every player's room, plus tonight's twist ("The burglars are wearing roller skates"). Each phone shows that player's room, three random household items, and a secret pitch card.
2. **Draw** (60 to 150 s, default 90). Players draw the trap on their phone, name it, and lock it in. They should use at least one of their items, and the Den can hold that against them. When everyone has locked in, the round moves on without waiting for the clock. When time runs out, whatever is on each pad goes in. A blank pad is left out of the round.
3. **Pitch** (30 to 90 s each, default 45). In a random order, the TV replays each drawing stroke by stroke next to the trap's name, room and items. The inventor pitches out loud and tries to work their secret card into it ("Say 'patent pending' at least twice"). Everyone else spams reactions from their phone (💰 🔥 😂 😬 🤯), which float up the TV. The pitcher taps "I'm done pitching" to move on.
4. **Vote** (45 s). Every player backs exactly one trap, never their own. The vote closes as soon as everyone present has voted.
5. **Reveal.** Only first place counts. The winning trap gets stamped BUILT!, Rocco walks into it, and gets launched. A tie for first builds every tied trap. With no votes at all, nothing gets built and the burglars walk off with the TV. A round with only one trap builds it without a vote.

## Scoring

Each built trap earns its inventor one trophy. There is no second place. After the last round (1 to 5, default 3), the player with the most trophies is crowned Master Trapsmith (ties share it), and the TV shows every trap that got built.

## Controls

- The VIP (first to join) sets the rounds, drawing time and pitch time, starts the game, and can skip any phase from their phone. On the drawing screen that cuts everyone off and starts the pitches.
- TV: Space or Enter starts, advances, or plays again. C switches Christmas mode in the lobby. F toggles fullscreen. Click or press any key once to turn on the sound.
- Players: 3 to 10. Late joiners wait for the next game.
- Dropped phones: a phone that locks or reloads keeps its drawing and its place. Drawing and voting close early only once every player is done; someone whose phone has dropped stops counting after 12 seconds (`LEAVE_GRACE_MS`). The VIP is always the earliest-joined player who is connected, so a VIP who reloads gets the crown back.

## Christmas mode

Trap Tank began as a Christmas game, and that version is one switch away. In the lobby, the VIP flips **Christmas mode** on their phone, or anyone presses C on the TV (or clicks the switch there). It's off in every new room, can't change mid-game, and stays as set for "play again".

It brings back the original Christmas Eve: the snow, the colours, the burglars in their bobble hats, the jingle, and its own four rooms, nine items and four twists. Rules, scoring and timing are the same in both.

## Notes for agents

- **Themes** are presentation and content only. The server owns `theme` (`'classic'` or `'christmas'`), sends it in every view, and also as a `theme` event so phones on the join screen follow it. The data lives in three places, each keyed by theme:
  - `lib/content.js`: rooms, items and twists. Most are shared, and `OWN` holds each theme's extras. Add the same number to both themes. Pitch cards are shared.
  - `public/themes/<theme>.js`: words, burglars, backdrop and which sounds to play. Both files have the same keys. `public/theme.js` applies them.
  - `public/style.css`: the palettes, under `body[data-theme="…"]`. `--red`, `--gold` and `--green` are roles, not hues. `data-phase` on the body decides how much of the summer garden shows.
- The covers are `cover.svg` (classic, on the menu) and `cover-christmas.svg` (the original, kept).

- Each player has two ids: a secret `id` that only their own phone holds (it rejoins with it) and a public `pub` that every view, ballot and drawing key uses. Never put the secret id in a view, or anyone could read it off a ballot and join as that player. Skips (`advance`, `pitchDone`) carry the `step` they were pressed on, so a double tap or a held key skips once.
- `server.js` owns all state. `lib/rules.js` holds the pure rules (room and item dealing, drawing cleanup, vote tally).
- Drawings are vector strokes on a 1000×750 sheet: `{ c: colour index or -1 to erase, w: brush, p: [x, y, …] }`. The server cleans and caps them in `cleanDrawing`. They are left out of the `state` view and go out once in an `art` event (keyed `round:playerId`) when pitching starts and when a client (re)connects, so votes and timers don't resend them.
- Phones send `draft` about a second after each stroke and on the last tick of the clock, so a timeout or a reload keeps the drawing. A reconnecting phone gets its draft back in a `mine` event.
- `public/art.js` draws on a transparent canvas over the CSS blueprint paper, so the eraser (`destination-out`) cuts through to the paper.
- Sounds are synthesised in `public/sound.js`. Nothing is loaded from outside.
- The burglars, rooms, twists and cards are original to this game. Keep them that way: the game borrows the genre, not any film's characters or famous traps.

## Licences

Fonts: Luckiest Guy (Apache 2.0) and Patrick Hand (OFL 1.1), with their licences in `public/fonts/`. Everything else was made for this game.
