// The painter's copy of the letter got ruined: chunks of it are hidden (under grease, or snow). The result never
// contains the hidden letters, only how many there were: [{ t: 'A dino' }, { h: 4 }, { t: " that's" }].
function smudge(text, amount, rng = Math.random) {
  const chars = [...text];
  const hidden = chars.map(() => false);
  const start = /^(a|an|the)\s/i.test(text) ? text.indexOf(' ') + 1 : 0;
  const letter = (i) => i >= start && i < chars.length && /[\p{L}\p{N}]/u.test(chars[i]);
  const open = () => chars.map((_, i) => i).filter((i) => letter(i) && !hidden[i]);
  const total = open().length;
  // Always hide something, and always leave something to go on
  let left = Math.max(1, Math.min(total - 2, Math.round(total * amount)));
  for (let guard = 0; left > 0 && guard < 500; guard++) {
    const free = open();
    if (!free.length) break;
    let i = free[Math.floor(rng() * free.length)];
    // Grow a blob from here, staying inside the word
    for (let n = Math.min(left, 2 + Math.floor(rng() * 4)); n > 0 && letter(i) && !hidden[i]; n--, i++) { hidden[i] = true; left--; }
  }
  const out = [];
  chars.forEach((c, i) => {
    const last = out[out.length - 1];
    if (hidden[i]) { if (last && last.h) last.h++; else out.push({ h: 1 }); } else if (last && last.t !== undefined) last.t += c; else out.push({ t: c });
  });
  return out;
}
module.exports = { smudge };
