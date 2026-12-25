// Bot matches for balancing: node games/dust-up/design/simulate.js [matches per level] [players]
// Prints fight length and trap knock-outs by round as levels fill up, then gadget win rates by role.
const { createSim } = require('../public/sim/sim.js');
const { GADGETS, deal } = require('../public/sim/gadgets.js');
const LEVELS = require('../public/sim/levels.js');
const { dims, ALL, NOZZLES, pile, blocked, nearest, swallowed } = require('../public/sim/pieces.js');
const N = Number(process.argv[2]) || 30, PLAYERS = Number(process.argv[3]) || 4;
const how = {}, usage = {};
let draws = 0, total = 0;
const any = (kind, { cols, rows }) => ({ kind, x: Math.floor(Math.random() * cols), y: 1 + Math.floor(Math.random() * (rows - 2)), rot: Math.floor(Math.random() * ALL[kind].turns) });
for (const level of Object.keys(LEVELS)) {
  const rounds = Array.from({ length: 10 }, () => ({ time: 0, pieces: 0, nozzles: 0, traps: 0 }));
  for (let m = 0; m < N; m++) {
    let pieces = [], gadgets = [], id = 0;
    for (const r of rounds) {
      const junk = pile(pieces.length, PLAYERS + 2);
      for (let p = 0; p < PLAYERS; p++) {
        const kind = junk[p];
        if (NOZZLES[kind]) {
          r.nozzles++;
          const spot = Array.from({ length: 12 }, () => any(kind, dims(level))).filter((s) => !blocked(level, pieces, s)).sort((a, b) => swallowed(pieces, b).length - swallowed(pieces, a).length)[0];
          if (spot) { const gone = swallowed(pieces, spot); pieces = pieces.filter((q) => !gone.includes(q)); }
        } else { const spot = nearest(level, pieces, any(kind, dims(level))); if (spot) pieces.push({ ...spot, id: ++id, by: 'p' + p }); }
      }
      gadgets = deal(gadgets);
      const s = createSim({ level, pieces, gadgets, fighters: Array.from({ length: PLAYERS }, (_, k) => ({ id: 'p' + k, bot: true })) });
      while (!s.result) { s.step(1 / 60); for (const e of s.events.splice(0)) if (e.name === 'ko') how[e.how] = (how[e.how] || 0) + 1; }
      total++; if (!s.result.winner) draws++;
      r.time += s.clock; r.pieces += pieces.length; r.traps += Object.values(s.credit.traps).reduce((a, b) => a + b, 0);
      for (const g of gadgets) { usage[g] ||= { n: 0, t: 0 }; usage[g].n++; usage[g].t += s.clock; }
    }
  }
  console.log(`\n${level}\nround  pieces  nozzles  fight   trap KOs`);
  rounds.forEach((r, i) => console.log(String(i + 1).padEnd(7) + (r.pieces / N).toFixed(1).padEnd(8) + (r.nozzles / N).toFixed(1).padEnd(9) + ((r.time / N).toFixed(1) + 's').padEnd(8) + (r.traps / N).toFixed(1)));
}
console.log('\nAverage fight with each gadget dealt');
for (const [id, u] of Object.entries(usage).sort((a, b) => GADGETS[a[0]].role.localeCompare(GADGETS[b[0]].role))) console.log(GADGETS[id].role.padEnd(8), id.padEnd(10), (u.t / u.n).toFixed(1) + 's');
console.log('\nOut by', how, `\nDraws ${draws} of ${total}`);
