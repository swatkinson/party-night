// Plays bot-only heists and prints how they went, to tune public/shared/tuning.js.
//   node games/sticky-fingers/design/simulate.js [rounds per row] [skill] [map]
// Bots aren't people: read the numbers as a hint, and trust playtests over them.
const os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { createHeist, random, GUARD_TOOLS, BURGLAR_TOOLS } = require('../sim/heist.js');
const { driver, guardTool, burglarTool, SKILLS } = require('../sim/bots.js');
const MAPS = require('../public/shared/maps.js');
// Try a number without editing it: SET="light.range=5,normal.nerve=5" node …/simulate.js
const T = require('../public/shared/tuning.js');
for (const kv of (process.env.SET || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='), path = k.split('.'), last = path.pop(); path.reduce((o, q) => o[q], path[0] in T ? T : SKILLS)[last] = Number(v); }
const views = require('../sim/views.js');

function play({ map, guards, skill, seed, tool, force }) {
  const rnd = random(seed * 7919 + 13), tools = force ? [force] : [];
  while (tools.length < guards) tools.push(guardTool(tools, rnd));
  const h = createHeist({ map: MAPS[map], seed, burglar: { id: 'b', tool: tool || burglarTool(rnd) }, guards: tools.map((x, i) => ({ id: 'g' + i, tool: x })) });
  const drive = driver(h, { board: views.board(h), skill, rnd });
  while (!h.result) { h.step(); drive(); }
  return { ...h.result, map, guards, tools, tool: h.burglar.tool, seen: h.burglar.stats.seen, caughtBy: h.guards.flatMap((g) => Array(g.stats.catches).fill(g.tool)), misses: h.guards.reduce((n, g) => n + g.stats.misses, 0), statues: h.guards.reduce((n, g) => n + g.stats.statues, 0), friendly: h.guards.reduce((n, g) => n + g.stats.friendly, 0), sacks: h.burglar.stats.sacks };
}
module.exports = { play };

if (!isMainThread && workerData?.sticky) parentPort.postMessage(workerData.sticky.map(play));
else if (require.main === module) {
  const n = Number(process.argv[2]) || 40, skill = process.argv[3] || 'normal', maps = process.argv[4] ? [process.argv[4]] : Object.keys(MAPS);
  const jobs = [];
  let seed = 1;
  for (const map of maps) for (const guards of [3, 4, 5]) for (const tool of BURGLAR_TOOLS) for (let i = 0; i < n; i++) jobs.push({ map, guards, skill, tool, seed: seed++ });
  const cores = Math.max(1, os.cpus().length - 1), parts = Array.from({ length: cores }, (_, k) => jobs.filter((_j, i) => i % cores === k));
  Promise.all(parts.map((sticky) => new Promise((res, rej) => { const w = new Worker(__filename, { workerData: { sticky } }); w.on('message', res); w.on('error', rej); }))).then((all) => {
    const R = all.flat(), pct = (x) => (100 * x).toFixed(0).padStart(4) + '%', avg = (l, f) => l.reduce((s, x) => s + f(x), 0) / (l.length || 1);
    const row = (name, l) => console.log(name.padEnd(26), String(l.length).padStart(5), 'escaped', pct(avg(l, (r) => r.escaped)), ' caught out', pct(avg(l, (r) => r.reason === 'caught')), ' time up', pct(avg(l, (r) => r.reason === 'time')), ' length', (avg(l, (r) => r.time) / 60).toFixed(2), 'min  points', avg(l, (r) => r.points).toFixed(1), ' caught', avg(l, (r) => 3 - r.lives).toFixed(2), ' seen', avg(l, (r) => r.seen).toFixed(1), ' sacks', avg(l, (r) => r.sacks).toFixed(1), ' misses', avg(l, (r) => r.misses).toFixed(1), ' statues', avg(l, (r) => r.statues).toFixed(1));
    row('all ' + skill, R);
    for (const m of maps) for (const g of [3, 4, 5]) row(`${m}, ${g} guards`, R.filter((r) => r.map === m && r.guards === g));
    for (const x of BURGLAR_TOOLS) row('burglar with ' + x, R.filter((r) => r.tool === x));
    for (const x of GUARD_TOOLS) { row('guards with ' + x, R.filter((r) => r.tools.includes(x))); }
    console.log('catches per round carrying each tool:', GUARD_TOOLS.map((x) => `${x} ${(R.reduce((s, r) => s + r.caughtBy.filter((y) => y === x).length, 0) / R.filter((r) => r.tools.includes(x)).length).toFixed(2)}`).join(', '));
  });
}
