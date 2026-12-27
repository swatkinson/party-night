// The game through its real server: phones and a TV over Socket.IO, in real rooms
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');
const { config } = require('../server');
const { packs, showdown } = require('./fixtures');

const SLUG = 'rocket-science';
const TV = 'testtv0123456789abcd';
const QUICK = { packs: 20, order: 20, tutorial: 20, turn: 20, explain: 20, roll: 20, perStep: 2, moveEnd: 10, lead: 20, planetLead: 20, reveal: 40, fact: 40, closing: 300, skipAfter: 0, relic: 20, ready: 20, event: 20 };

async function game(t, { players = 2, tvId = TV, audio = false, timing = {} } = {}) {
  Object.assign(config, { packs: { packs: packs(8, { audio }), showdown }, timing: { ...QUICK, ...timing }, fetch: () => Promise.reject(new Error('no network in tests')) });
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const all = [];
  t.after(() => all.forEach((c) => c.close()));
  const open = async (id = tvId) => {
    const room = await hub.createRoom(SLUG);
    const tv = await connect(hub, SLUG, room);
    await tv.call('tv:hello', { tvId: id });
    const phones = [];
    for (let i = 0; i < players; i++) {
      const p = await connect(hub, SLUG, room);
      p.id = (await p.call('join', { name: `P${i}` })).id;
      assert.ok(p.id);
      p.act = (type, data) => p.call('act', { type, ...data });
      phones.push(p);
    }
    tv.act = (type, data) => tv.call('act', { type, ...data });
    all.push(tv, ...phones);
    return { room, tv, phones };
  };
  return { hub, open, add: (c) => all.push(c) };
}
const pidOf = async (p) => (await p.next('state', (s) => s.me)).me.pid;
// Plays the active player's moves until a question is open
async function toQuestion({ tv, phones }) {
  const pids = await Promise.all(phones.map(pidOf));
  for (let i = 0; i < 60; i++) {
    const s = await tv.next('state', (x) => ['ready', 'route', 'question', 'challenge', 'shop'].includes(x.step));
    const me = phones[pids.indexOf(s.active)];
    if (s.step === 'question') return { s, me, others: phones.filter((p) => p !== me) };
    if (s.step === 'ready') await me.act('roll');
    else if (s.step === 'route') await me.act('go', { tile: s.info.options.at(-1) });
    else await me.act('leave');
    await tv.next('state', (x) => x.seq !== s.seq);
  }
  throw new Error('no question');
}
const guess = (q) => (q.format === 'match' ? [0, 1, 2, 3] : q.format === 'slider' ? q.view.min : 0);

test('a full round: join, start, roll, answer, reveal, and the question is remembered on disk', async (t) => {
  const { hub, open } = await game(t);
  const { tv, phones } = await open();
  const [a, b] = phones;
  assert.match((await b.call('join', { name: 'x' })).error, /already in/);
  assert.ok((await b.act('start')).error, 'only the VIP');
  assert.ok((await a.act('fav', { pack: 'pack-3' })).ok);
  await tv.next('state', (s) => s.library.find((k) => k.id === 'pack-3').fans.length === 1);
  assert.ok((await a.act('start')).ok);
  const { s, me, others } = await toQuestion({ tv, phones });
  const view = await others[0].next('state', (x) => x.step === 'question');
  assert.ok(!/"key"|solution|"results"|apple:/.test(JSON.stringify(view)), 'phones never get the answer early');
  assert.ok(!JSON.stringify(view).includes(me.id), "phones never see each other's secret ids");
  const bads = [undefined, 'x', [0, 0, 0, 0], { a: 1 }, NaN];
  if (s.q.format !== 'slider') bads.push(-1, 9); // a slider pulls any number into its range
  for (const bad of bads) assert.ok((await others[0].act('answer', { n: s.q.n, answer: bad })).error, String(bad));
  assert.ok((await others[0].act('answer', { n: s.q.n + 1, answer: 0 })).error, 'not a different question');
  assert.ok((await others[0].act('answer', { n: s.q.n, answer: guess(s.q) })).ok);
  assert.ok((await me.act('answer', { n: s.q.n, answer: guess(s.q) })).ok);
  const r = await tv.next('state', (x) => x.step === 'reveal' || x.seq > s.seq + 1);
  assert.ok(r);
  const saved = JSON.parse(fs.readFileSync(path.join(hub.dataDir, SLUG, 'history', `${TV}.json`), 'utf8'));
  assert.strictEqual(Object.values(saved.decks).flatMap(Object.keys).length, 1);
});

