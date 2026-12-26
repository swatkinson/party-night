// Trap Tank rules that don't need a socket: dealing rooms and items, cleaning a drawing from a phone,
// and counting the Den's votes. Pure functions, so the tests can hit them directly.

// Drawings are vectors on a 1000×750 sheet: [{ c: colour index (-1 erases), w: brush, p: [x, y, x, y, …] }]
const SHEET_W = 1000, SHEET_H = 750;
const COLOURS = 9; // indices 0..8, see public/art.js
const BRUSHES = [6, 14, 30];
const MAX_STROKES = 500, MAX_STROKE_POINTS = 1500, MAX_POINTS = 30000;
const NAME_MAX = 40;

function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Every player gets a different room, preferring one they haven't defended yet this game.
// roomCount: how many rooms the house has. history: { playerId: [room indices already had] }. Returns { playerId: room index }.
function assignRooms(ids, roomCount, history = {}, rng = Math.random) {
  const out = {};
  const free = new Set(Array.from({ length: roomCount }, (_, i) => i));
  for (const id of shuffle(ids, rng)) {
    const had = new Set(history[id] || []);
    const fresh = shuffle([...free].filter((r) => !had.has(r)), rng);
    const pick = fresh.length ? fresh[0] : shuffle([...free], rng)[0];
    out[id] = pick;
    free.delete(pick);
  }
  return out;
}

// Three items each, no item handed to two players in the same round.
function dealItems(ids, items, rng = Math.random, n = 3) {
  const deck = shuffle(items, rng);
  const out = {};
  ids.forEach((id, k) => { out[id] = deck.slice(k * n, k * n + n); });
  return out;
}

const int = (v, lo, hi) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
};

// Phones are untrusted: keep only well-formed strokes, clamp every coordinate, cap the size.
function cleanDrawing(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  let total = 0;
  for (const s of raw.slice(0, MAX_STROKES)) {
    if (!s || typeof s !== 'object' || !Array.isArray(s.p)) continue;
    const c = int(s.c, -1, COLOURS - 1);
    if (c === null) continue;
    const w = BRUSHES.includes(Number(s.w)) ? Number(s.w) : BRUSHES[1];
    const p = [];
    for (let i = 0; i + 1 < s.p.length && p.length < MAX_STROKE_POINTS * 2; i += 2) {
      const x = int(s.p[i], 0, SHEET_W), y = int(s.p[i + 1], 0, SHEET_H);
      if (x === null || y === null) continue;
      p.push(x, y);
    }
    if (!p.length) continue;
    if (total + p.length / 2 > MAX_POINTS) break;
    total += p.length / 2;
    out.push({ c, w, p });
  }
  return out;
}

const cleanName = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

// votes: { voterId: entrantId }. Only first place counts: every entrant tied on the most votes wins.
// No votes at all means nobody wins.
function tally(votes, entrants) {
  const count = Object.fromEntries(entrants.map((id) => [id, 0]));
  for (const [voter, pick] of Object.entries(votes)) if (pick in count && pick !== voter) count[pick] += 1;
  const top = Math.max(0, ...Object.values(count));
  if (!top) return { winners: [], votes: 0 };
  return { winners: entrants.filter((id) => count[id] === top), votes: top };
}

module.exports = { SHEET_W, SHEET_H, BRUSHES, COLOURS, NAME_MAX, shuffle, assignRooms, dealItems, cleanDrawing, cleanName, tally };
