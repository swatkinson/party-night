// The room: joining, building, scores, and what the server accepts from TVs and phones.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const { dims, ALL, blocked, nearest } = require('../public/sim/pieces.js');
Object.assign(require('../server.js').timing, { tally: 60, grace: 150, settle: 10, bot: 20 });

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
// Everyone grabs the first thing left and the TV drops it near the middle. Resolves with the fight
async function build(tv, phones, round) {
  for (const p of phones) {
    const s = await p.next('state', (x) => x.phase === 'grab' && x.round === round && !x.me.done);
    // Pieces before nozzles, so levels only grow here
    const order = s.pile.map((it, i) => i).sort((x, y) => !!ALL[s.pile[x].kind].nozzle - !!ALL[s.pile[y].kind].nozzle);
    for (const i of order) if (!(await p.call('grab', { i })).error) break;
  }
  for (const p of phones) {
    const s = await tv.next('state', (x) => x.phase === 'place' && x.round === round);
    const spot = nearest(s.level, s.pieces, { kind: s.players.find((q) => q.id === p.id).holding, x: 9, y: 3, rot: 0 });
    let r = await tv.call('tv:place', { id: p.id, ...spot });
    if (r.error) r = await tv.call('tv:place', { id: p.id, ...nearest(s.level, (await tv.next('state', (x) => x.pieces.length > s.pieces.length)).pieces, spot) });
    assert.ok(r.ok, r.error);
  }
  return tv.next('state', (x) => x.phase === 'fight' && x.round === round);
}

test('dust-up: grab, place, fight, and first to the target by winning a round', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  assert.ok((await b.call('start')).error);
  assert.ok((await b.call('settings', { target: 5 })).error);
  await a.call('settings', { target: 5, fluff: true, level: 'laundry' });
  await a.call('settings', { skill: 'mean' });
  await a.call('settings', { target: 6, level: 'moon', fluff: 'yes', skill: 'constructor' });
  assert.ok((await b.call('settings', { skill: 'easy' })).error);
  await a.call('start');
  let f = await build(tv, phones, 1);
  assert.equal(f.level, 'laundry'); assert.equal(f.fluff, true); assert.equal(f.target, 5); assert.equal(f.skill, 'mean');
  assert.equal(f.pieces.length, 2); assert.equal(f.gadgets.length, 3);
  assert.deepEqual([...f.fighters].sort(), [a.id, b.id].sort());
  assert.ok((await a.call('tv:result', { fight: f.fight, winner: a.id })).error, 'a phone cannot report');
  assert.ok((await tv.call('tv:result', { fight: f.fight - 1, winner: b.id })).error, 'nor can an old fight');
  await tv.call('tv:result', { fight: f.fight, winner: a.id, order: [b.id, 'nobody'], kos: { [a.id]: 1, [b.id]: 'x' }, traps: { [a.id]: 99 }, selfTrapped: [b.id, 'nobody'], fell: 'junk' });
  let s = await tv.next('state', (x) => x.phase === 'tally');
  assert.deepEqual(s.last.gain[a.id], { win: 3, kos: 1, traps: 1 });
  assert.deepEqual(s.last.selfTrapped, [b.id]);
  // Ana has reached 5 by winning, so that's the match
  s = await tv.next('state', (x) => x.phase === 'podium');
  assert.equal(s.champion, a.id);
  assert.deepEqual(s.awards.map((w) => [w.to, w.title]), [[b.id, 'Own Worst Enemy']]);
  assert.equal((await b.next('state', (x) => x.phase === 'podium')).award.title, 'Own Worst Enemy');
  await a.call('start');
  s = await tv.next('state', (x) => x.phase === 'grab' && x.round === 1);
  assert.ok(!s.awards.length && s.players.every((p) => !p.stats.own));
  assert.ok(!s.pieces.length && s.players.every((p) => p.points === 0));
});

test('dust-up: reaching the target without surviving is only match point; the level carries over', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  await a.call('settings', { target: 5 });
  await a.call('start');
  let pieces = [];
  for (let round = 1; round <= 5; round++) {
    const f = await build(tv, phones, round);
    assert.ok(pieces.every((p) => f.pieces.some((q) => q.id === p.id)), 'nothing disappears on its own');
    pieces = f.pieces;
    await tv.call('tv:result', { fight: f.fight, winner: null, order: [b.id, a.id], kos: { [a.id]: 1 } });
  }
  const f = await build(tv, phones, 6);
  assert.equal(f.players.find((p) => p.id === a.id).points, 5);
  assert.equal(f.champion, null);
  await tv.call('tv:result', { fight: f.fight, winner: a.id, order: [b.id] });
  assert.equal((await tv.next('state', (x) => x.phase === 'podium')).champion, a.id);
});

test('dust-up: a match ends after ten rounds, won on points', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  await a.call('settings', { target: 15 });
  await a.call('start');
  for (let round = 1; round <= 10; round++) {
    const f = await build(tv, phones, round);
    await tv.call('tv:result', { fight: f.fight, winner: null, order: [a.id, b.id], kos: { [b.id]: 1 } });
  }
  assert.equal((await tv.next('state', (x) => x.phase === 'podium')).champion, b.id);
});

