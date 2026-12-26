// Dialed In — game engine (pure state machine; server.js wires sockets)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TUTORIAL = require('./public/js/tutorial');

const PACKS = {
  default: { label: 'Default', cards: require('./cards/default') },
  christmas: { label: 'Christmas', cards: require('./cards/christmas') },
};


const BAND = 3.6;               // width of one scoring band (dial is 0..100); a slice is seven: 1 2 3 4 3 2 1
const ERASER_W = 7;             // width of an eraser sliver
const TWIST_CHANCE = process.env.DIALED_TWIST_CHANCE ? +process.env.DIALED_TWIST_CHANCE : 0.25;
const TWISTS = ['emoji', 'sketch', 'sniper', 'rush', 'oneword'];
const TWIST_SEQ = (process.env.DIALED_TWIST_SEQ || '').split(',').filter((t) => TWISTS.includes(t.trim())).map((t) => t.trim());
const POWERUPS = ['double', 'eraser', 'peek', 'zone'];
const SPEED = Number(process.env.DIALED_SPEED) || 1; // tests: DIALED_SPEED=0.02
const RUSH_MS = 30000 * SPEED;
const WRITE_MS = 75000 * SPEED;             // everyone writes their clue at once
const LINES_MS = (clues) => (40000 + 15000 * clues) * SPEED; // finale: placing one line per clue
const DROP_GRACE_MS = 10000 * SPEED;       // a phone that drops out still counts as "writing" for this long
const INTRO_MS = 4200 * SPEED;
const TWIST_MS = 4800 * SPEED;
const PLAYER_CARD_WEIGHT = 3;
const MAX_PLAYERS = 12;
const COLORS = ['#EE6A3A', '#D9467A', '#3D6CD6', '#8A55C9', '#3C9A5A', '#D99A12',
  '#C2452D', '#2BA3B5', '#7C8A2A', '#B5578F', '#5A6B8C', '#E0784F'];

const DEFAULT_SETTINGS = {
  packs: { default: true, christmas: false, player: true },
  normalRounds: 1,
  doubleRounds: 1,
  finale: true,
  twists: true,
  powerups: { double: true, eraser: true, peek: true, zone: true },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (e) { console.error('save failed', e.message); }
}
// The dial is half of a circle with the same target on both halves, so it repeats every 100: a slice that
// runs off one end comes back in at the other, and 0 and 100 are the same spot.
const wrap = (v) => ((v % 100) + 100) % 100;
const offset = (v, target) => +(wrap(v - target + 50) - 50).toFixed(2); // signed shortest way from the target, -50..50
const distance = (v, target) => Math.abs(offset(v, target));
function pointsFor(dist, band) {
  return dist <= band / 2 ? 4 : dist <= band * 1.5 ? 3 : dist <= band * 2.5 ? 2 : dist <= band * 3.5 ? 1 : 0;
}
// The average guess. When the slice shows at both ends of the dial, guesses near it at either end count as
// side by side: 2 and 98 average to the very end, not to the middle.
function averageGuess(values, target, band) {
  const split = target < band * 3.5 || target > 100 - band * 3.5;
  const flat = values.map((v) => (split && distance(v, target) <= 25 ? target + offset(v, target) : v));
  const avg = flat.reduce((a, b) => a + b, 0) / flat.length;
  return +(avg < 0 || avg > 100 ? wrap(avg) : avg).toFixed(1);
}
function sanitizeSettings(s) {
  const d = DEFAULT_SETTINGS;
  s = s || {};
  const out = {
    packs: {}, powerups: {},
    normalRounds: clamp(Math.round(+s.normalRounds), 0, 5) || 0,
    doubleRounds: clamp(Math.round(+s.doubleRounds), 0, 5) || 0,
    finale: s.finale === undefined ? d.finale : !!s.finale,
    twists: s.twists === undefined ? d.twists : !!s.twists,
  };
  if (s.normalRounds === undefined) out.normalRounds = d.normalRounds;
  if (s.doubleRounds === undefined) out.doubleRounds = d.doubleRounds;
  for (const k of Object.keys(d.packs)) out.packs[k] = s.packs?.[k] === undefined ? d.packs[k] : !!s.packs[k];
  for (const k of POWERUPS) out.powerups[k] = s.powerups?.[k] === undefined ? d.powerups[k] : !!s.powerups[k];
  return out;
}

class Game {
  constructor(hooks, { dataDir = path.join(__dirname, 'data') } = {}) {
    this.hooks = hooks; // { update(), aims(peekerIds, aims), sfx(name) }
    this.files = { settings: path.join(dataDir, 'settings.json'), cards: path.join(dataDir, 'player-cards.json') };
    this.players = new Map();
    this.order = [];
    this.vipId = null;
    this.settings = sanitizeSettings(readJson(this.files.settings, DEFAULT_SETTINGS));
    // Settings outlive the room, but Christmas doesn't: every new room starts with that pack off
    this.settings.packs.christmas = false;
    if (!this.settings.packs.player) this.settings.packs.default = true;
    this.playerCards = readJson(this.files.cards, []);
    this.timers = new Set();
    this.twistBag = []; // carries over from game to game
    this.lastTwist = null;
    this.resetGame();
  }

