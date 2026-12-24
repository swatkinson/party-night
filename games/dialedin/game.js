// Dialed In — game engine (pure state machine; server.js wires sockets)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TUTORIAL = require('./public/js/tutorial');

const PACKS = {
  default: { label: 'Default', cards: require('./cards/default') },
  christmas: { label: 'Christmas', cards: require('./cards/christmas') },
};


const BAND = 3.6;               // width of one scoring band (dial is 0..100)
const ERASER_W = 7;             // width of an eraser sliver
const TWIST_CHANCE = process.env.DIALED_TWIST_CHANCE ? +process.env.DIALED_TWIST_CHANCE : 0.25;
const TWISTS = ['emoji', 'sketch', 'sniper', 'rush', 'oneword'];
const TWIST_SEQ = (process.env.DIALED_TWIST_SEQ || '').split(',').filter((t) => TWISTS.includes(t.trim())).map((t) => t.trim());
const POWERUPS = ['double', 'eraser', 'peek', 'steal'];
const SPEED = Number(process.env.DIALED_SPEED) || 1; // tests: DIALED_SPEED=0.02
const RUSH_MS = 30000 * SPEED;
const FINALE_WRITE_MS = 75000 * SPEED;
const INTRO_MS = 4200 * SPEED;
const TWIST_MS = 5600 * SPEED;
const PLAYER_CARD_WEIGHT = 3;
const MAX_PLAYERS = 12;
const COLORS = ['#EE6A3A', '#D9467A', '#3D6CD6', '#8A55C9', '#3C9A5A', '#D99A12',
  '#C2452D', '#2BA3B5', '#7C8A2A', '#B5578F', '#5A6B8C', '#E0784F'];

