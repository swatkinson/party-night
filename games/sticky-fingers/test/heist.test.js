// The rules of a heist, on a small plain map.
const test = require('node:test');
const assert = require('node:assert');
const { createHeist, GUARD_TOOLS } = require('../sim/heist.js');
const { plain, put, run, events, tap, finish, T } = require('./lib.js');
const MAPS = require('../public/shared/maps.js');
const G = require('../public/shared/geo.js');
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// A guard two tiles out from something on a wall, looking at it or away from it
const face = (g, s, away) => put(g, s.x - s.fx * 1.6, s.y - s.fy * 1.6, Math.atan2(s.fy, s.fx) + (away ? Math.PI : 0));

test('the art is locked until two fuse boxes are cut, and any two will do', () => {
  const h = plain(), b = h.burglar;
  b.x = h.art[0].x; b.y = h.art[0].y;
  assert.equal(h.jobNear(), null, 'electrified');
  finish(h, 'fuse', 3); finish(h, 'fuse', 1);
  assert.deepEqual(h.fuse.map((s) => s.done), [false, true, false, true]);
  b.x = h.fuse[0].x; b.y = h.fuse[0].y;
  assert.notEqual(h.jobNear()?.kind, 'fuse', 'two is enough');
  finish(h, 'art', 4);
  assert.ok(h.art[4].done);
});

test('a job takes its full time, keeps its progress, and moving lets go of it', () => {
  const h = plain(), s = h.fuse[0];
  put(h.burglar, s.x, s.y);
  h.input('b', { job: true }); run(h, 2);
  assert.ok(!s.done); assert.ok(Math.abs(s.progress - 2) < 0.05);
  h.input('b', { job: true, x: 0, y: s.fy ? -s.fy : 1 }); run(h, 0.5);
  assert.ok(Math.abs(s.progress - 2) < 0.05, 'kept, and not growing');
  put(h.burglar, s.x, s.y); h.input('b', { job: true }); run(h, 1.1);
  assert.ok(s.done);
});

test('the last painting sets off the alarm and opens the exits, and one of them ends it', () => {
  const h = plain(), b = h.burglar;
  finish(h, 'fuse', 0); finish(h, 'fuse', 1); finish(h, 'art', 0); finish(h, 'art', 1);
  b.x = h.exit[0].x; b.y = h.exit[0].y; h.input('b', { job: true }); run(h, 3); h.input('b', {});
  assert.equal(h.exit[0].progress, 0, 'shut before the alarm');
  assert.equal(events(h, 'alarm').length, 0);
  finish(h, 'art', 2);
  assert.ok(h.alarm); assert.equal(events(h, 'alarm').length, 1);
  finish(h, 'exit', 2);
  assert.equal(h.result.reason, 'escaped');
  assert.equal(h.result.points, 2 * 1 + 3 * 2 + 3 + 3);
});

test('the clock ends it, and the burglar keeps what they finished', () => {
  const h = plain({ clock: 12 });
  finish(h, 'fuse', 0); finish(h, 'fuse', 1);
  run(h, 20);
  assert.equal(h.result.reason, 'time'); assert.equal(h.result.points, 2); assert.ok(Math.abs(h.result.time - 12) < 0.1);
});

test('there are always more of everything than guards', () => {
  for (const map of Object.values(MAPS)) for (let n = 3; n <= 6; n++) {
    const h = createHeist({ map, seed: n, burglar: { id: 'b' }, guards: Array.from({ length: n }, (_, i) => ({ id: 'g' + i })) });
    assert.equal(h.fuse.length, Math.max(4, n + 1)); assert.equal(h.art.length, Math.max(6, n + 2)); assert.equal(h.exit.length, n + 1);
    for (const k of ['fuse', 'art', 'exit']) assert.equal(new Set(h.chosen[k]).size, h[k].length, 'no spot twice');
  }
});

test('the same seed gives the same heist', () => {
  const go = (seed) => { const h = createHeist({ map: MAPS.old, seed, burglar: { id: 'b' }, guards: [{ id: 'a' }, { id: 'c' }, { id: 'd' }] }); h.input('b', { x: 1, y: 0.2 }); run(h, 3); return JSON.stringify([h.chosen, h.burglar.x, h.log]); };
  assert.equal(go(5), go(5)); assert.notEqual(go(5), go(6));
});

