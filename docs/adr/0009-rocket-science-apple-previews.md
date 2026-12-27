# 9. Rocket Science's song pack plays Apple's song previews

Date: 2026-12-27 · Status: accepted

## Context
Rocket Science has a Guess the Song pack, which needs real recordings. ADR 0008 solved this for Taylor's Highly Specific Music Game with Apple's free 30-second previews, but allowed it for that game only.

## Decision
- Rocket Science may do the same. A question names its song by Apple track id (`"audio": "apple:<id>"`), and no audio is committed.
- The room's server looks the preview up with the iTunes Lookup API, downloads it once into `ctx.dataDir`, and serves the cached file from then on. Only ids listed in a pack are served, and only from Apple's hosts.
- A song question is only asked once its audio is ready and a TV has its sound on. Otherwise the game asks a question without audio.

## Consequences
- The first play of a song needs Apple to be reachable. The game itself never does.
- Only track ids leave the server, never anything about the players.
- Any pack may use audio this way, but other games still need their own decision.
