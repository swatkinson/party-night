// Drag along a number line or timeline. Right when the guess is within the stated tolerance.
// Showdowns use the same format with no tolerance: there, the closest guess wins.
const num = Number.isFinite;
const tidy = (n) => Number(n.toFixed(6));
const onStep = (q, v) => Math.abs((v - q.min) / q.step - Math.round((v - q.min) / q.step)) < 1e-6;

module.exports = {
  // showdown: true for the closest-number deck, which has no `within`
  validate(q, { showdown = false } = {}) {
    if (![q.answer, q.min, q.max, q.step].every(num) || q.max <= q.min || q.step <= 0) return ['"answer", "min", "max" and "step" must be numbers with min < max and step > 0'];
    const bad = [];
    const span = q.max - q.min;
    if (q.answer <= q.min || q.answer >= q.max) bad.push('the answer must be inside the range, not at an end');
    if (!onStep(q, q.answer) || !onStep(q, q.max)) bad.push('the answer and "max" must be whole steps from "min"');
    if (Math.abs((q.answer - q.min) / span - 0.5) < 0.06) bad.push('the answer sits in the middle of the range, which gives it away: move "min" or "max"');
    if (span / q.step > 5000) bad.push('too many steps for a phone slider (5000 at most)');
    if (q.unit !== undefined && !(typeof q.unit === 'string' && q.unit.length <= 14)) bad.push('"unit" must be 14 characters or fewer');
    if (showdown) {
      if (span / q.step < 20) bad.push('fewer than 20 steps: too easy to tie');
    } else if (!num(q.within) || q.within < 0) bad.push('"within" must be a number, 0 or more');
    else if ((2 * q.within + q.step) / span > 0.34) bad.push('"within" covers more than a third of the range, so a blind guess often wins');
    return bad;
  },
  deal(q) {
    const view = { min: q.min, max: q.max, step: q.step, unit: q.unit || '' };
    if (q.within !== undefined) view.within = q.within;
    return { view, key: { answer: q.answer, within: q.within ?? 0 } };
  },
  clean(d, a) {
    if (!num(a)) return undefined;
    const { min, max, step } = d.view;
    return tidy(Math.max(min, Math.min(max, min + Math.round((a - min) / step) * step)));
  },
  check: (d, a) => num(a) && Math.abs(a - d.key.answer) <= d.key.within + 1e-9,
  // Half the range, still containing the answer, at a random offset so its middle says nothing
  half(d, rng) {
    const { min, max, step } = d.view;
    const steps = Math.round((max - min) / step);
    const width = Math.ceil(steps / 2);
    const at = Math.round((d.key.answer - min) / step);
    const lo = Math.max(0, at - width);
    const hi = Math.min(steps - width, at);
    const start = lo + Math.floor(rng() * (hi - lo + 1));
    return { ...d.view, min: tidy(min + start * step), max: tidy(min + (start + width) * step) };
  },
  solution: (d) => d.key.answer,
};
