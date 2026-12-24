// Through the hub, with a fake TV and phones, on a sped-up clock.
process.env.SWEATSHOP_SPEED = '40';
delete process.env.OPENROUTER_API_KEY; // never call the real judge from tests
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const SLUG = 'sweatshop';
require('../lib/config').SHIFTS[0].load = .25;
require('../lib/config').SHIFTS[0].patience = 100; // few enough kids that every toy is one the test's players typed
const LINE = [{ k: 's', c: 0, w: 10, p: [10, 10, 200, 200] }];

async function room(t, hub, names = ['Ana', 'Ben', 'Cal']) {
  const code = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, code, { timeout: 9000 });
  await tv.call('tv:hello', { voices: 3 });
  const phones = [];
  for (const name of names) { const p = await connect(hub, SLUG, code, { timeout: 9000 }); p.id = (await p.call('join', { name })).id; phones.push(p); }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  return { code, tv, phones };
}

test('sweatshop: a shift and its gallery over sockets, and nobody sees a toy name too early', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { code, tv, phones: [a, b, c] } = await room(t, hub);
  const other = await room(t, hub, ['Zed']);

  assert.ok((await b.call('start', {})).error, 'only the VIP starts');
  assert.ok((await b.call('tts', { on: false })).error);
  assert.ok((await a.call('tts', { on: false })).ok);
  await tv.next('state', (s) => s.tts === false);
  const secret = 'A zebra in a blender';
  for (const [i, p] of [a, b, c].entries()) for (let k = 0; k < 8; k++) await p.call('toy', { text: `${secret} ${i}${k}` });

  // Listen for leaks for the rest of the first shift
  const leaks = [];
  let watching = true;
  for (const [who, s] of [['tv', tv], ['a', a], ['b', b], ['c', c]]) s.socket.onAny((_e, d) => { if (watching && JSON.stringify(d).includes('zebra')) leaks.push(who); });

  await a.call('start', {});
  await a.call('advance', {});
  await tv.next('state', (s) => s.phase === 'shift' && s.orders.length);
  let r = await a.call('claim', { station: 'draw' });
  assert.match(r.job.letter, /zebra in a blender/);
  const order = r.job.order;

  // A phone reloads in the middle of its job and gets the toy and its draft back
  await a.call('draft', { order, work: LINE });
  a.close();
  const a2 = await connect(hub, SLUG, code, { timeout: 9000 });
  t.after(() => a2.close());
  watching = false;
  assert.strictEqual((await a2.call('join', { id: a.id })).id, a.id);
  const again = await a2.next('job');
  watching = true;
  assert.deepStrictEqual(again.draft, LINE);
  await a2.call('ship', { order, work: LINE });

  r = await b.call('claim', { station: 'paint' });
  assert.ok(!r.job.letter && r.job.smudge.some((p) => p.h));
  assert.ok(!JSON.stringify(r).includes('zebra in a blender'));
  assert.deepStrictEqual(r.job.sketch, LINE);
  await b.call('ship', { order, work: [] });
  r = await c.call('claim', { station: 'wrap' });
  assert.deepStrictEqual(Object.keys(r.job).sort(), ['arrived', 'draft', 'expires', 'look', 'now', 'order', 'paint', 'sketch', 'station'].sort());
  await c.call('ship', { order, work: 'zeb in a blendr' });
  assert.deepStrictEqual(leaks, []);
  watching = false;

  const s = await tv.next('state', (x) => x.phase === 'gallery');
  assert.strictEqual(s.item.type, 'toy');
  assert.match(s.item.toy, /zebra/);
  assert.deepStrictEqual(Object.values(s.item.workers).map((w) => w.name), ['Ana', 'Ben', 'Cal']);
  assert.ok((await b.call('advance', {})).error, 'only the VIP skips');
  assert.ok((await a2.call('advance', { step: 0, stage: 'playing' })).ok);
  await tv.next('state', (x) => x.stage === 'done');
  // On to the next shift
  for (let i = 0; i < 40; i++) {
    if ((await tv.next('state')).phase !== 'gallery') break;
    await tv.call('advance', {});
    await new Promise((res) => setTimeout(res, 10));
  }
  const next = await tv.next('state', (x) => x.phase !== 'gallery');
  assert.strictEqual(next.shift, 1);
  await a2.call('lobby', {});
  await tv.next('state', (x) => x.phase === 'lobby');

  // The other room never noticed
  const o = await other.tv.next('state');
  assert.strictEqual(o.phase, 'lobby');
  assert.deepStrictEqual(o.players.map((p) => p.name), ['Zed']);
});

test('sweatshop: bad input is ignored', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { tv, phones: [a] } = await room(t, hub);
  for (const [e, d] of [['claim', { station: '__proto__' }], ['ship', null], ['ship', { order: 1, work: 'x' }], ['draft', [1]], ['toy', { text: { a: 1 } }], ['join', { name: {} }], ['nonsense?', 5]].slice(0, 6)) {
    const r = await a.call(e, d);
    assert.ok(r && (r.error || r.id || r.ok), e);
  }
  assert.strictEqual((await tv.next('state')).phase, 'lobby');
  const html = await (await hub.get(`/sweatshop/${await hub.createRoom(SLUG)}/tv`)).text();
  assert.match(html, /tv\.js/);
});
