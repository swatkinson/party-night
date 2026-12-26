// Sandcastle Siege (Frostbite Fort in Christmas mode): connects one room's TV and phones to the rules in lib/engine.js. The server runs
// the simulation; the TV draws it and the phones send builds, upgrades and throws.
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { createEngine } = require('./lib/engine');
const cfg = require('./lib/config');
const WORDS = require('./public/words');

// FROSTBITE_SPEED makes the game clock run faster, for tests and trying things out
const SPEED = Math.max(1, Math.min(20, Math.round(Number(process.env.FROSTBITE_SPEED) || 1)));

// What clients need to draw the map and the menus. Sent once per connection.
// The words and art for both themes are already in the pages (public/words.js, public/art-*.js).
const STATIC = {
  path: cfg.PATH, slots: cfg.SLOTS, igloo: cfg.IGLOO, towers: cfg.TOWERS, sellBack: cfg.SELL_BACK,
  enemies: Object.fromEntries(Object.entries(cfg.ENEMIES).map(([k, e]) => [k, { r: e.r }])),
  types: Object.keys(cfg.ENEMIES),
  throw: cfg.RULES.throw, repair: cfg.RULES.repair, cocoa: cfg.RULES.cocoa, avalanche: cfg.RULES.avalanche,
  difficulty: Object.keys(cfg.DIFFICULTY), waves: cfg.WAVES.length, maxPlayers: cfg.MAX_PLAYERS,
};