  // ---------- helpers ----------
  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); this.hooks.update(); }, ms);
    this.timers.add(t);
    return t;
  }
  clearTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); }
  connected() { return this.order.map((id) => this.players.get(id)).filter((p) => p && p.connected); }
  name(id) { return this.players.get(id)?.name || '?'; }
  ensureVip() {
    const v = this.players.get(this.vipId);
    if (v && v.connected) return;
    const next = this.connected()[0];
    this.vipId = next ? next.id : (this.order[0] || null);
  }

  resetGame() {
    this.clearTimers();
    this.phase = 'lobby';
    this.rounds = [];
    this.roundIdx = -1;
    this.turnNo = 0;
    this.turn = null;
    this.usedCards = new Set();
    this.book = null; // this round's clues, see startWrite()
    this.awards = null;
    this.history = [];
    this.tutorial = null;
    for (const p of this.players.values()) {
      p.score = 0;
      p.inventory = {};
    }
  }

  // ---------- players ----------
  join({ playerId, name }) {
    let p = playerId && this.players.get(playerId);
    if (!p) {
      name = cleanName(name);
      if (!name) return { error: 'Enter a name' };
      const same = [...this.players.values()].find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (same && same.connected) return { error: 'That name is taken' };
      p = same;
      if (!p) {
        if (this.players.size >= MAX_PLAYERS) return { error: 'The lounge is full' };
        const used = new Set([...this.players.values()].map((x) => x.color));
        p = {
          id: crypto.randomUUID(), name, score: 0, connected: true,
          color: COLORS.find((c) => !used.has(c)) || rnd(COLORS),
          inventory: this.phase === 'lobby' ? {} : this.freshInventory(),
        };
        this.players.set(p.id, p);
        this.order.push(p.id);
        this.hooks.sfx('join');
      }
    }
    clearTimeout(p.dropTimer);
    p.connected = true;
    this.ensureVip();
    if (this.phase === 'write' && !this.book.entries[p.id]) this.addEntry(p.id); // in time to write one too
    return { playerId: p.id };
  }

  rename(id, name) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'lobby') return { error: 'You can only change it in the lobby' };
    name = cleanName(name);
    if (!name) return { error: 'Enter a name' };
    if ([...this.players.values()].some((x) => x !== p && x.name.toLowerCase() === name.toLowerCase())) return { error: 'That name is taken' };
    p.name = name;
    return { ok: true };
  }

  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (this.phase === 'lobby') this.removePlayer(id);
    else { p.connected = false; p.droppedAt = 0; this.onDisconnectedMidGame(); }
    this.ensureVip();
  }

  removePlayer(id) {
    this.players.delete(id);
    this.order = this.order.filter((x) => x !== id);
    this.hooks.sfx('leave');
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    p.droppedAt = Date.now();
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => {
      if (this.phase === 'lobby' && !p.connected && this.players.has(id)) {
        this.removePlayer(id);
        this.ensureVip();
        this.hooks.update();
      }
    }, 30000);
    this.onDisconnectedMidGame();
    this.ensureVip();
  }

  onDisconnectedMidGame() {
    if (this.phase === 'clue') this.checkAllIn();
    if (this.phase === 'write' || this.phase === 'lines') {
      // phones lock and reload: give them a moment to come back before the round moves on without them
      this.checkWritten(); this.checkLines();
      this.later(DROP_GRACE_MS + 20, () => { this.checkWritten(); this.checkLines(); });
    }
  }
  // connected, or dropped only moments ago
  present(id) {
    const p = this.players.get(id);
    return !!p && (p.connected || Date.now() - (p.droppedAt || 0) < DROP_GRACE_MS);
  }

  // ---------- lobby ----------
  updateSettings(s) {
    if (this.phase !== 'lobby') return;
    this.settings = sanitizeSettings({ ...this.settings, ...s,
      packs: { ...this.settings.packs, ...(s.packs || {}) },
      powerups: { ...this.settings.powerups, ...(s.powerups || {}) } });
    writeJson(this.files.settings, this.settings);
    if (this.tutorial) this.tutorial.step = Math.min(this.tutorial.step, this.tutorialCount() - 1);
  }

  writeCard(id, { left, right }) {
    const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    left = clean(left); right = clean(right);
    if (!left || !right) return { error: 'Fill in both ends' };
    if (left.toLowerCase() === right.toLowerCase()) return { error: 'The two ends must differ' };
    const card = { id: crypto.randomUUID(), left, right, author: this.name(id), authorId: id, at: Date.now() };
    this.playerCards.push(card);
    writeJson(this.files.cards, this.playerCards);
    return { ok: true };
  }

  deleteCard(cardId) {
    this.playerCards = this.playerCards.filter((c) => c.id !== cardId);
    writeJson(this.files.cards, this.playerCards);
  }

  // The "How to play" walkthrough runs in the lobby. The TV narrates each step and moves on by itself
  // ('auto', naming the step it finished, so a late or doubled message can't skip one); the TV and the
  // VIP can also step through it by hand or close it.
  tutorialCount() { return TUTORIAL.steps(this.settings).length; }
  tutorialAction(action, data = {}) {
    if (this.phase !== 'lobby') return;
    const n = this.tutorialCount();
    if (action === 'start') { this.tutorial = { step: 0, seq: (this.tutorial?.seq || 0) + 1 }; return; }
    const tu = this.tutorial;
    if (!tu) return;
    if (action === 'stop') { this.tutorial = null; return; }
    let step = tu.step;
    if (action === 'next') step++;
    else if (action === 'prev') step = Math.max(0, step - 1);
    else if (action === 'auto') { if (data.step !== tu.step || data.seq !== tu.seq) return; step++; }
    else return;
    if (step >= n) { this.tutorial = null; return; }
    tu.step = step;
    tu.seq++;
  }

  freshInventory() {
    const inv = {};
    for (const k of POWERUPS) if (this.settings.powerups[k]) inv[k] = 1;
    return inv;
  }

  canStart() { return this.connected().length >= 2 && this.buildRounds().length > 0 && this.poolSize() > 0; }

  buildRounds() {
    const s = this.settings, out = [];
    let n = 0;
    for (let i = 0; i < s.normalRounds; i++) out.push({ kind: 'normal', mult: 1, label: `Round ${++n}` });
    for (let i = 0; i < s.doubleRounds; i++) out.push({ kind: 'double', mult: 2, label: `Round ${++n}` });
    if (s.finale) out.push({ kind: 'finale', mult: 3, label: 'The Finale' });
    return out;
  }

  start() {
    if (this.phase !== 'lobby' || !this.canStart()) return;
    this.resetGame();
    this.rounds = this.buildRounds();
    for (const p of this.players.values()) { p.score = 0; p.inventory = this.freshInventory(); p.stats = newStats(); }
    this.nextRound();
  }

  // ---------- cards ----------
  pool() {
    const items = [];
    for (const [key, pack] of Object.entries(PACKS)) {
      if (!this.settings.packs[key]) continue;
      pack.cards.forEach(([left, right], i) => items.push({ key: `${key}:${i}`, left, right, pack: key, w: 1 }));
    }
    if (this.settings.packs.player) {
      for (const c of this.playerCards) items.push({ key: `p:${c.id}`, left: c.left, right: c.right, pack: 'player', author: c.author, w: PLAYER_CARD_WEIGHT });
    }
    return items;
  }
  poolSize() { return this.pool().length; }

  drawCard() {
    let items = this.pool().filter((c) => !this.usedCards.has(c.key));
    if (!items.length) { this.usedCards.clear(); items = this.pool(); }
    if (!items.length) return { left: 'Cold', right: 'Hot', pack: 'default' };
    const total = items.reduce((s, c) => s + c.w, 0);
    let r = Math.random() * total, pick = items[0];
    for (const c of items) { r -= c.w; if (r <= 0) { pick = c; break; } }
    this.usedCards.add(pick.key);
    const card = { left: pick.left, right: pick.right, pack: pick.pack, author: pick.author || null, about: null };
    if (card.left.includes('___') || card.right.includes('___')) {
      const who = rnd(this.connected())?.name || 'someone';
      card.about = who;
      card.left = card.left.split('___').join(who);
      card.right = card.right.split('___').join(who);
    }
    return card;
  }

  newTarget() { return Math.floor(Math.random() * 1000) / 10; } // anywhere, the very ends included

  // ---------- flow ----------
  get round() { return this.rounds[this.roundIdx]; }

  nextRound() {
    this.roundIdx++;
    if (this.roundIdx >= this.rounds.length) return this.finish();
    this.phase = 'intro';
    this.turn = null;
    this.introEndsAt = Date.now() + INTRO_MS;
    this.hooks.sfx('roundIntro');
    this.later(INTRO_MS, () => { if (this.phase === 'intro') this.startWrite(); });
  }

  // Every round runs the same way: everyone writes a clue for their own secret target at the same time
  // ('write'), then the clues are played one by one. In a regular round each player has their own card,
  // and each clue is guessed and revealed in turn ('clue' > 'reveal'). In the finale everyone shares one
  // card with a different target each, and places a line for every clue in one go ('lines') before the
  // reveals.
  startWrite() {
    this.phase = 'write';
    this.turn = null;
    const finale = this.round.kind === 'finale';
    this.book = {
      finale, card: finale ? this.drawCard() : null,
      entries: {}, endsAt: Date.now() + WRITE_MS, queue: [], idx: -1,
      lines: {}, locked: new Set(),
    };
    const ids = shuffle(this.connected().map((p) => p.id));
    const targets = finale ? spreadTargets(ids.length) : [];
    const twisted = new Set(finale || !this.settings.twists ? [] : ids.filter(() => Math.random() < TWIST_CHANCE)
      .slice(0, Math.max(1, Math.ceil(ids.length / 3)))); // most clues in a round stay twist-free
    ids.forEach((id, i) => this.addEntry(id, { target: targets[i], twist: twisted.has(id) ? this.rollTwist() : null }));
    const book = this.book;
    this.later(WRITE_MS, () => { if (this.phase === 'write' && this.book === book) this.endWrite(); });
  }

  rollTwist() {
    if (TWIST_SEQ.length) return TWIST_SEQ[(this.twistSeqIdx = (this.twistSeqIdx ?? -1) + 1) % TWIST_SEQ.length]; // testing aid
    // dealt from a shuffled bag: no twist comes back until all of them have been seen
    if (!this.twistBag.length) {
      this.twistBag = shuffle([...TWISTS]);
      if (this.twistBag[0] === this.lastTwist) this.twistBag.reverse();
    }
    return (this.lastTwist = this.twistBag.shift());
  }

  addEntry(id, { target, twist = null } = {}) {
    const b = this.book, band = twist === 'sniper' ? BAND / 2 : BAND;
    if (target === undefined) target = b.finale ? gapTarget(Object.values(b.entries).map((e) => e.target)) : this.newTarget();
    b.entries[id] = { card: b.card || this.drawCard(), target, band, twist, clue: emptyClue(), draft: '', done: false };
  }

  myEntry(id) { return this.phase === 'write' ? this.book.entries[id] : null; }

  // The clue is required: some text, at least one emoji, or something drawn
  hasClue(e) {
    if (e.twist === 'emoji') return e.clue.emoji.length > 0;
    if (e.twist === 'sketch') return e.clue.sketch.some((s) => s.length);
    return !!e.clue.text;
  }

  cleanClue(e, text) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) return { error: 'Type a clue first' };
    if (e.twist === 'oneword' && /\s/.test(text)) return { error: 'One word only!' };
    return { text: text.slice(0, e.twist === 'oneword' ? 24 : 60) };
  }

  submitClue(id, { text } = {}) {
    const e = this.myEntry(id);
    if (!e || e.done) return { error: 'Not now' };
    if (e.twist === 'emoji') { if (!this.hasClue(e)) return { error: 'Pick at least one emoji' }; }
    else if (e.twist === 'sketch') { if (!this.hasClue(e)) return { error: 'Draw something first' }; }
    else {
      const r = this.cleanClue(e, text);
      if (r.error) return r;
      e.clue.text = r.text;
    }
    e.done = true;
    this.hooks.sfx('submit');
    this.checkWritten();
    return { ok: true };
  }

  // Changed your mind? The clue can be reopened while others are still writing
  editClue(id) {
    const e = this.myEntry(id);
    if (e?.done) { e.done = false; e.draft = e.clue.text; }
  }

  // What's typed so far, so a clue still goes in if the clock runs out before Send
  draftClue(id, text) {
    const e = this.myEntry(id);
    if (e && !e.done) e.draft = String(text || '').slice(0, 60);
  }

  newCard(id) {
    const e = this.myEntry(id);
    if (!e || e.done || this.book.finale) return; // the finale's card belongs to everyone
    e.card = this.drawCard();
    e.target = this.newTarget();
    e.clue = emptyClue();
    e.draft = '';
    this.hooks.sfx('newCard');
  }

  setClueEmoji(id, list) {
    const e = this.myEntry(id);
    if (!e || e.done || e.twist !== 'emoji') return;
    e.clue.emoji = (Array.isArray(list) ? list : []).map((x) => String(x).slice(0, 16)).filter(Boolean).slice(0, 3);
  }

  sketch(id, msg) {
    const e = this.myEntry(id);
    if (!e || e.done || e.twist !== 'sketch') return;
    const sk = e.clue.sketch;
    if (msg?.clear) { e.clue.sketch = []; return; }
    if (msg?.undo) { sk.pop(); return; }
    const pts = (Array.isArray(msg?.pts) ? msg.pts : [])
      .filter((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(+n)))
      .map(([x, y]) => [clamp(+(+x).toFixed(4), 0, 1), clamp(+(+y).toFixed(4), 0, 1)])
      .slice(0, 200);
    if (!pts.length) return;
    let stroke = msg.newStroke ? null : sk[sk.length - 1];
    if (!stroke) {
      if (sk.length >= 300) return;
      stroke = [];
      sk.push(stroke);
    }
    if (stroke.length > 3000) return;
    stroke.push(...pts);
  }

  checkWritten() {
    if (this.phase !== 'write') return;
    const live = Object.keys(this.book.entries).filter((id) => this.present(id));
    if (live.length && live.every((id) => this.book.entries[id].done)) this.endWrite();
  }

  endWrite() {
    if (this.phase !== 'write') return;
    const b = this.book;
    for (const e of Object.values(b.entries)) {
      const typed = !e.done && this.cleanClue(e, e.draft).text;
      if (typed) e.clue.text = typed;
    }
    b.queue = shuffle(Object.keys(b.entries).filter((id) => this.hasClue(b.entries[id])));
    // two twists in a row feel like too much: reshuffle a few times to keep them apart
    const adjacent = () => b.queue.some((id, i) => i && b.entries[id].twist && b.entries[b.queue[i - 1]].twist);
    for (let i = 0; i < 30 && adjacent(); i++) shuffle(b.queue);
    b.idx = -1;
    if (b.finale && b.queue.length) this.startLines(); else this.nextClue();
  }

  nextClue() {
    const b = this.book;
    b.idx++;
    if (b.idx >= b.queue.length) return this.nextRound();
    const id = b.queue[b.idx], e = b.entries[id];
    this.beginTurn({ psychicId: id, card: e.card, twist: e.twist, target: e.target, band: e.band, clue: e.clue });
    if (b.finale) { // the lines are already placed: straight to the reveal
      for (const [pid, l] of Object.entries(b.lines)) if (pid !== id && l[id] !== undefined) this.turn.guesses[pid] = l[id];
      this.reveal();
    }
  }

  // ---------- finale: a line per clue ----------
  startLines() {
    const b = this.book;
    this.phase = 'lines';
    b.endsAt = Date.now() + LINES_MS(b.queue.length);
    this.later(LINES_MS(b.queue.length), () => { if (this.phase === 'lines' && this.book === b) this.endLines(); });
    this.checkLines();
  }

  linesFor(id) { return this.book.queue.filter((x) => x !== id); } // every clue but your own

  // values: { authorId: 0..100 }. Kept as a draft until locked, and used as it is if the clock runs out.
  setLines(id, values) {
    if (this.phase !== 'lines' || !this.players.has(id) || this.book.locked.has(id)) return;
    const mine = (this.book.lines[id] = this.book.lines[id] || {});
    for (const a of this.linesFor(id)) {
      const raw = values?.[a];
      if (typeof raw === 'number' && Number.isFinite(raw)) mine[a] = clamp(+raw.toFixed(1), 0, 100);
    }
  }

  lockLines(id, values) {
    if (this.phase !== 'lines' || !this.players.get(id)?.connected) return { error: 'Not now' };
    if (this.book.locked.has(id)) return { ok: true };
    this.setLines(id, values);
    if (this.linesFor(id).some((a) => this.book.lines[id]?.[a] === undefined)) return { error: 'Place a line for every clue' };
    this.book.locked.add(id);
    this.hooks.sfx('lock');
    this.checkLines();
    return { ok: true };
  }

  unlockLines(id) { if (this.phase === 'lines') this.book.locked.delete(id); }

  checkLines() {
    if (this.phase !== 'lines') return;
    const live = this.order.filter((id) => this.present(id) && this.linesFor(id).length);
    if (!live.length || live.every((id) => this.book.locked.has(id))) this.endLines();
  }

  endLines() {
    if (this.phase !== 'lines') return;
    this.phase = 'clue';
    this.nextClue();
  }

  // ---------- a clue's turn ----------
  beginTurn({ psychicId, card, twist = null, target, band = BAND, clue }) {
    this.turnNo++;
    this.turn = {
      no: this.turnNo,
      kind: this.round.kind,
      mult: this.round.mult,
      psychicId, card, twist, band, target, clue,
      guesses: {}, lockOrder: [], aims: {}, powers: {},
      rushEndsAt: null, results: null,
    };
    if (twist) {
      this.phase = 'twist';
      this.twistEndsAt = Date.now() + TWIST_MS;
      this.hooks.sfx('twist');
      const no = this.turnNo;
      this.later(TWIST_MS, () => { if (this.phase === 'twist' && this.turnNo === no) this.enterClue(); });
    } else this.enterClue();
  }

  enterClue() {
    this.phase = 'clue';
    if (this.turn.twist === 'rush') this.startRush();
  }

  startRush() {
    const t = this.turn, no = t.no;
    t.rushEndsAt = Date.now() + RUSH_MS;
    this.later(RUSH_MS, () => {
      if (this.phase !== 'clue' || this.turnNo !== no) return;
      for (const p of this.guessers()) {
        if (t.guesses[p.id] === undefined && t.aims[p.id] !== undefined) t.guesses[p.id] = t.aims[p.id];
      }
      this.hooks.sfx('timeUp');
      this.reveal();
    });
  }

  guessers() { return this.connected().filter((p) => p.id !== this.turn?.psychicId); }

  checkAllIn() {
    if (this.phase !== 'clue') return;
    const g = this.guessers();
    if (g.length && g.every((p) => this.turn.guesses[p.id] !== undefined)) this.reveal();
  }

  // ---------- turn actions ----------
  isPsychic(id) { return this.turn && this.turn.psychicId === id; }

  aim(id, value) {
    const t = this.turn;
    if (this.phase !== 'clue' || this.isPsychic(id) || !this.players.has(id)) return;
    const v = Number(value);
    if (!Number.isFinite(v)) return;
    t.aims[id] = clamp(+v.toFixed(1), 0, 100);
    this.pushAims();
  }

  peekers() {
    const t = this.turn;
    return t ? Object.entries(t.powers).filter(([, p]) => p.type === 'peek').map(([id]) => id) : [];
  }

  pushAims() {
    const ids = this.peekers();
    if (!ids.length) return;
    const t = this.turn, aims = {};
    for (const p of this.guessers()) {
      const v = t.guesses[p.id] ?? t.aims[p.id];
      if (v !== undefined) aims[p.id] = { v, locked: t.guesses[p.id] !== undefined };
    }
    this.hooks.aims(ids, aims);
  }

  lock(id, value) {
    const t = this.turn;
    if (this.phase !== 'clue' || this.isPsychic(id) || !this.players.get(id)?.connected) return;
    const v = Number(value);
    if (!Number.isFinite(v)) return;
    if (t.guesses[id] === undefined) t.lockOrder.push(id);
    t.guesses[id] = clamp(+v.toFixed(1), 0, 100);
    t.aims[id] = t.guesses[id];
    this.hooks.sfx('lock');
    this.pushAims();
    this.checkAllIn();
  }

  unlock(id) {
    const t = this.turn;
    if (this.phase !== 'clue' || t.guesses[id] === undefined) return;
    delete t.guesses[id];
    t.lockOrder = t.lockOrder.filter((x) => x !== id);
    this.pushAims();
  }

  usePower(id, type, payload = {}) {
    const t = this.turn, p = this.players.get(id);
    if (this.phase !== 'clue' || !p || t.kind === 'finale' || this.isPsychic(id)) return { error: 'Not now' };
    if (!POWERUPS.includes(type) || !this.settings.powerups[type]) return { error: 'Not available' };
    if (!(p.inventory[type] > 0)) return { error: 'Already used' };
    if (t.powers[id]) return { error: 'One power-up per clue' };
    const use = { type };
    if (type === 'eraser') {
      const v = Number(payload.value);
      if (!Number.isFinite(v)) return { error: 'Pick a spot' };
      use.value = clamp(+v.toFixed(1), ERASER_W / 2, 100 - ERASER_W / 2);
    }
    if (type === 'zone') use.zone = Math.min(2, Math.floor(t.target / (100 / 3))); // which third the 4 is in: 0, 1 or 2
    p.inventory[type]--;
    t.powers[id] = use;
    this.hooks.sfx('powerup');
    if (type === 'peek') this.pushAims();
    return { ok: true };
  }

  forceReveal() {
    if (this.phase === 'lines') return this.endLines();
    if (this.phase === 'twist') this.enterClue();
    if (this.phase === 'clue') this.reveal();
  }

  advance() {
    // TV / VIP / clue author "next" button, also used to skip a stuck turn
    if (this.phase === 'write') return this.endWrite();
    if (this.phase === 'lines') return this.endLines();
    if (this.phase === 'clue' || this.phase === 'reveal') return this.nextClue();
  }

  // ---------- reveal & scoring ----------
  reveal() {
    const t = this.turn;
    if (this.phase !== 'clue') return;
    const sniper = t.twist === 'sniper' ? 2 : 1;
    const ids = Object.keys(t.guesses);
    const rows = {};
    for (const id of ids) {
      const value = t.guesses[id];
      const base = pointsFor(distance(value, t.target), t.band) * sniper;
      rows[id] = { id, value, base, pts: base, erasedBy: null, doubled: false, rushBonus: 0 };
    }
    // erasers
    const erasers = Object.entries(t.powers).filter(([, u]) => u.type === 'eraser');
    for (const [by, u] of erasers) {
      for (const r of Object.values(rows)) {
        if (r.id !== by && Math.abs(r.value - u.value) <= ERASER_W / 2 && r.pts > 0) { r.pts = 0; r.erasedBy = by; }
        else if (r.id !== by && Math.abs(r.value - u.value) <= ERASER_W / 2) r.erasedBy = by;
      }
    }
    // double down
    for (const [by, u] of Object.entries(t.powers)) if (u.type === 'double' && rows[by]) { rows[by].pts *= 2; rows[by].doubled = true; }
    // rush: first to lock with points gets +1
    if (t.twist === 'rush') {
      const first = t.lockOrder.find((id) => rows[id] && rows[id].pts > 0);
      if (first) { rows[first].pts += 1; rows[first].rushBonus = 1; }
    }
    // clue-giver: what the average line scores
    let avg = null, psyPts = 0, mindMeld = false;
    if (ids.length) {
      avg = averageGuess(ids.map((id) => t.guesses[id]), t.target, t.band);
      psyPts = pointsFor(distance(avg, t.target), t.band) * sniper;
      if (ids.length >= 2 && ids.every((id) => rows[id].base > 0)) { mindMeld = true; psyPts += 2; }
    }
    const pts = {};
    for (const r of Object.values(rows)) pts[r.id] = r.pts;
    pts[t.psychicId] = (pts[t.psychicId] || 0) + psyPts;
    // round multiplier + apply
    const deltas = {};
    for (const [id, v] of Object.entries(pts)) {
      deltas[id] = v * t.mult;
      const p = this.players.get(id);
      if (p) p.score += deltas[id];
    }
    t.results = {
      avg, mindMeld,
      psychic: { id: t.psychicId, base: psyPts, pts: deltas[t.psychicId] || 0 },
      guesses: Object.values(rows).map((r) => ({ ...r, final: deltas[r.id] || 0 })),
      powers: Object.entries(t.powers).map(([by, u]) => ({ by, ...u })),
      deltas,
    };
    this.recordStats(t);
    this.phase = 'reveal';
  }

  recordStats(t) {
    const r = t.results;
    for (const g of r.guesses) {
      const s = this.players.get(g.id)?.stats;
      if (!s) continue;
      const dist = distance(g.value, t.target);
      s.guesses++;
      s.totalDist += dist;
      if (dist > s.wildest) s.wildest = dist;
      if (g.base >= 4 * (t.twist === 'sniper' ? 2 : 1)) s.bullseyes++;
      if (g.value >= 45 && g.value <= 55) s.fence++;
      if (g.erasedBy) s.victim++;
    }
    const ps = this.players.get(t.psychicId)?.stats;
    if (ps && r.avg !== null) { ps.clueTurns++; ps.cluePts += r.psychic.base; }
    this.history.push({ guesses: { ...t.guesses }, target: t.target });
  }

  // ---------- end ----------
  finish() {
    this.clearTimers();
    this.phase = 'final';
    this.turn = null;
    this.awards = this.computeAwards();
    this.hooks.sfx('fanfare');
  }

  computeAwards() {
    const ps = [...this.players.values()].filter((p) => p.stats);
    const awards = [];
    // Mind Meld: closest pair on average
    let best = null;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      let sum = 0, n = 0;
      for (const h of this.history) {
        const a = h.guesses[ps[i].id], b = h.guesses[ps[j].id];
        if (a !== undefined && b !== undefined) { sum += Math.abs(a - b); n++; }
      }
      if (n >= 2 && (!best || sum / n < best.d)) best = { d: sum / n, a: ps[i], b: ps[j] };
    }
    if (best) awards.push({ key: 'mindmeld', title: 'Mind Meld', who: `${best.a.name} & ${best.b.name}`, ids: [best.a.id, best.b.id], note: 'needles nearly touching all game' });
    const top = (fn, min = 0) => {
      const c = ps.map((p) => ({ p, v: fn(p.stats) })).filter((x) => x.v > min).sort((a, b) => b.v - a.v);
      return c[0] || null;
    };
    const wild = top((s) => s.wildest, 25);
    if (wild) awards.push({ key: 'wildest', title: 'Wildest Guess', who: wild.p.name, ids: [wild.p.id], note: `missed by ${Math.round(wild.v)} — bold` });
    const clue = top((s) => (s.clueTurns ? s.cluePts / s.clueTurns : 0), 0);
    if (clue) awards.push({ key: 'clue', title: 'Best Clue-Giver', who: clue.p.name, ids: [clue.p.id], note: 'the crowd always got it' });
    const victim = top((s) => s.victim, 0);
    if (victim) awards.push({ key: 'victim', title: 'Biggest Victim', who: victim.p.name, ids: [victim.p.id], note: `targeted ${victim.v}×` });
    const bulls = top((s) => s.bullseyes, 0);
    if (bulls && awards.length < 4) awards.push({ key: 'bullseye', title: 'Sharpshooter', who: bulls.p.name, ids: [bulls.p.id], note: `${bulls.v} bullseye${bulls.v > 1 ? 's' : ''}` });
    const fence = top((s) => s.fence, 1);
    if (fence && awards.length < 4) awards.push({ key: 'fence', title: 'Fence Sitter', who: fence.p.name, ids: [fence.p.id], note: 'loves the middle' });
    return awards.slice(0, 4);
  }

  backToLobby() {
    this.resetGame();
    for (const id of [...this.order]) if (!this.players.get(id).connected) this.removePlayer(id);
    this.ensureVip();
  }

  // ---------- views ----------
  view(forId, isTv) {
    const t = this.turn, now = Date.now();
    const revealed = this.phase === 'reveal';
    const me = forId ? this.players.get(forId) : null;
    const round = this.round;
    const v = {
      phase: this.phase,
      now,
      you: forId || null,
      isTv: !!isTv,
      vipId: this.vipId,
      settings: this.settings,
      canStart: this.canStart(),
      poolSize: this.poolSize(),
      playerCardCount: this.playerCards.length,
      myCardCount: forId ? this.playerCards.filter((c) => c.authorId === forId).length : 0,
      players: this.order.map((id) => {
        const p = this.players.get(id);
        return {
          id, name: p.name, color: p.color, score: p.score, connected: p.connected,
          locked: !!(t && t.guesses[id] !== undefined),
          writing: !!this.book?.entries[id],
          written: !!this.book?.entries[id]?.done,
          placed: !!this.book?.locked.has(id),
        };
      }),
      round: round ? { idx: this.roundIdx, total: this.rounds.length, ...round } : null,
      rounds: this.rounds.map((r) => r.kind),
      turnInRound: this.book ? this.book.idx + 1 : 0,
      turnsInRound: this.book ? this.book.queue.length : 0,
      introEndsAt: this.introEndsAt,
      twistEndsAt: this.twistEndsAt,
      inventory: me ? me.inventory : null,
      awards: this.awards,
      tutorial: this.tutorial ? { ...this.tutorial, count: this.tutorialCount() } : null,
    };
    if (forId === this.vipId) v.playerCards = this.playerCards.map((c) => ({ id: c.id, left: c.left, right: c.right, author: c.author }));
    if (t) {
      const isPsy = forId === t.psychicId;
      const myPower = forId ? t.powers[forId] || null : null;
      v.turn = {
        no: t.no, kind: t.kind, mult: t.mult, psychicId: t.psychicId, card: t.card, twist: t.twist, band: t.band,
        target: revealed || isPsy ? t.target : null,
        clue: t.clue,
        lockedCount: Object.keys(t.guesses).length,
        guesserCount: this.guessers().length,
        myGuess: forId ? t.guesses[forId] ?? null : null,
        myAim: forId ? t.aims[forId] ?? null : null,
        myPower,
        rushEndsAt: t.rushEndsAt,
        results: revealed ? t.results : null,
        eraserWidth: ERASER_W,
        powerCount: Object.keys(t.powers).length,
        shown: !!t.shown,
      };
    }
    const b = this.book;
    if (this.phase === 'write') {
      const e = forId ? b.entries[forId] : null; // only ever your own card, target and clue
      v.write = {
        endsAt: b.endsAt, finale: b.finale, card: b.card,
        mine: e ? { card: e.card, target: e.target, band: e.band, twist: e.twist, clue: e.clue, draft: e.draft, done: e.done } : null,
      };
    }
    if (this.phase === 'lines') {
      v.lines = {
        endsAt: b.endsAt, card: b.card,
        clues: b.queue.map((id) => ({ id, text: b.entries[id].clue.text })),
        mine: (forId && b.lines[forId]) || {},
        myTarget: (forId && b.entries[forId]?.target) ?? null,
        locked: !!forId && b.locked.has(forId),
      };
    }
    return v;
  }
}

