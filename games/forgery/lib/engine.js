// The rules of Forgery for one room, with no sockets: time comes in through tick(), and lib/views.js
// decides what each screen may see. A phase ends when its clock runs out or when nobody's left to wait
// for. Phases of a game:
//
//   lobby → tutorial → intro → commission → create → curate → hang → vote → reveal → talk → (next exhibit)
//                                              └→ stolen (no real answer) ───────────────────┘
//   … → intro (master) → create → curate → match → unveil → final → lobby
const crypto = require('crypto');
const cfg = require('./config');
const kinds = require('./kinds');
const { plain, key, named, visible } = require('./text');
const { T, POINTS } = cfg;

// Rounds with one artist per exhibit, in order. To add a round: a line here, its questions in
// content/, and a new kind in kinds.js if it isn't text or a drawing.
const ROUNDS = [
  { id: 'collection', title: 'The Collection', kind: 'text' },
  { id: 'sketchbook', title: 'The Sketchbook', kind: 'art', full: true }, // left out of a quick game
];
const LOOKS = 12; // portraits in public/look.js
const token = () => crypto.randomBytes(9).toString('hex');

function createEngine({ library, matcher = async () => [], speed = 1, random = Math.random, start = 0 }) {
  let now = start;
  const dur = (ms) => ms / speed;
  const g = {
    phase: 'lobby', at: now, ends: null, seq: 0,
    players: [], // { id, n, name, look, connected, lostAt, left, score, stats }
    audience: [], // { id, name, connected }: people who came in during a game
    settings: { length: 'full', more: false },
    round: null, queue: [], total: 0, ex: null, master: null, final: null, catalogue: [], toured: false,
  };
  let used = new Set(); // questions seen this game
  let nextN = 1;

  const player = (id) => g.players.find((p) => p.id === id);
  const byN = (n) => g.players.find((p) => p.n === n);
  const vip = () => g.players.find((p) => p.connected && !p.left) || null;
  const gone = (p) => !p || p.left || (!p.connected && now - p.lostAt >= dur(cfg.GONE));
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const err = (error) => ({ error });
  const work = () => (g.round === 'master' ? g.master : g.ex);
  const kind = () => (g.round === 'master' ? kinds.text : kinds[g.ex.kind]);

  function go(phase, ms, grace = 0) {
    g.phase = phase; g.at = now; g.ends = ms ? now + dur(ms) : null; g.grace = ms ? dur(grace) : 0; g.seq++;
  }

  // ---------- people ----------
  function join(id, name, look) {
    const back = typeof id === 'string' && (player(id) || g.audience.find((a) => a.id === id));
    if (back) { back.connected = true; back.left = false; return { id: back.id }; }
    name = plain(name, cfg.NAME_MAX);
    if (!name || !visible(name)) return err('Type your name');
    if ([...g.players, ...g.audience].some((p) => p.name.toLowerCase() === name.toLowerCase())) return err('Someone already has that name');
    if (g.phase !== 'lobby' || g.players.length >= cfg.MAX_PLAYERS) {
      if (g.audience.length >= cfg.MAX_AUDIENCE) return err('The museum is full');
      const a = { id: token(), name, connected: true };
      g.audience.push(a);
      return { id: a.id, audience: true };
    }
    return { id: enrol(token(), name, look).id };
  }
  function enrol(id, name, look) {
    const free = Array.from({ length: LOOKS }, (_, i) => i).filter((i) => !g.players.some((p) => p.look === i));
    const p = { id, n: nextN++, name, look: free.includes(look) ? look : free[Math.floor(random() * free.length)], connected: true, lostAt: 0, left: false, score: 0, stats: blankStats() };
    g.players.push(p);
    return p;
  }
  const blankStats = () => ({ fooled: 0, found: 0, seen: 0, foundBy: 0 });
  function look(id) {
    const p = player(id);
    if (!p || g.phase !== 'lobby') return err('Not now');
    for (let i = 1; i <= LOOKS; i++) { const l = (p.look + i) % LOOKS; if (!g.players.some((x) => x.look === l)) { p.look = l; return; } }
  }
  function lost(id) {
    const p = player(id);
    if (p) { p.connected = false; p.lostAt = now; }
    const a = g.audience.find((x) => x.id === id);
    if (a) { a.connected = false; if (g.phase === 'lobby') g.audience = g.audience.filter((x) => x !== a); }
  }
  function leave(id) {
    const p = player(id);
    g.audience = g.audience.filter((a) => a.id !== id);
    if (!p) return;
    if (g.phase === 'lobby') { g.players = g.players.filter((x) => x !== p); return; }
    p.left = true; p.connected = false; p.lostAt = now;
    settle();
  }

  // ---------- a game ----------
  function startGame() {
    if (g.phase !== 'lobby') return err('Already started');
    const here = g.players.filter((p) => !gone(p));
    if (here.length < cfg.MIN_PLAYERS) return err(`You need ${cfg.MIN_PLAYERS} players`);
    g.players = here;
    for (const p of g.players) { p.score = 0; p.stats = blankStats(); }
    const order = shuffle(g.players.map((p) => p.id));
    const rounds = ROUNDS.filter((r) => !r.full || g.settings.length === 'full');
    g.queue = [];
    if (order.length >= cfg.SPLIT_AT) {
      const size = Math.ceil(order.length / rounds.length);
      rounds.forEach((r, i) => order.slice(i * size, (i + 1) * size).forEach((artist) => g.queue.push({ round: r.id, artist })));
    } else {
      let last = null;
      for (const r of rounds) {
        const o = shuffle(order);
        if (o[0] === last) o.push(o.shift()); // nobody is the artist twice in a row
        last = o[o.length - 1];
        o.forEach((artist) => g.queue.push({ round: r.id, artist }));
      }
    }
    Object.assign(g, { total: g.queue.length, no: 0, round: null, ex: null, master: null, final: null, catalogue: [] });
    used = new Set();
    if (!g.toured) { g.toured = true; go('tutorial', T.tutorial); } else nextExhibit();
  }

  function nextExhibit() {
    g.ex = null;
    const round = g.queue[0]?.round;
    if (!round) return introduce('master');
    // Artists who have dropped out go last, in case they come back. If they don't, their exhibits go.
    const mine = g.queue.filter((q) => q.round === round);
    const next = mine.find((q) => player(q.artist)?.connected) || mine.find((q) => !gone(player(q.artist)));
    if (!next) { g.queue = g.queue.filter((q) => q.round !== round); return nextExhibit(); }
    if (g.round !== round) return introduce(round);
    g.queue.splice(g.queue.indexOf(next), 1);
    g.no++;
    const r = ROUNDS.find((x) => x.id === round);
    g.ex = { key: token(), round, kind: r.kind, artist: next.artist, swaps: 0, subs: new Map(), drafts: new Map(), extended: false, more: false, votes: new Map(), knew: [], fav: null, frames: [], pairs: [] };
    offer();
    go('commission', T.commission);
  }
  function introduce(round) { g.round = round; go('intro', T.intro); }
  function offer() {
    g.ex.q = library.pick(g.ex.round, { artist: player(g.ex.artist), avoid: used });
    used.add(g.ex.q.id);
  }
  function swap(id) {
    if (g.phase !== 'commission' || g.ex.artist !== id) return err('Not now');
    if (g.ex.swaps >= cfg.SWAPS) return err('No swaps left');
    g.ex.swaps++;
    offer();
    g.ends = Math.max(g.ends, now + dur(T.swapTopUp)); // time to read the new one
  }
  function accept(id) {
    if (g.phase !== 'commission' || g.ex.artist !== id) return err('Not now');
    commissionOver();
  }
  function commissionOver() {
    library.asked(g.ex.q.id);
    go('create', g.ex.q.seconds * 1000 * (g.settings.more ? cfg.MORE_TIME : 1), T.grace);
  }

  // ---------- answers ----------
  function draft(id, d) {
    const w = work();
    if (g.phase !== 'create' || !player(id) || !w || d.key !== w.key || w.subs.has(id)) return err('Too late');
    const v = kind().clean(d.value);
    if (v) w.drafts.set(id, v); else w.drafts.delete(id);
  }
  function submit(id, d) {
    const w = work();
    if (g.phase !== 'create' || !player(id) || !w || d.key !== w.key) return err('Too late');
    if (w.subs.has(id)) return err('Already handed in');
    const v = kind().clean(d.value);
    if (!v) return err(g.ex && g.ex.kind === 'art' ? 'Draw something first' : 'Write something first');
    w.subs.set(id, v);
    settle();
  }
  function createOver() {
    const w = work();
    for (const p of g.players) if (!w.subs.has(p.id) && w.drafts.has(p.id)) w.subs.set(p.id, w.drafts.get(p.id));
    if (g.round !== 'master' && !w.subs.has(w.artist)) {
      if (w.extended || gone(player(w.artist))) return go('stolen', T.stolen);
      w.extended = true;
      g.ends = now + dur(T.extension);
      g.seq++;
      return;
    }
    curate(w);
  }
  // The curator hangs the pictures while Jev reads the answers. A reply that comes too late is ignored.
  function curate(w) {
    go('curate', T.curate);
    w.groups = [];
    for (const [id, v] of w.subs) {
      const k = kind().compare ? key(v) : id;
      const same = w.groups.find((x) => x.key === k);
      if (same) same.by.push(id); else w.groups.push({ key: k, value: v, by: [id] });
    }
    if (!kind().compare || w.groups.length < 2) return;
    const q = g.round === 'master' ? w.q.q : named(w.q.q, 'this player');
    Promise.resolve(matcher(q, w.groups.map((x) => x.value))).then((pairs) => {
      if (work() === w && g.phase === 'curate') w.pairs = pairs;
    }).catch(() => {});
  }
  // Joins groups that mean the same: returns the index of the group each one belongs to
  function merge(groups, pairs, skip = () => false) {
    const into = groups.map((_x, i) => i);
    const root = (i) => (into[i] === i ? i : root(into[i]));
    for (const [a, b] of pairs) if (groups[a] && groups[b] && !skip(a) && !skip(b)) into[root(b)] = root(a);
    return groups.map((_x, i) => root(i));
  }

  // ---------- an exhibit ----------
  function hang() {
    const { ex } = g;
    const truthAt = ex.groups.findIndex((x) => x.by.includes(ex.artist));
    const truth = ex.groups[truthAt];
    const matched = new Set([truthAt]);
    for (const [a, b] of ex.pairs) { if (a === truthAt) matched.add(b); if (b === truthAt) matched.add(a); }
    ex.knew = [...matched].flatMap((i) => ex.groups[i]?.by || []).filter((id) => id !== ex.artist);
    const frame = (type, value, by) => ({ id: token(), type, value, by });
    const frames = [frame('truth', ex.subs.get(ex.artist), [ex.artist])];
    const roots = merge(ex.groups, ex.pairs, (i) => matched.has(i));
    ex.groups.forEach((x, i) => {
      if (matched.has(i) || roots[i] !== i) return;
      const by = ex.groups.flatMap((y, j) => (!matched.has(j) && roots[j] === i ? y.by : []));
      frames.push(frame('forgery', ex.subs.get(by[Math.floor(random() * by.length)]), by));
    });
    if (kinds[ex.kind].fakes) {
      const taken = new Set([truth.key, ...ex.groups.map((x) => x.key)]);
      for (const f of shuffle(ex.q.fakes || [])) if (frames.length < cfg.FRAMES && !taken.has(key(f))) frames.push(frame('museum', kinds.text.clean(f), []));
    }
    ex.frames = shuffle(frames);
    ex.truth = frames[0];
    for (const id of ex.knew) ex.votes.set(id, ex.truth.id);
    go('hang', ex.frames.length * (ex.kind === 'art' ? T.hangArt : T.hangText) + T.hangEnd);
  }
  const voters = () => g.players.filter((p) => p.id !== g.ex.artist && !g.ex.knew.includes(p.id));
  const own = (ex, id) => ex.frames.find((f) => f.by.includes(id) || (f === ex.truth && ex.knew.includes(id)));
  function openVote() {
    if (g.ex.frames.length < 2) return reveal(); // nobody forged it, so there's nothing to vote on
    go('vote', T.vote, 300);
    settle();
  }
  function vote(id, frame) {
    const { ex } = g;
    if (g.phase !== 'vote' || !player(id)) return err('Not now');
    if (id === ex.artist) return err("It's your answer");
    if (ex.votes.has(id)) return err('Your vote is in');
    const f = ex.frames.find((x) => x.id === frame);
    if (!f) return err('Pick a frame');
    if (f.by.includes(id)) return err("That one's yours");
    ex.votes.set(id, f.id);
    settle();
  }
  function favourite(id, frame) {
    const { ex } = g;
    if (g.phase !== 'vote' || id !== ex.artist) return err('Not now');
    if (ex.fav) return err("You've picked");
    const f = ex.frames.find((x) => x.id === frame);
    if (!f || f === ex.truth) return err('Pick a fake');
    ex.fav = f.id;
    settle();
  }
  function extend() {
    const w = work();
    if ((g.phase !== 'vote' && g.phase !== 'match') || w.more) return err('Not now');
    w.more = true;
    g.ends += dur(T.voteExtra);
  }

  // Fakes go from the fewest votes to the most, ties in random order, and the truth is always last
  function reveal() {
    const { ex } = g;
    const count = (f) => [...ex.votes.values()].filter((v) => v === f.id).length;
    const fakes = shuffle(ex.frames.filter((f) => f !== ex.truth)).sort((a, b) => count(a) - count(b));
    const none = fakes.filter((f) => !count(f)), some = fakes.filter((f) => count(f));
    const fell = (f) => [...ex.votes].filter(([, v]) => v === f.id).map(([id]) => player(id).n);
    const face = (f) => ({ frame: f.id, by: f.by.map((id) => player(id).n), museum: f.type === 'museum' });
    ex.steps = [];
    if (none.length) ex.steps.push({ type: 'sweep', pause: T.sweepPause, hold: T.sweepHold, fakes: none.map(face) });
    some.forEach((f, i) => ex.steps.push({ type: 'slash', pause: Math.min(T.slashPauseMax, T.slashPause + i * T.slashPauseStep), hold: T.slashHold, ...face(f), fell: fell(f) }));
    ex.steps.push({ type: 'stamp', pause: T.stampPause, hold: T.stampHold, frame: ex.truth.id, found: fell(ex.truth).filter((n) => !ex.knew.includes(byN(n).id)) });
    const fav = ex.frames.find((f) => f.id === ex.fav);
    if (fav) ex.steps.push({ type: 'ribbon', pause: 0, hold: T.ribbon, ...face(fav) });
    if (ex.knew.length) ex.steps.push({ type: 'knew', pause: 0, hold: T.knew, who: ex.knew.map((id) => player(id).n) });

    ex.points = new Map();
    const give = (id, why, pts) => { if (!ex.points.has(id)) ex.points.set(id, []); ex.points.get(id).push({ why, pts }); };
    for (const [id, f] of ex.votes) if (f === ex.truth.id) give(id, ex.knew.includes(id) ? 'knew' : 'found', ex.knew.includes(id) ? POINTS.knew : POINTS.found);
    for (const f of ex.frames) if (f.type === 'forgery' && count(f)) for (const id of f.by) give(id, 'fooled', count(f) * POINTS.fooled);
    if (count(ex.truth)) give(ex.artist, 'artist', count(ex.truth) * POINTS.artist);
    if (fav) for (const id of fav.by) give(id, 'favourite', POINTS.favourite);
    if (ex.points.size) ex.steps.push({ type: 'points', pause: 0, hold: T.points, points: [...ex.points].map(([id, list]) => ({ n: player(id).n, pts: list.reduce((n, x) => n + x.pts, 0) })) });
    for (const s of ex.steps) { s.pause = dur(s.pause); s.hold = dur(s.hold); }

    const artist = player(ex.artist);
    artist.stats.seen += ex.votes.size;
    artist.stats.foundBy += count(ex.truth);
    for (const [id, f] of ex.votes) if (f === ex.truth.id) player(id).stats.found++;
    for (const f of ex.frames) for (const id of f.type === 'forgery' ? f.by : []) player(id).stats.fooled += count(f);
    ex.step = -1;
    nextStep();
  }
  function nextStep() {
    const { ex } = g;
    const s = ex.steps[++ex.step];
    if (!s) {
      g.catalogue.push({ round: ex.round, n: player(ex.artist).n, q: named(ex.q.q, player(ex.artist).name), kind: ex.kind, value: ex.truth.value, art: ex.kind === 'art' ? ex.truth.id : null });
      return go('talk');
    }
    go('reveal');
    s.at = now;
    g.ends = now + s.pause + s.hold;
    if (s.type === 'points') for (const [id, list] of ex.points) player(id).score += list.reduce((n, x) => n + x.pts, 0);
  }

  // ---------- the master forgery ----------
  function openMaster() {
    const q = library.pick('master', { avoid: used });
    used.add(q.id);
    library.asked(q.id);
    g.ex = null;
    g.master = { key: token(), q, subs: new Map(), drafts: new Map(), pairs: [], frames: [], guesses: new Map(), done: new Set(), more: false, order: [], i: -1, shown: false };
    go('create', T.masterWrite * (g.settings.more ? cfg.MORE_TIME : 1), T.grace);
  }
  function skipQuestion() {
    if (g.phase !== 'create' || g.round !== 'master') return err('Not now');
    openMaster();
  }
  function hangMaster() {
    const m = g.master;
    const roots = merge(m.groups, m.pairs);
    m.frames = shuffle(m.groups.flatMap((x, i) => x.by.map((id) => ({ id: token(), author: id, value: m.subs.get(id), right: m.groups.flatMap((y, j) => (roots[j] === roots[i] ? y.by : [])) }))));
    if (m.frames.length < 2) return finish();
    for (const p of g.players) {
      const mine = m.frames.find((f) => f.author === p.id);
      m.guesses.set(p.id, mine ? { [mine.id]: p.n } : {});
    }
    go('match', T.match, 300);
    settle();
  }
  function match(id, d) {
    const m = g.master, p = player(id);
    if (g.phase !== 'match' || !p || m.done.has(id)) return err('Not now');
    const f = m.frames.find((x) => x.id === d.frame);
    if (!f || f.author === id) return err('Pick a frame');
    const mine = m.guesses.get(id);
    if (d.n === null) { delete mine[f.id]; return; }
    const author = m.frames.find((x) => player(x.author).n === d.n);
    if (!author || author.author === id) return err('Pick a face');
    for (const k of Object.keys(mine)) if (mine[k] === d.n) delete mine[k];
    mine[f.id] = d.n;
  }
  function matchDone(id) {
    const m = g.master;
    if (g.phase !== 'match' || !player(id)) return err('Not now');
    if (Object.keys(m.guesses.get(id)).length < m.frames.length) return err('Match every frame first');
    m.done.add(id);
    settle();
  }
  // The most disputed frame comes last: the one with the most different guesses, then the fewest right
  function unveil() {
    const m = g.master;
    for (const f of m.frames) {
      f.guesses = g.players.filter((p) => p.id !== f.author && m.guesses.get(p.id)[f.id]).map((p) => {
        const n = m.guesses.get(p.id)[f.id];
        return { n: p.n, guess: n, ok: f.right.includes(byN(n).id) };
      });
    }
    const spread = (f) => new Set(f.guesses.map((x) => x.guess)).size, right = (f) => f.guesses.filter((x) => x.ok).length;
    m.order = shuffle(m.frames).sort((a, b) => spread(a) - spread(b) || right(b) - right(a));
    m.i = -1;
    nextUnveil();
  }
  function nextUnveil() {
    const m = g.master;
    if (++m.i >= m.order.length) return finish();
    m.shown = false;
    go('unveil', T.guesses);
  }
  function showAuthor() {
    const m = g.master, f = m.order[m.i], author = player(f.author);
    m.shown = true;
    g.ends = null; g.at = now; g.seq++;
    f.points = [];
    const give = (p, pts) => { p.score += pts; f.points.push({ n: p.n, pts }); };
    for (const x of f.guesses) if (x.ok) { give(byN(x.n), POINTS.match * POINTS.master); byN(x.n).stats.found++; }
    const wrong = f.guesses.filter((x) => !x.ok).length;
    if (wrong) give(author, wrong * POINTS.mystery * POINTS.master);
    author.stats.seen += f.guesses.length;
    author.stats.foundBy += f.guesses.length - wrong;
    g.catalogue.push({ round: 'master', n: author.n, q: m.q.q, kind: 'text', value: f.value, art: null });
  }

  // ---------- the end ----------
  function finish() {
    const top = Math.max(...g.players.map((p) => p.score));
    const best = (id, title, what, score, ok = () => true) => {
      const list = g.players.filter((p) => ok(p));
      if (!list.length) return null;
      const m = Math.max(...list.map(score)), who = list.filter((p) => score(p) === m);
      return who.length === list.length && list.length > 1 ? null : { id, title, what: what(m), who: who.map((p) => p.n) };
    };
    const seen = (p) => p.stats.seen > 0, rate = (p) => p.stats.foundBy / p.stats.seen, pc = (v) => Math.round(v * 100) + '%';
    g.final = {
      winners: g.players.filter((p) => p.score === top).map((p) => p.n),
      awards: [
        best('forger', 'Master Forger', (m) => `fooled ${m} ${m === 1 ? 'person' : 'people'}`, (p) => p.stats.fooled, (p) => p.stats.fooled > 0),
        best('eye', 'Sharpest Eye', (m) => `found the truth ${m} ${m === 1 ? 'time' : 'times'}`, (p) => p.stats.found, (p) => p.stats.found > 0),
        best('open', 'Open Book', (m) => `found ${pc(m)} of the time`, rate, seen),
        best('mystery', 'Total Mystery', (m) => `found only ${pc(1 - m)} of the time`, (p) => 1 - rate(p), seen),
      ].filter(Boolean),
    };
    go('final');
  }
  function endNow() {
    if (g.phase === 'lobby' || g.phase === 'final') return err('Not now');
    finish();
  }
  function toLobby() {
    if (g.phase !== 'final') return err('Not now');
    Object.assign(g, { round: null, queue: [], ex: null, master: null, final: null, catalogue: [] }); // nothing people said is kept
    g.players = g.players.filter((p) => !gone(p));
    for (const p of g.players) p.score = 0;
    for (const a of [...g.audience]) if (g.players.length < cfg.MAX_PLAYERS) { g.audience.splice(g.audience.indexOf(a), 1); if (a.connected) enrol(a.id, a.name); }
    go('lobby');
  }

  // Next, from whoever may press it. `seq` stops two quick taps from skipping twice.
  function next(seq) {
    if (seq !== undefined && seq !== g.seq) return;
    if (g.phase === 'tutorial') nextExhibit();
    else if (g.phase === 'intro') introOver();
    else if (g.phase === 'talk' || g.phase === 'stolen') nextExhibit();
    else if (g.phase === 'unveil' && g.master.shown) nextUnveil();
    else return err('Not now');
  }
  const introOver = () => (g.round === 'master' ? openMaster() : nextExhibit());

  // Who the room is waiting for, or null when the phase doesn't wait for people
  function waiting() {
    if (g.phase === 'create') return g.players.filter((p) => !work().subs.has(p.id));
    if (g.phase === 'vote') return [...voters().filter((p) => !g.ex.votes.has(p.id)), ...g.players.filter((p) => p.id === g.ex.artist && !g.ex.fav)];
    if (g.phase === 'match') return g.players.filter((p) => !g.master.done.has(p.id));
    return null;
  }
  function settle() {
    const w = waiting();
    if (g.ex && (g.phase === 'commission' || g.phase === 'create') && !g.ex.subs.has(g.ex.artist)) {
      const a = player(g.ex.artist);
      if (a.left || (gone(a) && !g.ex.drafts.has(a.id))) return go('stolen', T.stolen);
    }
    if (w && !w.some((p) => !gone(p))) ENDS[g.phase]();
  }
  const ENDS = {
    tutorial: nextExhibit, intro: introOver, commission: commissionOver, create: createOver, stolen: nextExhibit,
    curate: () => (g.round === 'master' ? hangMaster() : hang()), hang: openVote, vote: reveal, reveal: nextStep, match: unveil, unveil: showAuthor,
  };

  // Returns true when something changed that screens should hear about
  let wasGone = '';
  function tick(t) {
    now = Math.max(now, t);
    const seq = g.seq, count = g.players.length;
    if (g.phase === 'lobby') g.players = g.players.filter((p) => p.connected || now - p.lostAt < dur(cfg.LOBBY_AWAY));
    const goneNow = g.players.filter(gone).map((p) => p.n).join();
    const changed = goneNow !== wasGone;
    wasGone = goneNow;
    if (changed && g.phase !== 'lobby') settle();
    if (g.ends !== null && now >= g.ends + g.grace) ENDS[g.phase]();
    return changed || g.seq !== seq || g.players.length !== count;
  }

  function setting(d) {
    if (g.phase !== 'lobby') return err('Only in the lobby');
    if (d.length === 'full' || d.length === 'quick') g.settings.length = d.length;
    if (typeof d.more === 'boolean') g.settings.more = d.more;
  }
  function addQuestion(id, d) {
    const p = player(id);
    if (!p || g.phase !== 'lobby') return err('Only in the lobby');
    return library.add(p, d.round, d.q);
  }

  return {
    g, time: () => now, tick, player, byN, vip, gone, waiting, own, join, look, lost, leave, start: startGame, swap, accept, draft, submit, vote, favourite, extend,
    skipQuestion, match, matchDone, next, endNow, toLobby, setting, addQuestion,
  };
}

module.exports = { createEngine, ROUNDS, LOOKS };
