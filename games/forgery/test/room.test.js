// Forgery in a real room, over sockets: who sees what, who may do what, and what is saved.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');
const { game, ART } = require('./helpers');
const { createLibrary, BUILT_IN } = require('../lib/library');

const TV_A = 'a'.repeat(32), TV_B = 'b'.repeat(32);
async function room(t, names, { library = TV_A, speed = 30, hub } = {}) {
  process.env.FORGERY_SPEED = speed;
  if (!hub) { hub = await startHub({ only: ['forgery'] }); t.after(hub.close); }
  const code = await hub.createRoom('forgery');
  const tv = await connect(hub, 'forgery', code);
  await tv.call('tv:hello', { library });
  const phones = [];
  for (const name of names) { const p = await connect(hub, 'forgery', code); p.id = (await p.call('join', { name })).id; phones.push(p); }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  return { hub, code, tv, phones };
}
test.after(() => { delete process.env.FORGERY_SPEED; });

test('forgery: joining, the VIP, late visitors and coming back mid-writing', async (t) => {
  const { hub, code, tv, phones: [a, b, c] } = await room(t, ['Ana', 'Ben', 'Cy'], { speed: 4 });
  assert.match((await connect(hub, 'forgery', code).then(async (s) => { const r = await s.call('join', { name: 'ana' }); s.close(); return r; })).error, /already/);
  for (const e of ['start', 'settings', 'library', 'delq', 'extend', 'skipQuestion', 'endGame', 'lobby']) assert.match((await b.call(e, {})).error, /VIP/, e);
  await a.call('settings', { length: 'quick', more: true });
  await b.next('state', (s) => s.settings.length === 'quick' && s.settings.more);
  assert.ok(!(await a.call('start')).error);
  assert.ok((await b.call('next', {})).error);
  await tv.call('next', {}); await a.call('next', {});
  await tv.next('state', (s) => s.phase === 'commission');

  const late = await connect(hub, 'forgery', code);
  t.after(() => late.close());
  assert.ok((await late.call('join', { name: 'Late' })).audience);
  const seen = await late.next('state');
  assert.ok(seen.me.audience);
  assert.ok((await late.call('vote', { frame: 'x' })).error);
  await late.call('react', { r: 2 });
  assert.deepStrictEqual(await tv.next('react'), { r: 2, name: 'Late' });
  assert.ok((await late.call('react', { r: 99 })).error);

  await tv.next('state', (s) => s.phase === 'create');
  const s = await b.next('state', (x) => x.phase === 'create');
  await b.call('draft', { key: s.ex.key, value: 'half writ' });
  b.close();
  await a.next('state', (x) => x.players.some((p) => p.name === 'Ben' && !p.on));
  const again = await connect(hub, 'forgery', code);
  t.after(() => again.close());
  assert.strictEqual((await again.call('join', { id: b.id })).id, b.id);
  const back = await again.next('state');
  assert.strictEqual(back.me.name, 'Ben');
  assert.strictEqual(back.ex.key, s.ex.key, 'the same exhibit, so the phone restores what it kept');
  assert.strictEqual(back.ex.done, false);
  assert.ok(!(await again.call('submit', { key: s.ex.key, value: 'all written' })).error);
  assert.ok((await c.call('submit', { key: 'old', value: 'x' })).error);
});

test('forgery: the room hears about it when time runs out on a quiet message', async (t) => {
  const { tv, phones } = await room(t, ['Ana', 'Ben', 'Cy'], { speed: 60 });
  await phones[0].call('start');
  const spam = setInterval(() => phones.forEach((p) => { p.socket.emit('react', { r: 0 }); p.socket.emit('draft', { key: 'x' }); }), 2);
  t.after(() => clearInterval(spam));
  for (let i = 0; i < 6; i++) { const { seq } = await tv.next('state'); await tv.next('state', (s) => s.seq > seq); }
});

