// Sleighguard tests. The simulation is driven directly (fast, seeded) for the rules and full
// flights; the room is driven over Socket.IO with fake TVs and phones for joining, the VIP,
// bad input, reconnects and room isolation.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const { createSim, mulberry32, STAGES, INTRO, BANNER, W } = require('../sim');

const STEP = 1 / 30;
function run(sim, seconds, each) {
  const until = sim.T + seconds;
  while (sim.T < until && !sim.result) { if (each) each(sim); sim.step(STEP); sim.frame(); }
}
// A decent player: stays ahead of the sleigh, lines up with the nearest baddie, sidesteps bullets
function pilot(sim) {
  for (const p of sim.players.values()) {
    let ty = p.y;
    let best = null, bd = Infinity;
    for (const e of sim.enemies) { const d = Math.abs(e.y - p.y) + Math.abs(e.x - p.x) * 0.3; if (d < bd) { bd = d; best = e; } }
    if (best) ty = best.y;
    for (const b of sim.bullets) if (Math.abs(b.x - p.x) < 90 && Math.abs(b.y - p.y) < 50) ty = p.y + (b.y > p.y ? -120 : 120);
    sim.input(p.id, (sim.santa.x + 220 + (p.outfit % 3) * 60 - p.x) / 80, (ty - p.y) / 80);
    if (p.bombs && sim.bullets.length > 60) sim.bomb(p.id);
  }
}

test('sleighguard: a good squadron flies all four legs and beats the Coal Baron', () => {
  const sim = createSim({ difficulty: 'merry', rng: mulberry32(10) });
  for (let i = 0; i < 3; i++) sim.addPlayer('p' + i, i);
  const seen = new Set();
  run(sim, 900, (s) => { pilot(s); if (s.phase === 'stage') seen.add(s.stage); });
  assert.strictEqual(sim.result, 'won');
  assert.deepStrictEqual([...seen].sort(), [0, 1, 2, 3]);
  assert.ok(sim.santa.hp > 0);
  assert.ok(sim.T > 200 && sim.T < 480, `a flight should take a few minutes, took ${Math.round(sim.T)}s`);
  const stats = sim.stats();
  assert.ok(stats.every((p) => p.kills > 0 && p.score > 0));
  assert.ok(stats.some((p) => p.score >= 500), 'someone got the boss bonus and points');
});

test('sleighguard: an idle squadron loses Santa, and the flight stops there', () => {
  const sim = createSim({ difficulty: 'naughty', rng: mulberry32(3) });
  sim.addPlayer('a', 0);
  run(sim, 900);
  assert.strictEqual(sim.result, 'lost');
  assert.strictEqual(sim.santa.hp, 0);
  const T = sim.T;
  sim.step(STEP);
  assert.strictEqual(sim.T, T, 'a finished flight no longer ticks');
  assert.ok(sim.frame().fx.length >= 0);
});

test('sleighguard: stages follow the timeline, and the boss arrives on the last leg', () => {
  const sim = createSim({ rng: mulberry32(1) });
  sim.addPlayer('a', 0);
  run(sim, INTRO - 0.1);
  assert.strictEqual(sim.phase, 'intro');
  assert.strictEqual(sim.enemies.length, 0, 'nothing attacks during the briefing');
  run(sim, 0.2);
  assert.strictEqual(sim.phase, 'stage');
  assert.strictEqual(sim.stage, 0);
  sim.santa.hp = 1e9; // keep Santa alive to walk the timeline
  run(sim, (BANNER + STAGES[0].len) * 3 + 0.5);
  assert.strictEqual(sim.stage, 3);
  run(sim, BANNER + 0.2);
  assert.ok(sim.boss, 'the Coal Baron is here');
  assert.strictEqual(sim.boss.type, 'boss');
});

test('sleighguard: bullets hurt Santa, an elf in the way takes the hit instead', () => {
  const sim = createSim({ rng: mulberry32(2) });
  sim.addPlayer('a', 0);
  run(sim, INTRO + 0.1);
  const s = sim.santa;
  const before = s.hp;
  sim.bullets.push({ x: s.x + 40, y: s.y, vx: -10, vy: 0, kind: 'coal', r: 10 });
  sim.step(STEP);
  assert.ok(s.hp < before, 'the sleigh got hit');

  const p = sim.players.get('a');
  p.invT = 0;
  const hp = s.hp;
  sim.bullets.push({ x: p.x + 5, y: p.y, vx: -10, vy: 0, kind: 'coal', r: 10 });
  sim.step(STEP);
  assert.strictEqual(p.state, 'down');
  assert.strictEqual(p.knocked, 1);
  assert.strictEqual(p.blocked, 1);
  assert.strictEqual(s.hp, hp, 'Santa was spared');
  run(sim, 3.2);
  assert.strictEqual(p.state, 'alive', 'knocked-out elves come back');
  assert.ok(p.invT > 0, 'and blink safely for a moment');
});

