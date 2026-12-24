// Shared test helpers: boot the hub on a random port with a throwaway data folder, and drive games
// with fake clients. Used by test/*.test.js and games/*/test/*.test.js.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { io } = require('socket.io-client');
const { createServer } = require('../server');

async function startHub({ only } = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'party-night-test-'));
  const hub = createServer({ port: 0, publicUrl: 'http://party.test', dataDir, only, quiet: true });
  const sockets = new Set(); // includes upgraded WebSocket connections, which server.close() would wait on
  hub.server.on('connection', (c) => { sockets.add(c); c.on('close', () => sockets.delete(c)); });
  const port = await hub.listen();
  const url = `http://127.0.0.1:${port}`;
  return {
    ...hub,
    url,
    dataDir,
    get: (p, opts) => fetch(url + p, { redirect: 'manual', ...opts }),
    // Opens the game's TV URL like a TV would; resolves with the new room's code
    createRoom: async (slug) => {
      const r = await fetch(`${url}/${slug}/tv`, { redirect: 'manual' });
      const m = (r.headers.get('location') || '').match(new RegExp(`^/${slug}/([A-Z]{4})/`));
      if (!m) throw new Error(`/${slug}/tv did not redirect into a room (status ${r.status})`);
      return m[1];
    },
    close: () => new Promise((resolve) => {
      hub.rooms.stop();
      for (const c of sockets) c.destroy();
      hub.server.close(() => { fs.rmSync(dataDir, { recursive: true, force: true }); resolve(); });
    }),
  };
}

// A fake TV or phone in one room of a Socket.IO game. call(event, data) resolves with the ack;
// next(event, test) resolves with the next matching message (including the latest one already received).
function connect(hub, slug, room, { timeout = 3000 } = {}) {
  if (!/^[A-Z]{4}$/.test(room || '')) throw new Error('connect(hub, slug, room): pass the room code from hub.createRoom(slug)');
  const socket = io(`${hub.url}/${room}`, { path: `/${slug}/socket.io`, transports: ['websocket'], forceNew: true });
  const last = {};
  const waiters = [];
  socket.onAny((event, data) => {
    last[event] = data;
    for (const w of [...waiters]) if (w.event === event && w.test(data)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(data); }
  });
  const api = {
    socket,
    call: (event, data) => new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`no reply to "${event}"`)), timeout);
      socket.emit(event, data, (r) => { clearTimeout(t); resolve(r); });
    }),
    next: (event, test = () => true) => new Promise((resolve, reject) => {
      if (event in last && test(last[event])) return resolve(last[event]);
      const w = { event, test, resolve };
      waiters.push(w);
      setTimeout(() => { if (waiters.includes(w)) { waiters.splice(waiters.indexOf(w), 1); reject(new Error(`timed out waiting for "${event}"`)); } }, timeout);
    }),
    close: () => socket.close(),
  };
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(api));
    socket.once('connect_error', reject);
  });
}

module.exports = { startHub, connect };
