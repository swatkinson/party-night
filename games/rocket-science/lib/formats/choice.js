// Four answers, tap one. The answer sent back is the index of the option.
const { shuffle, text, distinct, ANSWER_MAX } = require('./util');

module.exports = {
  validate(q) {
    const bad = [];
    if (!text(q.answer, ANSWER_MAX)) bad.push(`"answer" must be 1–${ANSWER_MAX} characters`);
    if (!Array.isArray(q.wrong) || q.wrong.length !== 3 || !q.wrong.every((w) => text(w, ANSWER_MAX))) bad.push(`"wrong" must be three answers of 1–${ANSWER_MAX} characters`);
    else if (!distinct([q.answer, ...q.wrong])) bad.push('two of the four answers are the same');
    return bad;
  },
  deal(q, rng) {
    const options = shuffle([q.answer, ...q.wrong], rng);
    return { view: { options }, key: options.indexOf(q.answer) };
  },
  clean: (d, a) => (Number.isInteger(a) && a >= 0 && a < d.view.options.length && !(d.view.gone || []).includes(a) ? a : undefined),
  check: (d, a) => a === d.key,
  half(d, rng) {
    const wrong = d.view.options.map((_, i) => i).filter((i) => i !== d.key);
    return { ...d.view, gone: shuffle(wrong, rng).slice(0, 2).sort() };
  },
  solution: (d) => d.key,
};
