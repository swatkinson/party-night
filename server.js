// Party Night hub: one Node process that serves the game menu at "/" and mounts every game in
// games/<slug>/ at "/<slug>". See CLAUDE.md for the game contract.
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const games = require('./lib/games');
const { lanUrl } = require('./lib/net');
const { qrPng } = require('./lib/qr');

function createServer({ port = Number(process.env.PORT) || 8400, publicUrl = process.env.PUBLIC_URL, dataDir = process.env.DATA_DIR, only, quiet } = {}) {
  const PUBLIC = (publicUrl || lanUrl(port)).replace(/\/+$/, '');
  const DATA = path.resolve(dataDir || path.join(__dirname, 'data'));
  const log = quiet ? () => {} : (...a) => console.log(...a);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal');
  const server = http.createServer(app);

  const loaded = [];
  const failed = [];
  for (const g of games.all()) {
    if (only && !only.includes(g.slug)) continue;
    if (g.errors.length) { failed.push({ slug: g.slug, errors: g.errors }); continue; }
    const base = '/' + g.slug;
    const router = express.Router({ strict: false });
    const ctx = {
      slug: g.slug,
      base, // URL prefix, e.g. "/carol" — every URL the game serves or links to must start with it
      publicUrl: PUBLIC + base, // what to put in the join QR code, e.g. https://party.swatkinson.com/carol
      router, // mounted at base
      server, // the shared http.Server (for Socket.IO: use lib/socket.js, not new Server() directly)
      dataDir: path.join(DATA, g.slug), // persistent, writable, survives deploys (created on demand)
      dir: g.dir,
      log: (...a) => log(`[${g.slug}]`, ...a),
    };
    try {
      require(path.join(g.dir, 'server.js')).setup(ctx);
      // "/carol" → "/carol/" so relative URLs in the game's pages resolve under the prefix
      app.get(base, (req, res, next) => (req.path === base ? res.redirect(301, base + '/' + (req.url.slice(base.length) || '')) : next()));
      app.use(base, router);
      loaded.push({ ...g.manifest, slug: g.slug, base });
    } catch (e) {
      failed.push({ slug: g.slug, errors: [`setup() threw: ${e.stack || e.message}`] });
    }
  }
  for (const f of failed) console.error(`[hub] skipped game "${f.slug}":\n  - ${f.errors.join('\n  - ')}`);

  const list = loaded
    .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title))
    .map((m) => ({
      slug: m.slug, title: m.title, by: m.by, tagline: m.tagline, description: m.description,
      players: m.players, minutes: m.minutes, accent: m.accent, tags: m.tags || [], added: m.added,
      tv: `${m.base}/${m.tv}`, phone: `${m.base}/${m.phone}`, cover: `/covers/${m.slug}.svg`,
    }));

  app.get('/api/games', (_req, res) => res.set('cache-control', 'no-cache').json(list));
  // REVISION is written by scripts/deploy.sh, so the health check can confirm which commit is live
  let commit = null;
  try { commit = fs.readFileSync(path.join(__dirname, 'REVISION'), 'utf8').trim(); } catch {}
  app.get('/api/health', (_req, res) => res.set('cache-control', 'no-cache').json({ ok: true, commit, games: list.map((g) => g.slug), failed: failed.map((f) => f.slug) }));
  app.get('/covers/:slug.svg', (req, res) => {
    if (!list.some((g) => g.slug === req.params.slug)) return res.sendStatus(404);
    res.set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:");
    res.type('image/svg+xml').sendFile(path.join(games.GAMES_DIR, req.params.slug, 'cover.svg'));
  });
  // Join QR for the menu: the game's phone page at the public address
  const qrCache = new Map();
  app.get('/api/qr/:slug.png', async (req, res) => {
    const g = list.find((x) => x.slug === req.params.slug);
    if (!g) return res.sendStatus(404);
    if (!qrCache.has(g.slug)) qrCache.set(g.slug, await qrPng(PUBLIC + g.phone, { dark: '#14121C' }));
    res.type('png').send(qrCache.get(g.slug));
  });
  app.get('/favicon.ico', (_req, res) => res.redirect(301, '/favicon.svg'));
  // Links from before the menu existed
  app.get(['/tv', '/play'], (req, res) => res.redirect(301, '/dialedin' + req.path));
  app.use(express.static(path.join(__dirname, 'hub', 'public'), { extensions: ['html'] }));
  app.get('/library', (_req, res) => res.sendFile(path.join(__dirname, 'hub', 'public', 'index.html')));

  return {
    app, server, games: list, failed, publicUrl: PUBLIC,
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
