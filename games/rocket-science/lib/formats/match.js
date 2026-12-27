// Two columns of four: pair them up. The answer is a list: for each left item, the index of its right item.
const { shuffle, text, distinct, ANSWER_MAX } = require('./util');

module.exports = {
  validate(q) {
    const p = q.pairs;
    if (!Array.isArray(p) || p.length !== 4 || !p.every((x) => Array.isArray(x) && x.length === 2 && x.every((t) => text(t, ANSWER_MAX)))) return [`"pairs" must be four [left, right] pairs of 1–${ANSWER_MAX} characters`];
    const bad = [];
    if (!distinct(p.map((x) => x[0]))) bad.push('two left items are the same');
    if (!distinct(p.map((x) => x[1]))) bad.push('two right items are the same');
    return bad;
  },
  deal(q, rng) {
    const left = shuffle([0, 1, 2, 3], rng);
    const right = shuffle([0, 1, 2, 3], rng);
    return { view: { left: left.map((i) => q.pairs[i][0]), right: right.map((i) => q.pairs[i][1]) }, key: left.map((i) => right.indexOf(i)) };
  },
  clean: (d, a) => (Array.isArray(a) && a.length === 4 && a.every((x) => Number.isInteger(x) && x >= 0 && x < 4) && new Set(a).size === 4 ? a.slice() : undefined),
  check: (d, a) => Array.isArray(a) && d.key.every((r, l) => a[l] === r),
  half(d, rng) {
    return { ...d.view, locked: shuffle([0, 1, 2, 3], rng).slice(0, 2).sort().map((l) => [l, d.key[l]]) };
  },
  solution: (d) => d.key.slice(),
};