test('the guards remember things the way a light last showed them', () => {
  const h = plain(), g = h.guards[0], s = h.fuse[0];
  finish(h, 'fuse', 0); put(h.burglar, 3, 5);
  run(h, 1);
  assert.equal(h.known.fuse[0], false, 'nobody has looked');
  face(g, s, true); g.charge = 1; run(h, 0.5);
  assert.equal(h.known.fuse[0], false, 'looking the other way');
  face(g, s); run(h, 0.3);
  assert.equal(h.known.fuse[0], true);
  assert.equal(events(h, 'found').length, 1);
  put(g, 27, 5, 0); run(h, 1);
  assert.equal(h.known.fuse[0], true, 'and it stays that way');
});

test('light: range, walls, doors, smoke, and a beam that reaches further', () => {
  const h = plain({ tools: ['taser', 'beam', 'dog'] }), [g, big] = h.guards, b = h.burglar;
  put(g, 3, 5, 0); put(b, 6, 5); run(h, 0.1); assert.ok(b.lit, 'in the cone');
  assert.deepEqual(b.litBy, ['g0']);
  put(b, 3, 8.6); run(h, 0.1); assert.ok(!b.lit, 'beside it');
  put(b, 9.4, 5); g.charge = 1; run(h, 0.1); assert.ok(!b.lit, 'too far');
  put(big, 2, 5, 0); big.charge = 1; run(h, 0.1); assert.ok(b.lit, 'but not for the big beam');
  put(big, 27, 5, 0);
  put(g, 8.5, 3, 0); put(b, 12, 3); g.charge = 1; run(h, 0.1); assert.ok(!b.lit, 'through a wall');
  put(g, 8.5, 6, 0); put(b, 12.3, 6); g.charge = 1; h.doors[0].open = 0; h.step(); assert.ok(!b.lit, 'through a closed door');
  put(b, 11, 6); g.charge = 1; run(h, 0.2); assert.ok(b.lit, 'standing in the doorway');
  const s = plain({ tools: ['taser', 'beam', 'dog'] });
  put(s.guards[0], 2, 5, 0); put(s.burglar, 5.4, 5); s.step(); assert.ok(s.burglar.lit);
  tap(s, 'b', 'tool'); run(s, 0.1); assert.ok(!s.burglar.lit, 'inside the smoke');
  s.guards[0].x = 2; s.guards[0].charge = 1; run(s, T.smoke.time); s.guards[0].charge = 1; run(s, 0.1); assert.ok(s.burglar.lit, 'the smoke clears');
});

test('glass lets light through, but not people', () => {
  const M = G.compile(MAPS.modern), pane = M.polys.find((p) => p.kind === 'glass' && p.pts.length === 4 && p.x1 - p.x0 > 4);
  const x = (pane.x0 + pane.x1) / 2, y0 = pane.y0 - 1, y1 = pane.y1 + 1;
  assert.ok(G.lights(M, { x, y: y0, dir: Math.PI / 2, half: 0.4, range: 5 }, x, y1, {}));
  let p = { x, y: y0 }; for (let i = 0; i < 60; i++) p = G.walk(M, p.x, p.y, 0, 3.4, T.dt, T.body);
  assert.ok(p.y < pane.y0);
});

test('a light fades standing still and winds up again walking', () => {
  const h = plain(), g = h.guards[0];
  put(g, 3, 5, 0); run(h, T.light.drain * 0.6); assert.ok(g.charge > 0.3 && g.charge < 0.5);
  run(h, T.light.drain * 0.5); assert.equal(g.charge, 0); assert.equal(g.range, 0);
  h.input('g0', { x: 0, y: -1 }); run(h, 0.5); h.input('g0', { x: 0, y: 1 }); run(h, 1); assert.ok(g.charge > 0.6, 'charging');
});

test('the light follows your feet, unless you hold it still', () => {
  const h = plain(), g = put(h.guards[0], 5, 5, 0);
  h.input('g0', { x: 0, y: 1, light: true }); run(h, 0.4); assert.ok(Math.abs(g.dir) < 0.01); assert.ok(g.y > 5.8);
  h.input('g0', { x: 0, y: 1 }); run(h, 0.4); assert.ok(Math.abs(g.dir - Math.PI / 2) < 0.05);
});

