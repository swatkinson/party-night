// Shared by the heist tests: a small museum where every distance is easy to work out, and hands for the guards.
const { createHeist } = require('../sim/heist.js');
const T = require('../public/shared/tuning.js');

// Three rooms side by side. Doors at x = 10 and x = 20, on rows 5 and 6
const PLAIN = {
  id: 'plain', name: 'Plain', blurb: '',
  rows: [
    '###############################',
    '#f.x.a.f..#.a.f.a.f.a#f.a.x.f.#',
    '#.........#..........#........#',
    '#.........#..........#........#',
    '#.........#..........#........#',
    '#.........+..........+........#',
    '#.........+..........+........#',
    '#..S...P..#...P..S...#........#',
    '#.........#..........#........#',
    '#v...g...v#v.g.g.g..v#v..g.g.v#',
    '#a.x.f.a.x#.a.x.f.a..#x.a.f.x.#',
    '###############################',
  ],
};
function plain({ tools = ['beam', 'taser', 'dog'], tool = 'smoke', seed = 1, map = PLAIN, ...more } = {}) {
  const h = createHeist({ map, seed, burglar: { id: 'b', tool }, guards: tools.map((t, i) => ({ id: 'g' + i, tool: t })), ...more });
  h.guards.forEach((g, i) => { g.x = 24 + i * 1.5; g.y = 8.4; g.dir = g.face = Math.PI / 2; g.input.light = false; }); // out of the way, looking at a wall
  h.burglar.x = 3; h.burglar.y = 5; h.burglar.safeUntil = 0;
  return h;
}
const put = (who, x, y, dir) => { who.x = x; who.y = y; if (dir !== undefined) who.dir = who.face = dir; return who; };
const run = (h, seconds, each) => { for (let i = 0; i < Math.round(seconds / T.dt) && !h.result; i++) { each?.(); h.step(); } return h; };
const events = (h, type) => h.log.filter((e) => e.type === type);
const tap = (h, id, key, data = {}) => { h.input(id, { ...data, [key]: true }); h.step(); h.input(id, data); };
// Finishes a job without the walking
function finish(h, kind, i) { const s = h[kind][i], b = h.burglar; b.x = s.x; b.y = s.y; h.input('b', { job: true }); run(h, T.hold[kind] + 0.1); h.input('b', {}); }

module.exports = { PLAIN, plain, put, run, events, tap, finish, T };
