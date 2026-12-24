# 7. Taylor's Highly Specific Music Game plays Apple's song previews

Date: 2026-12-24 · Status: accepted

## Context
A name-that-tune for 2010s hits needs the real songs, but games must be self-contained and the repo is public, so no copyrighted audio can be committed. Name That Carol sidesteps this by having someone queue YouTube videos by hand, which also drags in each video's intro and skits. Apple's iTunes Search API gives every song a free 30-second preview, cut by Apple around the hook, with no key.

## Decision
- `songs.json` lists songs by Apple track id (resolved once with `tools/resolve-songs.js`).
- The TV fetches `audio/<id>` from its room. The game's server looks up the preview URL with the iTunes Lookup API, downloads it once into `ctx.dataDir`, and serves the cached file from then on. Album art works the same way. Only listed ids are served, and only from Apple's hosts.
- The TV finds the chorus in the preview and applies each round's effect with Web Audio, so no edited audio is stored either.
- This exception covers this game only.

## Consequences
- The first play of each song needs the server to reach Apple; after that it's served from disk, so the game keeps working for every song already played if Apple is unreachable. A song that can't be fetched is swapped for a spare.
- No secrets, no keys, and no audio in the repo. Only track ids leave the server, never anything about the players.
- Apple may withdraw a preview; the resolver script makes replacing it a one-line change.