test('the chase boost comes from your own light only, and lasts half a second', () => {
  const h = plain(), [a, c] = h.guards, b = h.burglar;
  put(a, 2, 5, 0); put(c, 2, 3, Math.PI); put(b, 5, 5);
  const speed = (g, id) => { h.input(id, { x: 0.001, y: 0 }); h.input(id, { x: 1, y: 0, light: true }); h.step(); h.step(); h.input(id, {}); return Math.hypot(g.vx, g.vy); };
  h.step();
  assert.ok(Math.abs(speed(a, 'g0') - T.guard.speed * T.guard.boost) < 0.02);
  assert.ok(Math.abs(speed(c, 'g1') - T.guard.speed) < 0.02, 'a friend’s light doesn’t help');
  put(b, 5, 9); run(h, 0.3); assert.ok(h.t < a.boostUntil, 'held for a moment'); run(h, 0.3); assert.ok(h.t >= a.boostUntil);
});

test('a tackle: hit, miss, and nothing for just touching', () => {
  const h = plain(), g = h.guards[0], b = h.burglar;
  put(g, 4, 5, 0); put(b, 4.4, 5); run(h, 0.5); assert.equal(b.lives, 3, 'touching is nothing');
  put(b, 5.3, 5); tap(h, 'g0', 'tackle'); run(h, 0.3);
  assert.equal(b.lives, 2); assert.equal(g.stats.catches, 1); assert.equal(events(h, 'catch')[0].by, 'g0');
  assert.ok(h.t < b.safeUntil && gap(b, g) > 5, 'gone, out of a vent');
  run(h, 1); put(g, 4, 5, Math.PI); tap(h, 'g0', 'tackle'); run(h, 0.3);
  assert.equal(g.state, 'down'); const x = g.x; h.input('g0', { x: 1, y: 0 }); run(h, 0.5); assert.equal(g.x, x, 'on the floor');
  run(h, 0.8); assert.ok(g.x > x);
});

test('a tackle doesn’t go through a wall', () => {
  const h = plain(), g = put(h.guards[0], 9.6, 3, 0); put(h.burglar, 11.4, 3);
  tap(h, 'g0', 'tackle'); run(h, 0.5); assert.equal(h.burglar.lives, 3); assert.ok(g.x < 10);
});

test('after a catch: safe and faster for three seconds, out of the vent furthest from the guards', () => {
  const h = plain(), g = h.guards[0], b = h.burglar;
  put(g, 4, 5, 0); put(b, 5, 5); tap(h, 'g0', 'tackle'); run(h, 0.2);
  const M = h.M, far = (v) => Math.min(...h.guards.map((o) => G.field(M, G.cellAt(M, o.x, o.y))[v.cell]));
  const v = M.spots.vent.find((q) => gap(q, b) < 0.6); assert.ok(v, 'at a vent');
  assert.ok(M.spots.vent.every((q) => far(q) <= far(v) + 15));
  put(g, b.x - 1 > 1 ? b.x - 1 : b.x + 1, b.y, b.x - 1 > 1 ? 0 : Math.PI); g.state = 'ok';
  tap(h, 'g0', 'tackle'); run(h, 0.3); assert.equal(b.lives, 2, 'can’t be caught yet');
  put(b, 13, 4); h.input('b', { x: 1, y: 0 }); h.step(); assert.ok(Math.abs(b.vx - T.burglar.run * T.burglar.safeBoost) < 0.02);
  run(h, 3); h.input('b', {}); put(b, 13, 4); h.input('b', { x: 1, y: 0 }); h.step(); assert.ok(Math.abs(b.vx - T.burglar.run) < 0.02);
});

test('the third catch ends the round, and nothing happens afterwards', () => {
  const h = plain(), b = h.burglar;
  for (let i = 0; i < 3; i++) { b.safeUntil = 0; const g = put(h.guards[0], 4, 5, 0); g.state = 'ok'; put(b, 5, 5); tap(h, 'g0', 'tackle'); run(h, 0.3); }
  assert.equal(h.result.reason, 'caught'); assert.equal(h.result.points, 0); assert.equal(h.result.lives, 0);
  const n = h.log.length, t = h.t; h.step(); assert.equal(h.t, t); assert.equal(h.log.length, n);
});

test('sneaking is silent, running isn’t', () => {
  const h = plain();
  h.input('b', { x: 0.5, y: 0 }); run(h, 1); assert.equal(events(h, 'noise').length, 0);
  h.input('b', { x: 1, y: 0 }); run(h, 1); assert.ok(events(h, 'noise').length >= 2);
});

