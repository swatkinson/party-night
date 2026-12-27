// Every museum, including the next one someone adds.
const test = require('node:test');
const assert = require('node:assert');
const MAPS = require('../public/shared/maps.js');
const G = require('../public/shared/geo.js');

for (const map of Object.values(MAPS)) {
  const M = G.compile(map), N = M.nav, cells = [...N.ok.keys()].filter((c) => N.ok[c]);
  const spots = Object.values(M.spots).flat(), all = [...spots, ...M.plinths];

  test(`${map.name}: fits the TV, and has enough places for everything`, () => {
    assert.ok(M.w <= 41 && M.h <= 22 && map.rows.every((r) => r.length === M.w));
    const { fuse, art, exit, vent, start } = M.spots;
    assert.ok(fuse.length >= 8 && art.length >= 12 && exit.length >= 8 && vent.length >= 8 && start.length >= 6);
    assert.ok(M.plinths.some((p) => p.statue) && M.plinths.some((p) => !p.statue));
    assert.ok([...fuse, ...art, ...exit].every((s) => s.hung), 'each on a wall');
    for (const s of spots) { const p = G.slide(M, s.x, s.y, 0.32); assert.ok(Math.hypot(p.x - s.x, p.y - s.y) < 0.25, `room to stand at ${s.x}, ${s.y}`); }
  });

  test(`${map.name}: every place can be reached, whichever door is locked`, () => {
    for (const locked of [[], ...M.doors.map((d) => [d.id])]) {
      const f = G.field(M, M.spots.start[0].cell, { locked });
      for (const s of all) assert.ok(f[s.cell] < G.FAR, `${s.x}, ${s.y} with door ${locked} locked`);
      assert.ok(cells.every((c) => f[c] < G.FAR || (locked.length && N.door[c] === locked[0])), 'no corner cut off');
    }
  });

  test(`${map.name}: two ways out of every room`, () => {
    const room = new Map(), ways = [];
    for (const c0 of cells) {
      if (room.has(c0) || N.door[c0] >= 0) continue;
      const id = ways.length, out = new Set(), todo = [c0]; room.set(c0, id);
      while (todo.length) { const c = todo.pop(); for (let k = 0; k < N.next[c].length; k += 2) { const n = N.next[c][k]; if (N.door[n] >= 0) out.add(N.door[n]); else if (!room.has(n)) { room.set(n, id); todo.push(n); } } }
      ways.push(out.size);
    }
    assert.ok(ways.length > 1 && ways.every((n) => n >= 2), ways.join(' '));
  });
}
