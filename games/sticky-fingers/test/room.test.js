// The room: joining, turns, tools, controllers, reconnects, and what each screen is sent over the wire.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const { timing } = require('../server.js');
Object.assign(timing, { teach: 60, pick: 4000, settle: 10, ready: 40, after: 20, tick: 5, speed: 60 });
const slow = (t, speed = 1) => { timing.speed = speed; t.after(() => { timing.speed = 60; }); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function room(t, names = ['Ana', 'Ben']) {
  const hub = await startHub({ only: ['sticky-fingers'] });
  t.after(hub.close);
  const code = await hub.createRoom('sticky-fingers'), open = [];
  t.after(() => open.forEach((s) => s.close()));
  const client = async (c = code) => { const s = await connect(hub, 'sticky-fingers', c, { timeout: 30000 }); s.heard = []; s.socket.onAny((event, data) => s.heard.push([event, data])); open.push(s); return s; };
  const tv = await client();
  await tv.call('tv:hello', {});
  const phones = [];
  for (const name of names) { const p = await client(); const r = await p.call('join', { name }); p.id = r.me; p.key = r.id; phones.push(p); }
  return { hub, code, tv, phones, client };
}
const at = (s, phase, round = 0) => s.next('state', (x) => x.phase === phase && x.round === round);
// Everyone picks something, and the round begins
async function begin(tv, phones, round = 0, thiefTool = 'smoke') {
  const s = await at(tv, 'pick', round), thief = phones.find((p) => p.id === s.cast.burglar.id), guards = phones.filter((p) => p !== thief);
  if (thief) assert.ok((await thief.call('pick', { tool: thiefTool })).ok);
  for (const g of guards) await g.call('pick', { tool: 'next' });
  await at(tv, 'play', round);
  return { thief, guards };
}

test('a whole game: everyone is the burglar once, then a ranking, then again', async (t) => {
  const { tv, phones } = await room(t, ['Ana', 'Ben', 'Cy']), [ana, ben] = phones;
  assert.ok((await ben.call('start')).error, 'only the VIP');
  await ana.call('settings', { map: 'modern', skill: 'mean' });
  await ana.call('start');
  await at(tv, 'teach');
  const thieves = [];
  for (let r = 0; r < 3; r++) {
    const s = await at(tv, 'pick', r);
    assert.equal(s.board.map, 'modern'); assert.equal(s.rounds, 3); assert.equal(s.cast.guards.length, 3); assert.equal(s.cast.guards.filter((g) => g.bot).length, 1);
    await begin(tv, phones, r); thieves.push(s.cast.burglar.id);
    await at(tv, 'replay', r);
    assert.ok((await tv.next('replay')).frames.length > 5);
    assert.ok((await ben.call('next')).error);
    await ana.call('next');
  }
  assert.deepEqual([...thieves].sort(), phones.map((p) => p.id).sort());
  const end = await tv.next('state', (x) => x.phase === 'final');
  assert.equal(end.final.rows.length, 3); assert.ok(end.final.rows[0].points >= end.final.rows[2].points);
  await ana.call('start'); assert.equal((await tv.next('state', (x) => x.phase === 'pick')).results.length, 0, 'no lesson the second time');
});

test('nothing secret goes over the wire while a heist is on', async (t) => {
  const { tv, phones } = await room(t, ['Ana', 'Ben']);
  await tv.call('settings', { map: 'old' }); await tv.call('start');
  const { thief, guards } = await begin(tv, phones, 0, 'statue');
  await at(tv, 'replay');
  for (const s of [tv, ...guards]) {
    const during = s.heard.slice(0, s.heard.findIndex(([e, d]) => (e === 'state' && d.phase === 'replay') || e === 'replay')), text = JSON.stringify(during);
    assert.ok(during.length > 5);
    for (const word of ['"statue"', '"me":{"x"', '"left":{', '"decoys"', '"can"', '"vent"', '"done"', '"pose"', '"trail"', '"uses"', '"ack"']) assert.ok(!text.replace(/"plinths":\[[^\]]*\]|"now":"statue"/g, '').includes(word), word);
    for (const [e, d] of during) if (e === 'state') assert.ok(!('tool' in (d.cast?.burglar || {})), 'the burglar’s tool is a secret');
    for (const [e, d] of during) if (e === 'f' && s === tv) assert.ok('burglar' in d && !('me' in d));
  }
  assert.ok(guards.every((g) => !g.heard.some(([e]) => e === 'ev' || e === 'replay')), 'guards’ phones are only controllers');
  assert.ok(thief.heard.some(([e, d]) => e === 'f' && d.me && d.fuse), 'the burglar sees it all');
});

