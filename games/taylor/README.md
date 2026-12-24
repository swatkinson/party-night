# Taylor's Highly Specific Music Game

By Spencer. A name-that-tune for **2010s hits only**. The TV opens `/taylor/tv` and plays the music; phones join at `/taylor/<CODE>/` (scan the QR code) and are the buzzers.

## How to play
1. Open the game on the TV, then **click it or press any key** to turn the sound on (browsers block audio until you do).
2. Everyone scans the QR code and types a name. The first player in is the 👑 VIP.
3. The VIP picks a length and an era on their phone (or the TV: **L** cycles the length, **E** the era), then starts. **Enter** on the TV also starts.
4. Each song, the TV plays the chorus and four options appear on the TV and every phone. Tap the song. One guess per song.

### Rounds
| Round | What you hear |
|---|---|
| 🎤 Straight to the Hook | The chorus, untouched. A warm-up. |
| ⏱️ Bit by Bit | 0.5s of the chorus, then 1s, 2s, 4s, 8s, 14s. Points drop with every clip: 1000, 800, 600, 450, 300, 200. |
| 🎙️ Karaoke Night | The singer removed (left minus right channel cancels the centred vocal), bass kept. |
| 🧱 Party Next Door | Muffled through the wall. |
| ⏪ Rewind | The chorus backwards. |
| 🌙 Slowed + Reverb | 78% speed, lower pitch, big reverb. |
| 🎈 Helium Hits | Sped up and pitched up. |
| 🎧 Double Trouble | Two choruses at once, panned left and right. Pick both songs out of six. |

Lengths: **Quick** (Hook, Bit by Bit, Rewind, Double Trouble), **Standard** (adds Karaoke and Slowed + Reverb), **Marathon** (all eight). Three songs a round, two in Double Trouble. Eras: all of the 2010s, 2010–2014 or 2015–2019.

### Scoring
- A right answer scores 300 to 1000, more the faster you lock in (20 seconds a song).
- Bit by Bit scores by the clip you locked in on, not by time.
- Double Trouble scores each song separately, so getting both is worth double.
- The fastest player to get it fully right gets **+100**.
- After every song the TV shows the album art, the year, and plays the real chorus as the payoff.

The VIP (or Space/Enter on the TV) can skip the round cards, reveals and leaderboards. **F** toggles fullscreen and **Esc** goes back to the lobby. People can join mid-game, starting from zero. A song ends early once everyone has answered.

## For agents
- **Songs** live in `songs.json` (`id` is the Apple track id). Edit `tools/songs.txt` (`year | title | artist as shown | search artist`) and run `node games/taylor/tools/resolve-songs.js` to add more: it keeps the existing ids and looks up new ones, then prints `?` lines for anything it couldn't match or whose year looks off. Check those by hand. Only real 2010s hits (2010–2019) belong in the list; the test enforces the years.
- **Audio** comes from Apple's 30-second previews, which Apple cuts around the hook. The TV fetches `audio/<id>` from the room; the server looks up the preview URL, downloads it **once** into `ctx.dataDir/audio/` and serves it from there forever after (`art/<id>` does the same for the 600px album art). Only ids in `songs.json` are served. This is an exception to the self-contained rule: see `docs/adr/0007-taylor-apple-previews.md`. No audio is committed to the repo.
- **The chorus finder** is in `public/audio.js`: it picks the loudest 7-second stretch, favouring a sudden jump in loudness, so clips skip intros. Effects are Web Audio graphs built in `chain()`.
- **The TV handshake**: in the `loading` phase the server sends the TV the track ids; the TV fetches and decodes them and replies `tv:ready` (or `tv:failed`, which swaps in the round's spare song). The clock only starts when the TV is ready. If no TV is connected, the game waits.
- The phones get the options but never the track ids or the answer. Late answers are rejected by `token`.
- Tests shrink `module.exports.timing` and use a fake TV, so they never touch the network.
- Font: Figtree (SIL Open Font License 1.1, copied from `games/carol`, whose `LICENSES.txt` has the full licence).
