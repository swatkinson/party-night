// All the timing in one place, in seconds. Tuned with design/simulate.js; run it after changing anything.
// Jobs have no clock of their own: a kid's patience covers the whole trip through the factory, so
// time spent on a drawing is time the painter and wrapper don't get.
// The shifts' names are in lib/themes/.
const SHIFTS = [
  { smudge: .3, patience: 210, load: 1.1 },
  { smudge: .5, patience: 185, load: 1.25 },
  { smudge: .72, patience: 160, load: 1.4 },
];
const MIN_PLAYERS = 3, MAX_PLAYERS = 8;
const POINTS = { great: 10, okay: 5, bad: 1, coal: -7 };

// Bigger teams make toys faster, so their letters stop sooner: everyone stays busy without the
// gallery getting endless.
const orderWindow = (players) => Math.round(150 - (players - MIN_PLAYERS) * 12);
// Player-seconds one toy takes a normal team, including walking between bins
const WORK_PER_TOY = 24;
// Three workers wait on each other a lot (nobody can touch a toy twice); eight hardly ever do
const teamwork = (players) => .85 + .075 * (players - MIN_PLAYERS);
const MOST_KIDS = 45; // every toy gets its moment in the gallery, so more would drag
const kidsIn = (shift, players, pace = 1) => Math.min(MOST_KIDS, Math.max(4, Math.round((orderWindow(players) * players / WORK_PER_TOY) * SHIFTS[shift].load * teamwork(players) * pace)));
// Groups differ wildly, so each shift sets the pace of the next: a clean one brings a bigger rush,
// a disaster a smaller one. `coal` is the share of kids who got coal (a rock, in the classic theme).
const nextPace = (pace, coal) => pace * (coal === 0 ? 1.18 : coal <= .12 ? 1.05 : coal <= .3 ? 1 : coal <= .55 ? .82 : .68);
// Bigger teams clear the line faster, and a team on a roll has to stay quick once the crowd can't
// grow any more, so kids wait a little less for both
const patienceFor = (shift, players, pace = 1) => SHIFTS[shift].patience * (1 - .05 * (players - MIN_PLAYERS)) / Math.sqrt(Math.max(1, pace));
// This share of the kids is at the door when the shift opens, so there's a pile from the start
const RUSH = .45;
// How many kids fit in the factory. The rest wait outside, and their patience hasn't started.
const floorSpace = (players) => Math.min(26, 10 + players * 2);

module.exports = { SHIFTS, MIN_PLAYERS, MAX_PLAYERS, POINTS, orderWindow, kidsIn, nextPace, patienceFor, RUSH, floorSpace };
