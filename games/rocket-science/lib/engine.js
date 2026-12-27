// The rules of Rocket Science, with no sockets, pages or real clock in them. server.js feeds it what
// players do and sends out its views; tools/simulate.js plays whole games through it in virtual time.
//
// Everything is a "step" (ready, route, question, shop…). enter() starts one, gives it a time limit and
// says what happens when that runs out, so nobody can freeze the game by walking away.
const Board = require('../public/board');
const formats = require('./formats');
const { shuffle } = require('./formats/util');
const { Deck, statements } = require('./deck');
const { inMemory } = require('./history');

const MAX_PLAYERS = 8;
const MAX_PEOPLE = 24; // players and spectators
const NAME_MAX = 14;
const COLORS = 8;
const HAND = 3;
const LIGHTS = 10;
const REACH = 6; // how far a black hole can be placed, or a showdown's loser thrown

// Prices are starting guesses: tune them here (and run tools/simulate.js)
const POWERS = {
  half: { name: 'Half-Life', cost: 3, text: 'Removes half the wrong possibilities from your question' },
  reroute: { name: 'Reroute', cost: 4, text: 'Swaps your question for another from the same pack' },
  tank: { name: 'Spare Tank', cost: 4, text: '+20 seconds of oxygen' },
  double: { name: 'Double Burn', cost: 5, text: 'Roll two dice and move the total' },
  hole: { name: 'Black Hole', cost: 5, text: 'Place it up to 6 steps away. It stops the next other player to reach it' },
  wormhole: { name: 'Wormhole', cost: 12, text: 'Swap places with any player' },
};
const CHEAPEST = Math.min(...Object.values(POWERS).map((p) => p.cost));
// 12 cards: two-thirds are power-ups
const EVENT_BAG = [...Array(8).fill('salvage'), 'lightning', 'meteor', 'storm', 'junk'];

// All in ms. Tests and the simulation can pass their own.
const TIMING = {
  packs: 9000, order: 5000, tutorial: 9000, turn: 2200, explain: 12000,
  idle: 30000, roll: 1700, perStep: 340, moveEnd: 500, swap: 1800,
  lead: 1500, planetLead: 3000, load: 9000,
  oxygen: 90000, tank: 20000, closing: 4000, reveal: 5500, fact: 8000, wrap: 2600, skipAfter: 1200,
  relic: 5200, ready: 8000, event: 4500,
  lightning: 10000, meteor: 20000, showdown: 20000, showdownReveal: 8000,
  launchIntro: 5000, launch: 60000, launchResult: 7000,
  gone: 15000, goneAgain: 3000,
};

const RULES = ['lobby', 'playing', 'over'];

class Game {
  // clock: { now(), set(fn, ms) → handle, clear(handle) }. prepare(q): a promise that resolves once a
  // question's media is ready to play. canPlayAudio(): whether a TV has its sound on.
  constructor({ packs, showdown, clock, rng = Math.random, history = inMemory(), prepare = () => Promise.resolve(), canPlayAudio = () => true, onChange = () => {}, timing = {} }) {
    Object.assign(this, { library: packs, showdownDeck: showdown, clock, rng, history, prepare, canPlayAudio, onChange });
    this.timing = { ...TIMING, ...timing };
    this.phase = RULES[0];
    this.players = []; // in turn order once a game starts
    this.spectators = [];
    this.vipId = null;
    this.settings = { relics: 6 };
    this.nextPid = 1;
    this.seq = 0;
    this.step = null;
  }

  // ---------- people ----------
  player(pid) { return this.players.find((p) => p.pid === pid); }
  person(pid) { return this.player(pid) || this.spectators.find((p) => p.pid === pid); }
  get active() { return this.players[this.turnIndex]; }
  others() { return this.players.filter((p) => p !== this.active); }
  anyone() { return this.players.some((p) => p.connected); }

