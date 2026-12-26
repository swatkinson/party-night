// Dust-Up: server. It owns the room: who's playing, the junk pile, every piece in the level, and scores.
// The fight itself (public/sim) runs in the TV page, because controllers are plugged into the TV and a
// round trip to the server would make a fast game feel laggy. Phones' input is checked here and passed
// to the TV, and the TV reports only who was left standing. See README.md → "How it works".
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { deal } = require('./public/sim/gadgets.js');
const LEVELS = require('./public/sim/levels.js');
const { dims, ALL, blocked, swallowed, nearest, cunning, pile } = require('./public/sim/pieces.js');
const { SKILLS } = require('./public/sim/bots.js');

const MAX_PLAYERS = 8;
const NAME_MAX = 12;
const TARGETS = [5, 10, 15];
const ROUNDS = 10; // a match ends here even if nobody has reached the target
const SURVIVE = 3; // points for the last bunny standing; a knock-out, by hand or by trap, is 1
const LOOKS = 8;
const BOT_NAMES = ['Lint', 'Crumb', 'Fuzz', 'Speck', 'Tuft', 'Mote', 'Fleck', 'Wisp'];
const timing = { grab: 14000, place: 25000, late: 1500, settle: 900, bot: 1500, tally: 6500, grace: 60000 }; // tests shrink these

