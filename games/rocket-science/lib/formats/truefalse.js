// True or false: only used for the statements in the final. The answer is a boolean.
module.exports = {
  validate: (q) => (typeof q.answer === 'boolean' ? [] : ['"answer" must be true or false']),
  deal: (q) => ({ view: {}, key: q.answer }),
  clean: (_d, a) => (typeof a === 'boolean' ? a : undefined),
  check: (d, a) => a === d.key,
  half: () => null,
  solution: (d) => d.key,
};
