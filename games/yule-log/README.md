# Fire Sale

A lakeside campfire for the background of a party, for 1 to 12 people, as long as the night lasts. The TV shows a crackling campfire on a summer night, with a mug on the line for everyone who joins. From their phones, players order things from a catalog run by raccoons, wait for a raccoon to deliver them, and flick them up into the fire on the TV. There's no winning and no rounds. It's a toy.

It began as a Christmas game, Burn After Unwrapping, which is still in here: see *Christmas mode*.

## How to play
1. Open `/yule-log/tv` on the TV and leave it running. Click once (or press Enter) so the browser lets it make sound.
2. Phones scan the QR code and type a name. A mug with their name and their charcoal drops onto the line.
3. Catalog: everything costs charcoal, the only currency the Raccoon & Sons catalog accepts. Everyone starts with 25. Bought things arrive after a short delivery time (1 to 12 seconds by raccoon). The Letter to Your Ex and the Doodle arrive at once, because the player writes or draws them on the phone.
4. Campfire: drag an item up off the top of the phone and let go. Where it's flicked decides where it lands in the fire, and how hard decides the arc. "Toss it in" does the same with a tap. Burning pays back more charcoal than the item cost, so nobody runs out.
5. Stoking blows on the fire (once every 6 seconds per player).
6. Combos: when the right things are in the fire at the same moment, from anyone in the room, everyone who threw a part of it gets a charcoal bonus. The Combos tab lists every combo by name only: the name is the hint (Heart of Stone is a rock and a letter to your ex). Finding one the room already found pays a small bonus again.
7. Catalog pages: page 2 unlocks when the room has found 2 combos or burned 12 things; page 3 at 5 combos or 30 things.

Every Letter to Your Ex is read before it burns and stamped OVER IT or NOT OVER IT on the TV.

Every item does something of its own in the fire. The mystery casserole refuses to burn, the popcorn pops and one kernel hits the screen, the marshmallow screams, the water cooler nearly puts the fire out, the singing fish slows down and goes flat, the moonshine goes up in a blue whoosh, the fireworks go off, the inflatable flamingo swells until it pops, the ice swan melts and leaves a shrimp, a ring and her bow tie, the porcelain doll's eyes outlast the rest of her, and the wardrobe's leftover screw flies off.

The VIP, the first player in, can hide the join card on the TV (for a clean campfire), turn the guitar off and switch Christmas mode, from the Combos tab.

On the TV keyboard, F toggles fullscreen, M the music, Q the join card and C Christmas mode, and Space pokes the fire. Clicking or any key turns the sound on.

## Christmas mode
The switch on the TV (or the C key) and on the VIP's phone turns the game into Burn After Unwrapping: a brick fireplace with stockings on the mantel, coal, the Krampus & Daughters catalog delivered by reindeer, a Letter to Santa stamped NICE or NAUGHTY, and carols on a music box. New rooms always open in the classic theme.

It can be switched at any time, because there are no rounds to interrupt. Every item and combo has a twin in the other theme with the same cost, reward, timing, effect and bonus. Whatever people own, have ordered or are burning turns into its twin, and found combos and unlocked pages stay. The rules are identical.

The TV's switch hides together with the join card; the C key and the VIP's switch still work.

## For whoever changes this next
**Rules**
- `lib/catalog.js` holds the numbers for every item (cost, reward, delivery and burn times, the effect name) and every combo. `lib/engine.js` holds the rules with a clock passed in, so tests run them without sockets. `server.js` only wires them to Socket.IO.
- Item and combo ids are shared by both themes and came from the Christmas version, so `fruitcake` is the Mystery Casserole in the classic theme. The letter's verdict is `nice` or `naughty` in the code in both. Don't rename them: they are what makes switching safe.
- The server keeps what's in the fire (`state.fire`) only to find combos, and sends it to a TV that reloads so it can put the burning things back.

**Where a theme lives.** The room's `theme` (`classic` or `christmas`) is in every view. To add or change something, change it in both themes; `test/game.test.js` compares their keys and checks that the classic one never mentions Christmas.
- `lib/themes/<theme>.js`: names, blurbs, ticker jokes, combo lines, and how letters are judged. The server sends the current theme's.
- `public/words.js`: the pages' own words, and what burning things say.
- `public/items-<theme>.js`: a drawing for every item id, shared by the TV and the phone. `public/items.js` has the helpers, the sizes (the same in both themes, so things land and burn the same) and the few drawings both use.
- `public/scene-<theme>.js`: the TV's scene behind and in front of the fire, the logs, the mugs or stockings, and the small drawings and colours the effects use. Layers are pre-rendered once, the first time the theme is shown.
- `public/audio.js`: `THEMES` near the bottom picks the songs and the themed sounds.
- `public/style.css` is the base and the Christmas look; `public/classic.css` changes it for the classic theme.

**The TV**
- `public/tv.js` is one canvas. The fire is soft sprites drawn with additive blending. Burning is a per-item noise mask that eats the sprite from the bottom up with a glowing edge (`updateBurn`). Item effects are the `FX` table, keyed by the catalog's `fx` name. `setTheme` swaps everything, and redraws burning things as their twin with the same mask.
- `public/audio.js` makes every sound with Web Audio, including the crackle. The classic theme has crickets, an owl, water, and a plucked guitar that plays two tunes written for this game (Embers, Low Water) and the traditional Red River Valley; the singing fish sings Row, Row, Row Your Boat. The Christmas music box plays three public-domain carols (Silent Night, Deck the Halls, Jingle Bells). There are long rests between songs.
- If the TV page is in a background browser tab, the browser pauses its animation, so thrown things freeze mid-air until the tab is shown again.

**Letters**
- `lib/letters.js` decides each letter's stamp. It asks Jev (`lib/jev.js`, see CLAUDE.md) the theme's question as soon as the letter is bought, sending only the letter text, with a daily cap of 1,500 for this game. Without Jev (local development, tests, or when it fails) it counts the theme's two word lists against each other. Tests use a fake Jev.
- Player-written letters and doodles live only in memory for the room and are never saved to disk.

**Covers:** `cover.svg` is the classic one, shown on the menu. `cover-christmas.svg` is the original.

Fonts: Luckiest Guy (Apache 2.0) and Patrick Hand (OFL 1.1); licences are in `public/fonts/`. Everything else was made for this game.
