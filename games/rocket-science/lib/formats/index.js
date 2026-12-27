// Question formats. The format belongs to the question, so one pack can mix them. Every format is a
// module with the same five functions, and the game's rules never look inside a question:
//
//   validate(q)          → list of problems with the question as written in a pack ([] when fine)
//   deal(q, rng)         → { view, key }: `view` is what phones and the TV may see (shuffled for this
//                          showing), `key` is the secret needed to mark it. Never send `key` to anyone.
//   clean(dealt, answer) → a safe copy of what a phone sent, or undefined when it's nonsense
//   check(dealt, answer) → true when a cleaned answer is right
//   half(dealt, rng)     → a new, easier view for Half-Life, or null when the format doesn't offer it
//   solution(dealt)      → what the reveal shows, in the same shape as an answer
//
// To add a format: add a file here with those functions, list it below, and add its two renderers
// (phone and TV) to public/formats.js. Nothing else changes.
module.exports = {
  choice: require('./choice'),
  match: require('./match'),
  slider: require('./slider'),
  truefalse: require('./truefalse'),
};
