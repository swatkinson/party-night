// Drawings travel as lists of operations, not images, so they stay small and sharp on the TV. The
// paper is 1000×800. Everything here comes from phones, so it's rebuilt field by field.
const W = 1000, H = 800;
const MAX_OPS = 400, MAX_NUMBERS = 24000;
const COLOURS = 14; // length of the palette in public/art.js; -1 is the eraser

const int = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };

function clean(ops, station) {
  if (!Array.isArray(ops)) return [];
  const out = [];
  let budget = MAX_NUMBERS;
  for (const o of ops.slice(0, MAX_OPS)) {
    if (!o || typeof o !== 'object') continue;
    if (o.k === 'f') {
      const c = int(o.c, 0, COLOURS - 1), x = int(o.x, 0, W - 1), y = int(o.y, 0, H - 1);
      if (station === 'paint' && c !== null && x !== null && y !== null) out.push({ k: 'f', c, x, y });
      continue;
    }
    if (!Array.isArray(o.p) || o.p.length < 2) continue;
    const p = [];
    const n = Math.min(o.p.length - (o.p.length % 2), budget);
    for (let i = 0; i + 1 < n; i += 2) {
      const x = int(o.p[i], -50, W + 50), y = int(o.p[i + 1], -50, H + 50);
      if (x !== null && y !== null) p.push(x, y);
    }
    if (!p.length) continue;
    budget -= p.length;
    const w = int(o.w, 4, 120) ?? 12;
    // Sketches are black or erased; a sketch can't smuggle in a colour
    const c = station === 'paint' ? int(o.c, -1, COLOURS - 1) ?? 0 : (o.c === -1 ? -1 : 0);
    out.push({ k: 's', c, w, p });
  }
  return out;
}
module.exports = { clean, W, H, COLOURS };
