# Burn After Unwrapping

A Christmas fireplace channel for the background of a party, for 1 to 12 people, as long as the night lasts. The TV shows a crackling fireplace with a stocking on the mantel for everyone who joins. From their phones, players order things from a catalog, wait for the reindeer to deliver them, and flick them up into the fire on the TV. There's no winning and no rounds. It's a toy.

## How to play
1. Open `/yule-log/tv` on the TV and leave it running. Click once (or press Enter) so the browser lets it make sound.
2. Phones scan the QR code and type a name. A stocking with their name and their coal drops onto the mantel.
3. **Catalog.** Everything costs coal, the only currency the Krampus & Daughters catalog accepts. Everyone starts with 25. Bought things arrive after a short delivery time (1 to 12 seconds by reindeer). The Letter to Santa and the Doodle arrive at once, because the player writes or draws them on the phone.
4. **Fireplace.** Drag an item up off the top of the phone and let go. Where it's flicked decides where it lands in the fire, and how hard decides the arc. "Toss it in" does the same with a tap. Burning pays back more coal than the item cost, so nobody runs out.
5. **Stoke** blows on the fire (once every 6 seconds per player).
6. **Combos.** When the right things are in the fire at the same moment, from anyone in the room, everyone who threw a part of it gets a coal bonus. The Combos tab lists every combo by name only: the name is the hint (Naughty List is coal and a letter to Santa). Finding one the room already found pays a small bonus again.
7. **Catalog pages.** Page 2 unlocks when the room has found 2 combos or burned 12 things; page 3 at 5 combos or 30 things.

Santa reads every Letter to Santa before it burns and stamps it NAUGHTY or NICE on the TV.

Every item does something of its own in the fire. The fruitcake refuses to burn, the chestnuts pop and one hits the screen, the gingerbread man screams, the snow globe nearly puts the fire out, the singing reindeer slows down and goes flat as it melts, the eggnog goes up in a blue whoosh, the fireworks go off, the inflatable snowman swells until it pops, the snowman melts and leaves his carrot and hat, the surveillance elf's eyes outlast the rest of him, and the Christmas tree's star flies off.

**VIP:** the first player in can hide the join card on the TV (for a clean fireplace) and turn the music box off, from the Combos tab.

**TV keys:** F fullscreen, M music box on/off, Q join card on/off, Space pokes the fire. Clicking or any key turns the sound on.

## For whoever changes this next
- `lib/catalog.js` holds every item (cost, reward, delivery and burn times, the effect name, the ticker jokes) and every combo. `lib/engine.js` holds the rules with a clock passed in, so tests run them without sockets. `server.js` only wires them to Socket.IO.
- `public/items.js` draws every item on a canvas and is shared by the TV and the phone. An item id in the catalog needs a drawing there, and `test/game.test.js` checks the two match.
- `public/tv.js` is one canvas: the fireplace layers are pre-rendered once, and the fire is soft sprites drawn with additive blending. Burning is a per-item noise mask that eats the sprite from the bottom up with a glowing edge (`updateBurn`). Item effects are the `FX` table, keyed by the catalog's `fx` name.
- `public/audio.js` makes every sound with Web Audio, including the crackle and a music box that plays three public-domain carols (Silent Night, Deck the Halls, Jingle Bells) with long rests between them.
- The server keeps what's in the fire (`state.fire`) only to find combos, and sends it to a TV that reloads so it can put the burning things back.
- `lib/santa.js` decides each letter's stamp. It asks Jev (`lib/jev.js`, see CLAUDE.md) as soon as the letter is bought, sending only the letter text, with a daily cap of 1,500 for this game. Without Jev (local development, tests, or when it fails) it counts kind words against greedy ones. Tests use a fake Jev.
- Player-written letters and doodles live only in memory for the room and are never saved to disk.
- If the TV page is in a background browser tab, the browser pauses its animation, so thrown things freeze mid-air until the tab is shown again.

Fonts: Luckiest Guy (Apache 2.0) and Patrick Hand (OFL 1.1); licences are in `public/fonts/`. Everything else was made for this game.
