// The rules of one room, with no sockets in sight: server.js feeds it what phones do and asks it for
// views. Time comes in through tick(now) and every action, so tests can drive a game on a fake clock.
//
// A game is three rounds (ornaments, sweaters, cookies). Each round: intro → draw → write →
// assemble → showdown (a king-of-the-hill run of matchups) → roundEnd. After the third round:
// finale → podium → (play again) lobby.
const cfg = require('./config');
const { clean, visible } = require('./art');
const { ROUNDS, THEMES, DEFAULT_THEME } = require('../public/kinds');
const { CONTENT } = require('./content');

const STEPS = ['draw', 'write', 'assemble']; // where everyone works at once and the VIP can hurry

function createEngine({ rand = Math.random } = {}) {
  let clock = Date.now();
  let uid = 0;
  const id = (p) => p + (++uid).toString(36);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const g = {
    phase: 'lobby', seq: 0, round: 0, relaxed: false,
    theme: DEFAULT_THEME, // words, palettes and art only: both themes play by the same rules
    startedAt: 0, ends: 0,
    players: [], vip: null,
    rounds: [], // per round: { kind, drawings, labels, entries, order, champ, next, matchup, history, crowned }
    finale: null,
  };

  const player = (pid) => g.players.find((p) => p.id === pid) || null;
  const makers = () => g.players.filter((p) => !p.audience); // they draw, write, build and score
  const R = () => g.rounds[g.round];
  const look = () => THEMES[g.theme]; // palettes, cutters, layouts and reactions
  const words = () => CONTENT[g.theme]; // prompts and the house's own work
  const shapeIds = () => Object.keys(look().SHAPES);
  const name = (pid) => (pid && player(pid)?.name) || words().house;

  function ensureVip() {
    if (player(g.vip)?.connected) return;
    g.vip = (makers().find((p) => p.connected) || g.players.find((p) => p.connected))?.id || null;
  }

  function enter(phase, seconds, key = phase) {
    g.phase = phase;
    g.seq++;
    g.startedAt = clock;
    const t = seconds == null ? 0 : seconds * (g.relaxed && cfg.RELAXED_STEPS.includes(key) ? cfg.RELAXED : 1) / cfg.SPEED;
    g.ends = seconds == null ? 0 : clock + Math.round(t * 1000);
  }
  const T = (k) => cfg.TIMES[k];

  // ---------- people ----------
  function join(pid, rawName) {
    const back = pid && player(pid);
    if (back) { back.connected = true; ensureVip(); return { id: back.id }; }
    const nm = String(rawName ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, cfg.NAME_MAX);
    if (!nm) return { error: 'Type your name' };
    const same = g.players.find((p) => p.name.toLowerCase() === nm.toLowerCase());
    if (same && g.phase !== 'lobby' && !same.connected) { same.connected = true; ensureVip(); return { id: same.id, audience: same.audience }; }
    if (same) return { error: 'Someone already has that name' };
    const audience = g.phase !== 'lobby' || makers().length >= cfg.MAX_PLAYERS;
    if (audience && g.players.filter((p) => p.audience).length >= cfg.MAX_AUDIENCE) return { error: 'The room is full' };
    const used = new Set(g.players.map((p) => p.n));
    let n = 0; while (used.has(n)) n++;
    const p = { id: Math.random().toString(36).slice(2, 12), name: nm, n, connected: true, audience, score: 0, before: 0, slots: [], labels: [], hand: null, entry: null, drafts: {}, bucket: cfg.REACT.burst, refilled: clock };
    g.players.push(p);
    ensureVip();
    return { id: p.id, audience };
  }
  function leave(pid) {
    const p = player(pid);
    if (!p) return;
    p.connected = false;
    p.leftAt = clock;
    if (g.phase === 'lobby') g.players = g.players.filter((x) => x !== p);
    ensureVip();
    if (g.phase !== 'lobby') checkEarly(); // the one everybody was waiting for just left
  }

  // ---------- lobby ----------
  function setRelaxed(on) {
    if (g.phase !== 'lobby') return { error: 'Only in the lobby' };
    g.relaxed = !!on;
    return { ok: true };
  }
  // Only between games, so the drawings, shapes and words of one game always share a theme
  function setTheme(theme) {
    if (g.phase !== 'lobby') return { error: 'Only in the lobby' };
    if (typeof theme !== 'string' || !Object.hasOwn(THEMES, theme)) return { error: 'No such theme' };
    g.theme = theme;
    return { ok: true };
  }
  function start() {
    if (g.phase !== 'lobby') return { error: 'Already playing' };
    if (makers().length < cfg.MIN_PLAYERS) return { error: `Need at least ${cfg.MIN_PLAYERS} players` };
    for (const p of g.players) Object.assign(p, { score: 0, before: 0 });
    g.rounds = [];
    g.finale = null;
    beginRound(0);
    return { ok: true };
  }
  function toLobby() {
    if (g.phase !== 'podium' && g.phase !== 'finale') return { error: 'Not now' };
    g.players = g.players.filter((p) => p.connected);
    for (const p of g.players) if (p.audience && makers().length < cfg.MAX_PLAYERS) p.audience = false;
    g.rounds = []; g.finale = null; g.round = 0;
    enter('lobby');
    ensureVip();
    return { ok: true };
  }

  // ---------- a round ----------
  function beginRound(r) {
    g.round = r;
    const kind = ROUNDS[r];
    g.rounds[r] = { kind, drawings: [], labels: [], entries: [], order: [], champ: null, next: 0, matchup: null, history: [], crowned: null };
    // Cookie cutters are dealt so nobody gets the same shape twice, and the room sees a spread
    let deck = [];
    for (const p of makers()) {
      p.before = p.score;
      p.labels = []; p.hand = null; p.entry = null; p.drafts = {};
      p.slots = [];
      for (let s = 0; s < cfg.DRAWINGS; s++) {
        let shape = null;
        if (kind === 'cookie') {
          if (!deck.length) deck = shuffle(shapeIds());
          const i = deck.findIndex((x) => !p.slots.some((q) => q.shape === x));
          shape = deck.splice(i < 0 ? 0 : i, 1)[0];
        }
        p.slots.push({ shape, drawing: null });
      }
    }
    enter('intro', T('intro'));
  }

  const nextSlot = (p) => p.slots.findIndex((s) => !s.drawing);
  function addDrawing(by, ops, shape) {
    const d = { id: id('d'), kind: R().kind, by, shape: shape || null, ops };
    R().drawings.push(d);
    return d;
  }

  function submitDrawing(pid, slot, ops) {
    const p = player(pid);
    if (g.phase !== 'draw') return { error: 'Not drawing right now' };
    if (!p || p.audience) return { error: 'You are watching this game' };
    const at = nextSlot(p);
    if (at < 0) return { error: 'You already drew both' };
    if (slot !== at) return { error: 'That drawing is already in', slot: at };
    const clean_ = clean(R().kind, ops);
    if (!visible(clean_)) return { error: 'Draw something first!' };
    p.slots[at].drawing = addDrawing(p.id, clean_, p.slots[at].shape).id;
    delete p.drafts[at];
    checkEarly();
    return { ok: true, slot: nextSlot(p) };
  }
  function draft(pid, slot, ops) {
    const p = player(pid);
    if (g.phase !== 'draw' || !p || p.audience || slot !== nextSlot(p)) return { error: 'Not now' };
    p.drafts[slot] = clean(R().kind, ops);
    return { ok: true };
  }

  function submitLabel(pid, text) {
    const p = player(pid);
    if (g.phase !== 'write') return { error: 'Not writing right now' };
    if (!p || p.audience) return { error: 'You are watching this game' };
    if (p.labels.length >= cfg.LABELS) return { error: 'You wrote all of yours' };
    if (typeof text !== 'string') return { error: 'Write something first!' };
    const t = text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, cfg.LABEL_MAX);
    if (!t) return { error: 'Write something first!' };
    const l = { id: id('l'), by: p.id, text: t };
    R().labels.push(l);
    p.labels.push(l.id);
    checkEarly();
    return { ok: true, left: cfg.LABELS - p.labels.length };
  }

  // Each maker gets a hand of other people's work. The least-dealt items go first, so everything
  // gets a chance; their own work only fills a gap, and the house (the Kitchen Staff, or
  // the Elves) fills whatever is left.
  function deal() {
    const r = R(), used = new Map();
    const take = (pool, owner, count, house) => {
      const score = (x) => (used.get(x.id) || 0) + rand() * 0.5;
      const sorted = (list) => list.map((x) => [score(x), x]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      let hand = sorted(pool.filter((x) => x.by !== owner)).slice(0, count);
      if (hand.length < count) hand = hand.concat(sorted(pool.filter((x) => x.by === owner)).slice(0, count - hand.length));
      while (hand.length < count) hand.push(house(hand));
      for (const x of hand) used.set(x.id, (used.get(x.id) || 0) + 1);
      return hand.map((x) => x.id);
    };
    let houseD = 0;
    const houseDrawingFor = () => addDrawing(null, words().drawing(r.kind, houseD++), r.kind === 'cookie' ? pick(shapeIds()) : null);
    const houseLabel = (hand) => {
      const have = new Set(hand.map((x) => x.text));
      const free = words().labels[r.kind].filter((t) => !have.has(t));
      const existing = r.labels.find((l) => !l.by && free.includes(l.text) && !hand.includes(l));
      if (existing) return existing;
      const l = { id: id('l'), by: null, text: pick(free.length ? free : words().labels[r.kind]) };
      r.labels.push(l);
      return l;
    };
    for (const p of shuffle(makers())) {
      const drawings = take(r.drawings.filter((d) => d.by), p.id, cfg.HAND.drawings, houseDrawingFor);
      const labels = take(r.labels.filter((l) => l.by), p.id, cfg.HAND.labels, houseLabel);
      p.hand = { drawings, labels };
    }
  }

  function assemble(pid, choice) {
    const p = player(pid);
    if (g.phase !== 'assemble') return { error: 'Not building right now' };
    if (!p || p.audience || !p.hand) return { error: 'You are watching this game' };
    if (p.entry) return { error: 'Your entry is already in' };
    const { drawing, label } = choice || {};
    if (!p.hand.drawings.includes(drawing)) return { error: 'Pick a drawing from your hand' };
    if (!p.hand.labels.includes(label)) return { error: 'Pick a label from your hand' };
    let colour = null, layout = null;
    if (R().kind === 'sweater') {
      colour = Number.isInteger(choice.colour) && choice.colour >= 0 && choice.colour < look().BASES.length ? choice.colour : 0;
      layout = look().LAYOUTS.some((l) => l.id === choice.layout) ? choice.layout : look().LAYOUTS[0].id;
    }
    makeEntry(p, drawing, label, colour, layout, false);
    checkEarly();
    return { ok: true };
  }
  function makeEntry(p, drawing, label, colour, layout, auto) {
    const e = { id: id('e'), by: p.id, drawing, label, colour, layout, auto };
    R().entries.push(e);
    p.entry = e.id;
    return e;
  }
  function autoAssemble() {
    for (const p of makers()) {
      if (p.entry || !p.hand) continue;
      const sweater = R().kind === 'sweater';
      makeEntry(p, pick(p.hand.drawings), pick(p.hand.labels), sweater ? Math.floor(rand() * look().BASES.length) : null, sweater ? pick(look().LAYOUTS).id : null, true);
    }
  }

  // ---------- showdown ----------
  const entry = (eid) => R()?.entries.find((e) => e.id === eid) || null;
  const drawingOf = (r, did) => r.drawings.find((d) => d.id === did) || null;
  const labelOf = (r, lid) => r.labels.find((l) => l.id === lid) || null;
  function voters() {
    const m = R().matchup;
    const out = new Set([entry(m.a).by, entry(m.b).by]);
    return g.players.filter((p) => !out.has(p.id));
  }
  function startShowdown() {
    const r = R();
    r.order = shuffle(r.entries.map((e) => e.id));
    r.champ = r.order[0] || null;
    r.next = 1;
    if (r.order.length < 2) return crown();
    nextMatchup();
  }
  function nextMatchup() {
    const r = R();
    r.matchup = { a: r.champ, b: r.order[r.next], votes: {}, stage: 'vote', tally: null, winner: null, tie: false, index: r.next, of: r.order.length - 1 };
    enter('showdown', T('vote'), 'vote');
  }
  function vote(pid, side) {
    const p = player(pid), m = R()?.matchup;
    if (g.phase !== 'showdown' || !m || m.stage !== 'vote') return { error: 'No vote right now' };
    if (!p) return { error: 'Join first' };
    if (side !== 'a' && side !== 'b') return { error: 'Pick one of the two' };
    if (!voters().includes(p)) return { error: "You're in this one!" };
    m.votes[p.id] = side;
    checkEarly();
    return { ok: true };
  }
  function closeVote() {
    const r = R(), m = r.matchup, S = cfg.SCORE;
    const tally = { a: 0, b: 0 };
    for (const [pid, side] of Object.entries(m.votes)) if (player(pid)) tally[side]++;
    for (const side of ['a', 'b']) {
      const e = entry(m[side]), d = drawingOf(r, e.drawing), l = labelOf(r, e.label);
      for (let i = 0; i < tally[side]; i++) { award(d?.by, S.vote); award(l?.by, S.vote); }
    }
    m.tally = tally;
    m.tie = tally.a === tally.b;
    m.winner = m.tie ? (rand() < 0.5 ? 'a' : 'b') : tally.a > tally.b ? 'a' : 'b';
    award(entry(m[m.winner]).by, S.win);
    r.history.push({ a: m.a, b: m.b, tally, winner: m.winner, tie: m.tie });
    m.stage = 'result';
    g.seq++;
    g.ends = clock + Math.round((T('result') + (m.tie ? T('tie') : 0)) / cfg.SPEED * 1000);
  }
  function afterResult() {
    const r = R(), m = r.matchup;
    r.champ = m[m.winner];
    r.next++;
    if (r.next < r.order.length) return nextMatchup();
    crown();
  }
  function crown() {
    const r = R(), S = cfg.SCORE;
    r.matchup = null;
    if (r.champ) {
      const e = entry(r.champ);
      award(e.by, S.crown); award(drawingOf(r, e.drawing)?.by, S.crown); award(labelOf(r, e.label)?.by, S.crown);
      r.crowned = e.id;
    }
    enter('roundEnd', T('roundEnd'));
  }
  function award(pid, pts) { const p = pid && player(pid); if (p && !p.audience) p.score += pts; }

  // ---------- after the third round ----------
  function standings() {
    return makers().slice().sort((a, b) => b.score - a.score || a.n - b.n).map((p) => ({ name: p.name, n: p.n, score: p.score, before: p.before }));
  }
  function startFinale() {
    const top = standings()[0];
    g.finale = { leader: top ? top.name : 'Everyone' };
    enter('finale', T('finale'));
  }

  // ---------- reactions ----------
  function react(pid, kind) {
    const p = player(pid);
    if (!p || g.phase !== 'showdown' || !look().REACTIONS.includes(kind)) return null;
    p.bucket = Math.min(cfg.REACT.burst, p.bucket + (clock - p.refilled) / cfg.REACT.refillMs);
    p.refilled = clock;
    if (p.bucket < 1) return null;
    p.bucket -= 1;
    return { kind, n: p.n };
  }

  // ---------- the clock ----------
  function stepDone(p) {
    if (g.phase === 'draw') return nextSlot(p) < 0;
    if (g.phase === 'write') return p.labels.length >= cfg.LABELS;
    if (g.phase === 'assemble') return !!p.entry;
    return false;
  }
  // A step ends as soon as everyone who is still here has finished it. Someone who dropped a moment
  // ago (a locked phone, a reload) still counts as here for GRACE seconds, so a blip doesn't end the step.
  const present = (p) => p.connected || clock - (p.leftAt || 0) < cfg.GRACE * 1000 / cfg.SPEED;
  function checkEarly() {
    if (STEPS.includes(g.phase)) {
      const here = makers().filter(present);
      if (here.length && here.every(stepDone)) { endStep(); return true; }
    } else if (g.phase === 'showdown' && R().matchup?.stage === 'vote') {
      const m = R().matchup, here = voters().filter(present);
      if (here.length && here.every((p) => m.votes[p.id])) { closeVote(); return true; }
    }
  }
  function endStep() {
    const r = R();
    switch (g.phase) {
      case 'intro': return enter('draw', T('draw'));
      case 'draw':
        // Unfinished work counts: whatever was on the phone at the buzzer goes in
        for (const p of makers()) p.slots.forEach((s, i) => {
          if (s.drawing) return;
          const ops = p.drafts[i];
          if (ops && visible(ops)) s.drawing = addDrawing(p.id, ops, s.shape).id;
        });
        return enter('write', T('write'));
      case 'write': deal(); return enter('assemble', T('assemble'));
      case 'assemble': autoAssemble(); return startShowdown();
      case 'showdown': return r.matchup.stage === 'vote' ? closeVote() : afterResult();
      case 'roundEnd': return g.round + 1 < ROUNDS.length ? beginRound(g.round + 1) : startFinale();
      case 'finale': return enter('podium');
    }
  }
  function advance(seq) {
    if (seq != null && seq !== g.seq) return { ok: false, stale: true };
    if (g.phase === 'lobby') return start();
    if (g.phase === 'podium') return toLobby();
    endStep();
    return { ok: true };
  }
  function tick(now) {
    clock = now;
    let changed = false;
    for (let guard = 0; guard < 4 && g.ends && clock >= g.ends; guard++) { endStep(); changed = true; }
    // A grace period may just have run out
    if (g.phase !== 'lobby' && g.players.some((p) => !p.connected) && checkEarly()) changed = true;
    return changed;
  }
  const time = () => clock;
  const setTime = (now) => { clock = now; };

  return {
    g, player, makers, voters, standings, join, leave, setRelaxed, setTheme, start, toLobby, submitDrawing, draft, submitLabel, assemble, vote, react, advance, tick, time, setTime, ensureVip, stepDone, nextSlot,
    round: R, entry, drawingOf, labelOf, name, checkEarly,
  };
}

module.exports = { createEngine };
