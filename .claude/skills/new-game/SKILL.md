---
name: new-game
description: Make a new Party Night game (TV + phones) end to end: pin down the idea, scaffold from the template, build, test, and land it as an auto-merging PR that deploys to party.swatkinson.com. Use when someone asks to make, build, add or design a game, or to turn an idea into a game.
---

# Make a Party Night game

Follow **CLAUDE.md → "Making a new game, step by step"** exactly. In short:

1. **Idea.** Confirm the core loop, the TV and phone roles, scoring, player count, length and tone. Ask only what's unclear, one short question at a time, each with your recommended answer. If the game needs to judge what players type by meaning, it can use Jev (CLAUDE.md → "Jev"). Check `games/*/game.json` so the new game isn't a near-copy of an existing one, and keep it original (genres and mechanics are fine; names, characters, art and text from existing games are not).
2. **Scaffold.** `git switch -c game/<slug>`, then `npm run new-game -- <slug> "<Title>" "<Requester's name>"`.
3. **Build** inside `games/<slug>/` only: game.json, real cover art (600×900 SVG), server logic, TV page, phone page, README, tests. Follow the contract's rules (relative URLs, server authority, reconnects, the VIP, self-contained assets).
4. **Play it** with `npm run dev` (TV tab + 2–3 phone tabs), and screenshot it if you have a browser.
5. **Verify.** `npm run check && npm test` must pass.
6. **Land it.** Commit, `git push -u origin HEAD`, `gh pr create` (what the game is, how it was tested), then `gh pr merge --auto --squash --delete-branch`. Watch `gh pr checks --watch`, fix any failure, and push again.
7. **Hand off.** Once merged and deployed (`gh run list --branch main --limit 1`, `https://party.swatkinson.com/api/health`), tell them the TV link `https://party.swatkinson.com/<slug>/tv` and how to play.
