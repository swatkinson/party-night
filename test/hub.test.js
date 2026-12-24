// Every game must load, list itself in the menu, serve its cover, and open rooms with TV and phone pages.
const test = require('node:test');
const assert = require('node:assert');
const games = require('../lib/games');
const { startHub } = require('./helpers');

test('every game folder passes the checks', () => {
  for (const g of games.all()) assert.deepStrictEqual(g.errors, [], `games/${g.slug}: ${g.errors.join('; ')}`);
});

test('hub serves the menu, the join page, the game list and every game', async (t) => {
  const hub = await startHub();
  t.after(hub.close);
  assert.deepStrictEqual(hub.failed, [], 'no game failed to load');

  for (const p of ['/', '/join', '/api/join-qr.png', '/menu.js', '/menu.css']) assert.strictEqual((await hub.get(p)).status, 200, p);
  const list = await (await hub.get('/api/games')).json();
  assert.deepStrictEqual(list.map((g) => g.slug).sort(), games.slugs().sort());

  for (const g of list) {
    const cover = await hub.get(g.cover);
    assert.strictEqual(cover.status, 200, `${g.slug} cover`);
    assert.match(cover.headers.get('content-type'), /svg/);

    const code = await hub.createRoom(g.slug);
    const base = `/${g.slug}/${code}`;
    for (const page of [`${base}/tv`, `${base}/${g.phonePath}`]) {
      const r = await hub.get(page);
      assert.strictEqual(r.status, 200, `${g.slug}: GET ${page}`);
      assert.match(r.headers.get('content-type'), /html/, `${g.slug}: ${page} is HTML`);
    }
    assert.strictEqual((await hub.get(base + '/party.js')).status, 200, `${g.slug}: party.js`);
    assert.strictEqual((await hub.get(base)).status, 301, `${g.slug}: bare room URL redirects to a trailing slash`);
    assert.strictEqual((await hub.get(`/${g.slug}/${code.toLowerCase()}/tv`)).headers.get('location'), `${base}/tv`, 'lowercase codes redirect');

    const found = await (await hub.get('/api/rooms/' + code.toLowerCase())).json();
    assert.deepStrictEqual([found.code, found.slug, found.url], [code, g.slug, `${base}/${g.phonePath}`]);
    assert.match((await hub.get(`/${g.slug}/`)).headers.get('location'), new RegExp(`^/join\\?game=${g.slug}`));
  }
});

test('the site can be added to a home screen with its own icon', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  // iPhones open the manifest's start_url, not the page that was added, so each page has its own manifest
  const icons = [];
  for (const [page, manifest] of [['/', '/manifest.webmanifest'], ['/join', '/join.webmanifest']]) {
    const html = await (await hub.get(page)).text();
    assert.ok(html.includes(`rel="manifest" href="${manifest}"`), page);
    assert.match(html, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/, page);
    const res = await hub.get(manifest);
    assert.match(res.headers.get('content-type'), /manifest\+json/);
    const m = await res.json();
    assert.strictEqual(m.start_url, page);
    assert.strictEqual(m.id, page);
    icons.push(...m.icons.map((i) => [i.src, i.sizes]));
  }
  for (const [src, sizes] of [...icons, ['/apple-touch-icon.png', '180x180']]) {
    const r = await hub.get(src);
    assert.strictEqual(r.headers.get('content-type'), 'image/png', src);
    const png = Buffer.from(await r.arrayBuffer());
    assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
});

test('party.js gives phones a back button to the join page', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const js = await (await hub.get(`/dialedin/${await hub.createRoom('dialedin')}/party.js`)).text();
  const styles = [];
  const document = { getElementById: (id) => styles.find((s) => s.id === id), createElement: () => ({}), head: { prepend: (s) => styles.push(s) } };
  const window = {};
  const PARTY = new Function('window', 'document', 'io', js.replace('window.PARTY=', 'const PARTY=window.PARTY=') + '\nreturn PARTY;')(window, document, (ns, o) => ({ ns, o }));
  assert.match(PARTY.backButton(), /^<a class="party-back" href="\/join">/);
  PARTY.backButton();
  assert.strictEqual(styles.length, 1, 'its styles are added once');
  assert.deepStrictEqual(PARTY.socket({ forceNew: true }), { ns: '/' + PARTY.room, o: { path: '/dialedin/socket.io', forceNew: true } });
});

test('rooms: unknown codes go to the join page, codes are unique, idle rooms close', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const r = await hub.get('/dialedin/ZZZZ/', { headers: { accept: 'text/html' } });
  assert.strictEqual(r.status, 302);
  assert.match(r.headers.get('location'), /^\/join\?game=dialedin&code=ZZZZ&missing=1/);
  assert.strictEqual((await hub.get('/api/rooms/ZZZZ')).status, 404);

  const codes = new Set();
  for (let i = 0; i < 20; i++) codes.add(await hub.createRoom('dialedin'));
  assert.strictEqual(codes.size, 20);
  assert.strictEqual(hub.rooms.byCode.size, 20);
  hub.rooms.sweep(0);
  assert.strictEqual(hub.rooms.byCode.size, 0, 'rooms with nobody in them close when idle');
});

test('old Dialed In links redirect', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const r = await hub.get('/tv');
  assert.strictEqual(r.status, 301);
  assert.strictEqual(r.headers.get('location'), '/dialedin/tv');
});
