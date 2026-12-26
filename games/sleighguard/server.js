// Sliceguard: server. setup(ctx) runs once per room. The flight itself lives in sim.js; this file
// owns the room: who is playing, the lobby, starting and ending a flight, and the 30 Hz tick that
// streams snapshots to the TV. Phones only send joystick input and the odd button press.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { createSim, OUTFITS } = require('./sim');
const { WORDS, THEMES } = require('./public/words');

const LOBBY_GRACE_MS = 90 * 1000; // a phone that locks in the lobby keeps its place this long
const MAX_PLAYERS = OUTFITS; // one outfit each, so everyone is easy to tell apart
const NAME_MAX = 14;
const TICK_MS = 1000 / 30;
const VIEW_MS = 250; // how often phones get a fresh view during a flight
const RESULTS_AFTER = { won: 11000, lost: 17000 }; // the TV plays the ending before the scores
const DIFFICULTIES = ['cozy', 'merry', 'naughty'];

function setup(ctx) {
  const { router } = ctx;
  const io = ctx.io;
  const pub = path.join(__dirname, 'public');

  // Pages are written for the classic theme; mark them with the room's own, so a reload in Christmas
  // mode never flashes the other look
  const page = (file) => (_req, res) => {
    const html = fs.readFileSync(path.join(pub, file), 'utf8');
    res.set('Cache-Control', 'no-cache').type('html').send(html
      .replace('data-theme="classic"', `data-theme="${game.theme}"`)
      .replace(`<title>${WORDS.classic.title}`, `<title>${words().title}`));
  };
  router.get('/', page('phone.html'));
  router.get('/tv', page('tv.html'));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.use(express.static(pub, { index: false }));

  // ---------- state ----------
  const game = {
    phase: 'lobby', // lobby → play → over → (lobby or play again)
    players: [], // { id, name, outfit, connected }
    vipId: null,
    theme: 'classic', // words, art and music only (public/words.js and its neighbours); never the rules
    difficulty: 'merry',
    sim: createSim({ practice: true }),
    result: null, // { outcome, stage, santaHp, time, players: [...] }
    showResults: false,
    flight: 0, // counts flights, so a stale results timer can't touch a newer one
  };
  const words = () => WORDS[game.theme];
  const player = (id) => game.players.find((p) => p.id === id);
  const ensureVip = () => {
    const vip = player(game.vipId);
    if (!vip?.connected && !(vip && game.phase === 'lobby' && vip.graceUntil > Date.now())) game.vipId = game.players.find((p) => p.connected)?.id || null;
  };
  const freeOutfit = (from = 0, skip) => {
    for (let i = 0; i < OUTFITS; i++) {
      const o = (from + i) % OUTFITS;
      if (!game.players.some((p) => p.outfit === o && p.id !== skip)) return o;
    }
    return -1;
  };

  const tvView = () => ({
    phase: game.phase, theme: game.theme, room: ctx.room, joinUrl: ctx.publicUrl, difficulty: game.difficulty,
    players: game.players.map((p) => ({ id: p.id, name: p.name, outfit: p.outfit, connected: p.connected })),
    vipId: game.vipId, result: game.result, showResults: game.showResults,
  });
  const phoneView = (id) => {
    const me = player(id);
    const sp = me && game.sim.players.get(id);
    const s = game.sim;
    return {
      phase: game.phase,
      theme: game.theme,
      me: me && {
        id: me.id, name: me.name, outfit: me.outfit,
        down: sp ? sp.state === 'down' : false,
        respawn: sp && sp.state === 'down' ? Math.ceil(sp.downT) : 0,
        bombs: sp ? sp.bombs : 0,
        spread: sp ? Math.ceil(sp.spreadT) : 0,
        shield: sp ? Math.ceil(sp.shieldT) : 0,
        score: sp ? sp.score : 0,
      },
      isVip: id === game.vipId,
      count: game.players.length,
      difficulty: game.difficulty,
      santa: game.phase === 'play' ? Math.ceil((s.santa.hp / s.santa.maxHp) * 100) : 100,
      stage: game.phase === 'play' && s.phase === 'stage' ? words().stages[s.stage] : '',
      result: game.showResults ? game.result : null,
      outcome: game.result ? game.result.outcome : null,
    };
  };

  // for a phone that hasn't joined yet: just enough to dress the join screen
  const joinView = () => ({ phase: game.phase, theme: game.theme });

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('state', tvView());
        else if (s.data.playerId) s.emit('state', phoneView(s.data.playerId));
        else s.emit('state', joinView());
      }
    });
  }

  function drop(p) {
    game.players = game.players.filter((x) => x !== p);
    game.sim.removePlayer(p.id);
  }

  // ---------- flights ----------
  function newSim(practice) {
    game.sim = createSim({ practice, difficulty: game.difficulty });
    for (const p of game.players) {
      game.sim.addPlayer(p.id, p.outfit);
      if (!p.connected) game.sim.setActive(p.id, false);
    }
  }
  function startFlight() {
    game.players = game.players.filter((p) => p.connected);
    newSim(false);
    game.phase = 'play';
    game.result = null;
    game.showResults = false;
    game.flight += 1;
    ctx.log(`flight ${game.flight} takes off with ${game.players.length} riders on ${game.difficulty}`);
  }
  function endFlight() {
    const s = game.sim;
    const stats = new Map(s.stats().map((x) => [x.id, x]));
    game.result = {
      outcome: s.result,
      stage: s.stage,
      stageName: words().stages[s.stage],
      santaHp: Math.ceil(s.santa.hp),
      time: Math.round(s.T),
      difficulty: game.difficulty,
      players: game.players.map((p) => ({ name: p.name, outfit: p.outfit, ...(stats.get(p.id) || { score: 0, kills: 0, blocked: 0, knocked: 0, presents: 0 }), id: undefined }))
        .sort((a, b) => b.score - a.score),
    };
    game.phase = 'over';
    game.showResults = false;
    const flight = game.flight;
    const t = setTimeout(() => {
      timers.delete(t);
      if (game.flight === flight && game.phase === 'over') { game.showResults = true; broadcast(); }
    }, RESULTS_AFTER[s.result] || 12000);
    timers.add(t);
    ctx.log(`flight ${flight}: ${s.result} at ${game.result.stageName}, ${game.result.santaHp} HP left`);
  }
  function toLobby() {
    game.phase = 'lobby';
    game.result = null;
    game.showResults = false;
    game.players = game.players.filter((p) => p.connected);
    newSim(true);
  }

  // ---------- the tick ----------
  const timers = new Set();
  let lastView = 0;
  let lastFrame = null; // the last sky the TVs saw, for a TV that reloads during the ending
  const tick = setInterval(() => {
    if (game.phase === 'over') return;
    const tvs = [...io.sockets.values()].filter((s) => s.data.tv);
    const anyone = game.players.some((p) => p.connected);
    if (!tvs.length && !anyone) return;
    // Mid-flight, no riders means no flying: the sky waits rather than letting Santa (or Nonna) go down alone
    game.sim.paused = game.phase === 'play' && !anyone;
    game.sim.step(TICK_MS / 1000);
    const f = game.sim.frame();
    lastFrame = f;
    for (const s of tvs) s.volatile.emit('f', f);
    if (game.phase === 'play' && game.sim.result) { endFlight(); broadcast(); return; }
    const now = Date.now();
    if (game.phase === 'play' && now - lastView >= VIEW_MS) { lastView = now; broadcast(); }
  }, TICK_MS);
  ctx.onClose(() => { clearInterval(tick); for (const t of timers) clearTimeout(t); });

  // ---------- events ----------
  io.on('connection', (socket) => {
    socket.emit('state', joinView());
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const me = () => player(socket.data.playerId);
    const isVip = () => socket.data.tv || (socket.data.playerId && socket.data.playerId === game.vipId);

    on('tv:hello', () => {
      socket.data.tv = true;
      if (game.phase === 'over' && lastFrame) socket.emit('f', { ...lastFrame, fx: [] });
    });

    const rejoin = (back) => {
      back.connected = true;
      delete back.graceUntil;
      socket.data.playerId = back.id;
      game.sim.addPlayer(back.id, back.outfit);
      game.sim.setActive(back.id, true);
      return { id: back.id };
    };
    on('join', ({ id, name }) => {
      const back = typeof id === 'string' && player(id);
      if (back) return rejoin(back);
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      const same = game.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (same && same.connected) return { error: 'Someone already has that name' };
      // A lost phone, typing the same name on a new one, takes its rider back
      if (same) return rejoin(same);
      if (game.players.length >= MAX_PLAYERS) {
        // Make room by letting go of a rider whose phone is gone
        const gone = game.players.find((p) => !p.connected);
        if (!gone) return { error: words().errors.full };
        drop(gone);
      }
      const p = { id: Math.random().toString(36).slice(2, 12), name, outfit: freeOutfit(), connected: true };
      game.players.push(p);
      socket.data.playerId = p.id;
      // Anyone can drop in mid-flight: they appear beside the one they're protecting. After a flight they wait for the next.
      if (game.phase !== 'over') game.sim.addPlayer(p.id, p.outfit);
      return { id: p.id };
    });

    // Joystick: { x, y } in -1..1. Sent many times a second, so no ack and no broadcast.
    socket.on('in', (d) => {
      const id = socket.data.playerId;
      if (!id || !d || typeof d !== 'object') return;
      game.sim.input(id, d.x, d.y);
    });

    on('bomb', () => {
      const p = me();
      if (!p || game.phase === 'over') return { error: 'Not now' };
      return game.sim.bomb(p.id) ? { ok: true } : { error: 'No bombs' };
    });

    on('outfit', () => {
      const p = me();
      if (!p) return { error: 'Join first' };
      if (game.phase === 'play') return { error: 'Change outfits between flights' };
      const o = freeOutfit(p.outfit + 1, p.id);
      if (o >= 0) { p.outfit = o; game.sim.setOutfit(p.id, o); }
    });

    on('difficulty', ({ level }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (!DIFFICULTIES.includes(level)) return { error: 'Unknown difficulty' };
      if (game.phase === 'play') return { error: 'Not during a flight' };
      game.difficulty = level;
    });

    on('theme', ({ theme }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (!THEMES.includes(theme)) return { error: 'Unknown theme' };
      if (game.phase !== 'lobby') return { error: 'Only in the lobby' };
      game.theme = theme;
    });

    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase === 'play') return { error: 'Already flying' };
      if (!game.players.some((p) => p.connected)) return { error: words().errors.nobody };
      startFlight();
    });

    on('lobby', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      toLobby();
    });

    socket.on('disconnect', () => {
      const p = me();
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (p && !still) {
        p.connected = false;
        game.sim.setActive(p.id, false);
        if (game.phase === 'lobby') {
          // Phones lock and reload in the lobby all the time: hold the place for a while
          p.graceUntil = Date.now() + LOBBY_GRACE_MS;
          const t = setTimeout(() => {
            timers.delete(t);
            if (game.phase === 'lobby' && !p.connected && player(p.id) === p) { drop(p); broadcast(); }
          }, LOBBY_GRACE_MS + 50);
          timers.add(t);
        }
        broadcast();
      }
    });
  });
}

module.exports = { setup };
