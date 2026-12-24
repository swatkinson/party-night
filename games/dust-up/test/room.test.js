// The room: joining, the draft, scores, and what the server accepts from TVs and phones.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const GADGETS = require('../public/sim/gadgets.js');
Object.assign(require('../server.js').timing, { tally: 60, grace: 150 });

async function room(t, names = ['Ana', 'Ben']) {
  const hub = await startHub({ only: ['dust-up'] });
  t.after(hub.close);
  const code = await hub.createRoom('dust-up');
  const open = [];
  t.after(() => open.forEach((s) => s.close()));
  const client = async (c = code) => { const s = await connect(hub, 'dust-up', c); open.push(s); return s; };
  const tv = await client();
  await tv.call('tv:hello', { page: 'one' });
  const phones = [];
  for (const name of names) { const p = await client(); p.id = (await p.call('join', { name })).id; phones.push(p); }
  return { hub, code, tv, phones, client };
}
async function draftAll(phones, round) {
  for (const p of phones) {
    const s = await p.next('state', (x) => x.phase === 'draft' && x.round === round && x.me.offer);
    assert.ok((await p.call('pick', { id: s.me.offer[0], slot: 0 })).ok);
  }
}

test('dust-up: the VIP sets up, everyone drafts, fights are scored, first to the target wins', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  assert.ok((await b.call('start')).error);
  assert.ok((await b.call('settings', { target: 3 })).error);
  await a.call('settings', { target: 3 });
  await a.call('start');
  for (let round = 1; round <= 3; round++) {
    await draftAll(phones, round);
    const s = await tv.next('state', (x) => x.phase === 'fight' && x.round === round);
    assert.deepEqual([...s.fighters].sort(), [a.id, b.id].sort());
    assert.ok((await a.call('tv:result', { fight: s.fight, winner: a.id })).error, 'a phone cannot report');
    assert.ok((await tv.call('tv:result', { fight: s.fight - 1, winner: b.id })).error, 'nor can an old fight');
    assert.ok((await tv.call('tv:result', { fight: s.fight, winner: a.id, order: [b.id, 'nobody'], kos: { [a.id]: 1, [b.id]: 'x' } })).ok);
  }
  const end = await tv.next('state', (x) => x.phase === 'podium');
  const ana = end.players.find((p) => p.id === a.id);
  assert.equal(ana.wins, 3); assert.equal(ana.kos, 3);
  assert.deepEqual(end.last.order, [b.id]);
  await a.call('start');
  const again = await tv.next('state', (x) => x.phase === 'draft' && x.round === 1);
  assert.ok(again.players.every((p) => p.wins === 0 && !p.gadgets.length));
});

test('dust-up: offers are real, first out gets four, duplicates level up, full pockets need a swap', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  await a.call('start');
  const first = await a.next('state', (x) => x.me?.offer);
  assert.equal(new Set(first.me.offer).size, 3);
  assert.ok(first.me.offer.every((id) => GADGETS[id]));
  const notOffered = Object.keys(GADGETS).find((id) => !first.me.offer.includes(id));
  assert.ok((await a.call('pick', { id: notOffered })).error);
  let swapped = false;
  for (let round = 1; round <= 9; round++) {
    if (round > 1) assert.equal((await b.next('state', (x) => x.phase === 'draft' && x.round === round)).me.offer.length, 4);
    const s = await a.next('state', (x) => x.phase === 'draft' && x.round === round);
    const fresh = s.me.offer.find((id) => !s.me.gadgets.some((g) => g.id === id));
    if (s.me.gadgets.length === 3 && fresh) {
      const r = await a.call('pick', { id: fresh });
      assert.ok(r.error && r.needSlot);
      assert.ok((await a.call('pick', { id: fresh, slot: 1 })).ok);
      const after = await tv.next('state', (x) => x.players.find((p) => p.id === a.id).picked);
      assert.deepEqual(after.players.find((p) => p.id === a.id).gadgets[1], { id: fresh, level: 1 });
      swapped = true;
    } else await a.call('pick', { id: s.me.offer[0], slot: 0 });
    assert.ok((await a.call('pick', { id: s.me.offer[1], slot: 0 })).error, 'one pick a round');
    await draftAll([b], round);
    const f = await tv.next('state', (x) => x.phase === 'fight' && x.round === round);
    for (const p of f.players) { assert.ok(p.gadgets.length <= 3 && p.gadgets.every((g) => g.level <= 3)); assert.equal(new Set(p.gadgets.map((g) => g.id)).size, p.gadgets.length); }
    if (swapped) break;
    await tv.call('tv:result', { fight: f.fight, winner: null, order: [b.id, a.id] });
  }
  assert.ok(swapped);
  assert.equal(phones.length, 2);
});