// Shown on the podium. Each goes to whoever did most of it (at least `min`), and nobody gets two
const AWARDS = [
  { id: 'traps', title: 'Most Dangerous Decorator', min: 2, say: (n) => `Their junk caught ${n}` },
  { id: 'own', title: 'Own Worst Enemy', min: 1, say: (n) => `Caught by their own trap ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}` },
  { id: 'kos', title: 'Fluff Buster', min: 2, say: (n) => `${n} knock-outs by hand` },
  { id: 'fell', title: 'Vacuum’s Favourite', min: 2, say: (n) => `Fell in ${n} times, unassisted` },
  { id: 'first', title: 'Early Bird', min: 2, say: (n) => `First out ${n} times` },
  { id: 'quiet', title: 'Innocent Bystander', min: 3, say: (n) => `${n} rounds without hurting anyone` },
];
const blank = () => ({ traps: 0, own: 0, kos: 0, fell: 0, first: 0, quiet: 0 });
function awards(players) {
  const list = [], had = new Set();
  for (const a of AWARDS) {
    const best = players.filter((p) => !had.has(p.id) && p.stats[a.id] >= a.min).sort((x, y) => y.stats[a.id] - x.stats[a.id] || x.points - y.points)[0];
    if (!best || list.length === 4) continue;
    had.add(best.id);
    list.push({ to: best.id, title: a.title, why: a.say(best.stats[a.id]) });
  }
  return list;
}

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
    phase: 'lobby', // lobby → grab → place → fight → tally → grab … → podium → lobby
    players: [], // { id, name, look, bot, connected, points, wins, holding, done, out }
    vipId: null, target: 10, bots: 0, fluff: false, skill: 'normal', choice: 'random', // choice: the level picked in the lobby
    level: null, pieces: [], pile: [], gadgets: [], // pile: [{ kind, by }]
    round: 0, fight: 0, // fight counts attempts, so a report from an abandoned one is ignored
    fighters: [], last: null, champion: null, awards: [], ends: 0,
  };
  let pieceIds = 0;
  let host = null; // the TV that runs the fight: the newest one
  let timer = null;
  const later = (ms, fn) => { clearTimeout(timer); game.ends = Date.now() + ms; timer = setTimeout(() => { fn(); broadcast(); }, ms); };
  const graces = new Set();
  const soon = (ms, fn) => { const t = setTimeout(() => { graces.delete(t); fn(); }, ms); graces.add(t); };
  ctx.onClose(() => { clearTimeout(timer); for (const t of graces) clearTimeout(t); });

  const player = (id) => game.players.find((p) => p.id === id);
  const humans = () => game.players.filter((p) => !p.bot);
  const here = () => game.players.filter((p) => p.bot || p.connected);
  const ensureVip = () => { if (!player(game.vipId)?.connected) game.vipId = humans().find((p) => p.connected)?.id || null; };
  const freeLook = (from = 0, skip) => { for (let i = 0; i < LOOKS; i++) { const l = (from + i) % LOOKS; if (!game.players.some((p) => p.look === l && p.id !== skip)) return l; } return 0; };
  const newPlayer = (name, bot) => ({ id: Math.random().toString(36).slice(2, 12), name, bot, look: freeLook(), connected: true, points: 0, wins: 0, holding: null, done: true, out: false, stats: blank() });

  const tvView = (socket) => ({
    phase: game.phase, room: ctx.room, joinUrl: ctx.publicUrl, host: socket === host, vipId: game.vipId, target: game.target, bots: game.bots, fluff: game.fluff, skill: game.skill, choice: game.choice,
    level: game.level, pieces: game.pieces, pile: game.pile, gadgets: game.gadgets, round: game.round, rounds: ROUNDS, fight: game.fight, fighters: game.fighters,
    last: game.last, champion: game.champion, awards: game.awards, left: Math.max(0, game.ends - Date.now()), players: game.players,
  });
  const phoneView = (p) => ({
    phase: game.phase, isVip: p.id === game.vipId, target: game.target, bots: game.bots, fluff: game.fluff, skill: game.skill, choice: game.choice, round: game.round, gadgets: game.gadgets,
    pile: game.phase === 'grab' ? game.pile : [], fighting: game.fighters.includes(p.id), champion: player(game.champion)?.name || null, champ: game.champion === p.id, award: game.awards.find((a) => a.to === p.id) || null,
    last: game.last && { winner: game.last.winner, name: player(game.last.winner)?.name || null, gain: game.last.gain[p.id] || null, own: game.last.selfTrapped.includes(p.id) },
    me: { id: p.id, name: p.name, look: p.look, points: p.points, holding: p.holding, done: p.done, out: p.out },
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

  // ---------- building ----------
  const outsiders = () => game.players.filter((p) => !p.bot && !p.connected);
  const builders = () => here().filter((p) => !p.done);
  function startMatch() {
    for (const p of outsiders()) drop(p);
    reset();
    game.level = LEVELS[game.choice] ? game.choice : pick(Object.keys(LEVELS).filter((l) => l !== game.level || Object.keys(LEVELS).length < 2));
    startGrab();
  }
  function startGrab() {
    // Bots don't play on alone after everyone has left
    if (here().length < 2 || !humans().some((p) => p.connected)) return toLobby();
    game.phase = 'grab';
    game.round += 1;
    game.gadgets = deal(game.gadgets);
    game.pile = pile(game.pieces.length, here().length + 2).map((kind) => ({ kind, by: null }));
    for (const p of game.players) Object.assign(p, { holding: null, done: !(p.bot || p.connected), out: false });
    const round = game.round;
    for (const p of here()) if (p.bot) soon(timing.bot * (0.7 + Math.random() * 1.6), () => { if (game.phase === 'grab' && game.round === round) { grabAny(p); broadcast(); } });
    later(timing.grab, () => { for (const p of builders()) grabAny(p); startPlace(); });
  }
  const free = () => game.pile.map((item, i) => (item.by ? -1 : i)).filter((i) => i >= 0);
  function grab(p, i) {
    game.pile[i].by = p.id;
    p.holding = game.pile[i].kind;
    p.done = true;
    if (!builders().length) later(timing.settle, startPlace);
  }
  function grabAny(p) { const list = free(); if (!p.done && list.length) grab(p, pick(list)); }
  function startPlace() {
    if (game.phase !== 'grab') return;
    game.phase = 'place';
    for (const p of game.players) p.done = !p.holding || !(p.bot || p.connected);
    const round = game.round;
    for (const p of builders()) if (p.bot) soon(timing.bot * (1 + Math.random() * 2), () => { if (game.phase === 'place' && game.round === round && !p.done) { placeBot(p); broadcast(); } });
    // The TV drops whatever is still held where its cursor is. If it doesn't, the server finds a spot
    later(timing.place + timing.late, () => { for (const p of builders()) placeBot(p); beginFight(); });
    game.ends -= timing.late;
    if (!builders().length) later(timing.settle, beginFight);
  }
  function put(p, spot) {
    const piece = { kind: p.holding, x: spot.x, y: spot.y, rot: spot.rot };
    const why = blocked(game.level, game.pieces, piece);
    if (why) return why;
    let gone = [];
    if (ALL[piece.kind].nozzle) {
      gone = swallowed(game.pieces, piece);
      game.pieces = game.pieces.filter((q) => !gone.includes(q));
    } else game.pieces = [...game.pieces, { ...piece, id: ++pieceIds, by: p.id }];
    p.done = true; p.holding = null;
    if (host) host.emit('placed', { ...piece, id: ALL[piece.kind].nozzle ? null : pieceIds, by: p.id, gone });
    if (!builders().length) later(timing.settle, beginFight);
    return null;
  }
  function placeBot(p) {
    const { cols, rows } = dims(game.level);
    const any = () => ({ kind: p.holding, x: Math.floor(Math.random() * cols), y: 1 + Math.floor(Math.random() * (rows - 2)), rot: Math.floor(Math.random() * ALL[p.holding].turns) });
    let best = null;
    if (game.skill !== 'easy') best = cunning(game.level, game.pieces, p.holding);
    else if (ALL[p.holding].nozzle) {
      for (let i = 0; i < 12; i++) { const s = any(); if (blocked(game.level, game.pieces, s)) continue; const n = swallowed(game.pieces, s).length; if (!best || n > best.n) best = { ...s, n }; }
    } else best = nearest(game.level, game.pieces, any());
    if (!best || put(p, best)) { p.done = true; p.holding = null; } // nowhere left to put it
  }

  // ---------- the fight ----------
  function beginFight() {
    if (here().length < 2) return toLobby();
    clearTimeout(timer);
    game.phase = 'fight';
    game.fight += 1;
    game.fighters = here().map((p) => p.id);
    for (const p of game.players) { p.out = !game.fighters.includes(p.id); p.holding = null; p.done = true; }
  }
  function endFight({ winner, order, kos, traps, selfTrapped, fell }) {
    const known = (id) => game.fighters.includes(id) && !!player(id);
    const ids = (list) => [...new Set(Array.isArray(list) ? list.filter(known) : [])];
    const count = (from, id) => Math.max(0, Math.min(game.fighters.length - 1, Math.floor(Number(from?.[id]) || 0)));
    winner = known(winner) ? winner : null;
    game.last = { winner, order: ids(order), selfTrapped: ids(selfTrapped), gain: {} };
    const fallen = ids(fell);
    for (const id of game.fighters.filter(known)) {
      const p = player(id), gain = { win: id === winner ? SURVIVE : 0, kos: count(kos, id), traps: count(traps, id) };
      game.last.gain[id] = gain;
      p.points += gain.win + gain.kos + gain.traps;
      if (id === winner) p.wins += 1;
      p.stats.kos += gain.kos; p.stats.traps += gain.traps;
      if (game.last.selfTrapped.includes(id)) p.stats.own += 1;
      if (fallen.includes(id)) p.stats.fell += 1;
      if (game.last.order[0] === id) p.stats.first += 1;
      p.stats.quiet = p.stats.kos + p.stats.traps ? 0 : p.stats.quiet + 1;
    }
    // Reaching the target isn't enough: you finish by winning a round
    const done = player(winner)?.points >= game.target;
    const byScore = [...game.players].sort((a, b) => b.points - a.points || b.wins - a.wins || (b.id === winner) - (a.id === winner));
    if (done) game.champion = winner; else if (game.round >= ROUNDS) game.champion = byScore[0].id;
    game.phase = 'tally';
    later(timing.tally, game.champion ? () => { game.phase = 'podium'; game.awards = awards(game.players); } : startGrab);
  }
  function reset() {
    Object.assign(game, { round: 0, last: null, champion: null, awards: [], pieces: [], pile: [], fighters: [] });
    for (const p of game.players) Object.assign(p, { points: 0, wins: 0, holding: null, done: true, out: false, stats: blank() });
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
      p.out = game.phase === 'fight';
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    // Phone input, many times a second: cleaned up and handed to the TV. It moves a bunny in a fight and a
    // piece while building
    socket.on('in', (d) => {
      const p = me();
      if (!p || !d || typeof d !== 'object' || !['place', 'fight'].includes(game.phase) || !host) return;
      host.emit('in', { id: p.id, x: num(d.x), y: num(d.y), jump: !!d.jump, g: [0, 1, 2].map((i) => !!(Array.isArray(d.g) && d.g[i])) });
    });

    on('grab', ({ i }) => {
      const p = me();
      if (!p || game.phase !== 'grab' || p.done) return { error: 'Not now' };
      if (!Number.isInteger(i) || !game.pile[i]) return { error: 'That isn’t in the pile' };
      if (game.pile[i].by) return { error: 'Someone beat you to it' };
      grab(p, i);
    });
    // The cursors live on the TV, so the TV says where each player let go
    on('tv:place', ({ id, x, y, rot }) => {
      const p = player(id);
      if (socket !== host || game.phase !== 'place' || !p || p.done || !p.holding) return { error: 'Not now' };
      const why = put(p, { x, y, rot });
      if (why) return { error: why };
    });
    on('look', () => {
      const p = me();
      if (!p || game.phase !== 'lobby') return { error: 'Change your look in the lobby' };
      p.look = freeLook(p.look + 1, p.id);
    });
    on('settings', ({ target, bots, fluff, level, skill }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (game.phase !== 'lobby') return { error: 'Change that in the lobby' };
      if (TARGETS.includes(target)) game.target = target;
      if (typeof fluff === 'boolean') game.fluff = fluff;
      if (typeof skill === 'string' && Object.keys(SKILLS).includes(skill)) game.skill = skill;
      if (level === 'random' || Object.keys(LEVELS).includes(level)) game.choice = level;
      if (Number.isInteger(bots)) { game.bots = Math.max(0, Math.min(MAX_PLAYERS - humans().length, bots)); syncBots(); }
    });
    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase !== 'lobby' && game.phase !== 'podium') return { error: 'Already playing' };
      if (here().length < 2) return { error: 'Need two bunnies. Add a bot?' };
      startMatch();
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
      if (!p.done) {
        // Whoever leaves mid-build gives up their piece, so nobody waits for them
        p.done = true; p.holding = null;
        if (!builders().length && here().length) later(timing.settle, game.phase === 'grab' ? startPlace : beginFight);
      }
      broadcast();
    });
  });
}

module.exports = { setup, timing, awards };
