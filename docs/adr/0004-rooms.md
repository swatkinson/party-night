# 4. Rooms with 4-letter codes, owned by the hub

Date: 2026-12-24 · Status: accepted

## Context
At first each game was a single shared instance: whoever opened `/dialedin/tv` ran the one Dialed In, and two groups couldn't play at once. Spencer wanted each hosted game to get a room code, so several games can run at the same time.

## Decision
The hub creates a room whenever a TV opens `/<slug>/tv`, and calls the game's `setup(ctx)` for that room, so each room is a fresh copy of the game's server code. The room is served at `/<slug>/<CODE>/`.
- **Socket.IO:** one server per game, at `/<slug>/socket.io`, with one namespace per room. `party.js` gives pages the room details and a `PARTY.socket()` helper.
- **Codes:** 4 consonants. They're unique across all games, so `/join` can resolve a typed code on its own.
- **Closing:** a room closes after 30 idle minutes.

## Consequences
- A game doesn't need any room logic of its own: its existing single-instance code becomes per-room for free. That's how James's Name That Carol pages got rooms without any change.
- Room state lives in memory, so a deploy or restart ends every open room. Deploy outside party hours.
- Opening `/<slug>/tv` creates a room, so crawlers can make empty rooms. The idle sweep and a cap of 200 rooms bound this.
