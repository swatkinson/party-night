// Dialed In (by Spencer). setup(ctx) runs once per room (the hub gives each TV its own room).
// Server-authoritative: game.js is the state machine, and this file wires Socket.IO events to it and
// sends each client its own view. TV: {base}/tv. Phones: {base}/.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');
const { Game } = require('./game');

function setup(ctx) {
  const { router, base } = ctx;
  const io = ctx.io; // this room's Socket.IO namespace

  // Pages use root-absolute asset paths ("/css/…"); prefix them and tell the scripts the base path
  const page = (name) => {
    const html = fs.readFileSync(path.join(__dirname, 'public', name), 'utf8')
      .replace(/(href|src)="\//g, `$1="${base}/`)
      .replace(`src="${base}/socket.io/`, `src="/${ctx.slug}/socket.io/`) // Socket.IO is per game, not per room
      .replace('<head>', `<head>\n<script>window.BASE=${JSON.stringify(base)}</script>`);
    return (_req, res) => res.type('html').send(html);
  };
  const playPage = page('play.html');
  router.get('/', playPage);
  router.get('/play', playPage);
  router.get('/tv', page('tv.html'));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/', { dark: '#2A2B33', light: '#FFF8EA' }));
  router.use(express.static(path.join(__dirname, 'public'), { index: false }));

  let pending = false;
  function broadcast() {
    if (pending) return;
    pending = true;
    setImmediate(() => {
      pending = false;
      game.ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.isTv) s.emit('state', { ...game.view(null, true), joinUrl: ctx.publicUrl });
        else if (s.data.playerId) s.emit('state', game.view(s.data.playerId, false));
      }
    });
  }

  const game = new Game({
    update: broadcast,
    aims: (ids, aims) => {
      for (const s of io.sockets.values()) if (ids.includes(s.data.playerId)) s.emit('aims', aims);
    },
    sfx: (name) => { for (const s of io.sockets.values()) if (s.data.isTv) s.emit('sfx', name); },
  }, { dataDir: ctx.dataDir });
  ctx.onClose(() => game.clearTimers());

  const isVip = (s) => s.data.playerId && s.data.playerId === game.vipId;
  const canControl = (s) => s.data.isTv || isVip(s);

  io.on('connection', (socket) => {
    const on = (ev, fn) => socket.on(ev, (...args) => {
      const ack = typeof args[args.length - 1] === 'function' ? args.pop() : null;
      try {
        const r = fn(args[0] || {});
        ack?.(r || { ok: true });
      } catch (e) {
        ctx.log(ev, e);
        ack?.({ error: 'Something went wrong' });
      }
      broadcast();
    });
    const me = () => socket.data.playerId;

    on('tv:hello', () => { socket.data.isTv = true; });
    on('join', (d) => {
      const r = game.join(d);
      if (r.playerId) socket.data.playerId = r.playerId;
      return r;
    });
    on('rename', (d) => game.rename(me(), d.name));
    on('leave', () => { if (me()) game.leave(me()); socket.data.playerId = null; });

    // lobby
    on('settings', (d) => { if (canControl(socket)) game.updateSettings(d); });
    on('writeCard', (d) => (me() ? game.writeCard(me(), d) : { error: 'Join first' }));
    on('deleteCard', (d) => { if (canControl(socket)) game.deleteCard(d.id); });
    on('start', () => { if (canControl(socket)) game.start(); });
    on('tutorial', (d) => { if (canControl(socket)) game.tutorialAction(String(d.action || ''), d); });

    // writing (everyone at once)
    on('newCard', () => game.newCard(me()));
    on('clueEmoji', (d) => game.setClueEmoji(me(), d.list));
    on('clueSubmit', (d) => game.submitClue(me(), d));
    on('clueEdit', () => game.editClue(me()));

    // guessing
    on('aim', (d) => game.aim(me(), d.value));
    on('lock', (d) => game.lock(me(), d.value));
    on('unlock', () => game.unlock(me()));
    on('power', (d) => game.usePower(me(), d.type, d));
    on('linesLock', (d) => game.lockLines(me(), d.values));
    on('linesUnlock', () => game.unlockLines(me()));
    on('next', () => {
      const psy = game.turn && game.turn.psychicId === me();
      if (canControl(socket) || (psy && game.phase === 'reveal')) game.advance();
    });
    on('tv:revealShown', (d) => { if (socket.data.isTv && game.turn && game.turn.no === d.no && game.phase === 'reveal') game.turn.shown = true; });
    on('forceReveal', () => { if (canControl(socket)) game.forceReveal(); });
    on('backToLobby', () => { if (canControl(socket)) game.backToLobby(); });

    // high-frequency and private until the clue is played: no full-state broadcast
    const quiet = (ev, fn) => socket.on(ev, (d) => { try { fn(d || {}); } catch (e) { ctx.log(ev, e); } });
    quiet('sketch', (d) => game.sketch(me(), d));
    quiet('clueDraft', (d) => game.draftClue(me(), d.text));
    quiet('lines', (d) => game.setLines(me(), d.values));

    socket.on('disconnect', () => {
      const id = me();
      if (!id) return;
      const still = [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === id);
      if (!still) { game.disconnect(id); broadcast(); }
    });
  });
}

module.exports = { setup };