// Reads everything each phone is sent before the reveal, and checks it gives nobody away
test('forgery: phones learn no authors, votes or truth before the TV shows them', () => {
  const run = (kind) => {
    const G = game(5), { e, g, views } = G;
    if (kind === 'art') { g.queue = g.queue.filter((q) => q.round === 'sketchbook'); e.accept(G.artist()); G.phase('create'); e.leave('nobody'); G.answer(); G.phase('vote'); G.phase('talk'); e.next(); G.phase('commission'); assert.strictEqual(g.ex.kind, 'art'); }
    const artist = G.artist(), o = G.others(), secrets = [...G.ids];
    for (const id of o) assert.ok(!JSON.stringify(views.phone(id)).includes(g.ex.q.q.replace('{name}', e.player(artist).name)), 'the question stays private');
    assert.strictEqual(views.tv().ex.q, undefined);
    G.answer(); G.phase('hang');
    for (const id of G.ids) assert.strictEqual(views.phone(id).ex.frames, undefined);
    G.phase('vote');
    e.vote(o[0], G.frameOf(o[1])); e.favourite(artist, G.frameOf(o[2]));
    const orders = [];
    for (const id of G.ids) {
      const v = views.phone(id), text = JSON.stringify(v);
      for (const s of secrets) assert.ok(!text.includes(s), "nobody's id is sent");
      assert.deepStrictEqual(Object.keys(v.ex).sort(), ['artist', 'extended', 'frames', 'key', 'kind', 'knew', 'mine', 'more', 'own', 'q', 'vote']);
      for (const f of v.ex.frames) { assert.deepStrictEqual(Object.keys(f).sort(), kind === 'art' ? ['art', 'id'] : ['id', 'text']); assert.match(f.id, /^[0-9a-f]{18}$/); }
      assert.strictEqual(v.ex.own, G.frameOf(id));
      assert.strictEqual(v.ex.vote, id === o[0] ? G.frameOf(o[1]) : id === artist ? G.frameOf(o[2]) : null);
      orders.push(v.ex.frames.map((f) => f.id).join());
    }
    assert.strictEqual(new Set(orders).size, 1);
    const tv = JSON.stringify(views.tv());
    for (const w of ['"truth"', '"forgery"', '"museum"', '"steps"', '"by"', ...secrets]) assert.ok(!tv.includes(w), `the TV isn't told ${w}`);
    if (kind === 'art') for (const [, a] of views.art(false)) assert.deepStrictEqual(Object.keys(a[0]), ['c', 'w', 'p']);
    e.vote(o[1], g.ex.truth.id); e.vote(o[2], g.ex.truth.id); e.vote(o[3], g.ex.truth.id);
    assert.strictEqual(g.phase, 'reveal');
    for (const id of G.ids) assert.deepStrictEqual(Object.keys(views.phone(id).ex).sort(), ['artist', 'extended', 'key', 'kind', 'mine', 'q']);
    assert.strictEqual(views.tv().ex.steps.length, 1, 'the TV hears one step at a time');
    return g.ex.frames.map((f) => (f.type === 'truth' ? 1 : 0)).join('');
  };
  assert.ok(new Set(Array.from({ length: 30 }, () => run('text'))).size > 2, 'the truth hangs anywhere');
  run('art');

  const G = game(4), { g, e, views } = G;
  g.queue = []; g.round = 'master'; g.ex = null; e.endNow(); e.toLobby(); e.start(); g.queue = []; g.phase = 'talk'; e.next(); G.phase('create'); G.answer(); G.phase('match');
  for (const id of G.ids) {
    const m = views.phone(id).master;
    assert.ok(m.frames.every((f) => Object.keys(f).sort().join() === 'id,text'));
    assert.deepStrictEqual(m.faces, [...m.faces].sort((x, y) => x - y), 'faces are in player order, not frame order');
    assert.deepStrictEqual(Object.keys(m.guesses), [m.own]);
  }
  assert.ok(!JSON.stringify(views.tv()).includes('author'));
});

test('forgery: drawings reach the screens, and oversized ones are cut down', () => {
  const { views, g, e, ...G } = game(4);
  g.queue = g.queue.filter((q) => q.round === 'sketchbook');
  g.phase = 'stolen'; e.next(); G.phase('commission');
  assert.strictEqual(g.ex.kind, 'art');
  G.answer(); G.phase('vote');
  assert.strictEqual(views.art(false).size, 4);
  assert.deepStrictEqual([...views.art(true).values()][0], ART);
  assert.ok(JSON.stringify(views.phone(G.ids[0])).length < 4000, 'strokes are sent apart from the state');
});

