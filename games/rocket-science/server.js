// Rocket Science: server. setup(ctx) runs once per room. The rules live in lib/engine.js; this file
// connects them to phones, the TV, the question history on disk and the song previews.
//
// Songs: questions with "audio": "apple:<track id>" play Apple's free 30-second preview on the TV,
// downloaded once into ctx.dataDir (docs/adr/0009). When a song can't be fetched, or no TV has its
// sound on, the game asks something else.
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { Game, POWERS, HAND, LIGHTS } = require('./lib/engine');
const { load } = require('./lib/packs');
const historyStore = require('./lib/history');

// Tests change these. `packs` replaces the real packs; `fetch` replaces the network.
const config = { packs: null, timing: {}, lobbyGrace: 90000, appleRetry: 120000, fetch: (...a) => fetch(...a) };


let library = null;
const questions = () => config.packs || (library ||= load({ log: (m) => console.log(`[rocket-science] ${m}`) }));

// ---------- Apple previews, fetched once and kept on disk for every room ----------
const APPLE = /^https:\/\/[a-z0-9.-]+\.(apple\.com|mzstatic\.com)\//;
const inflight = new Map();
let appleDownUntil = 0;
function preview(dataDir, id) {
  const file = path.join(dataDir, 'audio', `${id}.m4a`);
  if (fs.existsSync(file)) return Promise.resolve(file);
  if (Date.now() < appleDownUntil) return Promise.reject(new Error('Apple was unreachable a moment ago'));
  if (!inflight.has(file)) {
    inflight.set(file, (async () => {
      const get = async (url, ms) => {
        try { return await config.fetch(url, { signal: AbortSignal.timeout(ms) }); } catch (e) { appleDownUntil = Date.now() + config.appleRetry; throw e; }
      };
      const r = await get(`https://itunes.apple.com/lookup?id=${id}&entity=song`, 5000);
      if (!r.ok) throw new Error(`lookup ${r.status}`);
      const url = ((await r.json()).results || []).find((t) => String(t.trackId) === id)?.previewUrl;
      if (!APPLE.test(url || '')) throw new Error('no preview');
      const a = await get(url, 8000);
      if (!a.ok) throw new Error(`audio ${a.status}`);
      const buf = Buffer.from(await a.arrayBuffer());
      if (buf.length < 1000 || buf.length > 8e6) throw new Error('bad size');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, buf);
      fs.renameSync(`${file}.tmp`, file);
      return file;
    })().finally(() => inflight.delete(file)));
  }
  return inflight.get(file);
}

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  const { packs, showdown } = questions();
  const songs = new Set(packs.flatMap((p) => p.questions).filter((q) => q.audio).map((q) => q.audio.slice(6)));

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.get('/powers.json', (_req, res) => res.json({ powers: POWERS, hand: HAND, lights: LIGHTS }));
  router.get('/audio/:id', async (req, res) => {
    const id = String(req.params.id);
    if (!songs.has(id)) return res.status(404).end();
    try { res.set('Cache-Control', 'public, max-age=604800').type('audio/mp4').sendFile(await preview(ctx.dataDir, id)); } catch (e) { ctx.log(`song ${id}: ${e.message}`); res.status(502).end(); }
  });
  router.use(express.static(pub, { index: false }));

  const sockets = () => [...io.sockets.values()];
  const tokens = new Map(); // a phone's secret id → the player's public id. Views only ever hold public ids.
  const leaving = new Map(); // people who dropped out of the lobby, and may be back
  let tvId = null;

  let queued = false;
  let closed = false;
  function broadcast() {
    if (queued || closed) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      if (closed) return;
      let tv; // the same for every TV
      for (const s of sockets()) {
        if (s.data.tv) s.emit('state', (tv ||= { ...game.tvView(), room: ctx.room, joinUrl: ctx.publicUrl, sound: sockets().some((x) => x.data.audio) }));
        else if (s.data.pid) s.emit('state', game.phoneView(s.data.pid));
      }
    });
  }

  const game = new Game({
    packs, showdown, timing: config.timing, onChange: broadcast,
    clock: { now: Date.now, set: (fn, ms) => setTimeout(() => { try { fn(); } catch (e) { ctx.log('timer', e); } }, ms), clear: clearTimeout },
    prepare: (q) => preview(ctx.dataDir, q.audio.slice(6)),
    canPlayAudio: () => Date.now() >= appleDownUntil && sockets().some((s) => s.data.tv && s.data.audio),
  });
  ctx.onClose(() => {
    closed = true;
    game.stop();
    game.history.close();
    for (const t of leaving.values()) clearTimeout(t);
  });

  const online = (pid) => sockets().some((s) => s.data.pid === pid);
  function gone(pid) {
    if (online(pid)) return;
    game.setConnected(pid, false);
    // Phones lock in the lobby too, so keep their place for a while
    clearTimeout(leaving.get(pid));
    leaving.set(pid, setTimeout(() => { leaving.delete(pid); if (game.phase === 'lobby' && !online(pid)) game.remove(pid); }, config.lobbyGrace));
  }

  io.on('connection', (socket) => {
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
    });

    // The first TV in the room decides whose question history is used
    on('tv:hello', ({ tvId: id }) => {
      if (socket.data.pid) return { error: 'This is a phone' };
      socket.data.tv = true;
      if (!tvId && typeof id === 'string' && historyStore.TV_ID.test(id) && game.phase === 'lobby') {
        tvId = id;
        game.history = historyStore.forTv(ctx.dataDir, id, ctx.log);
      }
      broadcast();
    });
    on('tv:audio', ({ on: yes }) => { if (socket.data.tv) { socket.data.audio = yes === true; broadcast(); } });

    on('join', ({ id, name }) => {
      if (socket.data.tv) return { error: 'This is the TV' };
      const back = typeof id === 'string' && game.person(tokens.get(id));
      if (back) {
        socket.data.pid = back.pid;
        clearTimeout(leaving.get(back.pid));
        leaving.delete(back.pid);
        game.setConnected(back.pid, true);
        broadcast();
        return { id };
      }
      if (id && !name) return { error: '' }; // an old id from another room: just show the name screen
      if (socket.data.pid) return { error: "You're already in" };
      const r = game.join(name);
      if (r.error) return r;
      const token = crypto.randomBytes(12).toString('hex');
      tokens.set(token, r.pid);
      socket.data.pid = r.pid;
      broadcast();
      return { id: token };
    });

    // Everything else is a game action: see ACTIONS in lib/engine.js
    on('act', ({ type, ...data }) => {
      if (!socket.data.tv && !game.person(socket.data.pid)) return { error: 'Join first' };
      return game.act(socket.data.tv ? null : socket.data.pid, String(type), data);
    });

    // Cheers and heckles during a launch, shown on the TV and never stored
    on('cheer', ({ kind }) => {
      const p = game.person(socket.data.pid);
      const now = Date.now();
      if (!p || p === game.active || !['launchIntro', 'launch', 'launchResult'].includes(game.step) || !['go', 'boo', 'laugh', 'heart'].includes(kind)) return { error: 'Not now' };
      if (now - (socket.data.cheered || 0) < 250) return { error: 'Slow down' };
      socket.data.cheered = now;
      for (const s of sockets()) if (s.data.tv) s.emit('cheer', { kind, color: p.color, name: p.name });
    });

    socket.on('disconnect', () => { if (closed) return; if (socket.data.pid) gone(socket.data.pid); else broadcast(); });
  });
}

module.exports = { setup, config };
