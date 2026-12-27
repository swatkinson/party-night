// Sticky Fingers: every number worth changing after a playtest, in one file. Distances are in tiles,
// times in seconds, angles in radians, speeds in tiles per second.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SF_TUNING = factory();
})(typeof self !== 'undefined' ? self : this, () => ({
  dt: 1 / 30, // one step of the simulation
  round: 240, // the clock
  countdown: 3, // nobody moves
  body: 0.32, // everyone's radius

  need: { fuse: 2, art: 3 },
  hold: { fuse: 3, art: 4, exit: 2, lock: 4 },
  reach: 1.0, // how close a job has to be
  jobStick: 0.45, // pushing the stick further than this lets go of a job
  spots: (guards) => ({ fuse: Math.max(4, guards + 1), art: Math.max(6, guards + 2), exit: guards + 1 }),
  points: { fuse: 1, art: 2, escape: 3, life: 1 },

  guard: { speed: 3.4, boost: 1.3, boostHold: 0.5, turn: 9, dead: 0.2 },
  light: { range: 4.9, crowd: [1, 1, 1, 1.2, 0.9, 0.7, 0.64], half: 0.37, drain: 6, charge: 2, full: 0.5 }, // full: below this charge the beam gets shorter; crowd: shorter beams for more guards (by number of guards)
  beam: { range: 9.2, half: 0.25 },
  heart: 5,
  tackle: { reach: 1.5, time: 0.2, hit: 0.48, down: 1, won: 0.7, shame: 2, assist: 0.6, assistRange: 2.3 },

  burglar: { run: 3.4, sneak: 2.1, dead: 0.14, runAt: 0.72, lives: 3, safe: 3, safeBoost: 1.4 },
  noise: { every: 0.38, late: 0.25, jitter: 0.3 },
  sack: { reach: 1.05, behind: -0.25, time: 10, cooldown: 15, immune: 5, free: 0.8, speed: 0.4 },

  smoke: { uses: 2, radius: 1.9, time: 5 },
  decoy: { uses: 3, time: 3.5 },
  statue: { reach: 1.15, wobble: 4 },

  taser: { range: 4, width: 0.3, stun: 3, cooldown: 20 },
  dog: { nose: 0.8, memory: 10 },
  sensor: { radius: 2.4, again: 1.5 },
  keys: { reach: 3, time: 15, cooldown: 30 },

  pass: 1.9, // a guard this close to an unseen burglar "walked right past" (the replay)
}));
