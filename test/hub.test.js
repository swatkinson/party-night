// Every game must load, list itself in the menu, and serve its cover, TV page and phone page.
const test = require('node:test');
const assert = require('node:assert');
const games = require('../lib/games');
const { startHub } = require('./helpers');

test('every game folder passes the checks', () => {
  for (const g of games.all()) assert.deepStrictEqual(g.errors, [], `games/${g.slug}: ${g.errors.join('; ')}`);
});

test('hub serves the menu, the game list and every game', async (t) => {
  const hub = await startHub();
  t.after(hub.close);
  assert.deepStrictEqual(hub.failed, [], 'no game failed to load');

  assert.strictEqual((await hub.get('/')).status, 200);
  assert.strictEqual((await hub.get('/library')).status, 200);
  const list = await (await hub.get('/api/games')).json();
  assert.deepStrictEqual(list.map((g) => g.slug).sort(), games.slugs().sort());

  for (const g of list) {
    const cover = await hub.get(g.cover);
    assert.strictEqual(cover.status, 200, `${g.slug} cover`);
    assert.match(cover.headers.get('content-type'), /svg/);
    const qr = await hub.get(`/api/qr/${g.slug}.png`);
    assert.strictEqual(qr.status, 200, `${g.slug} menu QR`);
    for (const page of [g.tv, g.phone]) {
      const r = await hub.get(page);
      assert.strictEqual(r.status, 200, `${g.slug}: GET ${page}`);
      assert.match(r.headers.get('content-type'), /html/, `${g.slug}: ${page} is HTML`);
    }
    assert.strictEqual((await hub.get('/' + g.slug)).status, 301, `${g.slug}: bare prefix redirects to a trailing slash`);
  }
});

test('old Dialed In links redirect', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const r = await hub.get('/tv');
  assert.strictEqual(r.status, 301);
  assert.strictEqual(r.headers.get('location'), '/dialedin/tv');
});
