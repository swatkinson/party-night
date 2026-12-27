# Forgery

A bluffing game for 3–8 players, best at 4, about 30 minutes. Tonight's exhibition at a very serious museum is *you*. One player answers a question honestly while everyone else forges their answer. It all hangs in gold frames, everyone votes for the authentic one, and then the fakes are slashed until only the truth is left.

## How to play
| Round | What happens | Points |
|---|---|---|
| **The Collection** | Written answers. Each player is the artist once | ×1 |
| **The Sketchbook** | Drawings. Each player is the artist once | ×1 |
| **The Master Forgery** | Everyone answers one question honestly; match each answer to its author | ×3 |

With 6–8 players, each player is the artist once in the whole game: half in each round. A **Quick** game has no Sketchbook, and everyone is the artist once.

**One exhibit**
1. **Commission** (10 s). The artist sees the question in private and can swap it twice.
2. **Create.** The artist tells the truth; everyone else forges it. 30, 45 or 60 seconds for words (60 characters), 90 for a drawing. At time up, whatever's on the phone is used. An artist with nothing gets 15 more seconds, then the exhibit is stolen.
3. **Viewing** (30 s, plus one 15-second extension from the VIP). Everyone votes for the real one, and the artist picks their favourite fake.
4. **Reveal.** Fakes are slashed from the fewest votes to the most, ties in random order. The authentic answer is always last. Then nothing moves until the artist or the VIP taps **Next exhibit**.

All answers hang in the same handwriting, lower case, without end punctuation. Two forgeries that say the same share a frame. When fewer than four frames would hang, **museum fakes** (three per built-in question) fill the wall.

| For | Points |
|---|---|
| Finding the authentic answer | 100 |
| Each person fooled by your forgery | 100 |
| Being the artist: each person who finds yours, matches included | 50 |
| The artist's favourite fake | 100 |
| **You Know Them Too Well**: you forged the actual truth. Your vote is locked | 150 |
| Master Forgery: each correct match | 300 |
| Master Forgery: each person who gets yours wrong | 150 |

**Controls.** The VIP's phone starts, sets the length and writing time, deletes questions, skips and paces the show. On the TV: Space or Enter goes on, F is fullscreen, M mutes the music, and in the lobby L is the length, T the writing time and Q the question box.

**Your own questions.** Anyone can add questions in the lobby. They're saved for that TV and come up about three times as often as the built-in ones, but never to the player who wrote them.

## For whoever changes this next
- **Never leak.** `lib/views.js` decides what each screen gets. Before the TV shows it, a phone knows only its own frame, and the TV gets the reveal one step at a time. Players are `n` (a number) to each other; ids are secret, because an id is how a phone rejoins. `test/room.test.js` checks all of it.
- `lib/engine.js` has all the rules, with no sockets and a clock passed in through `tick()`. `lib/config.js` has every timing, limit and score.
- **Every message ticks the clock**, so a phase can end inside any handler. A handler marked `quiet` must still broadcast when that happens (see `server.js`), or the room freezes.
- **Adding a kind of round** (fake texts and one-star reviews are the likely next ones): a line in `ROUNDS` in `lib/engine.js`, its questions in `content/`, a kind in `lib/kinds.js`, its explanation in `intro` in `public/tv.js`, and how to make and show it in `public/phone.js` and `sheet` in `public/tv.js`.
- **Matching answers:** `key()` in `lib/text.js` compares words without filler, endings or accents. `lib/matcher.js` also asks Jev once per exhibit, while the curator "hangs the pictures". A late reply is ignored.
- **Saved data:** `dataDir/tvs/<TV id>.json` has a TV's own questions and the ids already asked. The id is random and lives in the TV's localStorage (`forgery-tv`). Answers and drawings are never saved.
- **Questions** are in `content/*.json`: `q` for everyone, `you` for the artist when `q` has `{name}`. No gendered pronouns. Museum fakes must pass for a real person's answer, not a joke writer's.
- Drawings are strokes on a 1000×800 sheet, sent once per screen in an `art` event, apart from the state.
- `cover.svg` is made by `design/make-cover.js` from the portraits in `public/look.js`.
- `FORGERY_SPEED=4 npm run dev` runs the clock four times faster.

Fonts, all SIL OFL 1.1 with licences in `public/fonts/`: Cinzel, EB Garamond, Kalam. The art and sound were made for this game.
