# 7. Any game may ask Jev, through one shared helper

Date: 2026-12-24 · Status: accepted · Extends 0006

## Context
ADR 0006 let Santa's Sweatshop alone ask Jev, a decision model on OpenRouter, to judge text by meaning. Spencer wants every game to have it. The app already runs with the key in its environment, so what was missing was a shared client and rules. One key now pays for every game, and anyone can open a room.

## Decision
- `lib/jev.js` is the only way to call Jev, and Jev is the only outside service games may use.
- The key stays in the live server's environment (`OPENROUTER_API_KEY`). It isn't a GitHub secret: the app reads it while running, and CI must never call Jev.
- All games share a cap of 5,000 calls a day, and a game can set a lower one for itself. Calls time out after 2.5 seconds, and oversized requests are refused.
- `ask()` returns `null` instead of failing. Every game must have an offline fallback and stay playable on it, which is also how games run locally and in CI.
- Games send only game text, never player names, drawings or anything else that identifies someone.

## Consequences
A busy game can use up the day's calls, and then every game uses its fallback until the next day. The counts are in memory, so a restart resets them; the key's own spending limit on OpenRouter is the real backstop, and it now covers all games.
