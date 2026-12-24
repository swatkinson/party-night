// All the timing in one place, in seconds. Tuned with design/simulate.js; run it after changing anything.
const SHIFTS = [
  { name: 'December 1st', smudge: .3, draw: 20, paint: 22, wrap: 15, patience: 75, load: .88 },
  { name: 'Mid-December', smudge: .5, draw: 17, paint: 19, wrap: 12, patience: 60, load: .97 },
  { name: 'Christmas Eve', smudge: .72, draw: 14, paint: 16, wrap: 10, patience: 50, load: 1.05 },
];
const MIN_PLAYERS = 3, MAX_PLAYERS = 8;
const POINTS = { great: 10, okay: 5, bad: 1, coal: -7 };

// Bigger teams make toys faster, so their letters stop sooner: everyone stays busy without the
// gallery getting endless.
const orderWindow = (players) => Math.round(150 - (players - MIN_PLAYERS) * 12);
// Player-seconds one toy takes a normal team, including walking between bins
const WORK_PER_TOY = 42;
// Three elves wait on each other a lot (nobody can touch a toy twice); eight hardly ever do
const teamwork = (players) => .92 + .06 * (players - MIN_PLAYERS);
const MOST_KIDS = 30; // every toy gets its moment in the gallery, so more would drag
const kidsIn = (shift, players, pace = 1) => Math.min(MOST_KIDS, Math.max(4, Math.round((orderWindow(players) * players / WORK_PER_TOY) * SHIFTS[shift].load * teamwork(players) * pace)));
// Groups differ wildly, so each shift sets the pace of the next: a clean one brings a bigger rush,
// a disaster a smaller one. `coal` is the share of kids who got coal.
const nextPace = (pace, coal) => pace * (coal === 0 ? 1.25 : coal <= .12 ? 1.12 : coal <= .3 ? 1 : coal <= .55 ? .82 : .68);
const counterSpots = (players) => Math.min(9, players + 4);

module.exports = { SHIFTS, MIN_PLAYERS, MAX_PLAYERS, POINTS, orderWindow, kidsIn, nextPace, counterSpots };