test('one to six people always means at least three guards', async (t) => {
  slow(t);
  for (let n = 1; n <= 6; n++) {
    const { tv, phones } = await room(t, ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, n));
    await tv.call('start');
    const s = await at(tv, 'pick');
    assert.equal(s.cast.guards.length, Math.max(3, n - 1)); assert.equal(s.cast.guards.filter((g) => g.bot).length, Math.max(0, 3 - (n - 1)));
    assert.equal(new Set(s.cast.guards.map((g) => g.look)).size, s.cast.guards.length, 'all different colours');
    assert.ok(s.board.chosen.exit.length > s.cast.guards.length); assert.equal(phones.length, n);
  }
});

test('Team up: a bot burglar, everyone guards, one round', async (t) => {
  const { tv, phones } = await room(t, ['Ana', 'Ben']);
  await tv.call('settings', { mode: 'team' }); await tv.call('start');
  const s = await at(tv, 'pick'); assert.ok(s.cast.burglar.bot); assert.equal(s.rounds, 1);
  await begin(tv, phones); await at(tv, 'replay'); await tv.call('next');
  const end = await tv.next('state', (x) => x.phase === 'final'); assert.equal(typeof end.final.won, 'boolean'); assert.equal(end.final.helpers.length, 2);
});

test('picking tools: no duplicates, not each other’s kind, and time runs out', async (t) => {
  slow(t);
  const pick = timing.pick; timing.pick = 400; t.after(() => { timing.pick = pick; });
  const { tv, phones } = await room(t, ['Ana', 'Ben', 'Cy']);
  await tv.call('start');
  const s = await at(tv, 'pick'), thief = phones.find((p) => p.id === s.cast.burglar.id), [a, b] = phones.filter((p) => p !== thief);
  assert.ok((await a.call('pick', { tool: 'dog' })).ok);
  assert.ok((await b.call('pick', { tool: 'dog' })).error); assert.ok((await b.call('pick', { tool: 'smoke' })).error); assert.ok((await b.call('pick', { tool: '__proto__' })).error);
  assert.ok((await thief.call('pick', { tool: 'taser' })).error);
  const p = await at(tv, 'play'); assert.equal(new Set(p.cast.guards.map((g) => g.tool)).size, 3); assert.ok(p.cast.burglar.ready);
  assert.ok((await a.call('pick', { tool: 'keys' })).error, 'too late');
});

test('bad input, floods and pretenders', async (t) => {
  slow(t);
  const { tv, phones, client } = await room(t, ['Ana', 'Ben']);
  assert.ok((await (await client()).call('join', { name: '   ' })).error); assert.ok((await (await client()).call('join', { name: 'ana' })).error);
  for (const bad of [{ map: 'constructor' }, { skill: 'toString' }, { mode: 7 }, null, 'x']) await tv.call('settings', bad);
  assert.deepEqual((await tv.next('state')).settings, { map: 'random', mode: 'turns', skill: 'normal' });
  await tv.call('start'); const { thief, guards } = await begin(tv, phones);
  assert.ok((await tv.call('start')).error); assert.ok((await tv.call('lobby')).error, 'not mid-heist');
  for (const bad of [null, 5, 'x', [], { x: 'NaN', y: {} }, { x: 1e308, y: -1e308 }, { s: 'x' }]) thief.socket.emit('in', bad);
  for (let i = 0; i < 3000; i++) guards[0].socket.emit('in', { x: 50, y: 0 });
  const stranger = await client(); stranger.socket.emit('in', { x: 1, y: 1 });
  const g = (f) => f.guards.find((x) => x.id === guards[0].id), a = await tv.next('f'); await wait(400); const b = await tv.next('f');
  assert.ok(Math.hypot(g(b).x - g(a).x, g(b).y - g(a).y) <= 3.4 * 1.3 * (b.t - a.t) + 0.05, 'no faster than running');
  assert.ok(!stranger.heard.some(([e]) => e === 'f' || e === 'ev'), 'a stranger hears nothing');
});

