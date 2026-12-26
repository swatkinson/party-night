// Sandcastle Siege: plays through the real server with a fake TV and fake phones.
process.env.FROSTBITE_SPEED = '10'; // before the hub loads the game
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');

async function room(t) {
  const hub = await startHub({ only: ['frostbite'] });
  t.after(hub.close);
  const code = await hub.createRoom('frostbite');
  const tv = await connect(hub, 'frostbite', code, { timeout: 8000 });
  await tv.call('tv:hello');
  const a = await connect(hub, 'frostbite', code, { timeout: 8000 });
  const b = await connect(hub, 'frostbite', code, { timeout: 8000 });
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  return { hub, code, tv, a, b };
}

test('frostbite: join, VIP starts, build, then crabs arrive on the TV', async (t) => {
  const { tv, a, b } = await room(t);
  const ana = await a.call('join', { name: 'Ana' });
  assert.ok(ana.id);
  assert.ok((await b.call('join', { name: 'Ben' })).id);
  assert.match((await b.call('join', { name: 'ANA' })).error, /already/);
  const cfg = await tv.next('config');
  assert.strictEqual(cfg.slots.length, 16);

  assert.match((await b.call('start')).error, /VIP/);
  assert.match((await b.call('difficulty', { level: 'blizzard' })).error, /VIP/);
  assert.ok((await a.call('difficulty', { level: 'blizzard' })).ok);
  assert.ok((await a.call('start')).ok);
  await tv.next('state', (s) => s.phase === 'break' && s.difficulty === 'blizzard');

  assert.ok((await b.call('build', { slot: 4, type: 'snowballer' })).ok);
  assert.ok((await a.call('upgrade', { slot: 4 })).ok, 'anyone can upgrade');
  assert.match((await a.call('sell', { slot: 4 })).error, /built/);
  // junk from a phone is refused, not crashed on
  assert.ok((await a.call('build', { slot: '4', type: 'frost' })).error);
  assert.ok((await a.call('build', null)).error);
  assert.ok((await a.call('throw', { x: 'left', y: {} })).error);
  const st = await tv.next('state', (s) => s.towers[4] && s.towers[4].level === 1);
  assert.strictEqual(st.towers[4].owner, 'Ben');

  assert.match((await b.call('skip')).error, /VIP/);
  assert.ok((await a.call('skip')).ok);
  const snap = await tv.next('snap', (s) => s.e.length > 0);
  assert.strictEqual(snap.e[0].length, 6);
  const lite = await a.next('snap', (s) => s.e.length > 0);
  assert.strictEqual(lite.e[0].length, 3, 'phones get a lighter copy');
  assert.ok((await a.call('throw', { x: lite.e[0][0], y: lite.e[0][1] })).ok);
});

test('frostbite: a phone that reloads mid-game comes back as the same player', async (t) => {
  const { hub, code, tv, a, b } = await room(t);
  const { id } = await a.call('join', { name: 'Ana' });
  await b.call('join', { name: 'Ben' });
  await a.call('start');
  await a.call('build', { slot: 0, type: 'frost' });
  const before = (await a.next('state', (s) => s.towers[0])).me.fish;
  a.close();
  await tv.next('state', (s) => s.players.find((p) => p.name === 'Ana' && !p.on));
  const a2 = await connect(hub, 'frostbite', code, { timeout: 8000 });
  t.after(() => a2.close());
  assert.strictEqual((await a2.call('join', { id })).id, id);
  const back = await a2.next('state', (s) => s.me && s.phase === 'break');
  assert.strictEqual(back.me.name, 'Ana');
  assert.ok(back.me.fish >= before);
  assert.strictEqual(back.isVip, false, 'Ben took over as VIP while Ana was gone');
  assert.strictEqual(back.towers[0].owner, 'Ana');
});

test('frostbite: the game pauses while the TV is gone', async (t) => {
  const { a, b, tv } = await room(t);
  await a.call('join', { name: 'Ana' });
  await a.call('start');
  tv.close();
  const s = await b.next('config').then(() => a.next('state', (x) => x.paused));
  assert.strictEqual(s.paused, true);
  const left = s.breakLeft;
  await new Promise((r) => setTimeout(r, 300));
  const s2 = await a.next('state', (x) => x.paused);
  assert.strictEqual(s2.breakLeft, left, 'the clock stopped');
});