test('forgery: questions are filed under one TV, checked, capped and never shown to another', async (t) => {
  const { hub, code, phones: [a, b, c], tv } = await room(t, ['Ana', 'Ben', 'Cy']);
  assert.ok((await b.call('addq', { round: 'collection', q: 'What would { NAME } do with <img src=x onerror=alert(1)>?' })).ok);
  assert.match((await c.call('addq', { round: 'collection', q: 'what would {name} do with <img src=x onerror=alert(1)>' })).error, /already/);
  assert.ok((await b.call('addq', { round: 'master', q: 'What is a long enough question?' })).error);
  assert.ok((await b.call('addq', { round: 'collection', q: 'Hi?' })).error);
  assert.ok((await b.call('addq', { round: 'collection', q: 'x'.repeat(101) })).error);
  assert.ok((await b.call('addq', { round: 'collection', q: { evil: 1 } })).error);
  for (let i = 0; i < 24; i++) assert.ok((await b.call('addq', { round: 'sketchbook', q: `Draw {name} with ${i} ducks` })).ok);
  assert.match((await b.call('addq', { round: 'sketchbook', q: 'Draw one more thing' })).error, /plenty/);
  const { list } = await tv.call('library');
  assert.strictEqual(list.length, 25);
  assert.ok(list[0].q.includes('{name}'));
  assert.strictEqual(b.last?.library, undefined);
  assert.strictEqual((await b.next('state')).library, undefined, 'only the VIP gets the list');
  assert.ok((await a.call('delq', { id: list[1].id })).ok);
  assert.ok((await a.call('delq', { id: '../../etc' })).error);

  const dir = path.join(hub.dataDir, 'forgery', 'tvs');
  assert.deepStrictEqual(fs.readdirSync(dir), [TV_A + '.json']);
  const other = await room(t, ['Zed'], { hub, library: TV_B });
  assert.strictEqual((await other.tv.call('library')).list.length, 0, "another TV doesn't see them");
  const same = await room(t, ['Zed'], { hub, library: TV_A });
  assert.strictEqual((await same.tv.call('library')).list.length, 24, 'the same TV does, in a new room');
  for (const bad of ['../../../etc/passwd', 'A'.repeat(32), 'a/b'.repeat(10), '', null, 7, 'a'.repeat(500), { toString: 'x' }]) {
    const r = await room(t, ['Zed'], { hub, library: bad });
    assert.strictEqual((await r.tv.call('library')).list.length, 0);
    await r.phones[0].call('addq', { round: 'collection', q: 'Does this get written anywhere?' });
  }
  assert.deepStrictEqual(fs.readdirSync(dir), [TV_A + '.json']);
  assert.notStrictEqual(code, other.code);
});

test('forgery: a player never gets their own question, own ones come up more, and nothing repeats', () => {
  const builtIn = { collection: BUILT_IN.collection.slice(0, 9), sketchbook: BUILT_IN.sketchbook, master: BUILT_IN.master };
  const L = createLibrary({ builtIn });
  const ana = { id: '1', name: 'Ana' }, ben = { id: '2', name: 'Ben' };
  L.add(ana, 'collection', 'What does {name} hide in the shed?');
  const mine = L.list()[0].id;
  let hits = 0;
  for (let i = 0; i < 3000; i++) { assert.notStrictEqual(L.pick('collection', { artist: ana }).id, mine); hits += L.pick('collection', { artist: ben }).id === mine; }
  assert.ok(hits > 600 && hits < 900, `about 3 in 12: ${hits}`);
  assert.strictEqual(L.pick('collection', { artist: { id: '9', name: 'ana' } }).id === mine, false);
  const seen = new Set();
  for (let i = 0; i < 10; i++) { const q = L.pick('collection', { artist: ben }); assert.ok(!seen.has(q.id)); seen.add(q.id); L.asked(q.id); }
  assert.ok(L.pick('collection', { artist: ben }), 'then it starts over');
});

test('forgery: two rooms are separate', async (t) => {
  const one = await room(t, ['Ana', 'Ben', 'Cy']);
  const two = await room(t, ['Dee'], { hub: one.hub });
  await one.phones[0].call('start');
  await one.tv.next('state', (s) => s.phase !== 'lobby');
  const s = await two.tv.next('state');
  assert.strictEqual(s.phase, 'lobby');
  assert.deepStrictEqual(s.players.map((p) => p.name), ['Dee']);
  assert.ok((await two.phones[0].call('start')).error, 'needs three');
});

test('forgery: every built-in question is usable', () => {
  const all = Object.values(BUILT_IN).flat(), ids = new Set(), text = new Set();
  assert.deepStrictEqual(Object.values(BUILT_IN).map((l) => l.length >= 40), [true, true, true]);
  assert.ok(BUILT_IN.collection.length >= 150 && BUILT_IN.sketchbook.length >= 60);
  for (const [round, list] of Object.entries(BUILT_IN)) for (const q of list) {
    assert.ok(!ids.has(q.id) && !text.has(q.q), `${q.id} is unique`); ids.add(q.id); text.add(q.q);
    assert.strictEqual(q.round, round);
    assert.ok(q.q.length >= 8 && q.q.length <= 100, q.id);
    assert.ok([30, 45, 60, 90].includes(q.seconds), q.id);
    assert.ok(!/\b(he|she|his|her|him|hers|himself|herself)\b/i.test(q.q + ' ' + (q.you || '')), `${q.id}: no gendered pronouns`);
    assert.strictEqual(q.q.includes('{name}'), !!q.you, `${q.id}: "you" exactly when it names the player`);
    if (q.you) assert.ok(/\byou/i.test(q.you) && !q.you.includes('{'), q.id);
    if (round === 'collection') { assert.strictEqual(new Set(q.fakes).size, 3, q.id); for (const f of q.fakes) assert.ok(f.length <= 60 && f === f.toLowerCase() && !/[.!?]$/.test(f), `${q.id}: ${f}`); }
    if (round === 'master') assert.ok(!q.q.includes('{'), q.id);
  }
  assert.ok(all.length >= 250);
});
