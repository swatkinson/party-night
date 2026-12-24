# 6. Santa's Sweatshop may call an outside decision model

Date: 2026-12-24 · Status: accepted; extended to every game by 0007

## Context
Games must be self-contained: no outside services at runtime and no secrets. Santa's Sweatshop has to rate how well a player's gift tag matches a toy name by meaning ("shitter on wheels" for a toilet race car is Great), which word matching can't do. Having players vote was the alternative, but it slows down every reveal and people vote for their own work.

## Decision
The game's server asks Jev (`typesafe/jev-1.16`, a decision model that returns a score rather than text) through OpenRouter. This exception covers this game only.
- The key comes from the server's environment (`OPENROUTER_API_KEY`). It is never in the repo or sent to a browser.
- Calls are capped per day, because anyone can open a room, and the key has its own spending limit.
- If the key is missing, the cap is reached or the call fails, a word-matching fallback rates the toy. The game must always be playable without the service, including in local development and CI.

## Consequences
Only toy names and gift tags leave the server, never player names or drawings. The production server now holds one secret that has to be set up outside the deploy.
