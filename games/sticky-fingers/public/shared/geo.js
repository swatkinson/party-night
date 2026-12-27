// Sticky Fingers: geometry shared by the server, the bots and both pages. No game rules in here.
//
//   compile(map)     turns a map from maps.js into walls, doors, plinths, spots and a grid to find paths on
//   ray / blocked    how far you can see, or whether something is in the way
//   cone             the outline of a flashlight's light, for drawing
//   slide            pushes a round body out of whatever it's standing in
//   field / follow   distances to a place from everywhere, and the way there
//
// Units are tiles: x to the right, y down, tile (3, 2) covers 3..4 by 2..3.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SF_GEO = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const SPOT = { f: 'fuse', a: 'art', x: 'exit', v: 'vent', g: 'start' };
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const round = (cx, cy, r, n = 10) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i + 0.5) * 2 * Math.PI / n), cy + r * Math.sin((i + 0.5) * 2 * Math.PI / n)]);
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // into -π..π
  const compiled = new WeakMap();

  function compile(map) {
    if (compiled.has(map)) return compiled.get(map);
    const rows = map.rows, h = rows.length, w = rows[0].length;
    const at = (x, y) => rows[y]?.[x] ?? '#';
    const M = { id: map.id, name: map.name, w, h, polys: [], doors: [], plinths: [], spots: { fuse: [], art: [], exit: [], vent: [], start: [] } };
    // kind: wall, glass, column, block (an installation), low (blocks people, not light)
    const add = (kind, pts, more) => {
      let area = 0;
      pts.forEach(([x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; area += x * b - a * y; });
      if (area < 0) pts = [...pts].reverse(); // always the same way round, so "outside" is known
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      M.polys.push({ kind, pts, opaque: kind !== 'glass' && kind !== 'low', x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), ...more });
    };
    // Runs of wall and glass become as few rectangles as possible
    for (const [c, kind] of [['#', 'wall'], ['=', 'glass']]) {
      const done = new Set();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (at(x, y) !== c || done.has(y * w + x)) continue;
        const free = (i, j) => i < w && j < h && at(i, j) === c && !done.has(j * w + i);
        let a = 1, b = 1;
        while (free(x + a, y)) a++;
        if (a === 1) while (free(x, y + b)) b++;
        for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) done.add((y + j) * w + x + i);
        const thin = 0.36; // glass is a pane, not a block
        if (kind === 'wall') add(kind, box(x, y, a, b));
        else add(kind, a > 1 ? box(x, y + thin, a, 1 - 2 * thin) : at(x - 1, y) === '#' || at(x + 1, y) === '#' || at(x - 1, y) === '+' || at(x + 1, y) === '+' ? box(x, y + thin, 1, 1 - 2 * thin) : box(x + thin, y, 1 - 2 * thin, b));
      }
    }
    for (const s of map.shapes || []) add(s.kind, s.pts, { hue: s.hue });
    // Doors: touching + tiles are one door
    const taken = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (c === 'o') add('column', round(x + 0.5, y + 0.5, 0.42));
      if (c === 'b') add('low', box(x + 0.12, y + 0.12, 0.76, 0.76), { bench: true });
      if (c === 'P' || c === 'S') { M.plinths.push({ x: x + 0.5, y: y + 0.5, statue: c === 'S' }); add('low', box(x + 0.12, y + 0.12, 0.76, 0.76), { plinth: M.plinths.length - 1 }); }
      if (SPOT[c]) M.spots[SPOT[c]].push(spot(x, y, c));
      if (c === '+' && !taken.has(y * w + x)) {
        let a = 1, b = 1;
        while (at(x + a, y) === '+') a++;
        if (a === 1) while (at(x, y + b) === '+') b++;
        for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) taken.add((y + j) * w + x + i);
        const wallish = (i, j) => '#='.includes(at(i, j));
        const upright = b > 1 || (a === 1 && wallish(x, y - 1) && wallish(x, y + 1));
        const d = { id: M.doors.length, x: x + a / 2, y: y + b / 2, w: a, h: b, upright, tiles: [] };
        d.seg = upright ? [d.x, y, d.x, y + b] : [x, d.y, x + a, d.y];
        const pts = upright ? box(d.x - 0.2, y, 0.4, b) : box(x, d.y - 0.2, a, 0.4);
        d.poly = { kind: 'door', pts, x0: pts[0][0], y0: pts[0][1], x1: pts[2][0], y1: pts[2][1] };
        for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) d.tiles.push([x + i, y + j]);
        M.doors.push(d);
      }
    }
    // Things hang on the wall next to their tile. Exits use the outside wall
    function spot(x, y, c) {
      const out = (d) => { const i = x + d[0], j = y + d[1]; return i === 0 || j === 0 || i === w - 1 || j === h - 1; };
      const wall = DIRS.filter((d) => at(x + d[0], y + d[1]) === '#');
      const f = 'ax'.includes(c) || c === 'f' ? (c === 'x' ? wall.find(out) : wall[0]) || null : null;
      return { x: x + 0.5, y: y + 0.5, fx: f ? f[0] : 0, fy: f ? f[1] : 0, hung: !!f };
    }
    for (const s of map.extra || []) M.spots[SPOT[s.spot]].push({ x: s.x, y: s.y, fx: s.fx, fy: s.fy, hung: true });

    // Edges, as flat arrays: opaque ones stop light, solid ones stop people
    const edges = (list) => Float64Array.from(list.flatMap((p) => p.pts.flatMap(([x, y], i) => { const q = p.pts[(i + 1) % p.pts.length]; return [x, y, q[0], q[1]]; })));
    M.opaque = edges(M.polys.filter((p) => p.opaque));
    M.solid = edges(M.polys);
    M.hard = edges(M.polys.filter((p) => p.kind !== 'low')); // what a tackle can't go through
    // Which polygons are near each tile
    M.near = Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w); return M.polys.filter((p) => p.x1 > x - 0.6 && p.x0 < x + 1.6 && p.y1 > y - 0.6 && p.y0 < y + 1.6); });

    // A point every half tile that a body fits on
    const W = w * 2 + 1, H = h * 2 + 1, ok = new Uint8Array(W * H), door = new Int16Array(W * H).fill(-1);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i / 2, y = j / 2;
      if (x < 1 || y < 1 || x > w - 1 || y > h - 1) continue;
      const p = slide(M, x, y, 0.33);
      if (Math.hypot(p.x - x, p.y - y) < 0.02) ok[j * W + i] = 1;
    }
    for (const d of M.doors) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (i / 2 > d.x - d.w / 2 - 0.01 && i / 2 < d.x + d.w / 2 + 0.01 && j / 2 > d.y - d.h / 2 - 0.01 && j / 2 < d.y + d.h / 2 + 0.01) door[j * W + i] = d.id;
    // Neighbours a body can really walk to in a straight line
    const next = Array.from({ length: W * H }, (_, c) => {
      if (!ok[c]) return [];
      const i = c % W, j = Math.floor(c / W), list = [];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((!a && !b) || i + a < 0 || i + a >= W || j + b < 0 || j + b >= H) continue;
        const k = (j + b) * W + i + a;
        if (!ok[k] || (a && b && !(ok[j * W + i + a] && ok[(j + b) * W + i]))) continue;
        list.push(k, a && b ? 7 : 5);
      }
      return list;
    });
    M.nav = { W, H, ok, door, next, cache: new Map() };
    for (const list of Object.values(M.spots)) for (const s of list) s.cell = cellAt(M, s.x, s.y);
    for (const p of M.plinths) p.cell = cellAt(M, p.x, p.y);
    compiled.set(map, M);
    return M;
  }

  // ---------- light and sight ----------
  // Distance from (x, y) along a unit vector to the nearest edge, or max
  function hits(segs, x, y, dx, dy, max) {
    let best = max;
    for (let i = 0; i < segs.length; i += 4) {
      const ax = segs[i] - x, ay = segs[i + 1] - y, ex = segs[i + 2] - segs[i], ey = segs[i + 3] - segs[i + 1];
      const den = dx * ey - dy * ex;
      if (den < 1e-9 && den > -1e-9) continue;
      const t = (ax * ey - ay * ex) / den;
      if (t < 1e-6 || t >= best) continue;
      const u = (ax * dy - ay * dx) / den;
      if (u >= -1e-6 && u <= 1.000001) best = t;
    }
    return best;
  }
  function hitsCircle(c, x, y, dx, dy, max) {
    const ox = x - c.x, oy = y - c.y, b = ox * dx + oy * dy, q = ox * ox + oy * oy - c.r * c.r;
    if (q <= 0) return 0; // inside it
    const disc = b * b - q;
    if (disc < 0 || b > 0) return max;
    return Math.min(max, -b - Math.sqrt(disc));
  }
  // world: { shut: [door ids that are closed], smokes: [{ x, y, r }] }
  function ray(M, x, y, dx, dy, max, world = {}, segs = M.opaque) {
    let d = hits(segs, x, y, dx, dy, max);
    for (const id of world.shut || []) d = hits(M.doors[id].seg, x, y, dx, dy, d);
    for (const s of world.smokes || []) d = hitsCircle(s, x, y, dx, dy, d);
    return d;
  }
  function blocked(M, x, y, tx, ty, world, segs) {
    const dx = tx - x, dy = ty - y, m = Math.hypot(dx, dy);
    if (m < 1e-6) return false;
    return ray(M, x, y, dx / m, dy / m, m, world, segs) < m - 1e-4;
  }
  // Can a beam at (l.x, l.y) pointing l.dir touch this point?
  function lights(M, l, px, py, world) {
    const dx = px - l.x, dy = py - l.y, d = Math.hypot(dx, dy);
    if (d > l.range || l.range <= 0) return false;
    if (d > 0.35 && Math.abs(angle(Math.atan2(dy, dx) - l.dir)) > l.half) return false;
    return !blocked(M, l.x, l.y, px, py, world);
  }
  // The outline of the lit area, going round: [[x, y], …] starting at the flashlight
  function cone(M, l, world, bleed = 0.3) {
    const near = [], R = l.range + 0.5, from = l.dir - l.half, to = l.dir + l.half;
    for (let i = 0; i < M.opaque.length; i += 4) {
      const [a, b, c, d] = [M.opaque[i], M.opaque[i + 1], M.opaque[i + 2], M.opaque[i + 3]];
      if (Math.max(a, c) < l.x - R || Math.min(a, c) > l.x + R || Math.max(b, d) < l.y - R || Math.min(b, d) > l.y + R) continue;
      near.push(a, b, c, d);
    }
    for (const id of world.shut || []) near.push(...M.doors[id].seg);
    const as = [];
    for (let a = from; a < to; a += 0.05) as.push(a);
    as.push(to);
    for (let i = 0; i < near.length; i += 2) {
      const a = l.dir + angle(Math.atan2(near[i + 1] - l.y, near[i] - l.x) - l.dir);
      if (a > from && a < to) as.push(a - 0.0004, a, a + 0.0004);
    }
    as.sort((p, q) => p - q);
    const out = [[l.x, l.y]];
    for (const a of as) {
      const dx = Math.cos(a), dy = Math.sin(a);
      let d = hits(near, l.x, l.y, dx, dy, l.range);
      if (d < l.range) d = Math.min(l.range, d + bleed); // light the face of the wall it lands on
      for (const s of world.smokes || []) d = Math.min(d, hitsCircle(s, l.x, l.y, dx, dy, l.range) + 0.3);
      out.push([l.x + dx * d, l.y + dy * d]);
    }
    return out;
  }

  // ---------- bodies ----------
  function pushOut(p, x, y, r) {
    let inside = true, best = Infinity, nx = 0, ny = 0, deep = -Infinity, ix = 0, iy = 0;
    const n = p.pts.length;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = p.pts[i], [bx, by] = p.pts[(i + 1) % n], ex = bx - ax, ey = by - ay, len = Math.hypot(ex, ey);
      const side = ((x - ax) * ey - (y - ay) * ex) / len; // > 0: outside this edge
      if (side > 0) inside = false;
      if (side > deep) { deep = side; ix = ey / len; iy = -ex / len; }
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (len * len))), qx = x - ax - ex * t, qy = y - ay - ey * t, d = Math.hypot(qx, qy);
      if (d < best) { best = d; nx = qx; ny = qy; }
    }
    if (inside) return [x + ix * (r - deep), y + iy * (r - deep)];
    if (best >= r) return null;
    if (best < 1e-9) return [x + ix * r, y + iy * r];
    return [x + (nx / best) * (r - best), y + (ny / best) * (r - best)];
  }
  // locked: ids of doors that are solid
  function slide(M, x, y, r, locked) {
    for (let k = 0; k < 4; k++) {
      let moved = false;
      const tx = Math.max(0, Math.min(M.w - 1, Math.floor(x))), ty = Math.max(0, Math.min(M.h - 1, Math.floor(y)));
      const list = M.near ? M.near[ty * M.w + tx] : M.polys;
      for (const p of list) {
        if (x < p.x0 - r || x > p.x1 + r || y < p.y0 - r || y > p.y1 + r) continue;
        const q = pushOut(p, x, y, r);
        if (q) { [x, y] = q; moved = true; }
      }
      for (const id of locked || []) { const q = pushOut(M.doors[id].poly, x, y, r); if (q) { [x, y] = q; moved = true; } }
      if (!moved) break;
    }
    return { x, y };
  }
  // One step of walking: the server and the burglar's own phone both use it
  function walk(M, x, y, vx, vy, dt, r, locked) { return slide(M, x + vx * dt, y + vy * dt, r, locked); }

  // ---------- finding the way ----------
  function cellAt(M, x, y) {
    const { W, H, ok } = M.nav, ci = Math.round(x * 2), cj = Math.round(y * 2);
    let best = -1, bd = Infinity;
    for (let r = 0; r < 8 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= W || j >= H || !ok[j * W + i]) continue;
      const d = Math.hypot(i / 2 - x, j / 2 - y);
      if (d < bd) { bd = d; best = j * W + i; }
    }
    return best;
  }
  const cellXY = (M, c) => [(c % M.nav.W) / 2, Math.floor(c / M.nav.W) / 2];
  const FAR = 65535;
  // Distance from every cell to `cell` (10 = one tile). cost(c) adds to a step into c. locked doors are walls.
  function field(M, cell, { cost, locked } = {}) {
    const N = M.nav, plain = !cost && !(locked && locked.length);
    if (plain && N.cache.has(cell)) return N.cache.get(cell);
    const dist = new Uint16Array(N.W * N.H).fill(FAR);
    const SIZE = 512, buckets = Array.from({ length: SIZE }, () => []); // steps cost less than SIZE
    dist[cell] = 0; buckets[0].push(cell);
    let left = 1;
    for (let d = 0; left > 0 && d < FAR - SIZE; d++) {
      const b = buckets[d % SIZE];
      while (b.length) {
        const c = b.pop(); left--;
        if (dist[c] !== d) continue;
        const list = N.next[c];
        for (let i = 0; i < list.length; i += 2) {
          const k = list[i];
          if (locked && N.door[k] >= 0 && locked.includes(N.door[k])) continue;
          const e = d + list[i + 1] + (cost ? Math.min(400, cost[k]) : 0);
          if (e < dist[k]) { dist[k] = e; buckets[e % SIZE].push(k); left++; }
        }
      }
    }
    if (plain) { if (N.cache.size > 1500) N.cache.clear(); N.cache.set(cell, dist); }
    return dist;
  }
  // The point to walk towards next, from (x, y), going downhill in a field
  function follow(M, dist, x, y, ahead = 6) {
    let c = cellAt(M, x, y);
    if (dist[c] === FAR) return null;
    let [tx, ty] = cellXY(M, c), any = false;
    for (let i = 0; i < ahead; i++) {
      let best = c;
      const list = M.nav.next[c];
      for (let k = 0; k < list.length; k += 2) if (dist[list[k]] < dist[best]) best = list[k];
      if (best === c) break;
      c = best;
      const [nx, ny] = cellXY(M, c);
      if (any && !roomy(M, x, y, nx, ny)) break;
      tx = nx; ty = ny; any = true;
    }
    return [tx, ty];
  }
  // Can a body walk straight there?
  function roomy(M, x, y, tx, ty) {
    const dx = tx - x, dy = ty - y, m = Math.hypot(dx, dy);
    if (m < 0.01) return true;
    const ox = (-dy / m) * 0.3, oy = (dx / m) * 0.3;
    return !blocked(M, x + ox, y + oy, tx + ox, ty + oy, {}, M.solid) && !blocked(M, x - ox, y - oy, tx - ox, ty - oy, {}, M.solid);
  }

  return { compile, ray, blocked, lights, cone, slide, walk, field, follow, roomy, cellAt, cellXY, angle, FAR };
});