test('sleighguard: presents give power-ups, bombs clear the sky', () => {
  const sim = createSim({ rng: mulberry32(4) });
  sim.addPlayer('a', 0);
  run(sim, INTRO + 0.1);
  const p = sim.players.get('a');
  sim.santa.hp = 50;
  for (const kind of ['spread', 'shield', 'bomb', 'cookies']) { sim.spawnPresent(p.x, p.y, kind); sim.step(STEP); }
  assert.ok(p.spreadT > 0);
  assert.ok(p.shieldT > 0);
  assert.strictEqual(p.bombs, 1);
  assert.ok(sim.santa.hp > 60, 'cookies healed Santa');
  assert.strictEqual(p.presents, 4);
  // three shots at once with Triple Tinsel
  sim.shots.length = 0;
  run(sim, 0.2);
  assert.ok(sim.shots.some((b) => b.vy < 0) && sim.shots.some((b) => b.vy > 0) && sim.shots.some((b) => b.vy === 0), 'Triple Tinsel fires a fan of three');
  // the shield eats bullets without a knock-out
  sim.bullets.push({ x: p.x + 50, y: p.y, vx: -10, vy: 0, kind: 'snow', r: 13 });
  sim.step(STEP);
  assert.strictEqual(p.state, 'alive');
  assert.ok(p.blocked >= 1);
  // the bomb clears every bullet and blasts the small fry
  for (let i = 0; i < 20; i++) sim.bullets.push({ x: 900 + i * 10, y: 100, vx: 0, vy: 0, kind: 'coal', r: 10 });
  const imp = sim.spawnEnemy('imp', 1200, 300);
  assert.ok(sim.bomb('a'));
  assert.strictEqual(sim.bullets.length, 0);
  assert.ok(!sim.enemies.includes(imp));
  assert.strictEqual(sim.bomb('a'), false, 'no bombs left');
});

test('sleighguard: joystick input is clamped and junk is ignored', () => {
  const sim = createSim({ practice: true });
  sim.addPlayer('a', 0);
  sim.input('a', 'lots', {});
  assert.deepStrictEqual([sim.players.get('a').ix, sim.players.get('a').iy], [0, 0]);
  sim.input('a', 50, 50);
  const p = sim.players.get('a');
  assert.ok(Math.abs(Math.hypot(p.ix, p.iy) - 1) < 1e-9);
  run(sim, 10);
  assert.ok(p.x <= W - 60 && p.y <= 900 - 40, 'elves stay on screen');
  sim.input('nobody', 1, 1); // unknown players are ignored
  assert.strictEqual(sim.enemies.length, 0, 'the lobby sky is peaceful');
});

// ---------- the room, over sockets ----------
async function room(hub) {
  const code = await hub.createRoom('sleighguard');
  const tv = await connect(hub, 'sleighguard', code);
  await tv.call('tv:hello');
  return { code, tv };
}

test('sleighguard room: join, outfits, VIP, difficulty, take-off and frames', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const { code, tv } = await room(hub);
  const a = await connect(hub, 'sleighguard', code);
  const b = await connect(hub, 'sleighguard', code);
  t.after(() => [tv, a, b].forEach((s) => s.close()));

  assert.ok((await a.call('join', { name: 'Ana' })).id);
  assert.ok((await b.call('join', { name: 'Ben' })).id);
  assert.match((await b.call('join', { name: 'ANA' })).error || '', /already/);
  assert.match((await b.call('join', { name: '   ' })).error || '', /name/);

  let s = await tv.next('state', (x) => x.players.length === 2);
  assert.notStrictEqual(s.players[0].outfit, s.players[1].outfit, 'everyone gets their own outfit');
  const before = s.players.find((p) => p.name === 'Ben').outfit;
  await b.call('outfit');
  s = await tv.next('state', (x) => x.players.find((p) => p.name === 'Ben').outfit !== before);
  assert.notStrictEqual(s.players[0].outfit, s.players[1].outfit);

  assert.match((await b.call('difficulty', { level: 'cozy' })).error, /VIP/);
  assert.match((await a.call('difficulty', { level: 'impossible' })).error, /Unknown/);
  assert.ok((await a.call('difficulty', { level: 'cozy' })).ok);
  assert.match((await b.call('start')).error, /VIP/);
  assert.ok((await a.call('start')).ok);
  s = await tv.next('state', (x) => x.phase === 'play');
  assert.strictEqual(s.difficulty, 'cozy');
  const f = await tv.next('f', (x) => x.ph === 'intro' && x.p.length === 2);
  assert.strictEqual(f.s.length, 5);
  assert.match((await a.call('bomb')).error, /No bombs/);
  // phones see their own status but nothing about anyone else
  const pv = await b.next('state', (x) => x.phase === 'play');
  assert.strictEqual(pv.me.name, 'Ben');
  assert.strictEqual(pv.players, undefined);
});

