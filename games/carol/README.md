# Name That Carol

By James. Party edition v3. The TV opens `/carol/tv`, and phones join at `/carol/` (the QR code on the TV).

## Where this came from
James shipped the game as `NameThatCarol.exe`, a Windows program with no source code. It was a small Go web server with these pages built in. The whole game lives in the TV page (`public/tv.html`): rounds, scoring, the synthesized sounds and the saved scores, which are kept in the TV browser's localStorage. The Go server was only a relay passing messages between the TV and the phones, so `server.js` re-creates that relay in Node. Its header comment documents the protocol, and `test/relay.test.js` pins it down.

The first commit that adds this folder has James's pages byte-for-byte as the exe served them (`ORIGINAL-README.txt` is his readme). The commit after it made the only changes, so that the game works under `/carol/` on the internet:
- Root-absolute URLs became relative (`/events` → `events`, `/f/…` → `f/…`, and so on).
- The join QR code is built from the page's own address instead of the PC's LAN IP and port 8420.
- "Join the same Wi-Fi as this PC" became "Use any Wi-Fi or mobile data".

Some of the TV's help text still talks about the Windows program and firewall. That's harmless, and it's left as James wrote it.

## Notes
- Only one TV at a time: opening `/carol/tv` in a second tab takes over, and the first shows "The game is open in another tab".
- On the TV, press Esc and then New game to clear the scores.
- The music rounds need someone to queue songs on YouTube, and the TV's sound has to be on.
- Fonts: Abril Fatface and Figtree, both under the OFL (`LICENSES.txt`).
