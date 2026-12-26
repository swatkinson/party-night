// Toy Sweatshop (Santa's Sweatshop in Christmas mode): connects one room's TV and phones to the rules
// in lib/engine.js. The server decides everything; each client only gets what it may see. During a
// shift the TV and the painting and wrapping phones must never learn a toy's name (see README.md).
const express = require('express');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { jevFor } = require('../../lib/jev');
const { createEngine } = require('./lib/engine');
const { createJudge } = require('./lib/judge');
const cfg = require('./lib/config');

const judge = createJudge({ jev: jevFor('sweatshop', { cap: 3000 }) });

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#2B1A10', light: '#FFF6E4' }));
  router.use(express.static(pub, { index: false }));

  // SWEATSHOP_SPEED makes the clock run faster, for tests and trying things out
  const engine = createEngine({ judge, speed: Number(process.env.SWEATSHOP_SPEED) || 1 });
  const { g } = engine;

  // ---------- views ----------
  const people = () => g.players.map((p) => ({ n: p.n, name: p.name, on: p.connected, vip: p.id === g.vip, toys: p.toys, at: p.job ? p.job.station : null }));
  function tvView() {
    const v = { theme: g.theme, phase: g.phase, now: engine.time(), room: ctx.room, joinUrl: ctx.publicUrl, players: people(), min: cfg.MIN_PLAYERS, tts: g.tts, shift: g.shift, shifts: cfg.SHIFTS.length, shiftName: engine.words().SHIFTS[g.shift], ends: g.phaseEnds };
    if (g.phase === 'lobby') v.ideas = g.pool.length;
    if (g.phase === 'shift' || g.phase === 'closing') {
      v.orders = g.orders.map((o) => ({ id: o.id, kid: o.kid, lines: o.lines, stage: o.stage, by: o.by ? engine.player(o.by)?.n ?? null : null, arrived: o.arrived, expires: o.expires }));
    }
    if (g.phase === 'gallery') Object.assign(v, { step: g.step, toys: g.steps.filter((s) => s.type === 'toy').length, stage: g.stage, item: g.steps[g.step] });
    if (g.phase === 'final') v.final = g.final;
    return v;
  }
  function phoneView(p) {
    const v = { theme: g.theme, phase: g.phase, now: engine.time(), me: { n: p.n, name: p.name, toys: p.toys, vip: p.id === g.vip }, count: engine.here().length, min: cfg.MIN_PLAYERS, tts: g.tts, shift: g.shift, shiftName: engine.words().SHIFTS[g.shift] };
    if (v.me.vip) v.voices = g.voices;
    if (g.phase === 'shift') Object.assign(v, { bins: engine.bins(p.id), letters: g.phaseEnds > engine.time() || g.queue.length > 0, job: p.job && { order: p.job.order, station: p.job.station }, notice: p.notice });
    if (g.phase === 'gallery') Object.assign(v, { step: g.step, stage: g.stage, last: g.step === g.steps.length - 1, type: g.steps[g.step].type, nextType: g.steps[g.step + 1]?.type || null, lastShift: g.shift === cfg.SHIFTS.length - 1 });
    if (g.phase === 'final') v.final = { total: g.final.total, title: g.final.title };
    return v;
  }
  // Everything a player needs for the toy in their hands. Sent once per job and again after a reload.
  function jobView(p) {
    const o = p.job && engine.order(p.job.order);
    if (!o) return null;
    const { station } = p.job;
    const v = { order: o.id, station, now: engine.time(), arrived: o.arrived, expires: o.expires, look: o.kid.look, draft: p.job.draft };
    if (station === 'draw') v.letter = o.toy;
    if (station === 'paint') Object.assign(v, { smudge: o.smudge, sketch: o.sketch });
    if (station === 'wrap') Object.assign(v, { sketch: o.sketch, paint: o.paint });
    return v;
  }

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      let tv;
      for (const s of io.sockets.values()) {
        const p = s.data.playerId && engine.player(s.data.playerId);
        if (s.data.tv) s.emit('state', tv ||= tvView());
        else if (p) s.emit('state', phoneView(p));
        else {
          if (s.data.playerId) { s.data.playerId = null; s.emit('gone'); }
          s.emit('theme', { theme: g.theme }); // hasn't joined: only needs to know how the join screen looks
        }
      }
    });
  }

  const timer = setInterval(() => { if (engine.tick(Date.now())) broadcast(); }, 200);
  ctx.onClose(() => clearInterval(timer));

  // ---------- events ----------
  io.on('connection', (socket) => {
    socket.emit('theme', { theme: g.theme });
    const on = (event, fn, { quiet } = {}) => socket.on(event, (data, ack) => {
      if (typeof data === 'function') { ack = data; data = {}; }
      let result;
      engine.tick(Date.now());
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      if (!quiet) broadcast();
    });
    const id = () => socket.data.playerId;
    const boss = (fn) => (data) => (socket.data.tv || (id() && id() === g.vip) ? fn(data) : { error: 'Only the VIP can do that' });

    on('tv:hello', ({ voices }) => { socket.data.tv = true; if (Number.isInteger(voices)) g.voices = voices; });
    on('join', (d) => {
      const r = engine.join(typeof d.id === 'string' ? d.id : null, d.name);
      if (r.id) {
        socket.data.playerId = r.id;
        const job = jobView(engine.player(r.id));
        if (job) socket.emit('job', job);
      }
      return r;
    });
    on('toy', ({ text }) => engine.submitToy(id(), text));
    on('tts', boss(({ on: want }) => { g.tts = !!want; }));
    on('theme', boss(({ theme }) => engine.setTheme(theme)));
    on('start', boss(() => engine.start()));
    on('claim', ({ station }) => {
      const r = engine.claim(id(), station);
      if (!r.ok) return r;
      return { ok: true, job: jobView(engine.player(id())) };
    });
    on('draft', ({ order, work }) => engine.draft(id(), order, work), { quiet: true });
    on('ship', ({ order, work }) => engine.ship(id(), order, work ?? null));
    on('advance', boss((d) => engine.advance(d)));
    on('tv:played', ({ step }) => { if (socket.data.tv) engine.played(step); });
    on('lobby', boss(() => engine.toLobby()));

    socket.on('disconnect', () => {
      const pid = id();
      if (pid && ![...io.sockets.values()].some((s) => s !== socket && s.data.playerId === pid)) {
        engine.tick(Date.now());
        engine.leave(pid);
        broadcast();
      }
    });
  });
}

module.exports = { setup };
