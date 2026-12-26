// Every number worth tuning, in one place. Times are seconds. "Relaxed" timers (the VIP's lobby
// setting) multiply the steps where people draw, write, build and vote.
// Tests shrink TIMES (or set SPEED) before starting a game; nothing else changes this at runtime.
module.exports = {
  MIN_PLAYERS: 3,
  MAX_PLAYERS: 8,
  MAX_AUDIENCE: 12,
  NAME_MAX: 14,
  LABEL_MAX: 40,
  DRAWINGS: 2, // per player per round
  LABELS: 3, // per player per round
  HAND: { drawings: 3, labels: 4 },
  TIMES: {
    intro: 12,
    draw: 100,
    write: 60,
    assemble: 45,
    vote: 20,
    result: 6.5,
    tie: 3, // extra time on a result for the casting vote (Grandma's or Santa's)
    roundEnd: 14,
    finale: 34,
  },
  RELAXED: 1.5,
  RELAXED_STEPS: ['draw', 'write', 'assemble', 'vote'],
  SPEED: Number(process.env.TREETOPPER_SPEED) || 1, // >1 runs every clock faster
  SCORE: {
    vote: 100, // to the entry's artist and to its writer, per vote
    win: 100, // to the entry's assembler, per matchup won
    crown: 300, // to the assembler, artist and writer of the round's final champion
  },
  REACT: { burst: 6, refillMs: 450 }, // reactions per player: a bucket of 6, one back every 0.45 s
  GRACE: 15, // a dropped phone (locked, reloading) still counts as here this long before a step stops waiting for it
  TICK_MS: 200,
};
