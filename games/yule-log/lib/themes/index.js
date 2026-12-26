// The themes: 'classic' (Fire Sale, the default) and 'christmas' (Burn After Unwrapping). A theme is
// only words here, never rules, so each file has the same keys:
//   title           the game's name
//   items[id]       { name, blurb, lines }: ticker quips, where {p} is the player's name
//   combos[id]      { name, line }
//   say             what the rules say out loud: joined, full, poor
//   letter          how the letter is judged (lib/letters.js)
// The pages' own words are in public/words.js, the drawings in public/items-*.js, the TV's scene in
// public/scene-*.js, the look in public/style.css and classic.css, and the sounds in public/audio.js.
const THEMES = { classic: require('./classic'), christmas: require('./christmas') };
const DEFAULT_THEME = 'classic';
const isTheme = (t) => typeof t === 'string' && Object.hasOwn(THEMES, t);

module.exports = { THEMES, DEFAULT_THEME, isTheme };
