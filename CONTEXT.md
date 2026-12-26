# Party Night — glossary

- **Party Night**: the whole collection, and the menu at the site root where a game is picked.
- **Game**: one playable party game, living at `/<slug>`. It has a TV page and a phone page.
- **Slug**: a game's short URL name (`dialedin`, `taylor`). It's also its folder name.
- **TV**: the shared screen everyone looks at, usually a computer connected to a television. It shows the join code, the action and the scores. Each room has one TV.
- **Phone**: a player's own device, used as their controller. Players join by scanning the TV's QR code and typing a name. Nobody installs anything.
- **Room**: one group's game in progress. Opening a game on a TV makes a new room, and many rooms (of the same or different games) can run at once without affecting each other. A room closes when it has been empty for a while.
- **Room code**: the 4 letters that identify a room (e.g. `KQPJ`). The TV shows it with a QR code; phones scan the QR code or type the code at `/join`.
- **Player**: someone who has joined from a phone with a name. A player survives reloads and dropped connections.
- **VIP**: the first player to join a room. They start it and change its settings from their phone. If they leave, the next connected player becomes VIP.
- **Host**: the person running the TV. Often also the VIP, but not always.
- **Lobby**: the state before a game starts, when players join and the VIP picks settings.
- **Round / turn**: a game's units of play. Each game defines its own in its README.
- **Cover**: a game's portrait box art in the menu.
- **Christmas mode**: a lobby switch, off in every new room, that puts a game's original Christmas theme back.
- **Hub**: the single server that hosts the menu, the join page and every room of every game.
- **Jev**: the outside decision model a game's server can ask to judge text by meaning, through `lib/jev.js`.
- **Tag**: a word that groups games in the menu (`music`, `clues`). Whoever made a game (`by`) is also a tag.
