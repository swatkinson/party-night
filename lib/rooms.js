// Rooms: every time a TV opens a game, the hub makes a room with a 4-letter code and runs a fresh
// copy of the game in it (the game's setup(ctx) is called once per room). Codes are unique across all
// games, so /join can find a room from its code alone. Idle rooms close on their own.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

// No vowels (no accidental words) and no look-alikes
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const PARTY_CLIENT = fs.readFileSync(path.join(__dirname, 'party-client.js'), 'utf8');
const CODE = /^[A-Z]{4}$/;
const IDLE_MS = Number(process.env.ROOM_IDLE_MINUTES || 30) * 60_000;
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 200);

class Rooms {
  constructor({ server, publicUrl, dataDir, log }) {
    Object.assign(this, { server, publicUrl, dataDir, log });
    this.byCode = new Map(); // code → room
    this.ios = new Map(); // slug → Socket.IO server (one per game; each room is a namespace)
    this.sweeper = setInterval(() => this.sweep(), 60_000);
    this.sweeper.unref();
  }

  newCode() {
    for (let i = 0; i < 1000; i++) {
      const c = Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
      if (!this.byCode.has(c)) return c;
    }
    throw new Error('ran out of room codes');
  }

  io(game) {
    if (!this.ios.has(game.slug)) {
      this.ios.set(game.slug, new Server(this.server, {
        path: `/${game.slug}/socket.io`,
        destroyUpgrade: false, // several games share one http server
        maxHttpBufferSize: 1e6,
      }));
    }
    return this.ios.get(game.slug);
  }

  // Creates a room for a game and runs the game's setup in it. Returns the room, or null when full.
  create(game) {
    if (this.byCode.size >= MAX_ROOMS) this.sweep(0);
    if (this.byCode.size >= MAX_ROOMS) return null;
    const code = this.newCode();
    const base = `/${game.slug}/${code}`;
    const router = express.Router({ strict: false });
    const nsp = this.io(game).of('/' + code);
    const closers = [];
    const room = {
      code, game, base, router, nsp, closers,
      created: Date.now(), lastSeen: Date.now(), open: 0,
    };
    const ctx = {
      slug: game.slug,
      room: code,
      base, // URL prefix of this room, e.g. "/dialedin/BCDF"
      publicUrl: this.publicUrl + base, // put this in the join QR code
      router, // mounted at base
      io: nsp, // this room's Socket.IO namespace: ctx.io.on('connection'), ctx.io.emit(), ctx.io.sockets (a Map)
      dataDir: path.join(this.dataDir, game.slug), // shared by all rooms of the game, survives deploys
      dir: game.dir,
      log: (...a) => this.log(`[${game.slug} ${code}]`, ...a),
      onClose: (fn) => closers.push(fn), // clean up timers etc. when the room closes
    };
    // Every room gets party.js: window.PARTY = { slug, room, base, joinUrl, socket(), backButton() }
    router.get('/party.js', (_req, res) => {
      res.type('js').set('cache-control', 'no-cache').send(
        `window.PARTY=${JSON.stringify({ slug: game.slug, room: code, base, joinUrl: ctx.publicUrl, socketPath: `/${game.slug}/socket.io` })};\n` + PARTY_CLIENT);
    });
    // Controller support for TV pages: window.PartyPads (see CLAUDE.md → Controllers)
    router.get('/pads.js', (_req, res) => res.set('cache-control', 'no-cache').sendFile(path.join(__dirname, '..', 'hub', 'public', 'pads.js')));
    nsp.on('connection', (s) => { room.lastSeen = Date.now(); s.on('disconnect', () => { room.lastSeen = Date.now(); }); });
    require(path.join(game.dir, 'server.js')).setup(ctx);
    this.byCode.set(code, room);
    this.log(`[rooms] opened ${game.slug} ${code} (${this.byCode.size} open)`);
    return room;
  }

  // Express handler for /<slug>/<CODE>/…: tracks activity (long requests like SSE count as open)
  handle(room, req, res, next) {
    room.lastSeen = Date.now();
    room.open++;
    let done = false;
    const end = () => { if (!done) { done = true; room.open--; room.lastSeen = Date.now(); } };
    res.on('close', end);
    res.on('finish', end);
    room.router(req, res, next);
  }

  close(room) {
    if (!this.byCode.has(room.code)) return;
    this.byCode.delete(room.code);
    for (const fn of room.closers) { try { fn(); } catch (e) { this.log(`[rooms] close hook failed in ${room.code}`, e); } }
    room.nsp.disconnectSockets(true);
    room.nsp.removeAllListeners();
    this.io(room.game)._nsps.delete('/' + room.code);
    this.log(`[rooms] closed ${room.game.slug} ${room.code}`);
  }

  // Closes rooms with nobody connected and nothing happening for idleMs
  sweep(idleMs = IDLE_MS) {
    const now = Date.now();
    for (const room of [...this.byCode.values()]) {
      if (room.open <= 0 && room.nsp.sockets.size === 0 && now - room.lastSeen >= idleMs) this.close(room);
    }
  }

  stop() {
    clearInterval(this.sweeper);
    for (const room of [...this.byCode.values()]) this.close(room);
    for (const io of this.ios.values()) io.engine.close();
  }
}

module.exports = { Rooms, CODE, ALPHABET };