const DEFAULT_SETTINGS = {
  packs: { default: true, christmas: true, player: true },
  normalRounds: 1,
  doubleRounds: 1,
  finale: true,
  twists: true,
  powerups: { double: true, eraser: true, peek: true, steal: true },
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
function pointsFor(dist, band) {
  if (dist <= band / 2) return 4;
  if (dist <= band * 1.5) return 3;
  if (dist <= band * 2.5) return 2;
  return 0;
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
    this.hooks = hooks; // { update(), sketch(delta), aims(peekerIds, aims), sfx(name) }
    this.files = { settings: path.join(dataDir, 'settings.json'), cards: path.join(dataDir, 'player-cards.json') };
    this.players = new Map();
    this.order = [];
    this.vipId = null;
    this.settings = sanitizeSettings(readJson(this.files.settings, DEFAULT_SETTINGS));
    this.playerCards = readJson(this.files.cards, []);
    this.timers = new Set();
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
    this.roundOrder = [];
    this.turnIdx = -1;
    this.turnNo = 0;
    this.turn = null;
    this.lastTwist = false;
    this.usedCards = new Set();
    this.finale = null;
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
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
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
    return { playerId: p.id };
  }

  leave(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (this.phase === 'lobby') this.removePlayer(id);
    else { p.connected = false; this.onDisconnectedMidGame(id); }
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
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => {
      if (this.phase === 'lobby' && !p.connected && this.players.has(id)) {
        this.removePlayer(id);
        this.ensureVip();
        this.hooks.update();
      }
    }, 30000);
    this.onDisconnectedMidGame(id);
    this.ensureVip();
  }

  onDisconnectedMidGame(id) {
    if (this.phase === 'clue') {
      if (id === this.turn.psychicId) {
        const no = this.turnNo;
        this.later(20000, () => {
          if (this.phase === 'clue' && this.turnNo === no && !this.players.get(id)?.connected) this.advance();
        });
      } else this.checkAllIn();
    }
    if (this.phase === 'finaleWrite') this.checkFinaleWritten();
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
    if (s.finale) out.push({ kind: 'finale', mult: 2, label: 'The Finale' });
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

  newTarget(band) { return +(band * 2.5 + Math.random() * (100 - band * 5)).toFixed(1); }

  // ---------- flow ----------
  get round() { return this.rounds[this.roundIdx]; }

  nextRound() {
    this.roundIdx++;
    if (this.roundIdx >= this.rounds.length) return this.finish();
    this.phase = 'intro';
    this.turn = null;
    this.introEndsAt = Date.now() + INTRO_MS;
    this.hooks.sfx('roundIntro');
    this.later(INTRO_MS, () => {
      if (this.phase !== 'intro') return;
      if (this.round.kind === 'finale') this.startFinaleWrite();
      else {
        this.roundOrder = this.connected().map((p) => p.id);
        this.turnIdx = -1;
        this.nextTurn();
      }
    });
  }

  nextTurn() {
    while (true) {
      this.turnIdx++;
      if (this.turnIdx >= this.roundOrder.length) return this.nextRound();
      const p = this.players.get(this.roundOrder[this.turnIdx]);
      if (p && p.connected) break;
    }
    let twist = this.settings.twists && !this.lastTwist && Math.random() < TWIST_CHANCE ? rnd(TWISTS) : null;
    if (twist && TWIST_SEQ.length) twist = TWIST_SEQ[(this.twistSeqIdx = (this.twistSeqIdx || 0) + 1) % TWIST_SEQ.length]; // testing aid
    this.lastTwist = !!twist;
    this.beginTurn({ psychicId: this.roundOrder[this.turnIdx], card: this.drawCard(), twist });
  }

  beginTurn({ psychicId, card, twist, target, clueText }) {
    this.turnNo++;
    const band = twist === 'sniper' ? BAND / 2 : BAND;
    this.turn = {
      no: this.turnNo,
      kind: this.round.kind,
      mult: this.round.mult,
      psychicId, card, twist, band,
      target: target ?? this.newTarget(band),
      clue: { text: clueText || '', emoji: [], sketch: [] },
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
    this.startRushIfReady();
  }

  // The clue is required: a typed clue, at least one emoji, or some of a sketch. Nobody can lock in
  // before it's there (they can still move their needle).
  clueReady(t = this.turn) {
    if (!t) return false;
    if (t.kind === 'finale') return true;
    if (t.twist === 'emoji') return t.clue.emoji.length > 0;
    if (t.twist === 'sketch') return t.clue.sketch.some((s) => s.length);
    return !!t.clue.text;
  }

  // Rush's 30 seconds start once the clue is up, so typing it doesn't eat the guessers' time
  startRushIfReady() {
    const t = this.turn;
    if (this.phase !== 'clue' || t.twist !== 'rush' || t.rushEndsAt || !this.clueReady()) return;
    t.rushEndsAt = Date.now() + RUSH_MS;
    const no = t.no;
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

  newCard(id) {
    const t = this.turn;
    if (this.phase !== 'clue' || !this.isPsychic(id) || t.kind === 'finale') return;
    if (Object.keys(t.guesses).length || this.clueReady()) return;
    t.card = this.drawCard();
    t.target = this.newTarget(t.band);
    t.clue = { text: '', emoji: [], sketch: [] };
    this.hooks.sketch({ clear: true });
    this.hooks.sfx('newCard');
  }

  setClueText(id, text) {
    const t = this.turn;
    if (this.phase !== 'clue' || !this.isPsychic(id) || t.kind === 'finale') return { error: 'Not now' };
    if (t.twist === 'emoji' || t.twist === 'sketch') return { error: 'Not this turn' };
    if (Object.keys(t.guesses).length) return { error: 'Guesses are already in' };
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) return { error: 'Type a clue first' };
    if (t.twist === 'oneword') {
      if (!text) return { error: 'Type your word' };
      if (/\s/.test(text)) return { error: 'One word only!' };
      text = text.slice(0, 24);
    } else text = text.slice(0, 60);
    t.clue.text = text;
    this.hooks.sfx('submit');
    this.startRushIfReady();
    return { ok: true };
  }

  setClueEmoji(id, list) {
    const t = this.turn;
    if (this.phase !== 'clue' || !this.isPsychic(id) || t.twist !== 'emoji') return;
    if (Object.keys(t.guesses).length) return;
    t.clue.emoji = (Array.isArray(list) ? list : []).map((e) => String(e).slice(0, 16)).slice(0, 3);
  }

  sketch(id, msg) {
    const t = this.turn;
    if (this.phase !== 'clue' || !this.isPsychic(id) || t.twist !== 'sketch') return;
    const was = this.clueReady();
    this.sketchStroke(t, msg);
    if (this.clueReady() !== was) this.hooks.update(); // guessers can lock in once there's a drawing
  }

  sketchStroke(t, msg) {
    if (msg?.clear) { t.clue.sketch = []; this.hooks.sketch({ clear: true }); return; }
    if (msg?.undo) { t.clue.sketch.pop(); this.hooks.sketch({ undo: true }); return; }
    const pts = (Array.isArray(msg?.pts) ? msg.pts : [])
      .filter((p) => Array.isArray(p) && p.length === 2)
      .map(([x, y]) => [clamp(+(+x).toFixed(4), 0, 1), clamp(+(+y).toFixed(4), 0, 1)])
      .slice(0, 200);
    if (!pts.length) return;
    let stroke = msg.newStroke ? null : t.clue.sketch[t.clue.sketch.length - 1];
    if (!stroke) {
      if (t.clue.sketch.length >= 300) return;
      stroke = [];
      t.clue.sketch.push(stroke);
    }
    if (stroke.length > 3000) return;
    stroke.push(...pts);
    this.hooks.sketch({ newStroke: !!msg.newStroke, pts });
  }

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
    if (!this.clueReady()) return { error: 'Wait for the clue' };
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
    if (t.powers[id]) return { error: 'One power-up per turn' };
    const use = { type };
    if (type === 'eraser') {
      const v = Number(payload.value);
      if (!Number.isFinite(v)) return { error: 'Pick a spot' };
      use.value = clamp(+v.toFixed(1), ERASER_W / 2, 100 - ERASER_W / 2);
    }
    if (type === 'steal') {
      if (!payload.victim || payload.victim === id || !this.players.has(payload.victim)) return { error: 'Pick a player' };
      use.victim = payload.victim;
    }
    p.inventory[type]--;
    t.powers[id] = use;
    this.hooks.sfx('powerup');
    if (type === 'peek') this.pushAims();
    return { ok: true };
  }

  forceReveal() {
    if (this.phase === 'twist') this.enterClue();
    if (this.phase === 'clue') this.reveal();
  }

  advance() {
    // TV / VIP / clue-giver "next" button, also used to skip a stuck turn
    if (this.phase === 'intro' || this.phase === 'twist') return;
    if (this.phase === 'clue' && this.turn.kind !== 'finale') return this.nextTurn();
    if (this.phase === 'clue') return this.nextFinaleClue();
    if (this.phase === 'reveal') return this.turn.kind === 'finale' ? this.nextFinaleClue() : this.nextTurn();
    if (this.phase === 'finaleWrite') return this.endFinaleWrite();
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
      const base = pointsFor(Math.abs(value - t.target), t.band) * sniper;
      rows[id] = { id, value, base, pts: base, erasedBy: null, doubled: false, rushBonus: 0, stolen: 0, stoleGain: 0 };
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
      avg = +(ids.reduce((s, id) => s + t.guesses[id], 0) / ids.length).toFixed(1);
      psyPts = pointsFor(Math.abs(avg - t.target), t.band) * sniper;
      if (ids.length >= 2 && ids.every((id) => rows[id].base > 0)) { mindMeld = true; psyPts += 2; }
    }
    const pts = {};
    for (const r of Object.values(rows)) pts[r.id] = r.pts;
    pts[t.psychicId] = (pts[t.psychicId] || 0) + psyPts;
    // steals (sequential, half rounded up of victim's current turn points)
    const steals = [];
    for (const [by, u] of Object.entries(t.powers)) {
      if (u.type !== 'steal') continue;
      const have = pts[u.victim] || 0;
      const take = Math.ceil(have / 2);
      pts[u.victim] = have - take;
      pts[by] = (pts[by] || 0) + take;
      if (rows[u.victim]) rows[u.victim].stolen += take;
      if (rows[by]) rows[by].stoleGain += take;
      steals.push({ by, victim: u.victim, amount: take * t.mult });
    }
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
      steals, deltas,
    };
    this.recordStats(t);
    this.phase = 'reveal';
  }

  recordStats(t) {
    const r = t.results;
    for (const g of r.guesses) {
      const s = this.players.get(g.id)?.stats;
      if (!s) continue;
      const dist = Math.abs(g.value - t.target);
      s.guesses++;
      s.totalDist += dist;
      if (dist > s.wildest) s.wildest = dist;
      if (g.base >= 4 * (t.twist === 'sniper' ? 2 : 1)) s.bullseyes++;
      if (g.value >= 45 && g.value <= 55) s.fence++;
      if (g.erasedBy) s.victim++;
    }
    for (const st of r.steals) { const s = this.players.get(st.victim)?.stats; if (s) s.victim++; }
    const ps = this.players.get(t.psychicId)?.stats;
    if (ps && r.avg !== null) { ps.clueTurns++; ps.cluePts += r.psychic.base; }
    this.history.push({ guesses: { ...t.guesses }, target: t.target });
  }

  // ---------- finale ----------
  startFinaleWrite() {
    this.phase = 'finaleWrite';
    this.turn = null;
    this.finale = { entries: {}, endsAt: Date.now() + FINALE_WRITE_MS, queue: [], idx: -1 };
    for (const p of this.connected()) {
      this.finale.entries[p.id] = { card: this.drawCard(), target: this.newTarget(BAND), clue: null };
    }
    this.later(FINALE_WRITE_MS, () => { if (this.phase === 'finaleWrite') this.endFinaleWrite(); });
  }

  finaleClue(id, text) {
    if (this.phase !== 'finaleWrite') return { error: 'Not now' };
    const e = this.finale.entries[id];
    if (!e) return { error: 'You joined too late for the finale' };
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!text) return { error: 'Write a clue' };
    e.clue = text;
    this.hooks.sfx('submit');
    this.checkFinaleWritten();
    return { ok: true };
  }

  finaleReroll(id) {
    if (this.phase !== 'finaleWrite') return;
    const e = this.finale.entries[id];
    if (!e || e.clue) return;
    e.card = this.drawCard();
    e.target = this.newTarget(BAND);
  }

  checkFinaleWritten() {
    if (this.phase !== 'finaleWrite') return;
    const live = this.connected().filter((p) => this.finale.entries[p.id]);
    if (live.length && live.every((p) => this.finale.entries[p.id].clue)) this.endFinaleWrite();
  }

  endFinaleWrite() {
    this.finale.queue = shuffle(Object.keys(this.finale.entries).filter((id) => this.finale.entries[id].clue));
    this.finale.idx = -1;
    this.nextFinaleClue();
  }

  nextFinaleClue() {
    const f = this.finale;
    while (true) {
      f.idx++;
      if (f.idx >= f.queue.length) return this.finish();
      if (this.players.has(f.queue[f.idx])) break;
    }
    const id = f.queue[f.idx], e = f.entries[id];
    this.beginTurn({ psychicId: id, card: e.card, twist: null, target: e.target, clueText: e.clue });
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
          finaleWritten: !!(this.finale?.entries[id]?.clue),
          inFinale: !!this.finale?.entries[id],
        };
      }),
      round: round ? { idx: this.roundIdx, total: this.rounds.length, ...round } : null,
      rounds: this.rounds.map((r) => r.kind),
      turnInRound: round && round.kind !== 'finale' ? this.turnIdx + 1 : this.finale ? this.finale.idx + 1 : 0,
      turnsInRound: round && round.kind !== 'finale' ? this.roundOrder.length : this.finale ? this.finale.queue.length : 0,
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
        clueReady: this.clueReady(t),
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
    if (this.phase === 'finaleWrite' && this.finale) {
      const e = forId ? this.finale.entries[forId] : null;
      v.finale = {
        endsAt: this.finale.endsAt,
        mine: e ? { card: e.card, target: e.target, clue: e.clue, band: BAND } : null,
      };
    }
    return v;
  }
}

function newStats() {
  return { guesses: 0, totalDist: 0, wildest: 0, bullseyes: 0, fence: 0, victim: 0, clueTurns: 0, cluePts: 0 };
}

module.exports = { Game, BAND, POWERUPS, TWISTS };
