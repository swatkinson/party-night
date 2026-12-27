// Drives lib/engine.js with a pretend clock, so tests of the rules need no sockets and no waiting.
const { createEngine } = require('../lib/engine');
const { createLibrary } = require('../lib/library');
const { createViews } = require('../lib/views');
const { TV_ID } = require('../lib/library');

const ART = [{ c: 1, w: 0, p: [10, 10, 200, 200, 300, 100] }];
const NAMES = ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Flo', 'Gus', 'Hal'];

function game(n, { matcher, settings, start = true, library = createLibrary() } = {}) {
  const e = createEngine({ library, matcher });
  const { g } = e;
  const views = createViews(e, { room: 'TEST', joinUrl: 'http://x', library });
  let t = 0;
  const ids = NAMES.slice(0, n).map((name) => e.join(null, name).id);
  const by = (name) => ids[NAMES.indexOf(name)];
  const go = (ms) => { for (const end = t + ms; t < end;) { t = Math.min(end, t + 100); e.tick(t); } };
  const until = (test, limit = 600_000) => { for (let i = 0; !test(); i += 100) { if (i > limit) throw new Error(`stuck in ${g.phase}`); go(100); } };
  const phase = (p) => until(() => g.phase === p);
  const work = () => (g.round === 'master' ? g.master : g.ex);
  const submit = (id, value) => e.submit(id, { key: work().key, value });
  // Everyone answers; `answers` maps ids to values, and anyone missing gets something unique
  const answer = (answers = {}) => { phase('create'); ids.forEach((id, i) => { if (!(id in answers)) submit(id, g.round !== 'master' && g.ex.kind === 'art' ? ART : `${['zebra', 'yacht', 'xylophone', 'walrus', 'violin', 'umbrella', 'teapot', 'saxophone'][i]} number ${i + 20}`); else if (answers[id] !== null) submit(id, answers[id]); }); };
  const frameOf = (id) => g.ex.frames.find((f) => f.by.includes(id)).id;
  const artist = () => g.ex.artist;
  const others = () => ids.filter((id) => id !== g.ex.artist);
  if (settings) e.setting(settings);
  if (start) { e.start(); phase('commission'); }
  return { e, g, ids, by, go, until, phase, submit, answer, frameOf, artist, others, views, library, score: (id) => e.player(id).score };
}
module.exports = { game, ART, NAMES, TV_ID };
