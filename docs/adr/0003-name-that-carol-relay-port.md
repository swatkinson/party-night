# 3. Name That Carol: keep James's pages, re-create the relay in Node

Date: 2026-12-24 · Status: accepted

## Context
James's game arrived as a Windows .exe with no source code. At first it ran under Wine behind a relay that rewrote its pages, because it only let its TV page open from localhost and its QR code used LAN IPs. Inspection showed the exe was a thin Go relay; the entire game is plain HTML/JS inside it.

## Decision
Extract James's pages unchanged (the first commit of `games/carol`), make the minimal edits so it works under `/carol/` (relative URLs, the QR code built from the page's URL, one line of help text), and replace the Go relay with a Node one that speaks the same protocol, pinned by tests.

## Consequences
- No Wine or Windows binary, and Claude can edit the game like any other.
- New versions from James arrive as new pages: diff them against the original commit, then re-apply the small edits.
- Carol keeps its game logic in the TV browser, unlike the server-authoritative games. That's acceptable, because it's James's design and it works.
