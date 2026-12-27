# Rocket Science

(Rules, scoring and controls: written with the game.)

## How to write a pack

A pack is **one JSON file** in `packs/`, named after its id (`packs/geography.json`). The game finds it by itself: adding a pack needs no code. Two small pictures go with it, both SVG: the tile icon `public/icons/<icon>.svg` and the relic `public/relics/<art>`.

```json
{
  "id": "geography",
  "title": "Geography",
  "blurb": "Capitals, coastlines and countries you've definitely heard of.",
  "icon": "globe",
  "relic": { "name": "Slightly Dented Globe", "art": "geography.svg" },
  "questions": [
    { "id": "geo-001", "format": "choice", "level": 1, "q": "…", "answer": "…", "wrong": ["…", "…", "…"], "fact": "…" },
    { "id": "geo-002", "format": "match", "level": 2, "q": "Match each capital to its country", "pairs": [["…", "…"], ["…", "…"], ["…", "…"], ["…", "…"]] },
    { "id": "geo-003", "format": "slider", "level": 3, "q": "What year did … ?", "answer": 1867, "min": 1700, "max": 1900, "step": 1, "within": 10, "unit": "year" }
  ],
  "statements": [
    { "id": "geo-t01", "q": "…", "answer": true }
  ]
}
```

**Size.** Exactly 100 questions (about 30 at level 1, 35 at level 2, 35 at level 3) and 20 true-or-false statements, 10 of them false. About 70% `choice`, 12% `match` and 18% `slider`, spread over all three levels.

**Levels.** Level 1: most adults get it. Level 2: about half do. Level 3 is for planets: hard but fair, so one person in the room might know it or work it out. Never trivia nobody could know.

**Formats**
- `choice`: `answer` and exactly three `wrong` answers. The game shuffles them. Optional `image` (a file in `public/pictures/`) or `audio` (`"apple:<track id>"`, an Apple song preview played on the TV).
- `match`: four `pairs`. Each left item must fit only its own right item.
- `slider`: `min`, `max` and `step`, with the answer on a step. `within` is how far off still counts, and players are told it. Together it must cover less than a third of the range. Keep the answer away from the middle of the range, and vary which side it's on. `unit` is optional: `"year"` for a calendar year (shown as 1867, not 1,867), or something like `"km"`, `"%"`, `"$"`, `"minutes"`.
- True-or-false is only for `statements`, which must be clear enough to judge in five seconds.

**Quality**
- Check every fact against a reliable source. Cut anything disputed or that depends on the definition.
- Nothing that goes stale. If a fact can change, date it ("As of 2025, …").
- Original wording. Don't copy questions from other games or quiz sites.
- Wrong answers must be plausible and clearly wrong, and look like the right one: similar length, style and era. The right answer must not be the longest every time.
- Don't let the question, or another question's fact, give the answer away.
- Written for a mixed group of adults, Canadian and international. Be funny where it fits: a mildly adult joke is welcome, a crude one isn't.
- `q` is at most 140 characters, answers at most 40 and `fact` at most 170: they have to fit a TV. `fact` is optional: use it when there's something fun to say, on about half.
- Ids never change once a pack is live, and are never reused, because each TV's question history depends on them. To drop a question, replace it with a new one under a new id.

**Check it** with `node games/rocket-science/tools/check-pack.js <id>`. It must show ✓, and look at every `!` line. With no id it checks every pack, and lists questions that look alike across packs.

**The showdown deck** is `showdown.json`: `{ "questions": [ … ] }` with sliders that have no `within`, `format` or `level`, because the closest guess wins. Use answers people can reason about but rarely know exactly.
