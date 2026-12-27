// The board: a hub, six spokes, a ring and six branches with a planet at each tip (49 spaces).
// Used by the server (require) and by both pages (window.Board), so positions always agree.
((root, make) => {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Board = make();
})(this, () => {
  const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  const HUB = 0;
  const RING = 250;
  const at = (deg, r) => ({ x: Math.round(Math.cos(((deg - 90) * Math.PI) / 180) * r * 10) / 10, y: Math.round(Math.sin(((deg - 90) * Math.PI) / 180) * r * 10) / 10 });

  // type: hub | color | rainbow | event | planet. `slot` is the colour (0–5) of colour tiles and planets.
  const tiles = [{ id: HUB, type: 'hub', x: 0, y: 0, angle: 0, near: [] }];
  const arm = (i) => 1 + 8 * (((i % 6) + 6) % 6);
  for (let i = 0; i < 6; i++) {
    const deg = i * 60;
    const put = (type, a, r, n) => tiles.push({ id: tiles.length, type, ...(n === undefined ? {} : { slot: n % 6 }), arm: i, ...at(a, r), angle: a, near: [], ring: r === RING });
    put('color', deg, 128, i + 2);
    put('color', deg, 188, i + 5);
    put(i % 2 ? 'event' : 'rainbow', deg, RING);
    put('color', deg + 20, RING, i + 3);
    put('color', deg + 40, RING, i + 4);
    put('color', deg, 312, i + 1);
    put('color', deg, 368, i);
    put('planet', deg, 440, i);
  }
  const link = (a, b) => { tiles[a].near.push(b); tiles[b].near.push(a); };
  for (let i = 0; i < 6; i++) {
    const a = arm(i);
    link(HUB, a); link(a, a + 1); link(a + 1, a + 2); // spoke
    link(a + 2, a + 3); link(a + 3, a + 4); link(a + 4, arm(i + 1) + 2); // ring
    link(a + 2, a + 5); link(a + 5, a + 6); link(a + 6, a + 7); // branch
  }
  const planet = (slot) => arm(slot) + 7;

  // Steps from one tile to every other, ignoring anything in the way
  function distances(from) {
    const d = Array(tiles.length).fill(Infinity);
    d[from] = 0;
    const queue = [from];
    for (const t of queue) for (const n of tiles[t].near) if (d[n] === Infinity) { d[n] = d[t] + 1; queue.push(n); }
    return d;
  }
  const within = (from, steps) => distances(from).map((d, id) => ({ id, d })).filter((x) => x.d > 0 && x.d <= steps).map((x) => x.id);

  // Where a roll can take you: { tile: path }, the path including the start. A path never visits a tile
  // twice. Planets and the hub can end a move early; a black hole (stops(tile) → true) always does.
  function destinations(from, roll, stops = () => false) {
    const out = {};
    const add = (path) => { const end = path[path.length - 1]; if (!out[end] || out[end].length > path.length) out[end] = path; };
    const walk = (path) => {
      const here = path[path.length - 1];
      if (path.length > 1) {
        if (stops(here) || tiles[here].type === 'planet' || path.length - 1 === roll) return add(path);
        if (here === HUB) add(path);
      }
      for (const n of tiles[here].near) if (!path.includes(n)) walk([...path, n]);
    };
    walk([from]);
    return out;
  }

  // One step towards the hub, stopping on the tile beside it: being knocked back never puts you in the shop
  function towardsHub(from, steps) {
    const d = distances(HUB);
    const path = [from];
    for (let i = 0; i < steps; i++) {
      const next = tiles[path[path.length - 1]].near.find((n) => d[n] < d[path[path.length - 1]]);
      if (!next) break; // undefined, or the hub itself
      path.push(next);
    }
    return path;
  }
  return { tiles, COLORS, HUB, planet, distances, within, destinations, towardsHub };
});