  join(name) {
    name = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (!name) return { error: 'Type your name' };
    const all = [...this.players, ...this.spectators];
    if (all.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name' };
    if (all.length >= MAX_PEOPLE) return { error: 'The ship is full' };
    const p = { pid: `p${this.nextPid++}`, name, connected: true, color: null, favs: [] };
    if (this.phase === 'lobby' && this.players.length < MAX_PLAYERS) this.seat(p);
    else this.spectators.push(p);
    this.changed();
    return { pid: p.pid };
  }
  seat(p) {
    const free = Array.from({ length: COLORS }, (_, i) => i).filter((c) => !this.players.some((x) => x.color === c));
    p.color = free.includes(p.color) ? p.color : free[0];
    this.players.push(p);
  }
  setConnected(pid, yes) {
    const p = this.person(pid);
    if (!p || p.connected === yes) return;
    p.connected = yes;
    p.goneAt = yes ? null : this.clock.now();
    if (this.phase === 'playing') {
      this.watchActive();
      if (!yes) this.checkAllIn();
    }
    this.changed();
  }
  remove(pid) { // lobby only: someone who left and didn't come back
    if (this.phase === 'playing') return;
    this.players = this.players.filter((p) => p.pid !== pid);
    this.spectators = this.spectators.filter((p) => p.pid !== pid);
    this.fillSeats();
    this.changed();
  }
  fillSeats() {
    if (this.phase !== 'lobby') return;
    while (this.players.length < MAX_PLAYERS && this.spectators.length) this.seat(this.spectators.shift());
  }
  changed() {
    const vip = this.person(this.vipId);
    if (!vip?.connected) this.vipId = (this.players.find((p) => p.connected) || this.spectators.find((p) => p.connected))?.pid || null;
    this.onChange();
  }

  // ---------- what people can do ----------
  // pid is null for the TV. boss: the VIP or the TV. Returns { ok } or { error }; never throws on bad input.
  act(pid, type, data) {
    data = data && typeof data === 'object' ? data : {};
    const boss = pid === null || pid === this.vipId;
    const p = pid === null ? null : this.player(pid);
    if (!Object.hasOwn(ACTIONS, type)) return { error: 'Unknown action' };
    const a = ACTIONS[type];
    if (a.phase && a.phase !== this.phase) return { error: 'Not now' };
    if (a.boss && !boss) return { error: 'Only the VIP can do that' };
    if (a.player && !p) return { error: 'You joined mid-game: you can play in the next one' };
    if (a.turn && p !== this.active) return { error: "It's not your turn" };
    if (a.step && !a.step.includes(this.step)) return { error: 'Not now' };
    const r = a.run.call(this, { pid, p, data, boss });
    if (!r?.error) this.changed();
    return r || { ok: true };
  }

  // ---------- steps and time ----------
  enter(step, ms, next, info = {}) {
    this.step = step;
    this.seq++;
    this.info = info;
    this.startedAt = this.clock.now();
    this.arm(ms, next);
    this.watchActive();
    this.changed();
  }
  arm(ms, next) {
    this.clock.clear(this.timer);
    this.next = next;
    this.endsAt = this.clock.now() + ms;
    this.timer = this.clock.set(() => {
      if (!this.anyone()) return this.arm(5000, next); // everyone's gone: wait for them
      this.go();
    }, ms);
  }
  go() { const f = this.next; this.next = null; this.clock.clear(this.timer); if (f) { f(); this.changed(); } }

  // If the active player vanishes while the game waits for them, give them a moment and then pass the turn
  watchActive() {
    this.clock.clear(this.goneTimer);
    if (this.phase !== 'playing' || !this.active || this.active.connected || !this.waitingForActive()) return;
    const ms = Math.max(this.timing.goneAgain, (this.active.goneAt ?? 0) + this.timing.gone - this.clock.now());
    this.goneTimer = this.clock.set(() => {
      if (!this.active || this.active.connected || !this.waitingForActive()) return;
      if (!this.anyone()) return this.watchActive();
      if (this.step === 'question') this.lockActive(undefined);
      else if (this.step === 'launch') this.launchOver();
      else this.endTurn();
      this.changed();
    }, ms);
  }
  waitingForActive() {
    if (this.step === 'question') return this.q.kind === 'turn' && !this.q.closing;
    return ['ready', 'route', 'shop', 'challenge', 'launch'].includes(this.step);
  }
  stop() { this.clock.clear(this.timer); this.clock.clear(this.goneTimer); }

  // The first time something comes up, the TV explains it
  explain(topic, then) {
    if (this.explained.has(topic)) return then();
    this.explained.add(topic);
    this.enter('explain', this.timing.explain, then, { topic });
  }

  // ---------- starting a game ----------
  // The six most-favourited packs. Ties go first to a pack liked by someone with none of theirs in yet,
  // then to chance. With no favourites left it's all chance.
  choosePacks() {
    const votes = (id) => this.players.filter((p) => p.favs.includes(id));
    let left = shuffle(this.library, this.rng);
    const chosen = [];
    while (chosen.length < 6 && left.length) {
      const top = Math.max(...left.map((k) => votes(k.id).length));
      const tied = left.filter((k) => votes(k.id).length === top);
      const has = (p) => chosen.some((k) => p.favs.includes(k.id));
      const pick = tied.find((k) => votes(k.id).some((p) => !has(p))) || tied[0];
      chosen.push(pick);
      left = left.filter((k) => k !== pick);
    }
    return shuffle(chosen, this.rng); // which colour each pack gets
  }

  start() {
    if (this.players.length < 2) return { error: 'You need at least 2 players' };
    if (this.library.length < 6) return { error: 'There are fewer than six question packs' };
    this.phase = 'playing';
    this.packs = this.choosePacks();
    this.players = shuffle(this.players, this.rng);
    for (const p of this.players) {
      Object.assign(p, {
        pos: Board.HUB, relics: [], dust: 0, powers: [], lights: Array(LIGHTS).fill(false), retry: false, ready: false,
        stats: { right: 0, along: 0, asked: 0, annoying: 0, oxygen: 0, showdowns: 0 },
      });
    }
    this.deck = new Deck({ packs: this.packs, showdown: this.showdownDeck, history: this.history, rng: this.rng });
    this.packStats = Object.fromEntries(this.packs.map((k) => [k.id, { asked: 0, right: 0 }]));
    this.holes = []; // { tile, owner: pid | null }
    this.eventBag = [];
    this.explained = new Set();
    this.turnIndex = 0;
    this.turnNumber = 0;
    this.stormUntil = -1;
    this.q = null;
    this.duel = null;
    this.launch = null;
    this.winner = null;
    this.startedGameAt = this.clock.now();
    this.enter('packs', this.timing.packs, () => this.enter('order', this.timing.order, () => this.tutorial(0)));
    return { ok: true };
  }
  tutorial(page) {
    if (page >= 3) return this.beginTurn();
    this.enter('tutorial', this.timing.tutorial, () => this.tutorial(page + 1), { page });
  }

  // ---------- a turn ----------
  beginTurn() {
    this.oxygen = this.timing.oxygen;
    this.streak = 0;
    this.challenged = false;
    this.q = null;
    const p = this.active;
    this.enter('turn', this.timing.turn, () => {
      if (p.ready && p.pos === Board.HUB) this.blastOff(); // still on the pad after a failed launch
      else this.ready();
    });
  }
  ready() { this.enter('ready', this.timing.idle, () => this.roll(false)); }
  endTurn() {
    this.turnIndex = (this.turnIndex + 1) % this.players.length;
    this.turnNumber++;
    this.beginTurn();
  }
  hole(tile) { return this.holes.find((h) => h.tile === tile); }
  stops(p) { return (tile) => { const h = this.hole(tile); return !!h && h.owner !== p.pid; }; }

  roll(double) {
    const p = this.active;
    p.retry = false;
    const dice = [0, ...(double ? [0] : [])].map(() => 1 + Math.floor(this.rng() * 6));
    this.enter('rolling', this.timing.roll, () => {
      const routes = Board.destinations(p.pos, dice.reduce((a, b) => a + b), this.stops(p));
      const ends = Object.keys(routes).map(Number);
      this.routes = routes;
      if (ends.length === 1) return this.travel(ends[0]);
      this.enter('route', this.timing.idle, () => this.travel(ends[Math.floor(this.rng() * ends.length)]), { dice, options: ends });
    }, { dice });
  }
  travel(to) {
    const p = this.active;
    this.move([{ pid: p.pid, path: this.routes[to], kind: 'fly' }], () => {
      const h = this.hole(to);
      if (h && h.owner !== p.pid) {
        this.holes = this.holes.filter((x) => x !== h);
        const owner = this.player(h.owner);
        if (owner) owner.stats.annoying++;
      }
      this.arrive();
    });
  }
  // Every way a ship changes place goes through here, so the TV animates them all the same way
  move(moves, then) {
    const longest = Math.max(...moves.map((m) => m.path.length - 1));
    const ms = this.timing.moveEnd + (moves[0].kind === 'swap' ? this.timing.swap : longest * this.timing.perStep);
    for (const m of moves) { const p = this.player(m.pid); p.pos = m.path[m.path.length - 1]; p.retry = false; }
    this.enter('moving', ms, then, { moves, caught: moves[0].kind === 'fly' && this.stops(this.active)(moves[0].path.at(-1)) });
  }
  arrive() {
    const p = this.active;
    if (p.pos === Board.HUB) {
      if (p.ready) return this.blastOff();
      if (p.dust < CHEAPEST || p.powers.length >= HAND) return this.ask(); // nothing they could buy
      return this.explain('shop', () => this.shop());
    }
    if (!this.challenged && this.rivals().length) {
      return this.explain('showdown', () => this.enter('challenge', this.timing.idle, () => this.ask(), { options: this.rivals().map((r) => r.pid) }));
    }
    this.ask();
  }
  rivals() { return this.others().filter((o) => o.pos === this.active.pos && o.connected); }
  shop() { this.enter('shop', this.timing.idle, () => this.ask()); }

  // ---------- questions ----------
  ask() {
    const p = this.active;
    const tile = Board.tiles[p.pos];
    const planet = tile.type === 'planet' && !p.relics.includes(tile.slot);
    const pack = tile.slot === undefined ? this.packs[Math.floor(this.rng() * 6)] : this.packs[tile.slot];
    this.open({ pack, planet, kind: 'turn' });
  }
  // kind: 'turn' (oxygen), or 'lightning' / 'meteor' (everyone at once, with their own clock)
  open({ pack, planet = false, kind, only }) {
    const usable = (q) => (!only || only(q)) && (!q.audio || (kind === 'turn' && this.canPlayAudio()));
    const draw = (extra) => this.deck.question(pack, planet, (pack.questions.some((q) => q.audio) || only || extra) ? (q) => usable(q) && (!extra || extra(q)) : undefined);
    let item = draw() || this.deck.question(pack, planet);
    const q = { n: (this.q?.n || 0) + 1, pack, planet, kind, answers: new Map(), closing: false, half: null };
    this.q = q;
    const set = (it) => { q.item = it; q.dealt = formats[it.format].deal(it, this.rng); };
    set(item);
    let loaded = !item.audio;
    let waited = false;
    const show = () => { if (this.q === q && this.step === 'lead' && loaded && waited) this.show(); };
    if (item.audio) {
      this.prepare(item).catch(() => { if (this.q === q && this.step === 'lead') { item = draw((x) => !x.audio); if (item) set(item); } })
        .then(() => { loaded = true; show(); });
    }
    this.enter('lead', planet ? this.timing.planetLead : this.timing.lead, () => {
      waited = true;
      if (loaded) return this.show();
      this.arm(this.timing.load, () => { item = draw((x) => !x.audio) || item; set(item); loaded = true; this.show(); }); // still loading: give up on it
    });
  }
  show() {
    const { q } = this;
    this.openedAt = this.clock.now();
    if (q.kind === 'turn') this.enter('question', this.oxygen, () => { this.oxygen = 0; this.lockActive(undefined); });
    else this.enter('question', this.timing[q.kind], () => this.reveal());
    this.checkAllIn();
  }
  draining() { return this.step === 'question' && this.q.kind === 'turn' && !this.q.closing; }
  oxygenLeft() { return this.draining() ? Math.max(0, this.oxygen - (this.clock.now() - this.openedAt)) : this.oxygen; }
  burn() { // settle the oxygen used so far on the open question
    const left = this.oxygenLeft();
    this.active.stats.oxygen += this.oxygen - left;
    this.oxygen = left;
    this.openedAt = this.clock.now();
  }
  // What one player may see of the open question: only the active player's own Half-Life changes it
  dealtFor(p) { return this.q.half && p === this.active ? { ...this.q.dealt, view: this.q.half } : this.q.dealt; }

  lockActive(answer) {
    this.burn();
    const { q } = this;
    q.answers.set(this.active.pid, answer);
    q.closing = true;
    this.clock.clear(this.goneTimer);
    this.arm(this.timing.closing, () => this.reveal());
    this.checkAllIn();
  }
  checkAllIn() {
    if (this.step === 'showdown') {
      if (this.duel.sides.every((pid) => this.duel.answers.has(pid))) this.go();
      return;
    }
    if (this.step !== 'question') return;
    const { q } = this;
    const waiting = this.players.filter((p) => !q.answers.has(p.pid) && (p.connected || (q.kind === 'turn' && p === this.active)));
    if (!waiting.length && (q.kind !== 'turn' || q.closing)) this.reveal();
  }
  isRight(p) {
    const a = this.q.answers.get(p.pid);
    return a !== undefined && formats[this.q.item.format].check(this.q.dealt, a);
  }
  reveal() {
    const { q } = this;
    const turn = q.kind === 'turn';
    const storm = this.storming() ? 2 : 1;
    q.results = this.players.map((p) => {
      const right = this.isRight(p);
      let dust = 0;
      if (right && turn && p !== this.active) dust = storm;
      if (right && q.kind === 'lightning') dust = 2;
      p.dust += dust;
      if (right) p.stats.right++;
      if (right && turn && p !== this.active) p.stats.along++;
      return { pid: p.pid, right, dust, answer: q.answers.get(p.pid) };
    });
    q.right = turn ? this.isRight(this.active) : q.results.filter((r) => r.right).length * 2 >= this.players.length;
    this.remember(q.right);
    if (turn) {
      this.active.stats.asked++;
      this.streak = q.right ? this.streak + 1 : 0;
    }
    const ms = q.kind === 'lightning' ? this.timing.wrap + 1200 : q.item.fact ? this.timing.fact : this.timing.reveal;
    this.enter('reveal', ms, () => this.afterReveal());
  }
  remember(right) {
    const { q } = this;
    this.history.set(q.pack.id, q.item.id, right ? 'right' : 'missed');
    this.packStats[q.pack.id].asked++;
    if (right) this.packStats[q.pack.id].right++;
  }
  afterReveal() {
    const { q } = this;
    if (q.kind === 'lightning') return this.lightning();
    if (q.kind === 'meteor') return this.meteorHits();
    const p = this.active;
    if (!q.right) { p.retry = q.planet; return this.endTurn(); }
    if (q.planet) return this.gainRelic();
    if (Board.tiles[p.pos].type === 'event') return this.explain('event', () => this.event());
    this.ready();
  }
  gainRelic() {
    const p = this.active;
    const { slot } = Board.tiles[p.pos];
    p.relics.push(slot);
    this.enter('relic', this.timing.relic, () => {
      if (!p.ready && p.relics.length >= this.settings.relics) {
        p.ready = true;
        return this.enter('launchReady', this.timing.ready, () => this.ready());
      }
      this.ready();
    }, { slot });
  }

  // ---------- events ----------
  storming() { return this.turnNumber < this.stormUntil; }
  event() {
    if (!this.eventBag.length) this.eventBag = shuffle(EVENT_BAG, this.rng);
    const kind = this.eventBag.pop();
    const p = this.active;
    const info = { event: kind };
    let then = () => this.ready();
    if (kind === 'salvage') {
      if (p.powers.length >= HAND) { p.dust += 3; info.dust = 3; } else {
        const loot = Object.keys(POWERS).filter((k) => k !== 'wormhole');
        info.power = loot[Math.floor(this.rng() * loot.length)];
        p.powers.push(info.power);
      }
    } else if (kind === 'storm') this.stormUntil = this.turnNumber + this.players.length;
    else if (kind === 'junk') {
      const free = Board.tiles.filter((t) => t.ring && this.canHold(t.id)).map((t) => t.id);
      info.tiles = shuffle(free, this.rng).slice(0, 3);
      for (const tile of info.tiles) this.holes.push({ tile, owner: null });
    } else if (kind === 'lightning') { this.quick = 3; then = () => this.lightning(); } else {
      then = () => this.open({ pack: this.randomPack(), kind: 'meteor', only: (q) => !q.audio });
    }
    this.enter('event', this.timing.event, then, info);
  }
  randomPack() { return this.packs[Math.floor(this.rng() * 6)]; }
  lightning() {
    if (this.quick-- <= 0) return this.ready();
    this.open({ pack: this.randomPack(), kind: 'lightning', only: (q) => q.format === 'choice' && !q.audio && q.level < 3 });
  }
  meteorHits() {
    const moves = this.q.results.filter((r) => !r.right).map((r) => this.player(r.pid))
      .filter((p) => !['planet', 'hub'].includes(Board.tiles[p.pos].type))
      .map((p) => ({ pid: p.pid, path: Board.towardsHub(p.pos, 2), kind: 'knock' }))
      .filter((m) => m.path.length > 1);
    if (!moves.length) return this.ready();
    this.move(moves, () => this.ready());
  }

  // ---------- power-ups ----------
  canHold(tile) { // may a black hole go here?
    return ['color', 'rainbow', 'event'].includes(Board.tiles[tile]?.type) && !this.hole(tile) && !this.players.some((p) => p.pos === tile);
  }
  holeSpots(p) { return Board.within(p.pos, REACH).filter((t) => this.canHold(t)); }
  swappable(p) { return this.players.filter((o) => o !== p && o.pos !== p.pos && !(o.ready && o.pos === Board.HUB)).map((o) => o.pid); }
  use(p, power, target) {
    if (!p.powers.includes(power)) return { error: "You don't have that" };
    const spend = () => p.powers.splice(p.powers.indexOf(power), 1);
    const open = this.draining();
    if (power === 'half') {
      if (!open || this.q.half) return { error: 'Use it on your open question' };
      const view = formats[this.q.item.format].half(this.q.dealt, this.rng);
      if (!view) return { error: "It doesn't work on this one" };
      spend();
      this.q.half = view;
    } else if (power === 'reroute') {
      if (!open) return { error: 'Use it on your open question' };
      spend();
      this.burn();
      this.remember(false); // a question you dodge counts as missed
      this.open({ pack: this.q.pack, planet: this.q.planet, kind: 'turn' });
    } else if (power === 'tank') {
      if (!open && !['ready', 'route', 'shop', 'challenge'].includes(this.step)) return { error: 'Not now' };
      spend();
      if (open) this.burn();
      this.oxygen += this.timing.tank;
      if (open) this.arm(this.oxygen, this.next);
    } else {
      if (this.step !== 'ready') return { error: 'Use it before you roll' };
      if (power === 'double') { spend(); this.roll(true); } else if (power === 'hole') {
        if (!this.holeSpots(p).includes(target)) return { error: "A black hole can't go there" };
        spend();
        this.holes.push({ tile: target, owner: p.pid });
        this.ready();
      } else {
        if (!this.swappable(p).includes(target)) return { error: "You can't swap with them" };
        spend();
        p.stats.annoying += 2;
        const o = this.player(target);
        this.move([{ pid: p.pid, path: [p.pos, o.pos], kind: 'swap' }, { pid: o.pid, path: [o.pos, p.pos], kind: 'swap' }], () => this.ready());
      }
    }
    return { ok: true };
  }

  // ---------- showdowns ----------
  challenge(target) {
    const p = this.active;
    if (!this.info.options.includes(target)) return { error: 'Pick someone on your tile' };
    this.challenged = true;
    p.stats.annoying++;
    const item = this.deck.closest();
    this.duel = { sides: [p.pid, target], item, dealt: formats.slider.deal(item, this.rng), answers: new Map(), winner: null };
    this.enter('showdown', this.timing.showdown, () => this.settle());
    return { ok: true };
  }
  settle() {
    const d = this.duel;
    const off = (pid) => (d.answers.has(pid) ? Math.abs(d.answers.get(pid) - d.item.answer) : Infinity);
    // `answers` keeps the order they locked in, which breaks an exact tie
    const ranked = [...d.answers.keys()].sort((a, b) => off(a) - off(b));
    d.winner = ranked[0] || null;
    d.loser = d.winner && d.sides.find((s) => s !== d.winner);
    if (d.winner) this.player(d.winner).stats.showdowns++;
    this.enter('showdownReveal', this.timing.showdownReveal, () => {
      if (!d.winner) return this.ask();
      const options = this.throwSpots(this.player(d.loser));
      const winner = this.player(d.winner);
      this.enter('throw', winner.connected ? this.timing.idle : this.timing.goneAgain, () => this.throwTo(options[Math.floor(this.rng() * options.length)]), { options });
    });
  }
  throwSpots(p) { return Board.within(p.pos, REACH).filter((t) => !['planet', 'hub'].includes(Board.tiles[t].type)); }
  throwTo(tile) {
    const loser = this.player(this.duel.loser);
    this.player(this.duel.winner).stats.annoying++;
    // Straight there: being thrown doesn't set off black holes
    this.move([{ pid: loser.pid, path: [loser.pos, tile], kind: 'throw' }], () => this.ask());
  }

  // ---------- getting home ----------
  blastOff() {
    const p = this.active;
    const todo = p.lights.map((on, i) => (on ? -1 : i)).filter((i) => i >= 0);
    this.launch = { todo, i: 0, last: null, current: null };
    this.enter('launchIntro', this.timing.launchIntro, () => {
      this.nextStatement();
      this.enter('launch', this.timing.launch, () => this.launchOver());
    });
  }
  nextStatement() { this.launch.current = this.deck.statement(); }
  launchAnswer(i, a) {
    const l = this.launch;
    if (i !== l.i || typeof a !== 'boolean') return { error: 'Too late' };
    const right = a === l.current.q.answer;
    const p = this.active;
    if (right) { p.lights[l.todo[l.i]] = true; p.stats.right++; }
    l.last = { right, answer: l.current.q.answer, text: l.current.q.q };
    l.i++;
    if (l.i >= l.todo.length) this.launchOver();
    else this.nextStatement();
    return { ok: true, right };
  }
  launchOver() {
    const p = this.active;
    const won = p.lights.every(Boolean);
    this.launch.current = null;
    this.enter('launchResult', this.timing.launchResult, () => (won ? this.finish(p) : this.endTurn()), { won, lit: p.lights.filter(Boolean).length });
  }

  // ---------- the end ----------
  finish(winner = null) {
    this.stop();
    this.phase = 'over';
    this.winner = winner?.pid || null;
    this.step = null;
    this.seq++;
    const lit = (p) => p.lights.filter(Boolean).length;
    this.standings = [...this.players].sort((a, b) => (b === winner) - (a === winner) || b.relics.length - a.relics.length || lit(b) - lit(a) || b.stats.right - a.stats.right)
      .map((p) => ({ pid: p.pid, relics: p.relics.length, lights: lit(p), right: p.stats.right }));
    const best = (title, text, score, line) => {
      const top = Math.max(...this.players.map(score));
      return top > 0 ? [{ title, text, pid: this.players.find((p) => score(p) === top).pid, line: line(top) }] : [];
    };
    this.awards = [
      ...best('Best Co-Pilot', 'Most right answers on other people\'s turns', (p) => p.stats.along, (n) => `${n} right`),
      ...best('Most Annoying', 'Showdowns, wormholes and black holes', (p) => p.stats.annoying, (n) => `${n} annoyance${n === 1 ? '' : 's'}`),
      ...best('Oxygen Hog', 'Most time spent thinking', (p) => p.stats.oxygen, (n) => `${Math.round(n / 1000)} seconds of air`),
    ];
    this.changed();
  }
  toLobby() {
    this.stop();
    this.phase = 'lobby';
    this.step = null;
    this.seq++;
    this.players = this.players.filter((p) => p.connected);
    this.spectators = this.spectators.filter((p) => p.connected);
    this.fillSeats();
  }

  // ---------- views ----------
  packView(k) { return { id: k.id, title: k.title, blurb: k.blurb, icon: k.icon, relic: k.relic }; }
  // Everything here may be seen by anyone, on the TV or any phone
  publicView() {
    const v = {
      phase: this.phase, step: this.step, seq: this.seq, settings: this.settings, vip: this.vipId,
      players: this.players.map((p) => ({
        pid: p.pid, name: p.name, color: p.color, connected: p.connected,
        ...(this.phase === 'lobby' ? {} : { pos: p.pos, relics: p.relics, dust: p.dust, powers: p.powers, lights: p.lights, ready: p.ready }),
      })),
      spectators: this.spectators.map((p) => ({ pid: p.pid, name: p.name, connected: p.connected })),
    };
    if (this.phase === 'lobby') {
      v.library = this.library.map((k) => ({
        ...this.packView(k), total: k.questions.length, seen: this.history.count(k.id, k.questions.map((q) => q.id)),
        fans: this.players.filter((p) => p.favs.includes(k.id)).map((p) => p.pid),
      }));
      return v;
    }
    v.packs = this.packs.map((k) => this.packView(k));
    if (this.phase === 'over') {
      return { ...v, winner: this.winner, standings: this.standings, awards: this.awards, packStats: this.packs.map((k) => ({ id: k.id, ...this.packStats[k.id] })) };
    }
    Object.assign(v, {
      active: this.active.pid, left: Math.max(0, this.endsAt - this.clock.now()), info: this.info,
      oxygen: { left: Math.round(this.oxygenLeft()), draining: this.draining(), full: this.timing.oxygen },
      streak: this.streak, holes: this.holes, storm: this.storming() ? this.stormUntil - this.turnNumber : 0,
    });
    if (this.step === 'ready') v.retry = this.active.retry;
    const { q } = this;
    if (['lead', 'question', 'reveal'].includes(this.step)) {
      v.q = { n: q.n, kind: q.kind, planet: q.planet, pack: q.pack.id, slot: this.packs.indexOf(q.pack) };
      if (q.kind === 'lightning') v.q.of = 3 - this.quick;
      if (this.step !== 'lead') {
        Object.assign(v.q, {
          text: q.item.q, format: q.item.format, view: q.dealt.view, image: q.item.image, song: !!q.item.audio,
          halved: !!q.half, closing: q.closing, locked: q.answers.size,
        });
      }
      if (this.step === 'reveal') Object.assign(v.q, { solution: formats[q.item.format].solution(q.dealt), fact: q.item.fact, results: q.results, right: q.right });
    }
    if (['showdown', 'showdownReveal', 'throw'].includes(this.step)) {
      const d = this.duel;
      v.duel = { sides: d.sides, text: d.item.q, view: d.dealt.view, locked: [...d.answers.keys()] };
      if (this.step !== 'showdown') Object.assign(v.duel, { answers: Object.fromEntries(d.answers), solution: d.item.answer, fact: d.item.fact, winner: d.winner, loser: d.loser });
    }
    if (this.step === 'launch' || this.step === 'launchIntro' || this.step === 'launchResult') {
      const l = this.launch;
      v.launch = { i: l.i, of: l.todo.length, light: l.todo[l.i], last: l.last, text: l.current?.q.q, pack: l.current?.pack.id };
    }
    return v;
  }
  tvView() {
    const v = this.publicView();
    if (v.q?.song) v.q.audio = this.q.item.audio;
    return v;
  }
  // The public view plus what only this person may know
  phoneView(pid) {
    const v = this.publicView();
    const p = this.player(pid);
    const me = this.person(pid);
    v.me = me && { pid, name: me.name, favs: me.favs, spectator: !p, boss: pid === this.vipId };
    if (!p || this.phase !== 'playing') return v;
    if (this.step === 'question') {
      v.me.locked = this.q.answers.has(pid);
      v.me.answer = this.q.answers.get(pid);
      v.q.view = this.dealtFor(p).view;
    }
    if (this.step === 'showdown') v.me.answer = this.duel.answers.get(pid);
    if (this.step === 'ready' && p === this.active) {
      if (p.powers.includes('hole')) v.me.holeSpots = this.holeSpots(p);
      if (p.powers.includes('wormhole')) v.me.swaps = this.swappable(p);
    }
    v.me.far = this.packs.map((_, slot) => Board.distances(p.pos)[Board.planet(slot)]);
    return v;
  }
}

// Who may do what, and when. `run` gets { pid, p, data, boss } with the game as `this`.
const ACTIONS = {
  color: { phase: 'lobby', player: true, run({ p, data }) {
    if (!Number.isInteger(data.color) || data.color < 0 || data.color >= COLORS) return { error: 'No such colour' };
    if (this.players.some((o) => o !== p && o.color === data.color)) return { error: 'Someone has that rocket' };
    p.color = data.color;
  } },
  fav: { phase: 'lobby', player: true, run({ p, data }) {
    if (!this.library.some((k) => k.id === data.pack)) return { error: 'No such pack' };
    p.favs = p.favs.includes(data.pack) ? p.favs.filter((x) => x !== data.pack) : [...p.favs, data.pack];
  } },
  relics: { phase: 'lobby', boss: true, run({ data }) {
    if (!Number.isInteger(data.relics) || data.relics < 1 || data.relics > 6) return { error: 'Pick 1 to 6 relics' };
    this.settings.relics = data.relics;
  } },
  resetPack: { phase: 'lobby', boss: true, run({ data }) {
    if (!this.library.some((k) => k.id === data.pack)) return { error: 'No such pack' };
    this.history.clear(data.pack, statements(data.pack));
  } },
  start: { phase: 'lobby', boss: true, run() { return this.start(); } },
  again: { phase: 'over', boss: true, run() { this.toLobby(); } },
  end: { phase: 'playing', boss: true, run() { this.finish(); } },
  // Move on from a screen that's only there to be read
  skip: { phase: 'playing', step: ['packs', 'order', 'tutorial', 'explain', 'reveal', 'showdownReveal', 'event', 'relic', 'launchReady'], run({ p, data, boss }) {
    if (!boss && p !== this.active) return { error: "It's not your turn" };
    if (data.seq !== this.seq) return { error: 'Too late' }; // a double tap must not skip the next screen too
    if (this.clock.now() - this.startedAt < this.timing.skipAfter) return { error: 'One second…' };
    if (this.step === 'tutorial' && data.all) this.beginTurn();
    else this.go();
  } },

  roll: { phase: 'playing', turn: true, step: ['ready'], run() { this.roll(false); } },
  retry: { phase: 'playing', turn: true, step: ['ready'], run({ p }) {
    if (!p.retry) return { error: 'Not now' };
    this.ask();
  } },
  go: { phase: 'playing', turn: true, step: ['route'], run({ data }) {
    if (!this.info.options.includes(data.tile)) return { error: "You can't reach that" };
    this.travel(data.tile);
  } },
  buy: { phase: 'playing', turn: true, step: ['shop'], run({ p, data }) {
    if (!Object.hasOwn(POWERS, String(data.power))) return { error: 'Not for sale' };
    const { cost } = POWERS[data.power];
    if (p.powers.length >= HAND) return { error: 'You can carry three' };
    if (p.dust < cost) return { error: 'Not enough stardust' };
    p.dust -= cost;
    p.powers.push(data.power);
    this.arm(this.timing.idle, this.next);
  } },
  leave: { phase: 'playing', turn: true, step: ['shop', 'challenge'], run() { this.ask(); } },
  use: { phase: 'playing', turn: true, run({ p, data }) { return this.use(p, String(data.power), data.target); } },
  answer: { phase: 'playing', player: true, step: ['question'], run({ p, data }) {
    const { q } = this;
    if (data.n !== q.n) return { error: 'Too late' };
    if (q.answers.has(p.pid)) return { error: "You're already locked in" };
    const a = formats[q.item.format].clean(this.dealtFor(p), data.answer);
    if (a === undefined) return { error: 'Pick an answer' };
    if (q.kind === 'turn' && p === this.active) this.lockActive(a);
    else { q.answers.set(p.pid, a); this.checkAllIn(); }
  } },
  challenge: { phase: 'playing', turn: true, step: ['challenge'], run({ data }) { return this.challenge(data.target); } },
  guess: { phase: 'playing', player: true, step: ['showdown'], run({ p, data }) {
    if (!this.duel.sides.includes(p.pid)) return { error: "This one's not yours" };
    if (this.duel.answers.has(p.pid)) return { error: "You're already locked in" };
    const a = formats.slider.clean(this.duel.dealt, data.answer);
    if (a === undefined) return { error: 'Pick a number' };
    this.duel.answers.set(p.pid, a);
    this.checkAllIn();
  } },
  throw: { phase: 'playing', player: true, step: ['throw'], run({ p, data }) {
    if (p.pid !== this.duel.winner) return { error: 'The winner picks' };
    if (!this.info.options.includes(data.tile)) return { error: "You can't send them there" };
    this.throwTo(data.tile);
  } },
  launch: { phase: 'playing', turn: true, step: ['launch'], run({ data }) { return this.launchAnswer(data.i, data.answer); } },
};

module.exports = { Game, POWERS, TIMING, HAND, LIGHTS, MAX_PLAYERS };