const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 14);
const emptyClue = () => ({ text: '', emoji: [], sketch: [] });

// Finale targets: n spots around the (circular) dial, in random order, kept as far apart as fits so that
// no two players are after the same slice.
function spreadTargets(n) {
  const gap = Math.min(BAND * 7, 85 / n);
  const slack = 100 - gap * n, start = Math.random() * 100;
  const cuts = Array.from({ length: n }, () => Math.random() * slack).sort((a, b) => a - b);
  return shuffle(cuts.map((c, i) => Math.floor(wrap(start + c + i * gap) * 10) / 10));
}
// ...and one more for a late joiner: the middle of the widest gap left
function gapTarget(taken) {
  const xs = [...taken].sort((a, b) => a - b);
  if (!xs.length) return spreadTargets(1)[0];
  const gaps = xs.map((x, i) => ({ x, room: i + 1 < xs.length ? xs[i + 1] - x : xs[0] + 100 - x }));
  const g = gaps.sort((a, b) => b.room - a.room)[0];
  return Math.floor(wrap(g.x + g.room / 2) * 10) / 10;
}

function newStats() {
  return { guesses: 0, totalDist: 0, wildest: 0, bullseyes: 0, fence: 0, victim: 0, clueTurns: 0, cluePts: 0 };
}

module.exports = { Game, BAND, POWERUPS, TWISTS, spreadTargets, gapTarget, pointsFor, distance, averageGuess };
