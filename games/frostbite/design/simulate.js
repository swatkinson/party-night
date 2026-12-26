// Plays pretend teams through Sandcastle Siege at full speed and prints how they do.
// `node games/frostbite/design/simulate.js [runs]`. Change lib/config.js, rerun, compare.
const { createEngine } = require('../lib/engine');
const cfg = require('../lib/config');

// A bot team. skill: how well they aim and how sensibly they spend.
function play(n, { skill = 0.6, difficulty = 'normal', builds = true, throws = true, avalanche = true, seed = 1 } = {}) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const E = createEngine({ rand });
  const ids = [];
  for (let i = 0; i < n; i++) ids.push(E.join(null, 'Bot' + i).id);
  E.setDifficulty(difficulty);
  E.start();
  const types = Object.keys(cfg.TOWERS);
  // Good teams favour the pads in the middle of the map, which cover two stretches of trail
  const padOrder = [4, 8, 12, 3, 7, 11, 5, 9, 13, 0, 1, 14, 15, 2, 6, 10];
  let t = 0;
  // People are slower than bots: a throw every second or two, a purchase every several seconds
  const nextThrow = ids.map(() => 0), nextBuy = ids.map(() => 0);
  let breakStart = 0;
  while (E.g.phase !== 'over' && t < 1500) {
    const was = E.g.phase;
    E.step(cfg.TICK);
    t += cfg.TICK;
    if (E.g.phase === 'break' && was !== 'break') breakStart = t;
    // Teams spend most of a break shopping before everyone taps Ready
    if (E.g.phase === 'break' && t - breakStart > 10) for (const id of ids) E.setReady(id, true);
    ids.forEach((id, k) => {
      const p = E.player(id);
      if (throws && E.g.phase === 'wave' && t >= nextThrow[k]) {
        nextThrow[k] = t + 1 + (1 - skill) * 1.5 + rand();
        const lead = E.g.enemies.reduce((a, b) => (!a || b.d > a.d ? b : a), null);
        if (lead) {
          const miss = (1 - skill) * 120;
          E.throwAt(id, lead.x + (rand() - 0.5) * miss, lead.y + (rand() - 0.5) * miss);
        }
      }
      if (!builds || t < nextBuy[k]) return;
      nextBuy[k] = t + 2 + (1 - skill) * 8 + rand() * 3;
      if (E.g.igloo.hp < 15 && rand() < skill) E.repair(id);
      if (E.g.phase === 'wave' && p.fish > 250 && rand() < skill) E.cocoa(id);
      const empty = padOrder.filter((i) => !E.g.towers[i]);
      const wantUpgrade = !empty.length || rand() < 0.35 + skill * 0.2;
      if (wantUpgrade) {
        const built = E.g.towers.map((tw, i) => (tw && tw.level < 2 ? i : -1)).filter((i) => i >= 0);
        if (built.length) E.upgrade(id, built[Math.floor(rand() * built.length)]);
      } else if (empty.length) {
        const pad = rand() < skill ? empty[0] : empty[Math.floor(rand() * empty.length)];
        const type = rand() < skill
          ? types[[0, 1, 2, 3, 0, 2, 3][E.g.towers.filter(Boolean).length % 7]]
          : types[Math.floor(rand() * types.length)];
        E.build(id, pad, type);
      }
      if (p.arm < 2 && p.fish > 300) E.upgradeArm(id);
    });
    if (avalanche && E.avalReady()) for (const id of ids) E.hold(id, true);
    else for (const id of ids) E.hold(id, false);
  }
  return { won: E.g.result?.won, wave: E.g.result?.wave, hp: E.g.result?.hp, minutes: t / 60 };
}

const runs = Number(process.argv[2]) || 12;
function report(label, opts) {
  console.log(`\n${label}`);
  for (const n of [1, 2, 3, 4, 6, 8, 10]) {
    const rs = Array.from({ length: runs }, (_, i) => play(n, { ...opts, seed: 7 + i * 31 }));
    const wins = rs.filter((r) => r.won).length;
    const avg = (k) => (rs.reduce((a, r) => a + r[k], 0) / rs.length).toFixed(1);
    console.log(`  ${String(n).padStart(2)} players: win ${String(Math.round((100 * wins) / runs)).padStart(3)}%  wave ${avg('wave')}  hp left ${avg('hp')}  ${avg('minutes')} min`);
  }
}
report('Sensible team (skill 0.7)', { skill: 0.7 });
report('Clumsy team (skill 0.35)', { skill: 0.35 });
report('Only throwing, never building', { builds: false });
report('Sensible team on Blizzard', { skill: 0.7, difficulty: 'blizzard' });
report('Clumsy team on Cozy', { skill: 0.35, difficulty: 'cozy' });
