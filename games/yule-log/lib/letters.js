// Every letter is read and stamped before it burns: Santa says NICE or NAUGHTY, and a Letter to Your Ex
// comes back OVER IT or NOT OVER IT. The verdict is always 'nice' or 'naughty' inside the game, so a
// theme switch keeps it; the pages turn it into the theme's stamp. Jev judges the letter's meaning when
// it's available (see CLAUDE.md → "Jev"); otherwise a word count decides. Only the letter's text is
// sent, never the player's name.
const { THEMES, DEFAULT_THEME } = require('./themes');

const isVerdict = (v) => v === 'nice' || v === 'naughty';

// Offline fallback: whichever list has more words in the letter. A tie goes by the letters themselves,
// so the same letter always gets the same answer.
function guess(text, theme = DEFAULT_THEME) {
  const { letter } = THEMES[theme];
  const nice = (text.match(letter.nice) || []).length;
  const naughty = (text.match(letter.naughty) || []).length;
  if (nice !== naughty) return nice > naughty ? 'nice' : 'naughty';
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 2 ? 'nice' : 'naughty';
}

async function judgeLetter(text, jev, theme = DEFAULT_THEME) {
  const { instructions, choices } = THEMES[theme].letter;
  const a = jev && await jev.ask({ letter: text }, {
    verdict: { type: 'choice', instructions, criteria: Object.fromEntries(Object.entries(choices).map(([k, c]) => [k, c.means])) },
  });
  const choice = a?.verdict?.choice;
  return typeof choice === 'string' && Object.hasOwn(choices, choice) ? choices[choice].verdict : guess(text, theme);
}

module.exports = { judgeLetter, guess, isVerdict };
