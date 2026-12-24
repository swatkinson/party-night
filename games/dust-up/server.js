// Dust-Up: server. It owns the room: who's playing, the draft, scores and which arena comes next.
// The fight itself (public/sim) runs in the TV page, because controllers are plugged into the TV and a
// round trip to the server would make a fast game feel laggy. Phones' input is checked here and passed
// to the TV, and the TV reports only who was left standing. See README.md → "How it works".
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const GADGETS = require('./public/sim/gadgets.js');
const { ARENAS, RULES } = require('./public/sim/arenas.js');

const MAX_PLAYERS = 8;
const NAME_MAX = 12;
const MAX_LEVEL = 3;
const SLOTS = 3;
const TARGETS = [3, 5, 7];
const LOOKS = 8;
const BOT_NAMES = ['Lint', 'Crumb', 'Fuzz', 'Speck', 'Tuft', 'Mote', 'Fleck', 'Wisp'];
const timing = { draft: 25000, tally: 5500, grace: 60000 }; // tests shrink these

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const num = (v) => Math.max(-1, Math.min(1, Number(v) || 0));

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.use(express.static(pub, { index: false }));

  // ---------- state ----------
  const game = {
    phase: 'lobby', // lobby → draft → fight → tally → draft … → podium → lobby
    players: [], // { id, name, look, bot, connected, wins, kos, gadgets: [{ id, level }], offer, picked, out }
    vipId: null, target: 5, bots: 0,
    round: 0, fight: 0, // fight counts attempts, so a report from an abandoned one is ignored
    arena: null, rule: 'none', fighters: [], last: null, ends: 0,
  };
  let bag = []; // arenas not played yet
  let host = null; // the TV that runs the fight: the newest one
  let timer = null;
  const later = (ms, fn) => { clearTimeout(timer); game.ends = Date.now() + ms; timer = setTimeout(() => { fn(); broadcast(); }, ms); };
  const graces = new Set();
  ctx.onClose(() => { clearTimeout(timer); for (const t of graces) clearTimeout(t); });

  const player = (id) => game.players.find((p) => p.id === id);
  const humans = () => game.players.filter((p) => !p.bot);
  const here = () => game.players.filter((p) => p.bot || p.connected);
  const ensureVip = () => { if (!player(game.vipId)?.connected) game.vipId = humans().find((p) => p.connected)?.id || null; };
  const freeLook = (from = 0, skip) => { for (let i = 0; i < LOOKS; i++) { const l = (from + i) % LOOKS; if (!game.players.some((p) => p.look === l && p.id !== skip)) return l; } return 0; };
  const newPlayer = (name, bot) => ({ id: Math.random().toString(36).slice(2, 12), name, bot, look: freeLook(), connected: true, wins: 0, kos: 0, gadgets: [], offer: null, picked: false, out: false });

  const tvView = (socket) => ({
    phase: game.phase, room: ctx.room, joinUrl: ctx.publicUrl, host: socket === host, vipId: game.vipId, target: game.target, bots: game.bots,
    round: game.round, fight: game.fight, arena: game.arena, rule: game.rule, fighters: game.fighters, last: game.last, left: Math.max(0, game.ends - Date.now()),
    players: game.players.map(({ id, name, look, bot, connected, wins, kos, gadgets, offer, picked }) => ({ id, name, look, bot, connected, wins, kos, gadgets, offer, picked })),
  });
  const phoneView = (p) => ({
    phase: game.phase, isVip: p.id === game.vipId, target: game.target, bots: game.bots, count: game.players.length, round: game.round,
    fighting: game.fighters.includes(p.id), last: game.last && { winner: game.last.winner, name: player(game.last.winner)?.name || null },
    me: { id: p.id, name: p.name, look: p.look, wins: p.wins, gadgets: p.gadgets, offer: p.offer, picked: p.picked, out: p.out },
  });
  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('state', tvView(s));
        else { const p = player(s.data.playerId); if (p) s.emit('state', phoneView(p)); else if (s.data.playerId) { s.data.playerId = null; s.emit('state', { phase: game.phase, me: null }); } }
      }
    });
  }

  // ---------- the draft ----------
  function offerFor(p, n) {
    const open = Object.keys(GADGETS).filter((id) => (p.gadgets.find((g) => g.id === id)?.level || 0) < MAX_LEVEL);
    const mine = shuffle(open.filter((id) => p.gadgets.some((g) => g.id === id)));
    const fresh = shuffle(open.filter((id) => !p.gadgets.some((g) => g.id === id)));
    // Once your pockets are full, there's always a level-up on offer if one is left
    const list = p.gadgets.length >= SLOTS && mine.length ? [mine[0], ...shuffle([...mine.slice(1), ...fresh])] : shuffle([...mine, ...fresh]);
    return shuffle(list.slice(0, n));
  }
  function take(p, id, slot) {
    const own = p.gadgets.find((g) => g.id === id);
    if (own) own.level = Math.min(MAX_LEVEL, own.level + 1);
    else if (p.gadgets.length < SLOTS) p.gadgets.push({ id, level: 1 });
    else p.gadgets[slot] = { id, level: 1 };
    p.picked = true;
  }
  function autoPick(p) {
    if (p.picked || !p.offer) return;
    const id = p.offer.find((o) => p.gadgets.some((g) => g.id === o)) || p.offer[0];
    if (id) take(p, id, Math.floor(Math.random() * SLOTS)); else p.picked = true;
  }
  const outsiders = () => game.players.filter((p) => !p.bot && !p.connected);
  function maybeFight() {
    if (game.phase === 'draft' && here().every((p) => p.picked)) later(900, startFight);
  }
  function startDraft() {
    // Bots don't play on alone after everyone has left
    if (here().length < 2 || !humans().some((p) => p.connected)) return toLobby();
    game.phase = 'draft';
    game.round += 1;
    const firstOut = game.last?.order?.[0];
    for (const p of game.players) {
      p.out = false; p.picked = false;
      // Joined late: catch up with a few random gadgets
      while (p.gadgets.length < Math.min(SLOTS - 1, game.round - 1)) take(p, pick(Object.keys(GADGETS).filter((id) => !p.gadgets.some((g) => g.id === id))));
      p.picked = false;
      p.offer = offerFor(p, p.id === firstOut ? 4 : 3); // first out last round gets an extra choice
      if (p.bot || !p.offer.length) autoPick(p);
    }
    later(timing.draft, startFight);
    maybeFight();
  }
  function startFight() {
    if (game.phase !== 'draft') return;
    for (const p of game.players) { autoPick(p); p.offer = null; }
    if (here().length < 2) return toLobby();
    if (!bag.length) bag = shuffle(Object.keys(ARENAS)).sort((a) => (a === game.arena ? -1 : 0)); // popped from the end, so no repeats back to back
    game.arena = bag.pop();
    game.rule = game.round >= 3 && Math.random() < 0.5 ? pick(Object.keys(RULES).filter((r) => r !== 'none' && r !== game.rule)) : 'none';
    clearTimeout(timer);
    beginFight();
  }
  function beginFight() {
    game.phase = 'fight';
    game.fight += 1;
    game.fighters = here().map((p) => p.id);
    for (const p of game.players) p.out = !game.fighters.includes(p.id);
  }
  function endFight({ winner, order, kos }) {
    const known = (id) => game.fighters.includes(id);
    winner = known(winner) ? winner : null;
    game.last = { winner, order: [...new Set(Array.isArray(order) ? order.filter(known) : [])], kos: {} };
    for (const id of game.fighters) {
      const p = player(id);
      if (!p) continue;
      const n = Math.max(0, Math.min(MAX_PLAYERS, Math.floor(Number(kos?.[id]) || 0)));
      p.kos += n; game.last.kos[id] = n;
      if (id === winner) p.wins += 1;
    }
    const won = player(winner)?.wins >= game.target;
    game.phase = 'tally';
    later(timing.tally, won ? () => { game.phase = 'podium'; } : startDraft);
  }
  function reset() {
    game.round = 0; game.last = null; game.rule = 'none'; bag = [];
    for (const p of game.players) Object.assign(p, { wins: 0, kos: 0, gadgets: [], offer: null, picked: false, out: false });
  }
  function toLobby() {
    clearTimeout(timer);
    game.phase = 'lobby';
    for (const p of outsiders()) drop(p);
    reset();
  }
  const drop = (p) => { game.players = game.players.filter((x) => x !== p); };
  function syncBots() {
    const bots = game.players.filter((p) => p.bot);
    while (bots.length > game.bots) drop(bots.pop());
    while (bots.length < game.bots && game.players.length < MAX_PLAYERS) {
      const p = newPlayer(BOT_NAMES.find((n) => !game.players.some((q) => q.name.toLowerCase() === n.toLowerCase())), true);
      game.players.push(p); bots.push(p);
    }
    game.bots = bots.length;
  }

  // ---------- events ----------
  io.on('connection', (socket) => {
    const on = (event, fn) => socket.on(event, (data, ack) => {
      if (typeof data === 'function') { ack = data; data = {}; }
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const me = () => player(socket.data.playerId);
    const isVip = () => socket.data.tv || (socket.data.playerId && socket.data.playerId === game.vipId);

    on('tv:hello', ({ page }) => {
      const same = host && host.data.page === page;
      Object.assign(socket.data, { tv: true, page: String(page || '').slice(0, 40) });
      host = socket;
      // A reloaded or different TV has lost the fight, so the round starts over. A network blip hasn't.
      if (game.phase === 'fight' && !same) beginFight();
    });
    on('tv:out', ({ id, fight }) => {
      const p = player(id);
      if (socket === host && game.phase === 'fight' && fight === game.fight && p) p.out = true;
    });
    on('tv:result', (d) => {
      if (socket !== host || game.phase !== 'fight' || d.fight !== game.fight) return { error: 'Not now' };
      endFight(d);
    });

    on('join', ({ id, name }) => {
      const back = typeof id === 'string' && player(id);
      if (back && !back.bot) { back.connected = true; socket.data.playerId = back.id; return { id: back.id }; }
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      const same = game.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (same && !same.bot && !same.connected) { same.connected = true; socket.data.playerId = same.id; return { id: same.id }; }
      if (same) return { error: 'Someone already has that name' };
      if (game.players.length >= MAX_PLAYERS) {
        // People come before bots and before someone who left
        const gone = game.players.find((p) => p.bot && game.phase === 'lobby') || outsiders()[0];
        if (!gone) return { error: 'The game is full (8 bunnies)' };
        drop(gone);
        if (gone.bot) game.bots -= 1;
      }
      const p = newPlayer(name, false);
      if (game.phase === 'draft') p.picked = true; // plays from the next draft
      p.out = game.phase === 'fight';
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    // Phone input, many times a second: cleaned up and handed to the TV that runs the fight
    socket.on('in', (d) => {
      const p = me();
      if (!p || !d || typeof d !== 'object' || game.phase !== 'fight' || !host) return;
      host.emit('in', { id: p.id, x: num(d.x), y: num(d.y), jump: !!d.jump, g: [0, 1, 2].map((i) => !!(Array.isArray(d.g) && d.g[i])) });
    });

    on('pick', ({ id, slot }) => {
      const p = me();
      if (!p || game.phase !== 'draft' || p.picked || !p.offer) return { error: 'Not now' };
      if (!p.offer.includes(id)) return { error: 'That gadget isn’t on offer' };
      const full = p.gadgets.length >= SLOTS && !p.gadgets.some((g) => g.id === id);
      if (full && ![0, 1, 2].includes(slot)) return { error: 'Choose a gadget to swap out', needSlot: true };
      take(p, id, slot);
      maybeFight();
    });
    on('look', () => {
      const p = me();
      if (!p || game.phase !== 'lobby') return { error: 'Change your look in the lobby' };
      p.look = freeLook(p.look + 1, p.id);
    });
    on('settings', ({ target, bots }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (game.phase !== 'lobby') return { error: 'Change that in the lobby' };
      if (TARGETS.includes(target)) game.target = target;
      if (Number.isInteger(bots)) { game.bots = Math.max(0, Math.min(MAX_PLAYERS - humans().length, bots)); syncBots(); }
    });
    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase !== 'lobby' && game.phase !== 'podium') return { error: 'Already playing' };
      if (here().length < 2) return { error: 'Need two bunnies. Add a bot?' };
      for (const p of outsiders()) drop(p);
      reset();
      startDraft();
    });
    on('lobby', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      toLobby();
    });
    on('leave', () => { const p = me(); if (p && game.phase === 'lobby') { drop(p); socket.data.playerId = null; } });

    socket.on('disconnect', () => {
      if (socket === host) {
        const next = [...io.sockets.values()].filter((s) => s.data.tv && s !== socket).pop();
        // With another TV open, it takes over; otherwise keep the seat for the same page coming back
        if (next) { host = next; if (game.phase === 'fight') beginFight(); broadcast(); }
      }
      const p = me();
      if (!p || [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id)) return;
      p.connected = false;
      if (host?.connected) host.emit('in', { id: p.id, x: 0, y: 0, jump: false, g: [] });
      if (game.phase === 'lobby') {
        const t = setTimeout(() => { graces.delete(t); if (game.phase === 'lobby' && !p.connected && player(p.id) === p) { drop(p); broadcast(); } }, timing.grace);
        graces.add(t);
      }
      maybeFight();
      broadcast();
    });
  });
}

module.exports = { setup, timing };