test('reconnecting mid-question restores the player and the open question', async (t) => {
  const { hub, open, add } = await game(t);
  const { room, tv, phones } = await open();
  await phones[0].act('start');
  const { s, me } = await toQuestion({ tv, phones });
  const pid = await pidOf(me);
  me.close();
  await tv.next('state', (x) => x.players.some((p) => p.pid === pid && !p.connected));
  const back = await connect(hub, SLUG, room);
  add(back);
  assert.strictEqual((await back.call('join', { id: me.id })).id, me.id);
  const v = await back.next('state', (x) => x.me);
  assert.strictEqual(v.me.pid, pid);
  assert.strictEqual(v.q.text, s.q.text);
  assert.ok((await back.call('act', { type: 'answer', n: s.q.n, answer: guess(v.q) })).ok);
  const stranger = await connect(hub, SLUG, room);
  add(stranger);
  assert.ok('error' in await stranger.call('join', { id: 'made-up' }));
  assert.ok((await stranger.call('join', { id: pid })).error !== undefined, 'a public id is not a login');
  assert.ok((await stranger.call('act', { type: 'roll' })).error);
});

test('two rooms on one TV are separate games but share its history', async (t) => {
  const { open } = await game(t);
  const one = await open();
  const two = await open();
  await one.phones[0].act('start');
  const { s, me, others } = await toQuestion(one);
  assert.strictEqual((await two.tv.next('state')).phase, 'lobby');
  await others[0].act('answer', { n: s.q.n, answer: guess(s.q) });
  await me.act('answer', { n: s.q.n, answer: guess(s.q) });
  await one.tv.next('state', (x) => x.seq > s.seq);
  await two.phones[1].act('fav', { pack: 'pack-1' });
  await two.tv.next('state', (x) => x.phase === 'lobby' && x.library.reduce((n, k) => n + k.seen, 0) === 1);
  assert.ok((await two.phones[1].act('resetPack', { pack: s.q.pack })).error, 'only the VIP or the TV');
  assert.ok((await two.tv.act('resetPack', { pack: s.q.pack })).ok);
  await two.tv.next('state', (x) => x.library.every((k) => k.seen === 0));
});

test('bad input is refused without breaking the room', async (t) => {
  const { hub, open } = await game(t, { tvId: '../../../../tmp/evil' });
  const { tv, phones } = await open();
  for (const d of [undefined, null, 'x', 7, [], { type: '__proto__' }, { type: 'constructor' }, { type: 'nope' }, { type: 'relics', relics: 99 }]) assert.ok((await phones[0].call('act', d)).error, JSON.stringify(d));
  assert.ok((await phones[0].call('join', { name: { a: 1 } })).error);
  assert.ok((await phones[0].call('cheer', { kind: 'go' })).error, 'only during a launch');
  assert.ok((await phones[0].act('start')).ok);
  await toQuestion({ tv, phones });
  assert.ok(!fs.existsSync(path.join(hub.dataDir, SLUG, 'history')), 'a bad TV id is never used in a filename');
});

test('songs: only listed ids are served, and the game carries on without Apple', async (t) => {
  const { hub, open } = await game(t, { audio: true });
  const { room, tv, phones } = await open();
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/audio/99999`)).status, 404);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/audio/..%2f..%2fx`)).status, 404);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/audio/10001`)).status, 502);
  await tv.call('tv:audio', { on: true });
  await phones[0].act('start');
  const { s } = await toQuestion({ tv, phones });
  assert.ok(!s.q.audio);
});
