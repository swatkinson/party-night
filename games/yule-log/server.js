// Fire Sale (Burn After Unwrapping in Christmas mode), the server. setup(ctx) runs once per room. The
// rules live in lib/engine.js; this file wires them to sockets. There's no lobby or rounds: the fire is
// always on, and anyone can join, buy and burn at any time. The theme can change at any time too.
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { createEngine } = require('./lib/engine');
const { judgeLetter } = require('./lib/letters');
const { jevFor } = require('../../lib/jev');

const jev = jevFor('yule-log', { cap: 1500 });

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.use(express.static(pub, { index: false }));

  const engine = createEngine();
  let vipId = null;
  const ensureVip = () => {
    if (!engine.player(vipId)?.connected) vipId = engine.state.players.find((p) => p.connected)?.id || null;
  };

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('state', { ...engine.tvView(), room: ctx.room, joinUrl: ctx.publicUrl, vipId: engine.player(vipId)?.pub || null });
        // A phone that hasn't joined gets { me: null, theme }, to show the right join screen
        else s.emit('state', { ...engine.phoneView(s.data.playerId), isVip: !!vipId && s.data.playerId === vipId });
      }
      schedule();
    });
  }

  // Wake up when the next parcel arrives, so phones see it land without polling
  let timer = null;
  let timerAt = null;
  function schedule() {
    const at = engine.nextArrival();
    if (at === timerAt) return;
    clearTimeout(timer);
    timerAt = at;
    if (at) timer = setTimeout(() => { timerAt = null; broadcast(); }, Math.max(0, at - Date.now()) + 30);
  }
  ctx.onClose(() => clearTimeout(timer));

  const toTv = (events) => {
    if (!events) return;
    for (const s of io.sockets.values()) if (s.data.tv) for (const e of events) s.emit('fx', e);
  };

  io.on('connection', (socket) => {
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      const { events, ...reply } = result;
      if (typeof ack === 'function') ack(reply);
      toTv(events);
      // A burn's combos go to the phones too, so whoever helped gets the news
      if (events) for (const e of events) if (e.type === 'combo' || e.type === 'unlock') io.emit('news', e);
      broadcast();
    });
    const me = () => socket.data.playerId;
    const isVip = () => socket.data.tv || (me() && me() === vipId);

    on('tv:hello', () => { socket.data.tv = true; });
    on('hello', () => {}); // a phone's join screen asks for its first view

    on('join', (d) => {
      // One player per connection: a double tap on Join doesn't hang up a second mug
      if (engine.player(me())) return { id: me() };
      const r = engine.join(d);
      if (r.id) socket.data.playerId = r.id;
      return r;
    });
    on('buy', (d) => {
      const id = me();
      const r = engine.buy(id, { ...d, judged: true });
      // Letters are read while they wait in the mailbox, so the verdict is ready when they burn
      const parcel = r.uid && engine.player(id).mailbox.find((m) => m.uid === r.uid);
      if (parcel?.text) judgeLetter(parcel.text, jev, engine.state.theme).then((v) => { engine.setVerdict(id, r.uid, v); broadcast(); });
      return r;
    });
    on('burn', (d) => engine.burn(me(), d));
    on('stoke', () => engine.stoke(me()));
    on('settings', (d) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      return engine.settings(d);
    });
    on('theme', (d) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      return engine.setTheme(d.theme);
    });

    socket.on('disconnect', () => {
      const id = me();
      const still = id && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === id);
      if (id && !still) { engine.disconnect(id); broadcast(); }
    });
  });
}

module.exports = { setup };
