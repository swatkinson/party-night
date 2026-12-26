// Trap Tank — server. setup(ctx) runs once per room, so everything inside it is one room's state.
// The server owns the whole game: rooms and items are dealt here, drawings are cleaned here, and only
// the server counts votes. Phones and the TV render the view they're sent.
//
// Flow: lobby → (brief → draw → pitch × N → vote → reveal) × rounds → final → lobby
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { CONTENT, THEMES } = require('./lib/content');
const R = require('./lib/rules');

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 10;
const NAME_MAX = 16;
const BRIEF_MS = 9000;
const VOTE_MS = 45000;
const REVEAL_MS = 19000;
const LEAVE_GRACE_MS = Number(process.env.TRAP_TANK_GRACE_MS) || 12000;
const OPTIONS = { rounds: [1, 2, 3, 4, 5], drawSecs: [60, 90, 120, 150], pitchSecs: [30, 45, 60, 90] };
const DEFAULTS = { rounds: 3, drawSecs: 90, pitchSecs: 45 };
const REACTIONS = 5;
const UNTITLED = 'The Untitled Trap';

function setup(ctx, { rng = Math.random } = {}) {
  const { router } = ctx;
  const io = ctx.io;
  const pub = path.join(__dirname, 'public');

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#101A33', light: '#FFF7E8' }));
  router.use(express.static(pub, { index: false }));

  // ---------- state ----------
  const game = {
    phase: 'lobby',
    players: [], // { id, name, connected, trophies }
    vipId: null,
    settings: { ...DEFAULTS },
    theme: THEMES[0], // words and art only: 'classic' or 'christmas', fixed while a game is on
    round: 0,
    twist: '',
    entries: {}, // this round, by player id: { room, items, card, trap, strokes, done }
    order: [], // this round's entrants, in pitching order
    pitchIdx: 0,
    votes: {}, // voterId → entrantId
    result: null, // { winners: [ids], votes }
    hall: [], // every winning trap: { round, pid, name, trap, room, key }
    endsAt: 0,
    step: 0,
  };
  const art = new Map(); // `${round}:${pid}` → strokes, sent to clients once pitching starts
  let usedTwists = [];
  let usedCards = [];
  let roomHistory = {};
  let timer = null;
  let graceTimer = null;
  ctx.onClose(() => { clearTimeout(timer); clearTimeout(graceTimer); });

  // Moves on once everyone has locked in (draw) or voted (vote). Players whose phone has dropped only
  // stop counting after a grace period, since phones lock and reload all the time.
  function settle(ignoreAbsent) {
    const who = ignoreAbsent ? connected() : game.players;
    if (game.phase === 'draw') {
      if (who.length && who.every((x) => game.entries[x.id]?.done)) return startPitches();
    } else if (game.phase === 'vote') {
      const eligible = who.filter((p) => game.order.some((id) => id !== p.id));
      if (eligible.length && eligible.every((v) => game.votes[v.id])) return reveal();
    } else return;
    if (!ignoreAbsent && game.players.some((p) => !p.connected)) armGrace();
  }
  let graceFor = '';
  function armGrace() {
    const ph = game.phase, round = game.round, k = ph + round;
    if (graceTimer && graceFor === k) return; // already counting down: a new lock-in doesn't restart it
    clearTimeout(graceTimer);
    graceFor = k;
    graceTimer = setTimeout(() => { graceTimer = null; if (game.phase === ph && game.round === round) { settle(true); broadcast(); } }, LEAVE_GRACE_MS);
  }

  const player = (id) => game.players.find((p) => p.id === id);
  const connected = () => game.players.filter((p) => p.connected);
  // The VIP is the earliest player still here, so a VIP whose phone drops gets the crown back on return
  const ensureVip = () => { game.vipId = connected()[0]?.id || game.players[0]?.id || null; };
  // Each player has a secret id (kept on their phone, used to rejoin) and a public one (pub) that is
  // the only id any view shows, so nobody can read someone else's id off a ballot and join as them.
  const pubOf = (id) => player(id)?.pub;
  const byPub = (pub) => game.players.find((p) => p.pub === pub);
  const key = (id, round = game.round) => `${round}:${pubOf(id)}`;
  // A trap needs actual ink: a name alone, or only eraser strokes, is a blank pad
  const inked = (e) => e.strokes.some((s) => s.c >= 0);
  const content = () => CONTENT[game.theme];
  const roomOf = (i) => content().rooms[i] || content().rooms[0];

  function schedule(ms, fn) {
    clearTimeout(timer);
    game.endsAt = ms ? Date.now() + ms : 0;
    game.step += 1; // every phase or pitch change; skips carry the step they meant to skip
    timer = ms ? setTimeout(() => { timer = null; fn(); broadcast(); }, ms) : null;
  }

  function draw(list, used) {
    let fresh = list.filter((x) => !used.includes(x));
    if (!fresh.length) { used.length = 0; fresh = list; }
    const pick = fresh[Math.floor(rng() * fresh.length)];
    used.push(pick);
    return pick;
  }

  // ---------- phases ----------
  function startGame() {
    for (const p of game.players) p.trophies = 0;
    game.round = 0;
    game.hall = [];
    art.clear();
    roomHistory = {};
    usedTwists = [];
    nextRound();
  }

  function nextRound() {
    game.round += 1;
    game.twist = draw(content().twists, usedTwists);
    const ids = game.players.map((p) => p.id);
    const rooms = R.assignRooms(ids, content().rooms.length, roomHistory, rng);
    const items = R.dealItems(ids, content().items, rng);
    game.entries = {};
    for (const id of ids) {
      (roomHistory[id] ||= []).push(rooms[id]);
      game.entries[id] = { room: rooms[id], items: items[id], card: draw(content().pitchCards, usedCards), trap: '', strokes: [], done: false };
    }
    game.order = [];
    game.votes = {};
    game.result = null;
    game.phase = 'brief';
    schedule(BRIEF_MS, startDrawing);
  }

  function startDrawing() {
    game.phase = 'draw';
    schedule(game.settings.drawSecs * 1000, startPitches);
  }

  function startPitches() {
    const ids = game.players.map((p) => p.id).filter((id) => {
      const e = game.entries[id];
      return e && inked(e);
    });
    game.order = R.shuffle(ids, rng);
    for (const id of game.order) {
      const e = game.entries[id];
      if (!e.trap) e.trap = UNTITLED;
      e.done = true;
      art.set(key(id), e.strokes);
    }
    sendArt(io, game.order.map((id) => key(id)));
    if (!game.order.length) return reveal();
    game.phase = 'pitch';
    game.pitchIdx = 0;
    schedule(game.settings.pitchSecs * 1000, nextPitch);
  }

  function nextPitch() {
    game.pitchIdx += 1;
    if (game.pitchIdx < game.order.length) return schedule(game.settings.pitchSecs * 1000, nextPitch);
    startVote();
  }

  function startVote() {
    // A lone trap has nobody to beat: it's built without a vote
    if (game.order.length < 2) return reveal();
    game.phase = 'vote';
    game.votes = {};
    schedule(VOTE_MS, reveal);
  }


  function reveal() {
    game.result = game.order.length === 1 ? { winners: [...game.order], votes: 0 } : R.tally(game.votes, game.order);
    for (const id of game.result.winners) {
      const p = player(id);
      if (p) p.trophies += 1;
      const e = game.entries[id];
      game.hall.push({ round: game.round, pid: pubOf(id), name: p?.name || '?', trap: e.trap, room: roomOf(e.room).name, key: key(id) });
    }
    game.phase = 'reveal';
    schedule(REVEAL_MS, afterReveal);
  }

  function afterReveal() {
    if (game.round < game.settings.rounds) return nextRound();
    game.phase = 'final';
    schedule(0);
  }

  function advance() {
    if (game.phase === 'brief') startDrawing();
    else if (game.phase === 'draw') startPitches();
    else if (game.phase === 'pitch') nextPitch();
    else if (game.phase === 'vote') reveal();
    else if (game.phase === 'reveal') afterReveal();
  }

  // ---------- views ----------
  const left = () => (game.endsAt ? Math.max(0, game.endsAt - Date.now()) : 0);
  const pitchView = () => {
    const pid = game.order[game.pitchIdx];
    const e = game.entries[pid];
    if (!e) return null;
    return { pid: pubOf(pid), name: player(pid)?.name || '?', trap: e.trap, room: roomOf(e.room), items: e.items, key: key(pid), idx: game.pitchIdx, total: game.order.length, here: !!player(pid)?.connected };
  };
  const entrantView = (id) => {
    const e = game.entries[id];
    return { pid: pubOf(id), name: player(id)?.name || '?', trap: e.trap, room: roomOf(e.room), items: e.items, key: key(id) };
  };
  const resultView = () => game.result && { votes: game.result.votes, winners: game.result.winners.map(entrantView), entrants: game.order.length };
  const champions = () => {
    const top = Math.max(0, ...game.players.map((p) => p.trophies));
    return top ? game.players.filter((p) => p.trophies === top).map((p) => p.pub) : [];
  };

  function tvView() {
    const v = {
      phase: game.phase, theme: game.theme, step: game.step, room: ctx.room, joinUrl: ctx.publicUrl, vipId: pubOf(game.vipId), settings: game.settings, choices: OPTIONS,
      players: game.players.map(({ pub, name, connected, trophies }) => ({ id: pub, name, connected, trophies })),
      round: game.round, rounds: game.settings.rounds, twist: game.twist, left: left(), hall: game.hall,
    };
    if (['brief', 'draw'].includes(game.phase)) v.house = game.players.filter((p) => game.entries[p.id]).map((p) => ({ pid: p.pub, name: p.name, room: roomOf(game.entries[p.id].room), done: game.entries[p.id].done }));
    if (game.phase === 'pitch') v.pitch = pitchView();
    if (game.phase === 'vote') { v.entrants = game.order.map(entrantView); v.voted = Object.keys(game.votes).map(pubOf); v.voters = game.players.filter((p) => game.order.some((id) => id !== p.id)).map((p) => p.pub); }
    if (game.phase === 'reveal') v.result = resultView();
    if (game.phase === 'final') v.champions = champions();
    return v;
  }

  function phoneView(id) {
    const me = player(id);
    const e = game.entries[id];
    const v = {
      phase: game.phase, theme: game.theme, step: game.step, isVip: id === game.vipId, count: game.players.length, settings: game.settings, choices: OPTIONS,
      me: me && { id: me.pub, name: me.name, trophies: me.trophies }, round: game.round, rounds: game.settings.rounds,
      twist: game.twist, left: left(), minPlayers: MIN_PLAYERS,
    };
    if (e && ['brief', 'draw', 'pitch'].includes(game.phase)) v.mine = { room: roomOf(e.room), items: e.items, card: e.card, done: e.done, trap: e.trap, entered: game.order.includes(id) };
    if (game.phase === 'pitch') v.pitch = pitchView();
    if (game.phase === 'vote') { v.options = game.order.filter((x) => x !== id).map(entrantView); v.myVote = pubOf(game.votes[id]) || null; v.canVote = game.order.some((x) => x !== id); }
    if (game.phase === 'reveal') v.result = resultView();
    if (game.phase === 'final') { v.champions = champions(); v.standings = game.players.map((p) => ({ name: p.name, trophies: p.trophies })).sort((a, b) => b.trophies - a.trophies); }
    return v;
  }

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
      }
    });
  }

  // Drawings travel once, separately from the state, so votes and timers don't resend them.
  function sendArt(target, keys) {
    const out = {};
    for (const k of keys) if (art.has(k)) out[k] = art.get(k);
    if (Object.keys(out).length) target.emit('art', out);
  }
  const knownArt = () => [...art.keys()].filter((k) => k.startsWith(game.round + ':') || game.hall.some((h) => h.key === k));

  // ---------- events ----------
  io.on('connection', (socket) => {
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      const quiet = result.quiet;
      delete result.quiet;
      if (typeof ack === 'function') ack(result);
      if (!quiet) broadcast(); // reactions and drafts change nothing anyone else sees
    });
    const me = () => player(socket.data.playerId);
    const isVip = () => socket.data.tv || (socket.data.playerId && socket.data.playerId === game.vipId);
    let lastReact = 0;
    // Phones that haven't joined get no state, but their join screen follows the theme too
    socket.emit('theme', { theme: game.theme });

    on('tv:hello', () => { socket.data.tv = true; sendArt(socket, knownArt()); });

    on('join', ({ id, name }) => {
      const back = id && player(id);
      if (back) {
        back.connected = true;
        socket.data.playerId = back.id;
        sendArt(socket, knownArt());
        const e = game.entries[back.id];
        if (e && game.phase === 'draw') socket.emit('mine', { round: game.round, strokes: e.strokes, trap: e.trap });
        return { id: back.id };
      }
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      if (game.phase !== 'lobby') return { error: 'A game is in progress. Join when it ends.' };
      const same = game.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
      // In the lobby there's nothing secret yet, so a dropped player who lost their id can just retype their name
      if (same && !same.connected) { same.connected = true; socket.data.playerId = same.id; return { id: same.id }; }
      if (same) return { error: 'Someone already has that name' };
      if (game.players.length >= MAX_PLAYERS) return { error: 'The house is full' };
      const rid = () => Math.random().toString(36).slice(2, 12);
      const p = { id: rid() + rid(), pub: rid(), name, connected: true, trophies: 0 };
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    on('settings', (s) => {
      if (!isVip()) return { error: 'Only the VIP can change settings' };
      if (game.phase !== 'lobby') return { error: 'Not now' };
      for (const k of Object.keys(OPTIONS)) {
        const n = Number(s[k]);
        if (OPTIONS[k].includes(n)) game.settings[k] = n;
      }
    });

    on('theme', ({ theme }) => {
      if (!isVip()) return { error: 'Only the VIP can change the theme' };
      if (game.phase !== 'lobby') return { error: 'Not now' };
      if (!THEMES.includes(theme)) return { error: 'No such theme' };
      game.theme = theme;
      io.emit('theme', { theme });
    });

    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase !== 'lobby') return { error: 'Already playing' };
      // Phones that dropped in the lobby and never came back don't get a room
      const here = connected();
      if (here.length < MIN_PLAYERS) return { error: `Need at least ${MIN_PLAYERS} inventors` };
      game.players = here;
      startGame();
    });

    const saveDrawing = ({ strokes, trap }) => {
      const p = me();
      const e = p && game.entries[p.id];
      if (game.phase !== 'draw' || !e) return null;
      if (strokes !== undefined) e.strokes = R.cleanDrawing(strokes);
      if (trap !== undefined) e.trap = R.cleanName(trap);
      return e;
    };
    on('draft', (d) => (saveDrawing(d) ? { ok: true, quiet: true } : { error: 'Not now', quiet: true }));
    on('submit', (d) => {
      const e = saveDrawing(d);
      if (!e) return { error: 'Not now' };
      if (!inked(e)) return { error: 'Draw your trap first' };
      if (!e.trap) return { error: 'Give your trap a name' };
      e.done = true;
      // Everyone has locked in: no need to wait out the clock
      settle(false);
    });
    on('unsubmit', () => {
      const e = me() && game.entries[me().id];
      if (game.phase !== 'draw' || !e) return { error: 'Not now' };
      e.done = false;
    });

    // A double tap, a held key or two people pressing at once must skip one step, not two
    const stale = (d) => d.step !== undefined && d.step !== game.step;
    on('pitchDone', (d) => {
      if (game.phase !== 'pitch') return { error: 'Not now' };
      if (stale(d)) return { ok: true };
      if (game.order[game.pitchIdx] !== socket.data.playerId && !isVip()) return { error: "It's not your pitch" };
      nextPitch();
    });

    on('react', ({ k }) => {
      const p = me();
      const n = Number(k);
      if (game.phase !== 'pitch' || !p || !Number.isInteger(n) || n < 0 || n >= REACTIONS) return { error: 'Not now' };
      if (game.order[game.pitchIdx] === p.id) return { error: 'No cheering for yourself' };
      const now = Date.now();
      if (now - lastReact < 300) return { ok: true, quiet: true };
      lastReact = now;
      for (const s of io.sockets.values()) if (s.data.tv) s.emit('reaction', { k: n, name: p.name });
      return { ok: true, quiet: true };
    });

    on('vote', ({ pid: pub }) => {
      const p = me();
      if (game.phase !== 'vote' || !p) return { error: 'Not now' };
      const pid = byPub(pub)?.id;
      if (pid === p.id) return { error: "You can't invest in your own trap" };
      if (!game.order.includes(pid)) return { error: 'That trap is not in the Den' };
      if (game.votes[p.id]) return { error: 'Your vote is already in' };
      game.votes[p.id] = pid;
      settle(false);
    });

    on('advance', (d) => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      if (stale(d)) return { ok: true };
      advance();
    });

    on('again', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      if (game.phase !== 'final') return { error: 'Not now' };
      game.players = game.players.filter((p) => p.connected);
      for (const p of game.players) p.trophies = 0;
      game.phase = 'lobby';
      game.round = 0;
      game.hall = [];
      art.clear();
      schedule(0);
    });

    socket.on('disconnect', () => {
      const p = me();
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (!p || still) return;
      p.connected = false;
      // A missing voter shouldn't hold up the Den, nor a missing drawer the pitches. But phones lock
      // and reload all the time, so give them a moment to come back before moving on without them.
      if (['draw', 'vote'].includes(game.phase)) armGrace();
      broadcast();
    });
  });
}

module.exports = { setup };
