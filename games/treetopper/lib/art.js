// Drawings travel as lists of operations, not images, so they stay small and sharp on the TV.
// Everything here comes from phones, so it's rebuilt field by field and clamped to the category's
// canvas, palette size and brushes (public/kinds.js, the same in both themes). Ops:
//   { k: 's', c, w, p: [x, y, ...] }  a stroke; c is a palette index, or -1 to erase
//   { k: 'f', c, x, y }               a paint-bucket fill (ornaments and sweaters only)
//   { k: 'k', w, p: [x, y, ...] }     a sprinkles stroke (cookies only)
const { CRAFTS } = require('../public/kinds');

const MAX_OPS = 300, MAX_NUMBERS = 20000;

const int = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };

function clean(kind, ops) {
  const K = CRAFTS[kind];
  if (!K || !Array.isArray(ops)) return [];
  const S = K.size, colours = K.colours;
  const out = [];
  let budget = MAX_NUMBERS, cut = false;
  for (const o of ops.slice(0, MAX_OPS)) {
    if (!o || typeof o !== 'object') continue;
    if (o.k === 'f') {
      if (!K.fill || cut) continue;
      const c = int(o.c, 0, colours - 1), x = int(o.x, 0, S - 1), y = int(o.y, 0, S - 1);
      if (c !== null && x !== null && y !== null) out.push({ k: 'f', c, x, y });
      continue;
    }
    if (o.k !== 's' && o.k !== 'k') continue;
    if (o.k === 'k' && !K.sprinkle) continue;
    if (!Array.isArray(o.p) || o.p.length < 2) continue;
    if (budget < 2) { cut = true; continue; }
    const p = [];
    const n = Math.min(o.p.length - (o.p.length % 2), budget);
    if (n < o.p.length - (o.p.length % 2)) cut = true;
    for (let i = 0; i + 1 < n; i += 2) {
      const x = int(o.p[i], -20, S + 20), y = int(o.p[i + 1], -20, S + 20);
      if (x !== null && y !== null) p.push(x, y);
    }
    if (!p.length) continue;
    budget -= p.length;
    const w = int(o.w, K.minW, K.maxW) ?? K.sizes[1];
    if (o.k === 'k') { out.push({ k: 'k', w, p }); continue; }
    // Cookies can't be erased: icing only goes on
    const c = int(o.c, K.fill ? -1 : 0, colours - 1) ?? 0;
    out.push({ k: 's', c, w, p });
  }
  return out;
}

// Something a viewer would actually see: an eraser-only drawing doesn't count
const visible = (ops) => ops.some((o) => o.k === 'f' || o.k === 'k' || o.c >= 0);

module.exports = { clean, visible, MAX_OPS, MAX_NUMBERS };