test('dust-up: phone input reaches the TV cleaned up, only during a fight', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  let got = 0;
  tv.socket.on('in', () => { got += 1; });
  a.socket.emit('in', { x: 1 });
  await a.call('start');
  await draftAll(phones, 1);
  await tv.next('state', (x) => x.phase === 'fight');
  assert.equal(got, 0);
  a.socket.emit('in', { id: b.id, x: 99, y: 'left', jump: 1, g: 'all' });
  assert.deepEqual(await tv.next('in'), { id: a.id, x: 1, y: 0, jump: true, g: [false, false, false] });
  a.socket.emit('in', null);
});

test('dust-up: a player who drops mid-game comes back as the same bunny', async (t) => {
  const { tv, phones: [a, b], phones, client } = await room(t);
  await a.call('start');
  await draftAll(phones, 1);
  await tv.next('state', (x) => x.phase === 'fight');
  b.close();
  await tv.next('state', (x) => !x.players.find((p) => p.id === b.id).connected);
  const again = await client();
  assert.equal((await again.call('join', { id: b.id })).id, b.id);
  const s = await again.next('state', (x) => x.phase === 'fight');
  assert.equal(s.me.gadgets.length, 1);
});

test('dust-up: a reloaded TV restarts the round, a network blip does not', async (t) => {
  const { tv, phones: [a], phones, client } = await room(t);
  await a.call('start');
  await draftAll(phones, 1);
  const { fight } = await tv.next('state', (x) => x.phase === 'fight');
  const blip = await client();
  await blip.call('tv:hello', { page: 'one' });
  assert.equal((await blip.next('state')).fight, fight);
  const reload = await client();
  await reload.call('tv:hello', { page: 'two' });
  const s = await reload.next('state', (x) => x.host);
  assert.equal(s.fight, fight + 1);
  assert.equal(s.round, 1);
  assert.ok((await blip.call('tv:result', { fight: s.fight, winner: a.id })).error, 'the old TV has no say');
});

test('dust-up: bots fill in, make room for people, and do not play on alone', async (t) => {
  const { tv, phones: [a], client } = await room(t, ['Ana']);
  assert.match((await a.call('start')).error, /two/);
  await a.call('settings', { bots: 99 });
  assert.equal((await tv.next('state', (x) => x.bots === 7)).players.length, 8);
  const b = await client();
  assert.ok((await b.call('join', { name: 'Ben' })).id);
  const s = await tv.next('state', (x) => x.bots === 6);
  assert.equal(s.players.length, 8);
  assert.equal(new Set(s.players.map((p) => p.look)).size, 8);
  await a.call('start');
  await draftAll([a, b], 1);
  const f = await tv.next('state', (x) => x.phase === 'fight');
  a.close(); b.close();
  await tv.next('state', (x) => x.players.filter((p) => !p.bot).every((p) => !p.connected));
  await tv.call('tv:result', { fight: f.fight, winner: null, order: [] });
  await tv.next('state', (x) => x.phase === 'lobby');
});

test('dust-up: two rooms play separately', async (t) => {
  const { hub, client, phones: [a], tv } = await room(t);
  const other = await hub.createRoom('dust-up');
  const c = await client(other);
  await c.call('join', { name: 'Ana' });
  await a.call('start');
  await tv.next('state', (x) => x.phase === 'draft');
  assert.equal((await c.next('state')).phase, 'lobby');
});

test('dust-up: every script the pages load parses', () => {
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const pub = path.join(__dirname, '../public');
  for (const dir of [pub, path.join(pub, 'sim')]) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
});
