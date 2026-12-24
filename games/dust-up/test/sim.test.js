// The fight: physics, gadgets, arenas and rules, with no server.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createSim, C } = require('../public/sim/sim.js');
const GADGETS = require('../public/sim/gadgets.js');
const { ARENAS, RULES } = require('../public/sim/arenas.js');

function seeded(n) { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
// Two bunnies standing still on the bookshelf's middle book, past the countdown
function duel(gadget, level = 1, options = {}) {
  const sim = createSim({ arena: 'bookshelf', rng: seeded(7), fighters: [{ id: 'a', look: 0, gadgets: gadget ? [{ id: gadget, level }] : [] }, { id: 'b', look: 1, gadgets: [] }], ...options });
  run(sim, C.READY + 0.05);
  const [a, b] = sim.players;
  Object.assign(a, { x: 700, y: 590, vx: 0, vy: 0 }); Object.assign(b, { x: 860, y: 590, vx: 0, vy: 0 });
  run(sim, 0.3);
  return { sim, a, b };
}
function run(sim, seconds, until) { for (let t = 0; t < seconds && !until?.(); t += 1 / 60) sim.step(1 / 60); }
const fire = (sim, id = 'a', input = { x: 0.3 }) => { sim.input(id, { ...input, g: [true] }); run(sim, 1 / 30); sim.input(id, {}); };

test('dust-up: bunnies stand, run, jump twice at most, and fall to the vacuum', () => {
  const { sim, a, b } = duel();
  assert.ok(a.ground && b.ground);
  const y = a.y;
  sim.input('a', { jump: true }); run(sim, 0.2); sim.input('a', {}); run(sim, 0.05);
  assert.ok(a.y < y - 50);
  sim.input('a', { jump: true }); run(sim, 0.05); sim.input('a', {}); run(sim, 0.05);
  assert.equal(a.jumps, 0);
  const v = a.vy;
  sim.input('a', { jump: true }); run(sim, 0.05);
  assert.ok(a.vy > v, 'a third jump does nothing');
  Object.assign(b, { x: 40, y: 700, vx: 0 });
  run(sim, 4);
  assert.equal(sim.result.winner, 'a');
  assert.deepEqual(sim.result.order, ['b']);
});

test('dust-up: nobody can be knocked out or move during the countdown', () => {
  const sim = createSim({ arena: 'couch', fighters: [{ id: 'a' }, { id: 'b' }] });
  assert.equal(sim.ko(sim.players[0], 'b', 'popped'), false);
  const x = sim.players[0].x;
  sim.input('a', { x: 1 }); run(sim, 1);
  assert.equal(sim.players[0].x, x);
});

test('dust-up: scissors knock out, and cut a platform in two', () => {
  const { sim, a, b } = duel('scissors');
  fire(sim); run(sim, 0.5);
  assert.ok(b.out); assert.equal(a.kos, 1);
  const two = duel('scissors');
  const plats = two.sim.plats.length;
  two.b.x = 400; two.b.y = 470;
  fire(two.sim, 'a', { x: 0.1, y: 1 }); run(two.sim, 0.4);
  assert.equal(two.sim.plats.length, plats + 1);
  assert.ok(two.sim.plats.every((p) => p.w >= 40));
});

test('dust-up: the umbrella blocks a hit and sends the shot back', () => {
  const { sim, a, b } = duel('scissors');
  b.shield = 1;
  fire(sim); run(sim, 0.6);
  assert.ok(!b.out);
  assert.ok(a.out);
});

test('dust-up: popcorn hurts everyone, its owner too; a marble shrugs it off', () => {
  const { sim, a, b } = duel();
  sim.blast(a.x, a.y, 80, { owner: 'a', how: 'popped' });
  assert.ok(a.out); assert.equal(a.kos, 0);
  b.marble = 1;
  sim.blast(b.x, b.y, 80, { owner: 'a', how: 'popped' });
  assert.ok(!b.out);
});

test('dust-up: blasts wear platforms down until they crumble', () => {
  const { sim } = duel();
  const pl = sim.plats[3];
  for (let i = 0; i < 12; i++) sim.blast(pl.x, pl.y - 20, 80, { how: 'popped' });
  assert.ok(!sim.plats.includes(pl));
});

test('dust-up: the band pulls a bunny over, the sock moves you, the bubble traps', () => {
  let d = duel('band');
  const gap = d.b.x - d.a.x;
  fire(d.sim); run(d.sim, 0.25);
  assert.ok(d.b.x - d.a.x < gap - 30);
  d = duel('sock');
  const x = d.a.x;
  fire(d.sim, 'a', { x: -0.7, y: -0.7 }); run(d.sim, 1.3);
  assert.ok(Math.abs(d.a.x - x) > 100);
  d = duel('bubble');
  fire(d.sim); run(d.sim, 0.6, () => d.b.trap > 0);
  assert.ok(d.b.trap > 0);
});

test('dust-up: gadgets have to recharge', () => {
  const { sim, a } = duel('umbrella');
  fire(sim);
  const cd = a.cd[0];
  assert.ok(cd > 3);
  fire(sim);
  assert.ok(a.cd[0] < cd);
});

test('dust-up: the vacuum climbs, so every round ends', () => {
  const { sim } = duel();
  run(sim, 200, () => sim.result);
  assert.ok(sim.result);
  assert.ok(sim.clock > C.VACUUM_AT && sim.clock < 110);
});

test('dust-up: every gadget has its card, picture and levels, and works in a fight', () => {
  const sprites = fs.readFileSync(path.join(__dirname, '../public/sprites.js'), 'utf8');
  for (const [id, g] of Object.entries(GADGETS)) {
    assert.ok(g.name && g.up && g.cd > 0 && g.bot > 0, id);
    assert.ok(g.blurb.length <= 60, `${id}: blurb is too long for its card`);
    assert.match(sprites, new RegExp(`\\n    ${id}: '`), `${id} needs a picture in sprites.js`);
    for (const level of [1, 2, 3]) {
      const { sim, a } = duel(id, level);
      fire(sim);
      assert.ok(a.cd[0] > 0, `${id} did nothing`);
      run(sim, 3);
      for (const p of sim.players) assert.ok(Number.isFinite(p.x + p.y), id);
    }
  }
});

test('dust-up: every arena seats eight bunnies on something, and bots finish under every rule', () => {
  const ids = Object.keys(GADGETS);
  for (const arena of Object.keys(ARENAS)) {
    const eight = createSim({ arena, rng: seeded(3), fighters: Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i })) });
    run(eight, C.READY + 0.7);
    assert.equal(eight.players.filter((p) => !p.out && p.ground).length, 8, arena);
    Object.keys(RULES).forEach((rule, r) => {
      const sim = createSim({ arena, rule, rng: seeded(11 + r), fighters: Array.from({ length: 4 }, (_, i) => ({ id: 'p' + i, bot: true, gadgets: [0, 1, 2].map((k) => ({ id: ids[(r * 5 + i * 3 + k) % ids.length], level: 1 + (k % 3) })) })) });
      run(sim, 200, () => sim.result);
      assert.ok(sim.result, `${arena} with ${rule} never ended`);
    });
  }
});