// The zombie types each wave brings for the first time, for the TV's "watch out" card
const NEW_IN = cfg.WAVES.map((w, i) => w.map((x) => x[0])
  .filter((t, j, a) => a.indexOf(t) === j && !cfg.WAVES.slice(0, i).some((v) => v.some((x) => x[0] === t))));

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#0E2A47', light: '#FFFFFF' }));
  router.use(express.static(pub, { index: false }));

  const E = createEngine();
  const { g } = E;

  // ---------- views ----------
  const tvConnected = () => [...io.sockets.values()].some((s) => s.data.tv);
  const paused = () => (g.phase === 'wave' || g.phase === 'break') && !tvConnected();
  const towersView = () => g.towers.map((t) => t && { type: t.type, level: t.level, color: E.player(t.owner)?.color || '#ccc', owner: E.player(t.owner)?.name || '?', ownerId: t.owner, invested: t.invested });
  const waveInfo = () => {
    const i = Math.min(g.wave, cfg.WAVES.length - 1);
    return { wave: g.wave, waves: cfg.WAVES.length, waveName: WORDS[g.theme].waves[i], fresh: NEW_IN[i] };
  };
  const avalView = () => ({ meter: g.aval.meter, need: cfg.RULES.avalanche.kills, ready: E.avalReady(), holders: E.holders(), holdNeed: E.holdNeed(), holdT: +g.aval.holdT.toFixed(2) });
  const common = () => ({
    phase: g.phase, theme: g.theme, paused: paused(), difficulty: g.difficulty, igloo: g.igloo, towers: towersView(), aval: avalView(),
    breakLeft: g.phase === 'break' ? Math.max(0, g.breakEnds - g.time) : 0, cocoaLeft: E.cocoaLeft(), result: g.result, ...waveInfo(),
  });
  const tvView = () => ({
    ...common(), room: ctx.room, joinUrl: ctx.publicUrl, vip: g.vip,
    players: g.players.map((p) => ({ id: p.id, name: p.name, color: p.color, on: p.connected, fish: p.fish, ready: p.ready })),
  });
  const phoneView = (p) => ({
    ...common(), isVip: p.id === g.vip, count: E.here().length,
    me: { id: p.id, name: p.name, color: p.color, fish: p.fish, arm: p.arm, ready: p.ready, reload: Math.max(0, p.nextThrow - g.time) },
  });

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      E.ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('state', tvView());
        else if (s.data.playerId && E.player(s.data.playerId)) s.emit('state', phoneView(E.player(s.data.playerId)));
      }
    });
  }

  // ---------- the clock ----------
  // 20 steps a second. The TV gets every zombie 10 times a second and draws in between;
  // phones get a lighter copy 5 times a second for their mini-map.
  let ticks = 0;
  const phoneFx = []; // other players' throws, saved up for the phones' slower updates
  const clock = setInterval(() => {
    if (g.phase !== 'wave' && g.phase !== 'break') return;
    if (paused()) { if (ticks++ % 10 === 0) broadcast(); return; }
    const before = g.phase;
    for (let i = 0; i < SPEED; i++) E.step(cfg.TICK);
    ticks++;
    if (ticks % 2 === 0 || g.phase !== before) {
      const fx = E.drainFx();
      const e = g.enemies.map((x) => [x.id, E.TYPES.indexOf(x.type), Math.round(x.x), Math.round(x.y), Math.ceil((100 * x.hp) / x.max), (x.slowUntil > g.time ? 1 : 0) + (x.frozenUntil > g.time ? 2 : 0)]);
      const beams = g.towers.map((t, s) => (t && t.type === 'aurora' && t.target ? [s, t.target] : null)).filter(Boolean);
      const snap = { t: +g.time.toFixed(2), e, beams, fx };
      phoneFx.push(...fx.filter((f) => f.k === 'throw'));
      const lite = ticks % 4 === 0 && { e: e.map((x) => [x[2], x[3], x[1]]), fx: phoneFx.splice(0) };
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('snap', snap);
        else if (lite && s.data.playerId) s.emit('snap', lite);
      }
    }
    if (ticks % 5 === 0 || g.phase !== before) broadcast();
  }, 50);
  ctx.onClose(() => clearInterval(clock));

  // ---------- events ----------
  io.on('connection', (socket) => {
    socket.emit('config', STATIC);
    socket.emit('theme', { theme: g.theme }); // someone still typing their name has no state yet
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const id = () => socket.data.playerId;
    const isVip = () => socket.data.tv || (id() && id() === g.vip);
    const int = (v) => (Number.isInteger(v) ? v : -1);

    on('tv:hello', () => { socket.data.tv = true; E.drainFx(); });

    // Phones keep their id in localStorage, so a refresh or a dropped connection rejoins as the same player
    on('join', ({ id: pid, name }) => {
      const r = E.join(typeof pid === 'string' ? pid : null, typeof name === 'string' ? name : '');
      if (r.id) socket.data.playerId = r.id;
      return r;
    });
    on('start', () => (isVip() ? E.start() : { error: 'Only the VIP can start' }));
    on('difficulty', ({ level }) => (isVip() ? E.setDifficulty(level) : { error: 'Only the VIP can change that' }));
    on('theme', ({ theme }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      const r = E.setTheme(theme);
      if (r.ok) io.emit('theme', { theme: g.theme });
      return r;
    });
    on('skip', () => (isVip() ? E.skipBreak() : { error: 'Only the VIP can do that' }));
    on('lobby', () => (isVip() ? E.backToLobby() : { error: 'Only the VIP can do that' }));
    on('ready', ({ ready }) => E.setReady(id(), ready !== false));
    on('build', ({ slot, type }) => E.build(id(), int(slot), String(type || '')));
    on('upgrade', ({ slot }) => E.upgrade(id(), int(slot)));
    on('sell', ({ slot }) => E.sell(id(), int(slot)));
    on('repair', () => E.repair(id()));
    on('arm', () => E.upgradeArm(id()));
    on('cocoa', () => E.cocoa(id()));
    on('throw', ({ x, y }) => E.throwAt(id(), Number(x), Number(y)));
    on('hold', ({ on: down }) => E.hold(id(), !!down));

    socket.on('disconnect', () => {
      const p = E.player(id());
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (p && !still) E.leave(p.id);
      broadcast();
    });
  });
}

module.exports = { setup };
