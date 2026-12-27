// Rocket Science — server. setup(ctx) runs once per room (each TV that opens the game gets its own room
// with a 4-letter code), so everything inside it is that room's state. The server owns the game state; the TV and the phones only render the view
// they're sent and send back what the player did. Start here, then replace the "playing" phase with
// the real game. See CLAUDE.md for the contract and conventions.
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');

const MAX_PLAYERS = 10;
const NAME_MAX = 16;

function setup(ctx) {
  const { router } = ctx;
  const io = ctx.io; // this room's Socket.IO namespace
  const pub = path.join(__dirname, 'public');

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  // The TV shows ctx.publicUrl (it contains the room code) and a QR code for it
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.use(express.static(pub, { index: false }));

  // ---------- state ----------
  const game = {
    phase: 'lobby', // lobby → playing → over → lobby
    players: [], // { id, name, connected, score }
    vipId: null, // first player in: can start the game from their phone
    taps: 0,
  };
  const player = (id) => game.players.find((p) => p.id === id);
  const ensureVip = () => {
    if (!player(game.vipId)?.connected) game.vipId = game.players.find((p) => p.connected)?.id || null;
  };

  // Each client gets only what it should see (phones never get other players' secrets)
  const tvView = () => ({ phase: game.phase, room: ctx.room, joinUrl: ctx.publicUrl, players: game.players, vipId: game.vipId, taps: game.taps });
  const phoneView = (id) => ({ phase: game.phase, me: player(id), isVip: id === game.vipId, count: game.players.length, taps: game.taps });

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

  // ---------- events ----------
  io.on('connection', (socket) => {
    // Every handler: validate input, change state, reply via ack, then broadcast the new views
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data || {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const me = () => player(socket.data.playerId);
    const isVip = () => socket.data.tv || socket.data.playerId === game.vipId;

    on('tv:hello', () => { socket.data.tv = true; });

    // Phones keep their id in localStorage, so a refresh or a dropped connection rejoins as the same player
    on('join', ({ id, name }) => {
      const back = id && player(id);
      if (back) { back.connected = true; socket.data.playerId = back.id; return { id: back.id }; }
      name = String(name || '').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      if (game.phase !== 'lobby') return { error: 'A game is in progress. Join when it ends.' };
      if (game.players.length >= MAX_PLAYERS) return { error: 'The game is full' };
      if (game.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name' };
      const p = { id: Math.random().toString(36).slice(2, 12), name, connected: true, score: 0 };
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.players.length < 1) return { error: 'Need at least one player' };
      game.phase = 'playing';
      game.taps = 0;
      for (const p of game.players) p.score = 0;
    });

    // Example action: replace with the real game's moves
    on('tap', () => {
      const p = me();
      if (game.phase !== 'playing' || !p) return { error: 'Not now' };
      p.score += 1;
      game.taps += 1;
    });

    on('finish', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      if (game.phase !== 'playing') return { error: 'Not now' };
      game.phase = 'over';
    });

    on('backToLobby', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      game.phase = 'lobby';
    });

    socket.on('disconnect', () => {
      const p = me();
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (p && !still) {
        p.connected = false;
        // In the lobby, people who leave are removed; mid-game they stay so they can rejoin
        if (game.phase === 'lobby') game.players = game.players.filter((x) => x !== p);
        broadcast();
      }
    });
  });
}

module.exports = { setup };
