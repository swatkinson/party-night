// Made-up packs, so tests of the rules don't depend on the real questions
function pack(n, { audio = false } = {}) {
  const id = `pack-${n}`;
  const questions = [];
  for (let i = 0; i < 100; i++) {
    const level = i < 30 ? 1 : i < 65 ? 2 : 3;
    const base = { id: `t${n}-${String(i).padStart(3, '0')}`, level, q: `Question ${n}.${i}?` };
    if (i % 10 === 8) questions.push({ ...base, format: 'match', pairs: [['a', '1'], ['b', '2'], ['c', '3'], ['d', '4']] });
    else if (i % 10 === 9) questions.push({ ...base, format: 'slider', answer: 30, min: 0, max: 100, step: 1, within: 5 });
    else questions.push({ ...base, format: 'choice', answer: `Right ${i}`, wrong: [`Wrong ${i}a`, `Wrong ${i}b`, `Wrong ${i}c`], ...(audio && i % 2 ? { audio: `apple:${10000 + i}` } : {}), ...(i % 3 ? {} : { fact: 'A fact.' }) });
  }
  const statements = Array.from({ length: 20 }, (_, i) => ({ id: `t${n}-s${i}`, format: 'truefalse', q: `Statement ${n}.${i}`, answer: i % 2 === 0 }));
  return { id, title: `Pack ${n}`, blurb: 'A test pack.', icon: 'globe', relic: { name: `Relic ${n}`, art: 'geography.svg' }, questions, statements };
}
const packs = (count = 8, opts) => Array.from({ length: count }, (_, i) => pack(i + 1, opts));
const showdown = Array.from({ length: 40 }, (_, i) => ({ id: `sd-${i}`, format: 'slider', q: `How many ${i}?`, answer: 70, min: 0, max: 100, step: 1 }));

// Repeatable randomness (mulberry32)
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// A clock that only moves when told to
function fakeClock() {
  let now = 1000;
  let id = 0;
  const due = new Map();
  const nextUp = () => [...due.entries()].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
  return {
    now: () => now,
    set: (fn, ms) => { due.set(++id, { fn, at: now + Math.max(0, ms) }); return id; },
    clear: (h) => due.delete(h),
    tick(ms) { // run everything due in the next `ms`
      const end = now + ms;
      for (let n = nextUp(); n && n[1].at <= end; n = nextUp()) { due.delete(n[0]); now = n[1].at; n[1].fn(); }
      now = end;
    },
    next() { const n = nextUp(); if (!n) return false; due.delete(n[0]); now = Math.max(now, n[1].at); n[1].fn(); return true; },
  };
}
module.exports = { pack, packs, showdown, seeded, fakeClock };
