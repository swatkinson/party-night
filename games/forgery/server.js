// Forgery: connects one room's TV and phones to the rules in lib/engine.js. lib/views.js decides what
// each screen may see, and lib/library.js keeps the questions this TV's players wrote.
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { jevFor } = require('../../lib/jev');
const { createEngine } = require('./lib/engine');
const { createLibrary } = require('./lib/library');
const { createMatcher } = require('./lib/matcher');
const { createViews } = require('./lib/views');

const matcher = createMatcher({ jev: jevFor('forgery', { cap: 2000 }) });
const REACTIONS = 6;

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#14261d', light: '#fbf3df' }));
  router.use(express.static(pub, { index: false }));

  const library = createLibrary({ dir: ctx.dataDir, log: ctx.log });
  // FORGERY_SPEED makes the clock run faster, for tests and trying things out
  const engine = createEngine({ library, matcher, speed: Number(process.env.FORGERY_SPEED) || 1, start: Date.now() });
  const views = createViews(engine, { room: ctx.room, joinUrl: ctx.publicUrl, library });
  const { g } = engine;

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      let tv;
      const art = { true: views.art(true), false: views.art(false) };
      for (const s of io.sockets.values()) {
        const isTv = !!s.data.tv;
        const view = isTv ? (tv ||= views.tv()) : s.data.playerId ? views.phone(s.data.playerId) : null;
        if (!view) { if (s.data.playerId) { s.data.playerId = null; s.emit('gone'); } continue; }
        const fresh = {};
        for (const [id, strokes] of art[isTv]) if (!s.data.art.has(id)) { s.data.art.add(id); fresh[id] = strokes; }
        if (Object.keys(fresh).length) s.emit('art', fresh);
        s.emit('state', view);
      }
    });
  }
  const timer = setInterval(() => { if (engine.tick(Date.now())) broadcast(); }, 100);
  ctx.onClose(() => { clearInterval(timer); library.close(); });

  io.on('connection', (socket) => {
    socket.data.art = new Set(); // drawings already sent to this screen
    const on = (event, fn, { quiet } = {}) => socket.on(event, (data, ack) => {
      if (typeof data === 'function') { ack = data; data = {}; }
      let result, moved = false;
      try { moved = engine.tick(Date.now()); result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      if (!quiet || moved) broadcast(); // the clock may have run out on this very message
    });
    const id = () => socket.data.playerId;
    const isVip = () => !!socket.data.tv || (!!id() && engine.vip()?.id === id());
    const boss = (fn) => (d) => (isVip() ? fn(d) : { error: 'Only the VIP can do that' });

    on('tv:hello', ({ library: tvId }) => { if (id()) return { error: 'This is a phone' }; socket.data.tv = true; library.use(tvId); });
    on('join', (d) => {
      if (socket.data.tv) return { error: 'This is a TV' };
      const r = engine.join(d.id, d.name, d.look);
      if (r.id) socket.data.playerId = r.id;
      return r;
    });
    on('look', () => engine.look(id()));
    on('leave', () => { const was = id(); socket.data.playerId = null; if (was) engine.leave(was); });
    on('settings', boss((d) => engine.setting(d)));
    on('addq', (d) => engine.addQuestion(id(), d));
    on('delq', boss((d) => library.remove(d.id)));
    on('library', boss(() => ({ ok: true, list: library.list() })), { quiet: true });
    on('start', boss(() => engine.start()));
    on('swap', () => engine.swap(id()));
    on('accept', () => engine.accept(id()));
    on('draft', (d) => engine.draft(id(), d), { quiet: true });
    on('submit', (d) => engine.submit(id(), d));
    on('vote', (d) => engine.vote(id(), d.frame));
    on('favourite', (d) => engine.favourite(id(), d.frame));
    on('extend', boss(() => engine.extend()));
    on('match', (d) => engine.match(id(), d));
    on('matchDone', () => engine.matchDone(id()));
    on('skipQuestion', boss(() => engine.skipQuestion()));
    on('next', ({ seq }) => (isVip() || (g.ex && g.ex.artist === id() && id()) ? engine.next(seq) : { error: 'Only the artist or the VIP can do that' }));
    on('endGame', boss(() => engine.endNow()));
    on('lobby', boss(() => engine.toLobby()));
    on('react', ({ r }) => {
      const who = engine.player(id()) || g.audience.find((a) => a.id === id());
      if (!who || !Number.isInteger(r) || r < 0 || r >= REACTIONS || Date.now() - (socket.data.reacted || 0) < 350) return { error: 'Not now' };
      socket.data.reacted = Date.now();
      for (const s of io.sockets.values()) if (s.data.tv) s.emit('react', { r, name: who.name });
    }, { quiet: true });

    socket.on('disconnect', () => {
      const pid = id();
      if (pid && ![...io.sockets.values()].some((s) => s !== socket && s.data.playerId === pid)) {
        engine.tick(Date.now());
        engine.lost(pid);
        broadcast();
      }
    });
  });
}

module.exports = { setup };
