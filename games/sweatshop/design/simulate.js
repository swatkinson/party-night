// Plays the real rules with pretend teams, to tune lib/config.js. Run: node games/sweatshop/design/simulate.js
const { createEngine } = require('../lib/engine');
const cfg = require('../lib/config');

// skill: share of each station's time the team uses, and seconds lost between jobs
const TEAMS = { slow: { use: [.9, 1], gap: [4, 9] }, normal: { use: [.65, 1], gap: [2, 6] }, fast: { use: [.4, .8], gap: [1, 3] } };
const between = ([a, b]) => a + Math.random() * (b - a);

async function play(players, team) {
  let now = 0;
  const e = createEngine({ judge: async () => ({ score: 1 + Math.random() }), now });
  const ids = Array.from({ length: players }, (_, i) => e.join(null, 'P' + i).id);
  e.tick(0); e.start();
  const free = Object.fromEntries(ids.map((id) => [id, 0]));
  const out = [];
  for (let s = 0; s < 3; s++) {
    let busy = 0, begun = 0;
    e.advance();
    begun = now;
    while (e.g.phase === 'shift') {
      now += 250; e.tick(now);
      for (const id of ids) {
        const p = e.player(id);
        if (p.job) busy += .25;
        if (now < free[id]) continue;
        if (p.job) { e.ship(id, p.job.order, p.job.station === 'wrap' ? 'x' : []); free[id] = now + between(team.gap) * 1000; continue; }
        const best = e.bins(id).filter((b) => b.open).sort((a, b) => b.count - a.count)[0];
        if (best && e.claim(id, best.station).ok) free[id] = now + between(team.use) * cfg.SHIFTS[s][best.station] * 1000;
      }
    }
    const length = (now - begun) / 1000;
    while (e.g.phase === 'closing') { await null; now += 500; e.tick(now); }
    const r = e.g.results[s];
    out.push({ kids: r.kids, coal: r.coal, length, busy: busy / length / players });
    while (e.g.phase === 'gallery') e.advance();
  }
  return out;
}

(async () => {
  console.log('players team     ' + cfg.SHIFTS.map((s) => s.name.padEnd(34)).join(''));
  for (const n of [3, 4, 5, 6, 8]) for (const [name, team] of Object.entries(TEAMS)) {
    const runs = [];
    for (let i = 0; i < 60; i++) runs.push(await play(n, team));
    const avg = (s, k) => runs.reduce((t, r) => t + r[s][k], 0) / runs.length;
    console.log(String(n).padEnd(8) + name.padEnd(9) + [0, 1, 2].map((s) => `${avg(s, 'kids').toFixed(0)} kids, ${(100 * avg(s, 'coal') / avg(s, 'kids')).toFixed(0)}% coal, ${avg(s, 'length').toFixed(0)}s, ${(100 * avg(s, 'busy')).toFixed(0)}% busy`.padEnd(34)).join(''));
  }
})();