test('frostbite: two rooms do not affect each other', async (t) => {
  const one = await room(t);
  const hub = one.hub;
  const code2 = await hub.createRoom('frostbite');
  assert.notStrictEqual(code2, one.code);
  const tv2 = await connect(hub, 'frostbite', code2, { timeout: 8000 });
  const c = await connect(hub, 'frostbite', code2, { timeout: 8000 });
  t.after(() => [tv2, c].forEach((s) => s.close()));
  await tv2.call('tv:hello');
  await one.a.call('join', { name: 'Ana' });
  await one.a.call('start');
  assert.ok((await c.call('join', { name: 'Ana' })).id, 'the same name is fine in another room');
  const s = await tv2.next('state', (x) => x.players.length === 1);
  assert.strictEqual(s.phase, 'lobby');
  await one.tv.next('state', (x) => x.phase === 'break');
});

test('frostbite: Christmas mode: the VIP or the TV switches it, in the lobby only, and it sticks', async (t) => {
  const { hub, code, tv, a, b } = await room(t);
  assert.strictEqual((await a.next('theme')).theme, 'classic', 'phones know the theme before they join');
  const { id } = await a.call('join', { name: 'Ana' });
  await b.call('join', { name: 'Ben' });
  assert.strictEqual((await tv.next('state')).theme, 'classic');
  assert.strictEqual((await a.next('state')).theme, 'classic');

  assert.match((await b.call('theme', { theme: 'christmas' })).error, /VIP/);
  for (const bad of [{ theme: 'easter' }, { theme: ['christmas'] }, { theme: 'constructor' }, {}, null]) assert.ok((await a.call('theme', bad)).error);
  assert.strictEqual((await tv.next('state')).theme, 'classic');

  assert.ok((await a.call('theme', { theme: 'christmas' })).ok);
  for (const s of [tv, a, b]) await s.next('state', (x) => x.theme === 'christmas');
  assert.ok((await tv.call('theme', { theme: 'classic' })).ok, 'the TV can too');
  for (const s of [tv, a, b]) await s.next('state', (x) => x.theme === 'classic');
  assert.ok((await tv.call('theme', { theme: 'christmas' })).ok);

  await a.call('start');
  assert.match((await a.call('theme', { theme: 'classic' })).error, /lobby/);
  assert.match((await tv.call('theme', { theme: 'classic' })).error, /lobby/);
  const st = await tv.next('state', (x) => x.phase === 'break');
  assert.strictEqual(st.theme, 'christmas');
  assert.strictEqual(st.waveName, 'Something stirs in the ice');

  // a phone that reloads is told the theme at once, and again in its first state
  a.close();
  const a2 = await connect(hub, 'frostbite', code, { timeout: 8000 });
  t.after(() => a2.close());
  assert.strictEqual((await a2.next('theme')).theme, 'christmas');
  await a2.call('join', { id });
  assert.strictEqual((await a2.next('state')).theme, 'christmas');

  // nobody defends, so the game is soon lost, and the next one keeps the theme
  const slow = await connect(hub, 'frostbite', code, { timeout: 60000 });
  t.after(() => slow.close());
  await slow.call('tv:hello');
  const nobody = setInterval(() => tv.call('skip').catch(() => {}), 200);
  await slow.next('state', (x) => x.phase === 'over');
  clearInterval(nobody);
  assert.ok((await tv.call('lobby')).ok);
  assert.strictEqual((await tv.next('state', (x) => x.phase === 'lobby')).theme, 'christmas');
});

test('frostbite: each room has its own theme', async (t) => {
  const { hub, tv } = await room(t);
  const code2 = await hub.createRoom('frostbite');
  const tv2 = await connect(hub, 'frostbite', code2, { timeout: 8000 });
  t.after(() => tv2.close());
  await tv2.call('tv:hello');
  assert.ok((await tv.call('theme', { theme: 'christmas' })).ok);
  await tv.next('state', (x) => x.theme === 'christmas');
  await tv2.call('difficulty', { level: 'cozy' });
  assert.strictEqual((await tv2.next('state', (x) => x.difficulty === 'cozy')).theme, 'classic');
});
