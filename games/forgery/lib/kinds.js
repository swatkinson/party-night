// What an answer can be. A round picks a kind; a new kind of round (fake texts, reviews…) adds one
// here and says how to show it in public/look.js.
//   clean(raw)  → a safe value, or null when there's nothing in it
//   compare     → answers can say the same thing, so matching ones share a frame
//   fakes       → museum fakes can fill an empty wall
const { STROKES_MAX, POINTS_MAX } = require('./config');
const { tidy, visible } = require('./text');

const W = 1000, H = 800, COLOURS = 6, SIZES = 2;
const clamp = (v, max) => Math.max(0, Math.min(max, Math.round(v)));

// Drawings are strokes on a 1000×800 sheet: [{ c: colour, w: size, p: [x, y, x, y, …] }]
function cleanArt(raw) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  let room = POINTS_MAX * 2;
  for (const s of raw.slice(0, STROKES_MAX)) {
    if (!s || !Array.isArray(s.p) || !Number.isInteger(s.c) || s.c < 0 || s.c >= COLOURS || !Number.isInteger(s.w) || s.w < 0 || s.w >= SIZES) continue;
    const p = s.p.slice(0, Math.min(room, s.p.length - (s.p.length % 2)));
    if (p.length < 2 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    room -= p.length;
    out.push({ c: s.c, w: s.w, p: p.map((v, i) => clamp(v, i % 2 ? H : W)) });
    if (room < 2) break;
  }
  return out.length ? out : null;
}

module.exports = {
  text: { compare: true, fakes: true, clean: (raw) => { const s = tidy(raw); return visible(s) ? s : null; } },
  art: { compare: false, fakes: false, clean: cleanArt },
};
