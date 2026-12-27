// Sticky Fingers: the room. Who's playing, whose turn it is to be the burglar, and the clockwork around a
// heist. The heist itself is sim/heist.js, and sim/views.js decides what each screen may know about it.
//
//   lobby → teach (first game) → pick (tools) → ready (3, 2, 1) → play → replay → pick … → final
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { createHeist, random, GUARD_TOOLS, BURGLAR_TOOLS } = require('./sim/heist.js');
const { driver, SKILLS, guardTool, burglarTool } = require('./sim/bots.js');
const views = require('./sim/views.js');
const { rank, awards, blank } = require('./sim/awards.js');
const MAPS = require('./public/shared/maps.js');
const T = require('./public/shared/tuning.js');

const MAX_PLAYERS = 6;
const MIN_GUARDS = 3; // bots fill the gaps
const LOOKS = 6;
const NAME_MAX = 12;
const BOT_NAMES = ['Mabel', 'Gus', 'Dot', 'Otis', 'Pearl', 'Boris'];
const ROBBER = 'robber'; // the bot burglar in Team up
const timing = { teach: 32000, pick: 20000, settle: 1500, ready: 3000, after: 1800, tick: 1000 / 30, speed: 1 }; // tests shrink these

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.use(express.static(pub, { index: false }));

  const game = {
    phase: 'lobby', players: [], vipId: null, settings: { map: 'random', mode: 'turns', skill: 'normal' },
    order: [], round: 0, mapId: null, results: [], cast: null, ends: 0, taught: false, final: null, replay: null,
  };
  const pads = new Map(); // controllers on the TV: id → { id, n, player } (player: whose hands it's in)
  let heist = null, drive = null, board = null, loop = null, timer = null, last = 0, owed = 0, steps = 0, sentTv = 0, sentThief = 0;
  const clear = () => { clearInterval(loop); clearTimeout(timer); loop = timer = null; };
  ctx.onClose(clear);

  const player = (id) => game.players.find((p) => p.id === id);
  const playing = () => game.players.filter((p) => !p.waiting);
  const sockets = () => [...io.sockets.values()];
  const newId = () => Math.random().toString(36).slice(2, 12);
  const freeLook = (want = 0) => { for (let i = 0; i < LOOKS; i++) { const l = (want + i) % LOOKS; if (!game.players.some((p) => p.look === l)) return l; } return want % LOOKS; };
  const ensureVip = () => { if (!player(game.vipId)?.connected) game.vipId = (game.players.find((p) => p.connected && !p.padOnly) || game.players.find((p) => p.connected))?.id || null; };
  const thieves = () => playing().filter((p) => !p.padOnly); // the burglar needs a screen of their own
  const isPerson = (id) => !!player(id)?.connected;

  // ---------- what each screen gets ----------
  const publicPlayer = (p) => ({ id: p.id, name: p.name, look: p.look, connected: p.connected, padOnly: !!p.padOnly, waiting: !!p.waiting });
  function common() {
    const c = game.cast;
    return {
      phase: game.phase, room: ctx.room, players: game.players.map(publicPlayer), vipId: game.vipId, settings: game.settings,
      round: game.round, rounds: game.order.length, left: game.ends ? Math.max(0, game.ends - Date.now()) : 0,
      cast: c && { guards: c.guards.map((g) => ({ id: g.id, name: g.name, look: g.look, bot: g.bot, tool: g.tool })), burglar: { id: c.burglar.id, name: c.burglar.name, look: c.burglar.look, bot: c.burglar.bot, ready: !!c.burglar.tool } },
      board, results: game.results.map((r) => ({ ...r })), final: game.final,
    };
  }
  const tvView = () => ({ ...common(), joinUrl: ctx.publicUrl, pads: [...pads.values()].map((p) => ({ id: p.id, n: p.n, player: p.player })) });
  function phoneView(id) {
    const p = player(id), c = game.cast;
    if (!p) return { phase: game.phase, me: null };
    const role = p.waiting || !c ? null : c.burglar.id === id ? 'burglar' : 'guard';
    return { ...common(), me: { ...publicPlayer(p), role, pad: [...pads.values()].some((q) => q.player === id && !p.padOnly), tool: role === 'burglar' ? c.burglar.tool : role === 'guard' ? c.guards.find((g) => g.id === id)?.tool : null }, isVip: id === game.vipId };
  }
  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      ensureVip();
      for (const s of sockets()) { if (s.data.tv) s.emit('state', tvView()); else if (s.data.playerId) s.emit('state', phoneView(s.data.playerId)); }
    });
  }
  // One moment of the heist. Dropped when a connection is behind: the next one makes up for it
  function frame() {
    if (!heist) return;
    const tv = views.tv(heist), thief = game.cast.burglar.id;
    let truth = null;
    for (const s of sockets()) {
      if (s.data.tv) s.volatile.emit('f', tv);
      else if (s.data.playerId === thief && !s.data.pad) s.volatile.emit('f', { ...(truth ||= views.burglar(heist)), ack: s.data.seq || 0 });
      else if (s.data.playerId && steps % 6 < 2) { const g = views.guard(heist, s.data.playerId); if (g) s.volatile.emit('f', g); }
    }
    const news = heist.log.slice(sentTv), secret = heist.whispers.slice(sentThief);
    sentTv = heist.log.length; sentThief = heist.whispers.length;
    for (const s of sockets()) {
      if (s.data.tv) { if (news.length) s.emit('ev', news); } else if (s.data.playerId === thief && !s.data.pad) { if (news.length || secret.length) s.emit('ev', [...news, ...secret]); }
    }
  }

  // ---------- the clockwork ----------
  function phase(name, ms, next) {
    clear();
    game.phase = name; game.ends = ms ? Date.now() + ms : 0;
    if (ms) timer = setTimeout(next, ms);
    broadcast();
  }
  function start() {
    game.players = game.players.filter((p) => p.connected);
    for (const p of game.players) { p.waiting = false; p.totals = blank(); }
    if (!thieves().length) game.settings.mode = 'team';
    const team = game.settings.mode === 'team';
    game.order = team ? [ROBBER] : thieves().map((p) => p.id).sort(() => Math.random() - 0.5);
    game.mapId = game.settings.map === 'random' ? Object.keys(MAPS)[Math.floor(Math.random() * Object.keys(MAPS).length)] : game.settings.map;
    game.round = 0; game.results = []; game.final = null;
    if (!game.taught) { game.taught = true; prepare(); phase('teach', timing.teach, pick); } else { prepare(); pick(); }
  }
  // Casts the round and lays out the museum
  function prepare() {
    const id = game.order[game.round], thief = player(id);
    const guards = playing().filter((p) => p.id !== id).map((p) => ({ id: p.id, name: p.name, look: p.look, bot: false, tool: null }));
    const used = new Set(guards.map((g) => g.look));
    for (let i = 0; guards.length < MIN_GUARDS; i++) {
      let look = 0; while (used.has(look)) look++;
      used.add(look);
      guards.push({ id: 'bot' + i, name: BOT_NAMES[i], look, bot: true, tool: null });
    }
    game.cast = { guards, burglar: thief ? { id, name: thief.name, look: thief.look, bot: false, tool: null } : { id: ROBBER, name: 'Fingers', look: 0, bot: true, tool: null } };
    heist = createHeist({ map: MAPS[game.mapId], seed: Math.floor(Math.random() * 2 ** 31), burglar: { id: game.cast.burglar.id }, guards: guards.map((g) => ({ id: g.id })) });
    board = views.board(heist); sentTv = sentThief = steps = 0; game.replay = null;
    drive = driver(heist, { board, skill: game.settings.skill, rnd: random(Math.floor(Math.random() * 2 ** 31)), people: (who) => (who === game.cast.burglar.id ? sockets().some((s) => s.data.playerId === who && !s.data.pad) : isPerson(who)) });
  }
  function pick() { phase('pick', timing.pick, ready); setImmediate(frame); } // after the state, which clears the old round
  // Everyone who can choose has: no need to wait
  function maybeReady() {
    if (game.phase !== 'pick') return;
    const c = game.cast, undecided = [...c.guards, c.burglar].some((g) => !g.tool && isPerson(g.id));
    if (!undecided && game.ends - Date.now() > timing.settle) { clearTimeout(timer); game.ends = Date.now() + timing.settle; timer = setTimeout(ready, timing.settle); }
  }
  function ready() {
    const c = game.cast, taken = c.guards.map((g) => g.tool).filter(Boolean);
    for (const g of c.guards) if (!g.tool) { g.tool = guardTool(taken, Math.random); taken.push(g.tool); }
    c.burglar.tool ||= burglarTool(Math.random);
    for (const g of [...c.guards, c.burglar]) heist.equip(g.id, g.tool);
    phase('ready', timing.ready, play);
    setImmediate(frame);
  }
  function play() {
    phase('play');
    last = Date.now(); owed = 0;
    loop = setInterval(() => {
      try { tick(); } catch (e) { ctx.log('heist', e); over(); }
    }, timing.tick);
  }
  function tick() {
    const now = Date.now();
    owed = Math.min(owed + ((now - last) / 1000) * timing.speed, Math.max(0.25, T.dt * timing.speed * 2)); last = now;
    let sent = false;
    while (owed >= T.dt && !heist.result) {
      owed -= T.dt; steps++;
      heist.step(); drive();
      if (steps % 3) sent = true; // 20 times a second
    }
    if (sent || heist.result) frame();
    if (heist.result && loop) { clear(); timer = setTimeout(over, timing.after); }
  }
  function over() {
    clear();
    const c = game.cast, r = heist.result || { reason: 'time', escaped: false, fuses: 0, art: 0, lives: 0, time: heist.t, points: 0 }, thief = player(c.burglar.id);
    game.results.push({ id: c.burglar.id, name: c.burglar.name, look: c.burglar.look, bot: c.burglar.bot, tool: c.burglar.tool, ...r });
    for (const g of heist.guards) { const p = player(g.id); if (p?.totals) for (const [k, v] of Object.entries(g.stats)) p.totals[k] += v; }
    if (thief?.totals) { thief.totals.sacks += heist.burglar.stats.sacks; thief.totals.shave = Math.min(thief.totals.shave, heist.burglar.stats.shave); }
    // The whole truth, now that it's over
    game.replay = { board, frames: heist.replay.frames, marks: heist.replay.marks, guards: c.guards.map((g) => ({ id: g.id, name: g.name, look: g.look, tool: g.tool })), burglar: { name: c.burglar.name, tool: c.burglar.tool }, result: r };
    game.phase = 'replay'; game.ends = 0;
    for (const s of sockets()) if (s.data.tv) s.emit('replay', game.replay);
    broadcast();
  }
  function next() {
    game.round++;
    // Someone who has left for good doesn't hold up the rest
    while (game.round < game.order.length && game.order[game.round] !== ROBBER && !player(game.order[game.round])?.connected) game.order.splice(game.round, 1);
    if (game.round < game.order.length) { prepare(); return pick(); }
    clear(); heist = drive = null;
    const people = playing(), team = game.settings.mode === 'team';
    const rows = rank(game.results.filter((r) => !r.bot).map((r) => ({ id: r.id, name: r.name, look: r.look, points: r.points, time: r.time, escaped: r.escaped, art: r.art, fuses: r.fuses, lives: r.lives, catches: player(r.id)?.totals?.catches || 0 })));
    const helpers = people.filter((p) => !rows.some((r) => r.id === p.id)).map((p) => ({ id: p.id, name: p.name, look: p.look, catches: p.totals.catches })).sort((a, b) => b.catches - a.catches);
    game.final = { team, won: team ? !game.results[0].escaped : null, rows, helpers, awards: awards(people) };
    game.phase = 'final'; game.ends = 0;
    broadcast();
  }
  function lobby() {
    clear(); heist = drive = board = null;
    Object.assign(game, { phase: 'lobby', cast: null, results: [], final: null, replay: null, order: [], round: 0, ends: 0 });
    for (const p of game.players) p.waiting = false;
    game.players = game.players.filter((p) => p.connected);
  }

  // ---------- controllers ----------
  // A controller joins next to somebody's phone if there's a phone without one, or else as a guard of its own
  function padOptions(pad) {
    const phones = game.players.filter((p) => !p.padOnly && ![...pads.values()].some((q) => q !== pad && q.player === p.id)).map((p) => p.id);
    return [...phones, null];
  }
  function giveTo(pad, id) {
    const old = player(pad.player);
    if (old?.padOnly) game.players = game.players.filter((p) => p !== old);
    if (id) pad.player = id;
    else {
      const p = { id: newId(), name: 'Pad ' + pad.n, look: freeLook(pad.n - 1), connected: true, padOnly: true, waiting: game.phase !== 'lobby', totals: blank(), hands: {} };
      if (game.players.length >= MAX_PLAYERS) return false;
      game.players.push(p); pad.player = p.id;
    }
    return true;
  }

  // ---------- events ----------
  io.on('connection', (socket) => {
    const D = socket.data;
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const vipOnly = (fn) => (data) => { ensureVip(); return D.tv || (D.playerId && D.playerId === game.vipId) ? fn(data) : { error: 'Only the VIP can do that' }; };

    on('tv:hello', () => { D.tv = true; if (game.phase === 'replay') socket.emit('replay', game.replay); setImmediate(frame); });

    on('join', ({ id, name, pad }) => {
      if (pad || (typeof id === 'string' && id.startsWith('pad-'))) return joinPad(id);
      // A phone comes back with its key, which only it knows: ids are public, and the burglar's would open their screen
      const known = typeof id === 'string' && game.players.find((p) => p.key === id);
      if (known && !known.padOnly) { known.connected = true; D.playerId = known.id; setImmediate(frame); return { id: known.key, me: known.id }; }
      name = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      const same = game.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (same) {
        if (same.connected || same.padOnly) return { error: 'Someone already has that name' };
        same.connected = true; D.playerId = same.id; return { id: same.key, me: same.id }; // back, on another phone
      }
      if (game.players.length >= MAX_PLAYERS) return { error: 'The game is full: six is the most it takes' };
      const p = { id: newId(), key: newId() + newId(), name, look: freeLook(game.players.length), connected: true, waiting: game.phase !== 'lobby', totals: blank(), hands: {} };
      game.players.push(p); D.playerId = p.id;
      return { id: p.key, me: p.id };
    });
    function joinPad(id) {
      let pad = typeof id === 'string' && pads.get(id);
      if (!pad) {
        if (pads.size >= MAX_PLAYERS) return { error: 'That’s enough controllers' };
        let n = 1; while ([...pads.values()].some((q) => q.n === n)) n++;
        pad = { id: 'pad-' + newId(), n, player: null };
        if (!giveTo(pad, padOptions(pad)[0])) return { error: 'The game is full: six is the most it takes' };
        pads.set(pad.id, pad);
      }
      D.pad = pad.id; D.playerId = pad.player;
      const p = player(pad.player); if (p) p.connected = true;
      return { id: pad.id };
    }
    // Hand the controller to the next person
    on('pad:next', () => {
      const pad = pads.get(D.pad);
      if (!pad || game.phase !== 'lobby') return { error: 'Only in the lobby' };
      const list = padOptions(pad), at = player(pad.player)?.padOnly ? list.length - 1 : list.indexOf(pad.player);
      if (!giveTo(pad, list[(at + 1) % list.length])) giveTo(pad, list[0]);
      D.playerId = pad.player;
    });
    on('leave', () => { if (game.phase === 'lobby') gone(true); });

    on('settings', vipOnly(({ map, mode, skill }) => {
      if (game.phase !== 'lobby') return { error: 'Only in the lobby' };
      if (map === 'random' || (typeof map === 'string' && Object.hasOwn(MAPS, map))) game.settings.map = map;
      if (mode === 'turns' || mode === 'team') game.settings.mode = mode;
      if (typeof skill === 'string' && Object.hasOwn(SKILLS, skill)) game.settings.skill = skill;
    }));
    on('look', () => {
      const p = player(D.playerId);
      if (!p || game.phase !== 'lobby') return { error: 'Only in the lobby' };
      p.look = freeLook(p.look + 1);
    });
    on('start', vipOnly(() => {
      if (!['lobby', 'final'].includes(game.phase)) return { error: 'Already playing' };
      if (!game.players.some((p) => p.connected)) return { error: 'Somebody has to join first' };
      start();
    }));
    on('skip', vipOnly(() => { if (game.phase !== 'teach') return { error: 'Not now' }; pick(); }));
    on('next', vipOnly(() => { if (game.phase !== 'replay') return { error: 'Not now' }; next(); }));
    on('lobby', vipOnly(() => { if (!['replay', 'final', 'pick', 'teach'].includes(game.phase)) return { error: 'Not in the middle of a heist' }; lobby(); }));

    on('pick', ({ tool }) => {
      if (game.phase !== 'pick') return { error: 'Not now' };
      const c = game.cast;
      if (c.burglar.id === D.playerId) { if (D.pad || !BURGLAR_TOOLS.includes(tool)) return { error: 'Not one of your tools' }; c.burglar.tool = tool; maybeReady(); return; }
      const g = c.guards.find((x) => x.id === D.playerId);
      if (!g) return { error: 'You’re in from the next game' };
      const free = GUARD_TOOLS.filter((x) => !c.guards.some((o) => o !== g && o.tool === x)), list = free.length ? free : GUARD_TOOLS;
      if (tool === 'next') tool = list[(list.indexOf(g.tool) + 1) % list.length]; // a controller flicking through
      if (!GUARD_TOOLS.includes(tool)) return { error: 'Not one of your tools' };
      if (!list.includes(tool)) return { error: 'Somebody has that one' };
      g.tool = tool;
      if (!D.pad) maybeReady();
    });
    on('picked', () => { if (game.phase === 'pick' && D.pad) maybeReady(); });

    // The stick and the buttons, many times a second: no reply and no broadcast
    let budget = 0, since = 0;
    socket.on('in', (data) => {
      const now = Date.now();
      if (now - since > 1000) { since = now; budget = 0; }
      if (++budget > 90 || !heist || game.phase !== 'play' || !data || typeof data !== 'object') return;
      const p = player(D.playerId);
      if (!p || (D.pad && p.id === game.cast.burglar.id)) return; // the burglar only ever uses their phone
      if (Number.isSafeInteger(data.s)) D.seq = data.s;
      // Phone and controller at once: whichever is pushed wins
      p.hands[D.pad ? 'pad' : 'phone'] = data;
      const { phone = {}, pad = {} } = p.hands, size = (q) => Math.hypot(Number(q.x) || 0, Number(q.y) || 0), move = size(pad) > 0.15 ? pad : phone;
      const both = { x: move.x, y: move.y };
      for (const k of ['tackle', 'tool', 'light', 'job', 'sack']) both[k] = phone[k] === true || pad[k] === true;
      heist.input(p.id, both);
    });

    function gone(quit) {
      const p = player(D.playerId), others = sockets().filter((s) => s !== socket && s.data.playerId === D.playerId && D.playerId);
      if (D.pad && !sockets().some((s) => s !== socket && s.data.pad === D.pad) && (quit || game.phase === 'lobby')) {
        pads.delete(D.pad);
        if (p && !p.padOnly) { D.pad = null; return; }
      }
      if (p) p.hands = {};
      if (!p || others.length) return;
      p.connected = false;
      if (heist) heist.input(p.id, { x: 0, y: 0 });
      if (game.phase === 'lobby') { game.players = game.players.filter((x) => x !== p); for (const q of pads.values()) if (q.player === p.id) { giveTo(q, null); for (const s of sockets()) if (s.data.pad === q.id) s.data.playerId = q.player; } }
      maybeReady();
    }
    socket.on('disconnect', () => { if (!D.tv) { gone(false); broadcast(); } });
  });
}

module.exports = { setup, timing };