test('dust-up: one item each, first come first served, and only the TV can place, legally', async (t) => {
  const { tv, phones: [a, b] } = await room(t);
  await a.call('start');
  const g = await a.next('state', (x) => x.phase === 'grab' && !x.me.done);
  assert.equal(g.pile.length, 4);
  for (const i of [-1, 4, 1.5, '0', null]) assert.ok((await a.call('grab', { i })).error);
  assert.ok((await a.call('grab', { i: 1 })).ok);
  assert.ok((await a.call('grab', { i: 2 })).error, 'one each');
  assert.match((await b.call('grab', { i: 1 })).error, /beat you/);
  assert.ok((await tv.call('tv:place', { id: a.id, x: 9, y: 2, rot: 0 })).error, 'not yet');
  await b.call('grab', { i: 0 });
  const s = await tv.next('state', (x) => x.phase === 'place');
  const kind = s.players.find((p) => p.id === a.id).holding;
  assert.equal(kind, g.pile[1].kind);
  assert.ok((await a.call('tv:place', { id: a.id, x: 9, y: 2, rot: 0 })).error, 'phones cannot place directly');
  for (const bad of [{ x: 99, y: 2, rot: 0 }, { x: 'a', y: 2, rot: 0 }, { x: 9, y: 2, rot: 9 }, {}]) { assert.ok(blocked(s.level, [], { kind, ...bad })); assert.ok((await tv.call('tv:place', { id: a.id, ...bad })).error); }
  assert.ok((await tv.call('tv:place', { id: a.id, ...nearest(s.level, [], { kind, x: 9, y: 2, rot: 0 }) })).ok);
  assert.ok((await tv.call('tv:place', { id: a.id, x: 3, y: 1, rot: 0 })).error, 'one each');
  assert.equal((await tv.next('state', (x) => x.pieces.length === 1)).pieces[0].by, a.id);
});

test('dust-up: nozzles arrive as the level fills, and clear what they touch', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  await a.call('settings', { target: 15 });
  await a.call('start');
  let cleared = false;
  for (let match = 0; match < 12 && !cleared; match++) {
    for (let round = 1; round <= 10 && !cleared; round++) {
      let s = await a.next('state', (x) => x.phase === 'grab' && x.round === round && !x.me.done);
      const i = s.pile.findIndex((it) => ALL[it.kind].nozzle);
      if (i >= 0) {
        await a.call('grab', { i }); await b.call('grab', { i: i ? 0 : 1 });
        s = await tv.next('state', (x) => x.phase === 'place' && x.round === round);
        const target = s.pieces[0];
        assert.ok((await tv.call('tv:place', { id: a.id, x: Math.min(target.x, dims(s.level).cols - 3), y: Math.min(target.y, dims(s.level).rows - 3), rot: 0 })).ok);
        const placed = await tv.next('placed');
        const after = await tv.next('state', (x) => x.pieces.length < s.pieces.length);
        assert.ok(placed.gone.some((p) => p.id === target.id));
        assert.ok(!after.pieces.some((p) => p.id === target.id));
        cleared = true;
        break;
      }
      const f = await build(tv, phones, round);
      await tv.call('tv:result', { fight: f.fight, winner: null, order: [] });
    }
    if (!cleared) { await tv.next('state', (x) => x.phase === 'podium'); await a.call('start'); await tv.next('state', (x) => x.phase === 'grab' && x.round === 1); }
  }
  assert.ok(cleared);
});

test('dust-up: phone input reaches the TV cleaned up, only while building or fighting', async (t) => {
  const { tv, phones: [a, b], phones } = await room(t);
  let got = 0;
  tv.socket.on('in', () => { got += 1; });
  a.socket.emit('in', { x: 1 });
  await a.call('start');
  await build(tv, phones, 1);
  assert.equal(got, 0);
  a.socket.emit('in', { id: b.id, x: 99, y: 'left', jump: 1, g: 'all' });
  assert.deepEqual(await tv.next('in'), { id: a.id, x: 1, y: 0, jump: true, g: [false, false, false] });
  a.socket.emit('in', null);
});

test('dust-up: someone leaving mid-build does not hold anyone up', async (t) => {
  const { tv, phones: [a, b, c] } = await room(t, ['Ana', 'Ben', 'Cat']);
  await a.call('start');
  await a.next('state', (x) => x.phase === 'grab');
  await a.call('grab', { i: 0 }); await b.call('grab', { i: 1 });
  c.close();
  const s = await tv.next('state', (x) => x.phase === 'place');
  await tv.call('tv:place', { id: a.id, ...nearest(s.level, [], { kind: s.players[0].holding, x: 9, y: 2, rot: 0 }) });
  b.close();
  await tv.next('state', (x) => x.phase === 'lobby', 'one player left is no match');
});

test('dust-up: a player who drops mid-game comes back as the same bunny', async (t) => {
  const { tv, phones: [a, b], phones, client } = await room(t);
  await a.call('start');
  await build(tv, phones, 1);
  b.close();
  await tv.next('state', (x) => !x.players.find((p) => p.id === b.id).connected);
  const again = await client();
  assert.equal((await again.call('join', { id: b.id })).id, b.id);
  const s = await again.next('state', (x) => x.phase === 'fight');
  assert.equal(s.me.name, 'Ben');
});

test('dust-up: a reloaded TV restarts the round, a network blip does not', async (t) => {
  const { tv, phones: [a], phones, client } = await room(t);
  await a.call('start');
  const { fight } = await build(tv, phones, 1);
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
  b.id = (await b.call('join', { name: 'Ben' })).id;
  assert.ok(b.id);
  const s = await tv.next('state', (x) => x.bots === 6);
  assert.equal(s.players.length, 8);
  assert.equal(new Set(s.players.map((p) => p.look)).size, 8);
  await a.call('start');
  const f = await build(tv, [a, b], 1);
  assert.equal(f.pieces.length, 8, 'bots build too');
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
  await tv.next('state', (x) => x.phase === 'grab');
  assert.equal((await c.next('state')).phase, 'lobby');
});

test('dust-up: every script the pages load parses', () => {
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const pub = path.join(__dirname, '../public');
  for (const dir of [pub, path.join(pub, 'sim')]) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js'))) new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
});
