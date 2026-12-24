# 1. Games are plugin folders in one Node server

Date: 2026-12-24 · Status: accepted

## Context
Party Night has to grow from two games to many, and most of them will be made by Claude when Spencer or James asks for a game. Each game needs a TV page, a phone page, real-time messaging and a public URL. The alternatives were one process per game (any stack, behind a proxy) and static-only games sharing one generic relay.

## Decision
Each game is a folder `games/<slug>/` with `game.json`, `cover.svg`, `server.js` exporting `setup(ctx)`, `public/` and tests. One Node process discovers the folders, mounts each game at `/<slug>`, and builds the menu from the manifests. Games use Express and Socket.IO through small helpers in `lib/`.

## Consequences
- Adding a game is adding a folder: no ports, proxy rules or services. A single contract is easy for an agent to follow and for `npm run check` to verify.
- One crash or a blocking loop in one game affects all of them. Tests in CI are the guard, and a game that fails to load is skipped rather than taking the hub down.
- Games are tied to Node and to the shared dependency versions in the root `package.json`.
