// Bot matches for balancing: node games/dust-up/design/simulate.js [matches per arena]
const { createSim } = require('../public/sim/sim.js');
const GADGETS = require('../public/sim/gadgets.js');
const { ARENAS, RULES } = require('../public/sim/arenas.js');
const N = Number(process.argv[2]) || 60;
const ids = Object.keys(GADGETS), rules = Object.keys(RULES);
const stats = Object.fromEntries(ids.map((id) => [id, { n: 0, won: 0 }])), how = {};
let draws = 0, total = 0;
for (const arena of Object.keys(ARENAS)) {
  let time = 0;
  for (let i = 0; i < N; i++) {
    const fighters = Array.from({ length: 4 }, (_, k) => ({ id: 'p' + k, bot: true, gadgets: [...ids].sort(() => Math.random() - 0.5).slice(0, 2).map((id) => ({ id, level: 1 })) }));
    const s = createSim({ arena, rule: rules[i % rules.length], fighters });
    while (!s.result) { s.step(1 / 60); for (const e of s.events.splice(0)) if (e.name === 'ko') how[e.how] = (how[e.how] || 0) + 1; }
    total++; time += s.clock;
    if (!s.result.winner) draws++;
    for (const f of fighters) for (const g of f.gadgets) { stats[g.id].n++; if (f.id === s.result.winner) stats[g.id].won++; }
  }
  console.log(arena.padEnd(12), (time / N).toFixed(1) + 's a round');
}
console.log('\nWin rate with each gadget (25% is even)');
for (const [id, s] of Object.entries(stats).sort((a, b) => b[1].won / b[1].n - a[1].won / a[1].n)) console.log(id.padEnd(12), Math.round((s.won / s.n) * 100) + '%');
console.log('\nOut by', how, `\nDraws ${draws} of ${total}`);
