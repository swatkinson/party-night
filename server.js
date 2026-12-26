// Party Night hub: one Node process that serves the game menu at "/" and mounts every game in
// games/<slug>/ at "/<slug>". Each TV that opens a game gets its own room (lib/rooms.js), served at
// /<slug>/<CODE>/. See CLAUDE.md for the game contract.
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const games = require('./lib/games');
const { lanUrl } = require('./lib/net');
const { qrPng } = require('./lib/qr');
const { Rooms } = require('./lib/rooms');

function createServer({ port = Number(process.env.PORT) || 8400, publicUrl = process.env.PUBLIC_URL, dataDir = process.env.DATA_DIR, only, quiet } = {}) {
  const PUBLIC = (publicUrl || lanUrl(port)).replace(/\/+$/, '');
  const DATA = path.resolve(dataDir || path.join(__dirname, 'data'));
  const log = quiet ? () => {} : (...a) => console.log(...a);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal');
  const server = http.createServer(app);

  const rooms = new Rooms({ server, publicUrl: PUBLIC, dataDir: DATA, log });
  const loaded = [];
  const failed = [];
  for (const g of games.all()) {
    if (only && !only.includes(g.slug)) continue;
    if (g.errors.length) { failed.push({ slug: g.slug, errors: g.errors }); continue; }
    try {
      const mod = require(path.join(g.dir, 'server.js'));
      if (typeof mod.setup !== 'function') throw new Error('server.js must export setup(ctx)');
    } catch (e) {
      failed.push({ slug: g.slug, errors: [`server.js failed to load: ${e.stack || e.message}`] });
      continue;
    }
    const game = { slug: g.slug, dir: g.dir, manifest: g.manifest };
    const base = '/' + g.slug;
    const tvPath = g.manifest.tv;
    const phonePath = g.manifest.phone;

    // Opening the TV makes a new room: /<slug>/tv → /<slug>/<CODE>/tv
    app.get(`${base}/${tvPath}`, (_req, res) => {
      let room;
      try { room = rooms.create(game); } catch (e) {
        console.error(`[hub] ${g.slug}: setup() threw`, e);
        return res.status(500).send('This game failed to start. Try again, or pick another game.');
      }
      if (!room) return res.status(503).send('Too many rooms are open right now. Try again in a few minutes.');
      res.set('cache-control', 'no-store').redirect(302, `${room.base}/${tvPath}`);
    });
    // Players without a code land on the join page for this game
    app.get(base, (req, res) => res.redirect(301, `/join?game=${g.slug}`));
    app.get(`${base}/`, (_req, res) => res.redirect(302, `/join?game=${g.slug}`));
    // Everything inside a room
    app.use(`${base}/:code`, (req, res, next) => {
      const code = req.params.code;
      if (!/^[a-z]{4}$/i.test(code)) return next();
      const room = rooms.byCode.get(code.toUpperCase());
      if (!room || room.game.slug !== g.slug) {
        if (req.method === 'GET' && req.accepts('html')) return res.redirect(302, `/join?game=${g.slug}&code=${encodeURIComponent(code.toUpperCase())}&missing=1`);
        return res.sendStatus(404);
      }
      if (code !== room.code) return res.redirect(301, room.base + req.url);
      // "/dialedin/BCDF" → "/dialedin/BCDF/" so relative URLs in the game's pages resolve inside the room
      if (req.originalUrl.split('?')[0] === room.base) return res.redirect(301, room.base + '/' + (req.originalUrl.slice(room.base.length) || ''));
      rooms.handle(room, req, res, next);
    });
    loaded.push({ ...g.manifest, slug: g.slug, base, tvPath, phonePath });
  }
  for (const f of failed) console.error(`[hub] skipped game "${f.slug}":\n  - ${f.errors.join('\n  - ')}`);

  const list = loaded
    .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title))
    .map((m) => ({
      slug: m.slug, title: m.title, by: m.by, tagline: m.tagline, description: m.description,
      players: m.players, minutes: m.minutes, accent: m.accent, tags: m.tags || [], controllers: !!m.controllers, added: m.added,
      tv: `${m.base}/${m.tvPath}`, join: `/join?game=${m.slug}`, phonePath: m.phonePath, cover: `/covers/${m.slug}.svg`,
    }));

  // Find a room by code (the /join page uses this)
  app.get('/api/rooms/:code', (req, res) => {
    const room = rooms.byCode.get(String(req.params.code).toUpperCase());
    if (!room) return res.status(404).json({ error: 'No room with that code is open' });
    const g = list.find((x) => x.slug === room.game.slug);
    res.set('cache-control', 'no-store').json({ code: room.code, slug: g.slug, title: g.title, url: `${room.base}/${g.phonePath}` });
  });
  app.get('/join', (_req, res) => res.sendFile(path.join(__dirname, 'hub', 'public', 'join.html')));
  app.get('/api/games', (_req, res) => res.set('cache-control', 'no-cache').json(list));
  // REVISION is written by scripts/deploy.sh, so the health check can confirm which commit is live
  let commit = null;
  try { commit = fs.readFileSync(path.join(__dirname, 'REVISION'), 'utf8').trim(); } catch {}
  app.get('/api/health', (_req, res) => res.set('cache-control', 'no-cache').json({ ok: true, commit, games: list.map((g) => g.slug), failed: failed.map((f) => f.slug), rooms: rooms.byCode.size }));
  app.get('/covers/:slug.svg', (req, res) => {
    if (!list.some((g) => g.slug === req.params.slug)) return res.sendStatus(404);
    res.set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:");
    res.type('image/svg+xml').sendFile(path.join(games.GAMES_DIR, req.params.slug, 'cover.svg'));
  });
  // QR for the menu: the join page, where players type the room code shown on the TV
  let joinQr;
  app.get('/api/join-qr.png', async (_req, res) => {
    joinQr ||= await qrPng(PUBLIC + '/join', { dark: '#14121C' });
    res.type('png').send(joinQr);
  });
  app.get('/favicon.ico', (_req, res) => res.redirect(301, '/favicon.svg'));
  // Links from before the menu existed
  app.get('/tv', (_req, res) => res.redirect(301, '/dialedin/tv'));
  app.get('/play', (_req, res) => res.redirect(301, '/join?game=dialedin'));
  app.use(express.static(path.join(__dirname, 'hub', 'public'), { extensions: ['html'] }));

  return {
    app, server, rooms, games: list, failed, publicUrl: PUBLIC,
    listen: () => new Promise((resolve) => server.listen(port, '0.0.0.0', () => resolve(server.address().port))),
  };
}

module.exports = { createServer };

if (require.main === module) {
  fs.mkdirSync(path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data')), { recursive: true });
  const hub = createServer();
  hub.listen().then((port) => {
    console.log(`\n  Party Night is running on port ${port}`);
    console.log(`  Menu:  http://localhost:${port}/   (public: ${hub.publicUrl}/)`);
    for (const g of hub.games) console.log(`  - ${g.title.padEnd(18)} TV ${hub.publicUrl}${g.tv}`);
    console.log('');
  });
}
