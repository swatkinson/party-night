// The pieces players build a level with, and the vacuum nozzles that clear them away.
// The stage is a grid of 80px cells, 20 across and 10 down. A placed piece is
// { id, kind, x, y, rot, by }: x,y its top-left cell, rot in quarter turns, by the player who placed it.
//
// To add a piece, add an entry to PIECES (and a drawing for its plats' `k` in art.js plat()):
//   name, blurb   shown on its card            w, h   size in cells before turning
//   turns         2 or 4 ways round (1: it doesn't turn)
//   plats(c)      the solid parts, as platforms (see levels.js); c is { x, y, a } in px, centre and angle.
//                 `out(c, d)` is the point d px from the centre towards the piece's own "up"
//   trap          true if it can knock bunnies out: it stays harmless for the first moments of a fight
//   act(sim, pl, dt, up)   runs every step for each part; up is its unit "up" vector. Knock out with
//                 sim.ko(bunny, pl.by, how, true), so whoever placed it gets the credit
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./levels.js'));
  else root.DU_PIECES = factory(root.DU_LEVELS);
})(typeof self !== 'undefined' ? self : this, (LEVELS) => {
  const CELL = 80, COLS = 20, ROWS = 10;
  const out = (c, d) => ({ x: c.x + Math.sin(c.a) * d, y: c.y - Math.cos(c.a) * d });

  const PIECES = {
    plank: { name: 'Plank', blurb: 'Somewhere to stand.', w: 3, h: 1, turns: 2,
      plats: (c) => [{ k: 'beam', ...c, w: 236, h: 30 }] },
    cushion: { name: 'Cushion', blurb: 'Bouncy. Land hard to go high.', w: 2, h: 1, turns: 2,
      plats: (c) => [{ k: 'cushion', ...c, w: 156, h: 56 }] },
    tray: { name: 'Gliding Tray', blurb: 'Slides back and forth along its arrow.', w: 2, h: 1, turns: 4, glide: 3,
      plats: (c) => [{ k: 'tray', x: c.x, y: c.y, w: 156, h: 30, move: { x: Math.cos(c.a) * 3 * CELL, y: Math.sin(c.a) * 3 * CELL, t: 5 } }] },
    mousetrap: { name: 'Mousetrap', blurb: 'Snaps shut on whoever touches it.', w: 1, h: 1, turns: 4, trap: true,
      plats: (c) => [{ k: 'trap', ...out(c, -29), a: c.a, w: 72, h: 20 }],
      act(sim, pl, dt, up) {
        pl.wait = Math.max(0, (pl.wait || 0) - dt);
        if (pl.wait > 0) return;
        for (const p of sim.near(pl.x + up.x * 24, pl.y + up.y * 24, 20)) {
          pl.wait = 2.5;
          sim.fx('snap', pl.x, pl.y);
          sim.ko(p, pl.by, 'snapped', true);
          break;
        }
      } },
    turret: { name: 'Toast Turret', blurb: 'Fires burnt toast, all fight long.', w: 1, h: 1, turns: 4, trap: true,
      plats: (c) => [{ k: 'turret', ...out(c, -8), a: c.a, w: 62, h: 60 }],
      act(sim, pl, dt, up) {
        pl.wait = (pl.wait ?? 0.4) - dt;
        if (pl.wait > 0) return;
        pl.wait = 2.4;
        sim.fx('toast', pl.x + up.x * 34, pl.y + up.y * 34);
        sim.shoot(null, { kind: 'toast', trapBy: pl.by, x: pl.x + up.x * 50, y: pl.y + up.y * 50, vx: up.x * 760, vy: up.y * 760, r: 14, grav: 0.45, life: 3, spin: 6,
          player: (s, q) => { s.dead = true; sim.ko(q, s.owner || s.trapBy, 'toasted', !s.owner); } });
      } },
    fan: { name: 'Desk Fan', blurb: 'Blows bunnies and shots away.', w: 1, h: 1, turns: 4, reach: 5,
      plats: (c) => [{ k: 'fan', ...out(c, -12), a: c.a, w: 60, h: 54 }],
      act(sim, pl, dt, up) {
        const push = (o, force) => {
          const dx = o.x - pl.x, dy = o.y - pl.y, far = dx * up.x + dy * up.y, side = Math.abs(dx * -up.y + dy * up.x);
          if (far < 10 || far > 430 || side > 46) return false;
          const k = force * (1 - far / 560) * dt;
          o.vx += up.x * k; o.vy += up.y * k;
          return true;
        };
        for (const p of sim.players) if (!p.out && !(p.marble > 0) && push(p, 3900)) sim.tag(p, pl.by, true);
        for (const s of sim.shots) push(s, 2600);
      } },
  };
  // Nozzles are placed like pieces, but swallow every piece they touch and are gone
  const NOZZLES = {
    crumb: { name: 'Crumb Nozzle', blurb: 'Vacuums up what’s in one square.', w: 1, h: 1, turns: 1, nozzle: true },
    hose: { name: 'Hose Nozzle', blurb: 'Vacuums up a 2×2 patch.', w: 2, h: 2, turns: 1, nozzle: true },
    gulp: { name: 'Big Gulp', blurb: 'Vacuums up a 3×3 patch.', w: 3, h: 3, turns: 1, nozzle: true },
  };
  const ALL = { ...PIECES, ...NOZZLES };

  const size = (kind, rot) => (rot % 2 ? { w: ALL[kind].h, h: ALL[kind].w } : { w: ALL[kind].w, h: ALL[kind].h });
  const cells = (p) => { const s = size(p.kind, p.rot), list = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) list.push(`${p.x + x},${p.y + y}`); return list; };
  const centre = (p) => { const s = size(p.kind, p.rot); return { x: (p.x + s.w / 2) * CELL, y: (p.y + s.h / 2) * CELL, a: (p.rot * Math.PI) / 2 }; };
  const parts = (p) => PIECES[p.kind].plats(centre(p)).map((d) => ({ ...d, piece: p.kind, pieceId: p.id, by: p.by }));

  const closed = {};
  // Cells no piece may use: the level's own platforms, and room to stand at each starting spot
  function reserved(level) {
    if (closed[level]) return closed[level];
    const base = new Set(), start = new Set();
    for (const b of LEVELS[level].base) for (let i = 0; i < b.w; i++) base.add(`${b.x + i},${b.y}`);
    for (const [x, y] of LEVELS[level].spawns) { start.add(`${x},${y}`); start.add(`${x},${y - 1}`); }
    return (closed[level] = { base, start });
  }
  // Why a piece can't go somewhere, or null if it can
  function blocked(level, placed, p) {
    const def = ALL[p.kind];
    if (!def || ![p.x, p.y, p.rot].every(Number.isInteger) || p.rot < 0 || p.rot >= def.turns) return 'That doesn’t fit';
    const s = size(p.kind, p.rot);
    if (p.x < 0 || p.y < 0 || p.x + s.w > COLS || p.y + s.h > ROWS) return 'That’s off the stage';
    if (def.nozzle) return null;
    const { base, start } = reserved(level), mine = cells(p), used = new Set(placed.flatMap(cells));
    if (mine.some((c) => base.has(c) || used.has(c))) return 'Something’s already there';
    if (mine.some((c) => start.has(c))) return 'Bunnies start there';
    return null;
  }
  const swallowed = (placed, nozzle) => { const area = new Set(cells(nozzle)); return placed.filter((p) => cells(p).some((c) => area.has(c))); };
  // The closest spot to (x, y) where it fits, trying the given turn first; null if the stage is full
  function nearest(level, placed, { kind, x, y, rot }) {
    for (let t = 0; t < ALL[kind].turns; t++) {
      const r = (rot + t) % ALL[kind].turns;
      let best = null, far = Infinity;
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const d = (i - x) ** 2 + (j - y) ** 2;
        if (d < far && !blocked(level, placed, { kind, x: i, y: j, rot: r })) { far = d; best = { kind, x: i, y: j, rot: r }; }
      }
      if (best) return best;
    }
    return null;
  }

  // ---------- the junk pile ----------
  const FULL = 40; // from here on the pile is all nozzles
  function nozzleCount(pieces, items, rng) {
    if (pieces < 8) return 0;
    if (pieces < 16) return rng() < 0.5 ? 1 : 0;
    if (pieces < 26) return rng() < 0.4 ? 2 : 1;
    if (pieces < FULL) return Math.max(2, Math.round(items / 3));
    return items;
  }
  function nozzleKind(pieces, rng) {
    const [crumb, hose] = pieces < 16 ? [0.7, 0.25] : pieces < 26 ? [0.34, 0.36] : [0.12, 0.44];
    const r = rng();
    return r < crumb ? 'crumb' : r < crumb + hose ? 'hose' : 'gulp';
  }
  // What's on offer, given how many pieces the level already has
  function pile(pieces, items, rng = Math.random) {
    const nozzles = nozzleCount(pieces, items, rng), list = [];
    for (let i = 0; i < nozzles; i++) list.push(nozzleKind(pieces, rng));
    let bag = [];
    while (list.length < items) {
      if (!bag.length) bag = Object.keys(PIECES); // every piece shows up before one repeats
      list.push(bag.splice(Math.floor(rng() * bag.length), 1)[0]);
    }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }

  return { CELL, COLS, ROWS, FULL, PIECES, NOZZLES, ALL, size, cells, centre, parts, reserved, blocked, swallowed, nearest, pile };
});