test('the sack: from behind only, a friend frees them, and then they’re safe for a while', () => {
  const h = plain(), [g, friend] = h.guards, b = h.burglar;
  put(g, 5, 5, 0); put(b, 5.8, 5); h.step(); assert.equal(h.sackable(), null, 'not from the front');
  put(b, 4.2, 5); h.step(); assert.equal(h.sackable(), g);
  tap(h, 'b', 'sack'); assert.equal(g.state, 'sacked'); assert.ok(events(h, 'noise').some((e) => e.big), 'loud');
  run(h, 0.1); assert.equal(g.range, 0, 'light out');
  put(b, 3, 9); put(friend, g.x + 0.6, g.y, 0); run(h, 0.2); assert.equal(g.state, 'ok'); assert.equal(friend.stats.freed, 1);
  put(friend, 27, 8, 0); b.sackReady = 0;
  const behind = () => { put(g, 5, 5, 0); put(b, 4.2, 5); };
  behind(); h.step(); assert.equal(h.sackable(), null, 'immune');
  run(h, T.sack.immune); behind(); h.step(); assert.equal(h.sackable(), g);
  tap(h, 'b', 'sack'); put(b, 3, 9); run(h, 1); put(friend, 4, 3, 0); put(b, 3.2, 3); h.step(); assert.equal(h.sackable(), null, 'a sack takes 15 seconds to fold');
  put(friend, 27, 8, 0); run(h, T.sack.time); assert.equal(g.state, 'ok', 'gets it off alone in the end');
});

test('the taser: hits at range, or whoever is in the way, then recharges', () => {
  const h = plain({ tools: ['taser', 'beam', 'dog'] }), [g, pal] = h.guards, b = h.burglar;
  put(g, 3, 5, 0); put(b, 6.5, 5); put(pal, 4.8, 5.1, Math.PI);
  tap(h, 'g0', 'tool'); assert.equal(pal.state, 'zapped'); assert.equal(b.lives, 3); assert.equal(g.stats.friendly, 1);
  run(h, 1); assert.equal(pal.range, 0); run(h, T.taser.stun); assert.equal(pal.state, 'ok');
  put(pal, 27, 8, 0); put(g, 3, 5, 0); put(b, 6.5, 5);
  tap(h, 'g0', 'tool'); assert.equal(b.lives, 3, 'not charged yet');
  g.ready = 0; tap(h, 'g0', 'tool'); assert.equal(b.lives, 2);
  b.safeUntil = 0; g.ready = 0; put(g, 3, 5, 0); put(b, 8, 5); tap(h, 'g0', 'tool'); assert.equal(b.lives, 2, 'five tiles is too far');
});

test('the taser: a shut door stops it', () => {
  const h = plain({ tools: ['taser', 'beam', 'dog'] }); put(h.guards[0], 9, 6, 0); put(h.burglar, 12, 6); run(h, 0.6); put(h.guards[0], 9, 6, 0);
  tap(h, 'g0', 'tool'); assert.equal(h.burglar.lives, 3);
});

test('keys: one locked door at most, nobody gets through, and the burglar can pick it noisily', () => {
  const h = plain({ tools: ['keys', 'keys', 'dog'] }), [g, two] = h.guards, b = h.burglar;
  put(g, 9, 6, 0); tap(h, 'g0', 'tool'); assert.deepEqual(h.lockedDoors(), [0]);
  h.input('g0', { x: 1, y: 0 }); run(h, 1); assert.ok(g.x < 10.4, 'not even the one with the keys'); h.input('g0', {});
  put(two, 20, 6, 0); tap(h, 'g1', 'tool'); assert.deepEqual(h.lockedDoors(), [1], 'the other one opens');
  put(g, 3, 9, 0); tap(h, 'g0', 'tool'); assert.deepEqual(h.lockedDoors(), [1], 'on cooldown');
  put(two, 27, 9, 0); put(b, 20.6, 6); assert.equal(h.jobNear()?.kind, 'lock');
  const n = events(h, 'noise').length; h.input('b', { job: true }); run(h, T.hold.lock + 0.1); h.input('b', {});
  assert.deepEqual(h.lockedDoors(), []); assert.ok(events(h, 'noise').length > n + 3);
  two.ready = 0; put(two, 20, 6, 0); tap(h, 'g1', 'tool'); run(h, T.keys.time + 0.1); assert.deepEqual(h.lockedDoors(), [], 'it wears off');
});