test('sleighguard room: phones steer, junk input does not break the room', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const { code, tv } = await room(hub);
  const a = await connect(hub, 'sleighguard', code);
  t.after(() => [tv, a].forEach((s) => s.close()));
  const { id } = await a.call('join', { name: 'Ana' });
  const f0 = await tv.next('f', (x) => x.p.length === 1);
  a.socket.emit('in', 'nonsense');
  a.socket.emit('in', { x: NaN, y: Infinity });
  a.socket.emit('in', null);
  a.socket.emit('in', { x: 0, y: -1 });
  const f1 = await tv.next('f', (x) => x.p.length === 1 && x.p[0][2] < f0.p[0][2] - 40);
  assert.strictEqual(f1.p[0][0], id, 'the elf flew up');
});

test('sleighguard room: a phone that drops mid-flight comes back as the same elf', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const { code, tv } = await room(hub);
  const a = await connect(hub, 'sleighguard', code);
  let b = await connect(hub, 'sleighguard', code);
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  await a.call('join', { name: 'Ana' });
  const { id } = await b.call('join', { name: 'Ben' });
  await a.call('start');
  await tv.next('f', (x) => x.p.length === 2);
  b.close();
  await tv.next('f', (x) => x.p.length === 1);
  b = await connect(hub, 'sleighguard', code);
  assert.strictEqual((await b.call('join', { id })).id, id);
  const s = await b.next('state', (x) => x.me && x.phase === 'play');
  assert.strictEqual(s.me.name, 'Ben');
  await tv.next('f', (x) => x.p.length === 2 && x.p.some((p) => p[0] === id));
  // a latecomer can drop in mid-flight
  const c = await connect(hub, 'sleighguard', code);
  t.after(() => c.close());
  assert.ok((await c.call('join', { name: 'Cleo' })).id);
  await tv.next('f', (x) => x.p.length === 3);
});

test('sleighguard room: the VIP can end a flight, and two rooms never mix', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const r1 = await room(hub);
  const r2 = await room(hub);
  assert.notStrictEqual(r1.code, r2.code);
  const a = await connect(hub, 'sleighguard', r1.code);
  const b = await connect(hub, 'sleighguard', r2.code);
  t.after(() => [r1.tv, r2.tv, a, b].forEach((s) => s.close()));
  await a.call('join', { name: 'Ana' });
  await b.call('join', { name: 'Ana' }); // the same name is fine in another room
  await a.call('start');
  await r1.tv.next('state', (x) => x.phase === 'play');
  const s2 = await r2.tv.next('state', (x) => x.players.length === 1);
  assert.strictEqual(s2.phase, 'lobby', 'room 2 is still in its lobby');
  const f2 = await r2.tv.next('f');
  assert.strictEqual(f2.ph, 'practice');
  assert.ok((await a.call('lobby')).ok);
  await r1.tv.next('state', (x) => x.phase === 'lobby');
});

test('sleighguard room: a phone that locks in the lobby keeps its place, its star and its outfit', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const { code, tv } = await room(hub);
  let a = await connect(hub, 'sleighguard', code);
  const b = await connect(hub, 'sleighguard', code);
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  const { id } = await a.call('join', { name: 'Ana' });
  await b.call('join', { name: 'Ben' });
  await a.call('outfit');
  const before = await tv.next('state', (x) => x.players.length === 2 && x.players.find((p) => p.id === id).outfit !== 0);
  const outfit = before.players.find((p) => p.id === id).outfit;
  a.close();
  const away = await tv.next('state', (x) => x.players.some((p) => p.id === id && !p.connected));
  assert.strictEqual(away.vipId, id, 'the VIP keeps the star while their phone is locked');
  assert.ok((await b.call('start')).error, 'and nobody else can take off meanwhile');
  a = await connect(hub, 'sleighguard', code);
  assert.strictEqual((await a.call('join', { id })).id, id);
  const back = await tv.next('state', (x) => x.players.some((p) => p.id === id && p.connected));
  assert.strictEqual(back.players.length, 2);
  assert.strictEqual(back.players.find((p) => p.id === id).outfit, outfit);
  assert.strictEqual(back.vipId, id);
});

test('sleighguard room: a new phone with the same name takes back a lost elf', async (t) => {
  const hub = await startHub({ only: ['sleighguard'] });
  t.after(hub.close);
  const { code, tv } = await room(hub);
  const a = await connect(hub, 'sleighguard', code);
  const b = await connect(hub, 'sleighguard', code);
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  await a.call('join', { name: 'Ana' });
  const { id } = await b.call('join', { name: 'Ben' });
  await a.call('start');
  await tv.next('f', (x) => x.p.length === 2);
  b.close();
  await tv.next('f', (x) => x.p.length === 1);
  const c = await connect(hub, 'sleighguard', code);
  t.after(() => c.close());
  assert.ok((await c.call('join', { name: 'ana' })).error, 'a connected name is still taken');
  assert.strictEqual((await c.call('join', { name: 'ben' })).id, id);
  await tv.next('f', (x) => x.p.length === 2);
});
