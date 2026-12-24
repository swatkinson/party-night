# Party Night

Party games for a TV and phones, live at **https://party.swatkinson.com**. Pick a game on the TV, and it opens a room with a 4-letter code. Everyone joins by scanning the QR code with their phone, or by typing the code at party.swatkinson.com/join. Any number of rooms can run at once.

| Game | By | Open a room on the TV |
|---|---|---|
| Dialed In | Spencer | https://party.swatkinson.com/dialedin/tv |
| Name That Carol | James | https://party.swatkinson.com/carol/tv |

This repo is public to read. Only Spencer and James can contribute.

## Make a game with Claude
1. Clone the repo, then run `npm install`. (Spencer and James only: pushing needs write access.) You need Node 20+ and the GitHub CLI (`gh auth login`).
2. Run `claude` in the repo and ask for a game, e.g. *"make a game where everyone secretly answers a question about one player and they guess who said what"*.
3. Claude asks a few questions, builds it in `games/<name>/`, tests it, and opens a pull request that merges itself once the checks pass. A few minutes later it's live at `https://party.swatkinson.com/<name>/tv`, and it shows up in the menu.

The rules Claude follows are in [CLAUDE.md](CLAUDE.md) (also `AGENTS.md`). Vocabulary is in [CONTEXT.md](CONTEXT.md), and the design decisions are in [docs/adr](docs/adr).

## Run it locally
```
npm install
npm run dev      # http://localhost:8400
npm test
```