test('dust-up: a knocked platform moves smoothly and never launches a bunny into orbit', () => {
  for (const rule of ['none', 'wobble']) {
    const { sim, a, b } = duel(null, 1, { rule });
    b.marble = a.marble = 9;
    for (let i = 0; i < 4; i++) sim.blast(a.x, 700, 120, { how: 'popped' });
    let top = 0, fastest = 0;
    run(sim, 1.5, () => { top = Math.min(top, a.y, b.y); fastest = Math.max(fastest, ...sim.plats.map((p) => Math.hypot(p.vx, p.vy))); return false; });
    assert.ok(top > -500, `${rule}: flew to ${top}`);
    assert.ok(fastest <= 901, `${rule}: a platform moved at ${fastest}`);
  }
});

test('dust-up: bot matches stay near the stage', () => {
  const ids = Object.keys(GADGETS);
  for (let i = 0; i < 60; i++) {
    const sim = createSim({ arena: Object.keys(ARENAS)[i % 8], rule: i % 2 ? 'wobble' : 'none', rng: seeded(100 + i), fighters: Array.from({ length: 6 }, (_, k) => ({ id: 'p' + k, bot: true, gadgets: [0, 1, 2].map((j) => ({ id: ids[(i + k * 3 + j) % ids.length], level: 3 })) })) });
    run(sim, 200, () => { for (const p of sim.players) assert.ok(p.out || p.y > -900, `match ${i}: ${p.y}`); return sim.result; });
  }
});
