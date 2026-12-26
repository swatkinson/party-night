// Plays the real rules with pretend teams, to tune lib/config.js. Run: node games/sweatshop/design/simulate.js
const { createEngine } = require('../lib/engine');
const { THEMES } = require('../lib/content');
const cfg = require('../lib/config');

// Seconds a player spends on each job, and lost between jobs.
// `solo` is one person working three phones who already knows the answers. Spencer did that on
// 2026-12-24 and cleared the first version's second shift with ease, so it's the yardstick: if solo
// gets by without coal, the game is too easy for a real team.
const TEAMS = {
  slow: { draw: [13, 20], paint: [12, 22], wrap: [8, 14], gap: [3, 6] },
  normal: { draw: [9, 16], paint: [8, 16], wrap: [5, 10], gap: [2, 4] },
  fast: { draw: [6, 11], paint: [5, 11], wrap: [3, 7], gap: [1, 2.5] },
  solo: { draw: [5, 8], paint: [4, 7], wrap: [3, 6], gap: [1, 2], alone: true },
};
const between = ([a, b]) => a + Math.random() * (b - a);

async function play(players, team) {
  let now = 0;
  const e = createEngine({ judge: async () => ({ score: 1 + Math.random() }), now });
  const ids = Array.from({ length: players }, (_, i) => e.join(null, 'P' + i).id);
  e.tick(0); e.start();
  const free = Object.fromEntries(ids.map((id) => [id, 0]));
  const out = [];
  let hands = 0; // when the solo player's two hands are free again
  for (let s = 0; s < 3; s++) {
    let busy = 0, begun = 0, pile = 0, looks = 0;
    e.advance();
    begun = now;
    while (e.g.phase === 'shift') {
      now += 250; e.tick(now);
      if (now < e.g.phaseEnds) { pile += e.bins(ids[0]).reduce((t, b) => t + b.count, 0); looks++; }
      for (const id of ids) {
        const p = e.player(id);
        if (p.job) busy += .25;
        if (now < free[id] || (team.alone && !p.job && now < hands)) continue;
        if (p.job) { e.ship(id, p.job.order, p.job.station === 'wrap' ? 'x' : []); free[id] = now + between(team.gap) * 1000; continue; }
        const best = e.bins(id).filter((b) => b.open).sort((a, b) => b.count - a.count)[0];
        if (best && e.claim(id, best.station).ok) {
          free[id] = now + between(team[best.station]) * 1000;
          hands = free[id] + between(team.gap) * 1000;
        }
      }
    }
    const length = (now - begun) / 1000;
    while (e.g.phase === 'closing') { await null; now += 500; e.tick(now); }
    const r = e.g.results[s];
    out.push({ kids: r.kids, coal: r.coal, length, busy: busy / length / players, pile: pile / looks });
    while (e.g.phase === 'gallery') e.advance();
  }
  return out;
}

(async () => {
  console.log('players team     ' + THEMES.classic.SHIFTS.map((s) => s.padEnd(34)).join(''));
  for (const n of [3, 4, 5, 6, 8]) for (const [name, team] of Object.entries(TEAMS)) {
    if (team.alone && n > 3) continue;
    const runs = [];
    for (let i = 0; i < 60; i++) runs.push(await play(n, team));
    const avg = (s, k) => runs.reduce((t, r) => t + r[s][k], 0) / runs.length;
    console.log(String(n).padEnd(8) + name.padEnd(9) + [0, 1, 2].map((s) => `${avg(s, 'kids').toFixed(0)} kids, ${(100 * avg(s, 'coal') / avg(s, 'kids')).toFixed(0)}% coal, ${avg(s, 'length').toFixed(0)}s, ${avg(s, 'pile').toFixed(0)} piled up`.padEnd(34)).join(''));
  }
})();
