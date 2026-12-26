// Bake Off (Tree Topper in Christmas mode): connects one room's TV and phones to the rules in
// lib/engine.js. The server decides everything; each client only gets what it may see (a phone gets
// its own hand, never anyone else's). Drawings are sent once per socket on an 'art' message and
// referred to by id after that.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { createEngine } = require('./lib/engine');
const { CONTENT } = require('./lib/content');
const cfg = require('./lib/config');
const { ROUNDS } = require('./public/kinds');

function setup(ctx) {
  const { router, io } = ctx;
  const pub = path.join(__dirname, 'public');
  // The page starts in the room's theme, so a reload doesn't flash the other one
  const page = (file) => (_req, res) => res.type('html').set('Cache-Control', 'no-store').send(fs.readFileSync(path.join(pub, file), 'utf8').replace('data-theme="classic"', `data-theme="${g.theme}"`));
  router.get('/', page('phone.html'));
  router.get('/tv', page('tv.html'));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#1A2333', light: '#FFF8EA' }));
  router.get('/prompts.json', (_req, res) => res.set('Cache-Control', 'no-store').json(CONTENT[g.theme].prompts));
  router.use(express.static(pub, { index: false }));

  const engine = createEngine();
  const { g } = engine;

  // ---------- views ----------
  const R = () => g.rounds[g.round];
  function entryView(r, eid, art) {
    const e = r && r.entries.find((x) => x.id === eid);
    if (!e) return null;
    const d = engine.drawingOf(r, e.drawing), l = engine.labelOf(r, e.label);
    if (art && d) art.add(d.id);
    return { id: e.id, kind: r.kind, drawing: e.drawing, shape: d?.shape || null, label: l?.text || '', colour: e.colour, layout: e.layout, artist: engine.name(d?.by), writer: engine.name(l?.by), assembler: engine.name(e.by) };
  }
  const people = () => g.players.map((p) => ({ n: p.n, name: p.name, on: p.connected, vip: p.id === g.vip, aud: p.audience, score: p.score, before: p.before, done: engine.stepDone(p) }));
  const common = () => ({ phase: g.phase, seq: g.seq, now: engine.time(), ends: g.ends, startedAt: g.startedAt, round: g.round, rounds: ROUNDS.length, kind: ROUNDS[g.round], relaxed: g.relaxed, theme: g.theme, min: cfg.MIN_PLAYERS });

  function matchupView(r, art) {
    const m = r.matchup;
    if (!m) return null;
    const v = { stage: m.stage, index: m.index, of: m.of, a: entryView(r, m.a, art), b: entryView(r, m.b, art) };
    // How many the champion had seen off before this matchup
    v.streak = r.history.filter((h) => h[h.winner] === m.a).length - (m.stage === 'result' && m.winner === 'a' ? 1 : 0);
    if (m.stage === 'result') Object.assign(v, { tally: m.tally, winner: m.winner, tie: m.tie });
    return v;
  }

  function tvView(art) {
    const v = { ...common(), room: ctx.room, joinUrl: ctx.publicUrl, players: people() };
    const r = R();
    if (g.phase === 'showdown' && r?.matchup) {
      v.showdown = matchupView(r, art);
      const m = r.matchup, can = engine.voters();
      v.showdown.voters = can.map((p) => ({ n: p.n, name: p.name, voted: !!m.votes[p.id], on: p.connected }));
    }
    if (g.phase === 'roundEnd' && r) { v.crowned = entryView(r, r.crowned, art); v.standings = engine.standings(); v.history = r.history.length; }
    if (g.phase === 'finale' || g.phase === 'podium') {
      v.standings = engine.standings();
      v.finale = { leader: g.finale?.leader || '' };
      ROUNDS.forEach((kind, i) => {
        const rr = g.rounds[i];
        if (!rr) return;
        v.finale[kind] = { champ: entryView(rr, rr.crowned, art), losers: rr.entries.filter((e) => e.id !== rr.crowned).map((e) => entryView(rr, e.id, art)) };
      });
    }
    return v;
  }

  function phoneView(p, art) {
    const v = { ...common(), me: { name: p.name, n: p.n, vip: p.id === g.vip, aud: p.audience, score: p.score }, count: engine.makers().length };
    const r = R();
    if (!r || p.audience) {
      if (g.phase === 'showdown' && r?.matchup) Object.assign(v, phoneShowdown(p, r, art));
      return v;
    }
    if (g.phase === 'draw' || g.phase === 'intro') v.draw = { slot: engine.nextSlot(p), shapes: p.slots.map((s) => s.shape), of: p.slots.length };
    if (g.phase === 'write') v.write = { labels: p.labels.map((lid) => engine.labelOf(r, lid)?.text || ''), max: cfg.LABELS, limit: cfg.LABEL_MAX };
    if (g.phase === 'assemble' && p.hand) {
      p.hand.drawings.forEach((d) => art.add(d));
      v.assemble = { drawings: p.hand.drawings.map((d) => ({ id: d, shape: engine.drawingOf(r, d)?.shape || null })), labels: p.hand.labels.map((l) => ({ id: l, text: engine.labelOf(r, l)?.text || '' })), done: !!p.entry };
    }
    if (g.phase === 'showdown' && r.matchup) Object.assign(v, phoneShowdown(p, r, art));
    if (g.phase === 'roundEnd' || g.phase === 'finale' || g.phase === 'podium') {
      const st = engine.standings(), i = st.findIndex((x) => x.n === p.n);
      v.standing = { rank: i + 1, of: st.length, score: p.score, gained: p.score - p.before };
    }
    return v;
  }
  function phoneShowdown(p, r, art) {
    const m = r.matchup, mine = [engine.entry(m.a)?.by, engine.entry(m.b)?.by].includes(p.id);
    const sd = matchupView(r, art);
    return { showdown: { ...sd, mine, myVote: m.votes[p.id] || null } };
  }

  function sendArt(socket, ids) {
    const sent = socket.data.sent || (socket.data.sent = new Set());
    const out = [];
    for (const did of ids) {
      if (sent.has(did)) continue;
      const d = g.rounds.flatMap((r) => (r ? r.drawings : [])).find((x) => x.id === did);
      if (d) { out.push({ id: d.id, kind: d.kind, shape: d.shape, ops: d.ops }); sent.add(did); }
    }
    if (out.length) socket.emit('art', out);
  }

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      engine.ensureVip();
      let tv = null; const tvArt = new Set();
      for (const s of io.sockets.values()) {
        const p = s.data.playerId && engine.player(s.data.playerId);
        if (s.data.tv) { tv ||= tvView(tvArt); sendArt(s, tvArt); s.emit('state', tv); } else if (p) {
          const art = new Set(), v = phoneView(p, art);
          sendArt(s, art); s.emit('state', v);
        } else if (s.data.playerId) { s.data.playerId = null; s.emit('gone'); } else s.emit('theme', { theme: g.theme }); // still on the join screen
      }
    });
  }

  const timer = setInterval(() => { if (engine.tick(Date.now())) broadcast(); }, cfg.TICK_MS);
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
    const pid = () => socket.data.playerId;
    const boss = (fn) => (data) => (socket.data.tv || (pid() && pid() === g.vip) ? fn(data) : { error: 'Only the VIP can do that' });

    on('tv:hello', () => { if (socket.data.playerId) return { error: 'Phones cannot be the TV' }; socket.data.tv = true; });
    on('join', (d) => {
      if (socket.data.tv) return { error: 'The TV cannot join as a player' };
      const r = engine.join(typeof d.id === 'string' ? d.id : null, d.name);
      if (r.id) {
        socket.data.playerId = r.id;
        socket.data.sent = new Set();
        const p = engine.player(r.id), slot = engine.nextSlot(p);
        if (g.phase === 'draw' && slot >= 0 && p.drafts[slot]) socket.emit('resume', { round: g.round, slot, ops: p.drafts[slot] });
      }
      return r;
    });
    on('relaxed', boss(({ on: want }) => engine.setRelaxed(want)));
    on('theme', boss(({ theme }) => engine.setTheme(theme)));
    on('start', boss(() => engine.start()));
    on('advance', boss(({ seq }) => engine.advance(Number.isInteger(seq) ? seq : null)));
    on('lobby', boss(() => engine.toLobby()));
    on('drawing', ({ slot, ops }) => engine.submitDrawing(pid(), slot, ops));
    on('draft', ({ slot, ops }) => engine.draft(pid(), slot, ops), { quiet: true });
    on('label', ({ text }) => engine.submitLabel(pid(), text));
    on('assemble', (choice) => engine.assemble(pid(), choice));
    on('vote', ({ side }) => engine.vote(pid(), side));
    on('react', ({ kind }) => {
      const r = engine.react(pid(), kind);
      if (!r) return { error: 'Slow down!' };
      for (const s of io.sockets.values()) if (s.data.tv) s.emit('react', r);
      return { ok: true };
    }, { quiet: true });

    socket.on('disconnect', () => {
      const p = pid();
      if (p && ![...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p)) {
        engine.tick(Date.now());
        engine.leave(p);
        broadcast();
      }
    });
  });
}

module.exports = { setup };
