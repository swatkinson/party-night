# Hat Trick

A five-minute anime quiz. The TV shows a tight crop of a famous character's hat (a straw hat, a witch hat, a striped bucket hat), then slowly zooms out until you can see who is wearing it. Players pick the anime from four choices on their phones.

## How to play

1. Open `/hat-trick/tv` on the TV. Everyone scans the QR code or types the room code at `/join`.
2. The first player in is the VIP (👑). The VIP picks 6, 10 or 15 rounds (10 by default) and starts the game. The VIP can also turn on Christmas mode.
3. Each round: a short "Round N" splash, then 15 seconds of guessing while the picture zooms out from the hat.
4. Tap one of the four answers on the phone. One answer per round, no changing it.
5. The round ends when the timer runs out or everyone has answered. The TV reveals the anime, the character and who was fastest.
6. After the last round the TV shows a podium plus "most spotted" and "longest streak" awards. The VIP can play again.

## Scoring

- A right answer scores 100 to 1000 points, falling linearly with the time taken (rounded to 10).
- From the third right answer in a row, every right answer earns +150 (🔥 streak).
- The final round counts double.
- Wrong or no answer scores 0 and breaks the streak.

## Controls

- Phone: big answer buttons. The VIP also gets Skip (during the splash), Next picture (during the reveal), Play again and Back to lobby.
- TV keyboard or remote: Space or Enter starts the game, skips the splash and advances the reveal. C toggles Christmas mode in the lobby (or click the switch). F toggles fullscreen. Escape on the podium returns to the lobby. Any click or key unlocks sound.

## Christmas mode

The switch in the lobby (on the VIP's phone, and on the TV with a click or C) swaps the whole look: candy-cane colours, falling snow, sleigh bells, and a deck of 24 anime Christmas pictures where the hat is always a Santa hat. The rules, scoring and timing are the same. It's off in every new room, it can only change in the lobby, and it carries over to "play again".

## Real life

- Late joiners jump straight in with zero points.
- A phone that reloads or drops rejoins as the same player (id in localStorage under `hat-trick-player`) and keeps its answer for the current round.
- Disconnected players do not hold up a round: it ends when every connected player has answered.

## For future agents

- **Themes.** The server keeps `theme` (`classic` or `christmas`), sends it in every view, and sends a `theme` event to phones that haven't joined yet. Pages put it on `<html data-theme>`. Words, answer icons, the hat icon and the backdrop are in `public/themes.js` (same keys in both themes), colours and art direction in the `[data-theme]` blocks of `public/style.css`, sounds in `KITS` in `public/sound.js`, and pictures in one folder per theme (`DECK_DIRS` in `server.js`). `cover.svg` is the classic cover; `cover-christmas.svg` is the Christmas one, kept but not shown in the menu.
- The pictures live outside `public/`: the classic deck in `deck/classic/`, the Christmas deck in `deck/`. Each folder has a `deck.json`: `{ file, anime, character, w, h, hat: { x, y, r }, source }`. `hat.x` and `hat.y` are the centre of the hat as fractions of the width and height; `hat.r` is its rough radius as a fraction of the width. The TV starts with a square peephole in which the hat fills the height, then widens the peephole to the whole frame while zooming out to the full picture (`zoomAt` in `public/tv.js`). Title logos and subtitles were cropped out of the pictures so the zoom-out never spells out the answer.
- Like every Party Night game, the server trusts any socket that says `tv:hello`, so a determined player with devtools could pose as a TV and see the picture early. Nobody at a party does this; a per-room TV secret would fix it for all games at once.
- The TV fetches the current picture from `pic/<token>`, a random token per round, so neither the URL nor the TV state names the anime before the reveal. Phones never receive the picture or the answer while guessing.
- `anime` must be unique within a deck, and spelled as in `DECOYS` if it is there too. Wrong choices come from the other titles in the same deck plus the `DECOYS` list in `server.js`.
- To add pictures: re-encode to a JPEG of at most 1280×900 and under 400 KB, add an entry to that folder's `deck.json`, and run the tests (they check every entry). Then look at the opening crop on the TV: it should be mostly hat.

## Picture credits

The pictures are small, cropped screenshots and official promotional art from the anime listed in `deck/classic/deck.json` and `deck/deck.json`, used for a non-commercial quiz. All rights belong to their respective studios and rights holders. The `source` field of each entry records where it was found; the classic pictures come from the shows' Fandom wikis, and the source is the wiki's page for that image. The Demon Slayer one is official character art with a transparent background, placed on a plain colour. A rights holder who wants a picture removed can open an issue and it will be taken out.

No fonts or other third-party assets are used: the sounds are synthesised with Web Audio.
