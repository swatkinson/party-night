// Small helpers shared by the question formats. `rng` is always passed in, so tests and the
// simulation can be repeated exactly.
const shuffle = (list, rng = Math.random) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const text = (v, max) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= max;
const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || String(s);
const distinct = (list) => new Set(list.map(norm)).size === list.length;
const ANSWER_MAX = 40;
module.exports = { shuffle, text, norm, distinct, ANSWER_MAX };
