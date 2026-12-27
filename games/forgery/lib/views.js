// What each screen may see. Nobody but the server knows which frame is real, or who made which, until
// the TV has shown it: the TV is told step by step, and phones only after the stamp. Players are known
// to each other by number (n); their ids are secret, because an id is how a phone gets back in.
const cfg = require('./config');
const { named } = require('./text');

function createViews(engine, { room, joinUrl, library }) {
  const { g } = engine;
  const base = () => ({ phase: g.phase, seq: g.seq, now: engine.time(), at: g.at, ends: g.ends, round: g.round, no: g.no, total: g.total });
  function people() {
    const w = engine.waiting();
    return g.players.map((p) => ({ n: p.n, name: p.name, look: p.look, on: p.connected && !p.left, away: engine.gone(p), score: p.score, busy: !!w && w.includes(p) && !engine.gone(p), vip: p === engine.vip() }));
  }
  const question = (ex) => named(ex.q.q, engine.player(ex.artist).name);
  const n = (id) => engine.player(id).n;
  const show = (ex, f) => (ex.kind === 'art' ? { id: f.id, art: true } : { id: f.id, text: f.value });

  const catalogue = () => g.catalogue.map((c) => (c.art ? { ...c, value: null } : c));

  function tv() {
    const v = { ...base(), room, joinUrl, players: people(), audience: g.audience.map((a) => a.name), min: cfg.MIN_PLAYERS, settings: g.settings, questions: library.list().length, quick: g.settings.length === 'quick' };
    const { ex, master: m } = g;
    if (ex) {
      v.ex = { key: ex.key, artist: n(ex.artist), kind: ex.kind, extended: ex.extended };
      if (g.phase !== 'commission') v.ex.q = question(ex);
      if (['hang', 'vote', 'reveal', 'talk'].includes(g.phase)) v.ex.frames = ex.frames.map((f) => show(ex, f));
      if (g.phase === 'hang') v.ex.each = (g.ends - g.at) / (ex.frames.length + cfg.T.hangEnd / (ex.kind === 'art' ? cfg.T.hangArt : cfg.T.hangText));
      if (g.phase === 'reveal' || g.phase === 'talk') v.ex.steps = ex.steps.slice(0, ex.step + 1);
    }
    if (m && g.round === 'master' && g.phase !== 'final' && g.phase !== 'intro') {
      v.master = { key: m.key, q: m.q.q };
      if (g.phase === 'match' || g.phase === 'unveil') v.master.frames = m.frames.map((f) => ({ id: f.id, text: f.value }));
      if (g.phase === 'unveil') {
        v.master.last = m.i === m.order.length - 1;
        v.master.open = m.order.slice(0, m.i + 1).map((f, i) => (i < m.i || m.shown
          ? { id: f.id, guesses: f.guesses, author: n(f.author), points: f.points, shown: true }
          : { id: f.id, guesses: f.guesses.map(({ n: by, guess }) => ({ n: by, guess })) }));
      }
    }
    if (g.phase === 'final') Object.assign(v, { final: g.final, catalogue: catalogue() });
    return v;
  }

  function phone(id) {
    const p = engine.player(id), a = !p && g.audience.find((x) => x.id === id);
    if (!p && !a) return null;
    const v = { ...base(), players: people().map(({ score, ...x }) => (g.phase === 'final' ? { ...x, score } : x)), min: cfg.MIN_PLAYERS, settings: g.settings, questions: library.list().length };
    if (a) { v.me = { name: a.name, audience: true, full: g.phase === 'lobby' }; } else v.me = { n: p.n, name: p.name, look: p.look, score: p.score, vip: p === engine.vip() };
    if (g.phase === 'lobby' && v.me.vip) v.library = library.list();
    const { ex, master: m } = g;
    if (ex) {
      const artist = ex.artist === id;
      v.ex = { key: ex.key, artist: n(ex.artist), mine: artist, kind: ex.kind, extended: ex.extended };
      if (g.phase === 'commission') { if (artist) Object.assign(v.ex, { q: ex.q.you || ex.q.q, swaps: cfg.SWAPS - ex.swaps }); } else v.ex.q = artist ? ex.q.you || ex.q.q : question(ex);
      if (g.phase === 'create' && p) v.ex.done = ex.subs.has(id);
      if (g.phase === 'vote' && p) {
        v.ex.frames = ex.frames.map((f) => show(ex, f));
        v.ex.own = engine.own(ex, id)?.id || null;
        v.ex.knew = ex.knew.includes(id);
        v.ex.vote = artist ? ex.fav : ex.votes.get(id) || null;
        v.ex.more = !ex.more;
      }
      if (g.phase === 'talk' && p) v.ex.points = ex.points.get(id) || [];
      if (g.phase === 'talk' || g.phase === 'stolen') v.me.next = artist || v.me.vip;
    }
    if (m && g.round === 'master' && g.phase !== 'final' && g.phase !== 'intro') {
      v.master = { key: m.key, q: m.q.q };
      if (g.phase === 'create' && p) v.master.done = m.subs.has(id);
      if (g.phase === 'match' && p) Object.assign(v.master, {
        frames: m.frames.map((f) => ({ id: f.id, text: f.value })), own: m.frames.find((f) => f.author === id)?.id || null,
        faces: m.frames.map((f) => n(f.author)).sort((x, y) => x - y), guesses: m.guesses.get(id) || {}, done: m.done.has(id), more: !m.more,
      });
      if (g.phase === 'unveil') { v.master.shown = m.shown; v.master.last = m.i === m.order.length - 1; }
    }
    if (g.phase === 'final') Object.assign(v, { final: g.final, catalogue: catalogue() });
    return v;
  }

  // Drawings a screen may see now, sent apart from the state because they're big: Map of frame id → strokes
  function art(isTv) {
    const out = new Map();
    const { ex } = g;
    if (ex && ex.kind === 'art' && (isTv ? ['hang', 'vote', 'reveal', 'talk'] : ['vote']).includes(g.phase)) for (const f of ex.frames) out.set(f.id, f.value);
    if (g.phase === 'final') for (const c of g.catalogue) if (c.art) out.set(c.art, c.value);
    return out;
  }
  return { tv, phone, art };
}

module.exports = { createViews };