test('the burglar drops out mid-heist: a bot plays on, and they get it back', async (t) => {
  slow(t);
  const { tv, phones, client } = await room(t, ['Ana', 'Ben']);
  await tv.call('start'); const { thief } = await begin(tv, phones);
  const before = await thief.next('f'); thief.close();
  await tv.next('state', (x) => x.players.some((p) => p.id === thief.id && !p.connected));
  timing.speed = 8; await wait(1500); timing.speed = 1; // long enough for a cautious bot to get going
  const back = await client(); assert.ok((await back.call('join', { id: thief.id })).error, 'an id everybody can see isn’t enough'); assert.equal((await back.call('join', { id: thief.key })).me, thief.id);
  const s = await back.next('state', (x) => x.me); assert.equal(s.me.role, 'burglar'); assert.equal(s.me.tool, 'smoke'); assert.equal(s.phase, 'play');
  const f = await back.next('f', (x) => x.me); assert.ok(f.t > before.t + 1); assert.ok(Math.hypot(f.me.x - before.me.x, f.me.y - before.me.y) > 0.3, 'the bot kept moving');
  back.socket.emit('in', { x: 0, y: 0, s: 77 }); await back.next('f', (x) => x.ack === 77);
  await wait(300); const still = await back.next('f'); await wait(300); const now = await back.next('f');
  if (still.lives === now.lives) assert.ok(Math.hypot(still.me.x - now.me.x, still.me.y - now.me.y) < 0.05, 'and lets go when they’re back');
});

test('someone new mid-game waits; someone who left doesn’t hold it up', async (t) => {
  const { tv, phones, client } = await room(t, ['Ana', 'Ben']);
  await tv.call('start'); await at(tv, 'pick');
  const late = await client(); await late.call('join', { name: 'Late' });
  const s = await late.next('state', (x) => x.me); assert.ok(s.me.waiting); assert.equal(s.me.role, null);
  const { thief } = await begin(tv, phones); await at(tv, 'replay');
  phones.find((p) => p !== thief).close(); await tv.next('state', (x) => x.players.filter((p) => p.connected).length === 2);
  await tv.call('next'); await tv.next('state', (x) => x.phase === 'final');
  await tv.call('start'); assert.equal((await tv.next('state', (x) => x.phase === 'pick')).cast.guards.concat((await tv.next('state')).cast.burglar).filter((x) => !x.bot).length, 2, 'and is in the next one');
});

test('controllers: linked to a phone, or a guard of their own, but never the burglar', async (t) => {
  slow(t);
  const { tv, phones: [ana], client } = await room(t, ['Ana']);
  const pad = await client(), two = await client();
  const id = (await pad.call('join', { pad: true })).id; assert.match(id, /^pad-/);
  let s = await tv.next('state', (x) => x.pads.length === 1); assert.equal(s.pads[0].player, ana.id, 'goes with the phone');
  await two.call('join', { pad: true });
  s = await tv.next('state', (x) => x.pads.length === 2); const own = s.players.find((p) => p.padOnly); assert.ok(own);
  await ana.call('start'); s = await at(tv, 'pick');
  assert.equal(s.rounds, 1); assert.equal(s.cast.burglar.id, ana.id, 'only somebody with a screen of their own');
  assert.ok((await pad.call('pick', { tool: 'smoke' })).error); await ana.call('pick', { tool: 'smoke' });
  await two.call('pick', { tool: 'next' }); await two.call('picked'); await at(tv, 'play');
  const a = await ana.next('f', (x) => x.me); pad.socket.emit('in', { x: 1, y: 0 }); two.socket.emit('in', { x: -1, y: 0, tackle: true }); await wait(400);
  const b = await ana.next('f', (x) => x.me); assert.ok(Math.hypot(a.me.x - b.me.x, a.me.y - b.me.y) < 0.05, 'the TV’s controller can’t move the burglar');
  assert.ok(!pad.heard.some(([e, d]) => e === 'f' && d.me), 'or see through their phone');
});

test('two rooms don’t affect each other', async (t) => {
  const { hub, tv, phones, client } = await room(t, ['Ana']);
  const other = await client(await hub.createRoom('sticky-fingers')); await other.call('tv:hello');
  await tv.call('start'); await begin(tv, phones);
  const s = await other.next('state'); assert.equal(s.phase, 'lobby'); assert.equal(s.players.length, 0); assert.equal(s.settings.map, 'random');
  assert.ok(!other.heard.some(([e]) => e === 'f' || e === 'ev'));
});

test('the pages load', async (t) => {
  const { hub, code } = await room(t, []);
  for (const p of ['tv', '', 'qr.png', 'tv.js', 'phone.js', 'shared/maps.js', 'fonts/limelight.woff2']) assert.equal((await hub.get(`/sticky-fingers/${code}/${p}`)).status, 200, p);
});
