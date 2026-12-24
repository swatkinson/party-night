// Name That Carol (by James). The whole game runs in the TV page (public/tv.html): rounds, scoring,
// sounds and saved scores (in the TV browser's localStorage). This server is only the message relay
// between the TV and the phones, ported from the Go relay inside James's NameThatCarol.exe (v3):
//
//   TV     GET  /tv/events      server-sent events: {t:"roster",ids} on connect, {t:"msg",id,d} from a
//                               phone, {t:"bye",id} when a phone leaves, {t:"replaced"} if another TV opens
//   TV     POST /down           [{to: phoneId, d}]  → d is sent to that phone's stream
//   Phone  GET  /events?id=ID   server-sent events: whatever the TV sends to this phone
//   Phone  POST /up             {id, d} → {t:"msg",id,d} to the TV; 503 when no TV is open
//   Both   GET  /info           {app, ips, port} (the TV builds its join QR code from the page URL now)
const express = require('express');
const path = require('path');

const GOOD_ID = /^[0-9a-f]{24}$/; // phones make a 12-byte random hex id
const PING_MS = 20000;
const MAX_BODY = '12mb'; // phones upload album-cover pictures as data URLs

function setup(ctx) {
  const { router } = ctx;
  const pub = path.join(__dirname, 'public');
  let tv = null; // the one open TV stream
  const phones = new Map(); // id → res

  const open = (req, res) => {
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache',
      'x-accel-buffering': 'no',
      connection: 'keep-alive',
    });
    res.write('retry: 1000\n\n');
    const ping = setInterval(() => res.write(': ping\n\n'), PING_MS);
    res.on('close', () => clearInterval(ping));
  };
  const send = (res, m) => res && !res.writableEnded && res.write(`data: ${JSON.stringify(m)}\n\n`);

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qrcode.js', (_req, res) => res.sendFile(path.join(pub, 'qrcode.js')));
  router.use('/f', express.static(path.join(pub, 'f'), { maxAge: '7d' }));
  router.get('/info', (req, res) => res.json({ app: 'carolparty-v3c', ips: [req.get('host')], port: '' }));

  router.get('/tv/events', (req, res) => {
    if (tv) { send(tv, { t: 'replaced' }); tv.end(); }
    open(req, res);
    tv = res;
    send(res, { t: 'roster', ids: [...phones.keys()] });
    res.on('close', () => { if (tv === res) tv = null; });
  });

  // Bodies are read as text whatever the content-type, like the Go relay did
  const body = express.text({ type: () => true, limit: MAX_BODY });
  const parse = (req) => { try { return JSON.parse(req.body); } catch { return undefined; } };

  router.post('/down', body, (req, res) => {
    const list = parse(req);
    if (!Array.isArray(list)) return res.status(400).send('bad body');
    for (const m of list) if (m && typeof m.to === 'string') send(phones.get(m.to), m.d);
    res.sendStatus(204);
  });

  router.get('/events', (req, res) => {
    const id = String(req.query.id || '');
    if (!GOOD_ID.test(id)) return res.status(400).send('bad id');
    const old = phones.get(id);
    if (old) old.end();
    open(req, res);
    phones.set(id, res);
    res.on('close', () => {
      if (phones.get(id) !== res) return; // replaced by a newer connection from the same phone
      phones.delete(id);
      send(tv, { t: 'bye', id });
    });
  });

  router.post('/up', body, (req, res) => {
    const m = parse(req);
    if (!m || !GOOD_ID.test(String(m.id))) return res.status(400).send('bad id');
    if (!tv) return res.sendStatus(503);
    send(tv, { t: 'msg', id: m.id, d: m.d });
    res.sendStatus(204);
  });
}

module.exports = { setup };
