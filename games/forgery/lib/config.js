// Every number in Forgery: timings (ms), limits and points. Change them here, then update README.md.
module.exports = {
  MIN_PLAYERS: 3, MAX_PLAYERS: 8, MAX_AUDIENCE: 30, NAME_MAX: 14,
  SPLIT_AT: 6, // from this many players, each one is the artist once instead of once per round
  FRAMES: 4, // museum fakes fill the wall up to this many frames
  TEXT_MAX: 60, STROKES_MAX: 300, POINTS_MAX: 7000,
  SWAPS: 2, MORE_TIME: 1.5,
  QUESTION_MIN: 8, QUESTION_MAX: 100, QUESTIONS_PER_TV: 200, QUESTIONS_PER_PLAYER: 25, CUSTOM_WEIGHT: 3,
  SAME: .85, // how sure Jev must be that two answers mean the same thing
  LOBBY_AWAY: 120_000, // a phone gone this long is taken off the guest list in the lobby
  GONE: 20_000, // mid-game, nobody waits for a phone that has been gone this long
  T: {
    tutorial: 26_000, intro: 9000, commission: 10_000, swapTopUp: 7000,
    drawing: 90_000, customText: 45_000, extension: 15_000, grace: 800,
    curate: 3000, hangText: 3000, hangArt: 3400, hangEnd: 1200,
    vote: 30_000, voteExtra: 15_000, stolen: 6000,
    sweepPause: 1600, sweepHold: 3000, slashPause: 2400, slashPauseStep: 900, slashPauseMax: 6000, slashHold: 4800,
    stampPause: 3800, stampHold: 5200, ribbon: 4200, knew: 4200, points: 4200,
    masterWrite: 60_000, match: 90_000, guesses: 4500,
  },
  POINTS: { found: 100, fooled: 100, artist: 50, favourite: 100, knew: 150, master: 3, match: 100, mystery: 50 },
};
