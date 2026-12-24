// All the timing in one place, in seconds. Tuned with design/simulate.js; run it after changing anything.
const SHIFTS = [
  { name: 'December 1st', smudge: .3, draw: 20, paint: 25, wrap: 15, patience: 110, load: .85 },
  { name: 'Mid-December', smudge: .5, draw: 20, paint: 25, wrap: 15, patience: 92, load: 1.1 },
  { name: 'Christmas Eve', smudge: .72, draw: 15, paint: 20, wrap: 15, patience: 75, load: 1.35 },
];
const MIN_PLAYERS = 3, MAX_PLAYERS = 8;
const POINTS = { great: 10, okay: 5, bad: 1, coal: -7 };

// Bigger teams make toys faster, so their letters stop sooner: everyone stays busy without the
// gallery getting endless.
const orderWindow = (players) => Math.round(150 - (players - MIN_PLAYERS) * 11);
// Player-seconds one toy takes a normal team, including walking between bins
const WORK_PER_TOY = 58;
// Three elves wait on each other a lot (nobody can touch a toy twice); eight hardly ever do
const teamwork = (players) => .92 + .05 * (players - MIN_PLAYERS);
const kidsIn = (shift, players) => Math.max(4, Math.round((orderWindow(players) * players / WORK_PER_TOY) * SHIFTS[shift].load * teamwork(players)));
const counterSpots = (players) => Math.min(9, players + 2);

module.exports = { SHIFTS, MIN_PLAYERS, MAX_PLAYERS, POINTS, orderWindow, kidsIn, counterSpots };