test('the sensor beeps for the burglar only, and comes back in your pocket', () => {
  const h = plain({ tools: ['sensor', 'beam', 'dog'] }), [g, pal] = h.guards, b = h.burglar;
  put(g, 5, 5, 0); put(b, 13, 3); tap(h, 'g0', 'tool'); assert.equal(h.sensors.length, 1);
  put(pal, 5.5, 5, 0); run(h, 1); assert.equal(events(h, 'beep').length, 0);
  put(b, 6, 5.5); run(h, 0.2); assert.equal(events(h, 'beep').length, 1);
  put(b, 13, 3); put(g, 5, 5, 0); tap(h, 'g0', 'tool'); assert.equal(h.sensors.length, 0); assert.ok(g.hasSensor);
});

test('the dog pulls the way a fresh trail goes, and forgets old ones', () => {
  const h = plain({ tools: ['dog', 'beam', 'taser'] }), g = h.guards[0], b = put(h.burglar, 2, 4);
  h.input('b', { x: 0.5, y: 0 }); run(h, 3); h.input('b', {});
  put(g, 4, 4.4, 0); g.dog.x = 4; g.dog.y = 4.2; run(h, 0.2);
  assert.ok(g.dog.pull !== null && Math.abs(g.dog.pull) < 0.4);
  put(b, 13, 3); run(h, T.dog.memory + 1); assert.equal(g.dog.pull, null);
});

test('decoys make footsteps with nobody in them', () => {
  const h = plain({ tool: 'decoy' });
  tap(h, 'b', 'tool', { x: 0.3, y: 0 }); h.input('b', {}); const x = h.burglar.x; run(h, 1.2);
  const n = events(h, 'noise'); assert.ok(n.length >= 2); assert.ok(n.at(-1).x > n[0].x + 1); assert.ok(h.burglar.x - x < 0.3);
  for (let i = 0; i < 6; i++) tap(h, 'b', 'tool'); assert.equal(h.burglar.uses, 0);
});

test('posing as a statue: seen as one, no boost, no heartbeat, and stepping down', () => {
  const h = plain({ tool: 'statue' }), g = h.guards[0], b = h.burglar, p = h.plinths[1];
  put(b, p.x - 0.9, p.y); assert.equal(h.plinthNear(), 1); tap(h, 'b', 'tool'); assert.equal(b.pose, 1);
  run(h, 0.3); assert.equal(h.known.plinths[1], 'empty', 'in the dark it still looks empty');
  put(g, p.x, p.y - 2, Math.PI / 2); g.charge = 1; run(h, 0.3);
  assert.equal(h.known.plinths[1], 'statue'); assert.ok(!b.lit && !g.heart && h.t >= g.boostUntil);
  g.charge = 1; h.input('b', { x: -1, y: 0 }); run(h, 0.1); assert.equal(b.pose, -1); assert.ok(gap(b, p) > 0.6);
});

test('tackling a statue: a real one topples, a posing burglar is caught', () => {
  const h = plain({ tool: 'statue' }), g = h.guards[0], b = h.burglar, real = h.plinths[0], p = h.plinths[1];
  put(g, real.x, real.y - 1.6, Math.PI / 2); tap(h, 'g0', 'tackle'); run(h, 0.4);
  assert.ok(real.broken); assert.equal(g.state, 'shame'); assert.equal(g.stats.statues, 1); assert.equal(events(h, 'topple').length, 1);
  run(h, 2);
  put(b, p.x - 0.9, p.y); tap(h, 'b', 'tool'); assert.equal(b.pose, 1);
  put(g, p.x, p.y - 1.6, Math.PI / 2); tap(h, 'g0', 'tackle'); run(h, 0.4);
  assert.equal(b.lives, 2); assert.equal(b.pose, -1);
});

test('nonsense on the stick does no harm', () => {
  const h = plain(), b = h.burglar;
  for (const bad of [null, 7, 'x', [], { x: NaN, y: Infinity }, { x: '9', y: {} }, { x: 1e9, y: -1e9, tackle: 'yes', job: 1 }]) { h.input('b', bad); h.input('g0', bad); h.input('nobody', bad); }
  const x = b.x, y = b.y; h.step(); assert.ok(Math.hypot(b.x - x, b.y - y) <= T.burglar.run * T.dt + 1e-9, 'never faster than running');
  assert.equal(b.input.job, false);
});

test('every guard tool can be carried by a late choice', () => {
  const h = plain({ tools: [null, null, null], tool: null });
  for (const x of GUARD_TOOLS) { h.equip('g0', x); assert.equal(h.guards[0].tool, x); }
  h.equip('g0', 'dog'); assert.ok(h.guards[0].dog); h.equip('b', 'decoy'); assert.equal(h.burglar.uses, 3);
});
