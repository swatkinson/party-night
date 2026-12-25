// The fight: physics, gadgets, arenas and rules, with no server.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createSim, C } = require('../public/sim/sim.js');
const { GADGETS, ROLES, deal } = require('../public/sim/gadgets.js');
const LEVELS = require('../public/sim/levels.js');
const P = require('../public/sim/pieces.js');

function seeded(n) { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
// Two bunnies standing still on the bookshelf's middle book, past the countdown
function duel(gadget, options = {}) {
  const sim = createSim({ level: 'bookshelf', rng: seeded(7), gadgets: gadget ? [gadget] : [], fighters: [{ id: 'a', look: 0 }, { id: 'b', look: 1 }], ...options });
  run(sim, C.READY + 0.05);
  const [a, b] = sim.players;
  Object.assign(a, { x: 700, y: 530, vx: 0, vy: 0 }); Object.assign(b, { x: 860, y: 530, vx: 0, vy: 0 });
  run(sim, 0.3);
  return { sim, a, b };
}
const piece = (kind, x, y, rot = 0, by = 'a') => ({ id: x * 100 + y, kind, x, y, rot, by });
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
  const sim = createSim({ level: 'laundry', fighters: [{ id: 'a' }, { id: 'b' }] });
  assert.equal(sim.ko(sim.players[0], 'b', 'popped'), false);
  const x = sim.players[0].x;
  sim.input('a', { x: 1 }); run(sim, 1);
  assert.equal(sim.players[0].x, x);
});

test('dust-up: scissors knock out, cut placed planks in two, and bounce off the base level', () => {
  const { sim, a, b } = duel('scissors');
  fire(sim); run(sim, 0.5);
  assert.ok(b.out); assert.deepEqual(sim.credit.kos, { a: 1 });
  const cut = (pieces) => {
    const d = duel('scissors', { pieces }), before = d.sim.plats.length;
    d.b.x = 200; d.b.y = 360;
    if (pieces) { d.a.x = 760; d.a.y = 210; run(d.sim, 0.3); }
    fire(d.sim, 'a', { x: 0.1, y: 1 }); run(d.sim, 0.2);
    return d.sim.plats.length - before;
  };
  assert.equal(cut([piece('plank', 8, 3)]), 1);
  assert.equal(cut(), 0);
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
  assert.ok(a.out); assert.deepEqual(sim.credit.kos, {});
  b.marble = 1;
  sim.blast(b.x, b.y, 80, { owner: 'a', how: 'popped' });
  assert.ok(!b.out);
});

test('dust-up: blasts wear placed pieces down until they crumble, but never the base level', () => {
  const { sim } = duel(null, { pieces: [piece('plank', 8, 3)] });
  const [book, , , plank] = sim.plats;
  const x = book.x;
  for (let i = 0; i < 12; i++) { sim.blast(plank.x, plank.y - 20, 80, { how: 'popped' }); sim.blast(book.x, book.y - 30, 80, { how: 'popped' }); }
  run(sim, 0.3);
  assert.ok(!sim.plats.includes(plank));
  assert.ok(sim.plats.includes(book) && book.x === x);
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
  assert.ok(cd > 2);
  fire(sim);
  assert.ok(a.cd[0] < cd);
});

test('dust-up: the vacuum climbs, so every round ends', () => {
  const { sim } = duel();
  run(sim, 200, () => sim.result);
  assert.ok(sim.result);
  assert.ok(sim.clock > C.VACUUM_AT && sim.clock < 110);
});

test('dust-up: everyone is dealt one gadget of each role, not the same as last round', () => {
  let last = [];
  for (let i = 0; i < 40; i++) {
    const next = deal(last);
    assert.deepEqual(next.map((id) => GADGETS[id].role), ROLES);
    assert.ok(!next.some((id) => last.includes(id)));
    last = next;
  }
});

test('dust-up: every gadget has its card and picture, and works in a fight', () => {
  const sprites = fs.readFileSync(path.join(__dirname, '../public/sprites.js'), 'utf8');
  for (const [id, g] of Object.entries(GADGETS)) {
    assert.ok(g.name && ROLES.includes(g.role) && g.cd > 0 && g.bot > 0, id);
    assert.ok(g.blurb.length <= 60, `${id}: blurb is too long for its card`);
    assert.match(sprites, new RegExp(`\\n    ${id}: '`), `${id} needs a picture in sprites.js`);
    const { sim, a } = duel(id);
    fire(sim);
    assert.ok(a.cd[0] > 0, `${id} did nothing`);
    run(sim, 3);
    for (const p of sim.players) assert.ok(Number.isFinite(p.x + p.y), id);
  }
});

// ---------- pieces ----------
test('dust-up: traps knock out, credit their builder, and stay harmless at first', () => {
  const { sim, a, b } = duel(null, { pieces: [piece('mousetrap', 9, 6)] });
  Object.assign(b, { x: 760, y: 500 });
  run(sim, C.TRAPS_AT - sim.clock - 0.1);
  assert.ok(!b.out);
  a.x = 560;
  run(sim, 0.6);
  assert.ok(b.out);
  assert.deepEqual(sim.credit, { kos: {}, traps: { a: 1 } });
});

test('dust-up: your own trap gets you nothing but shame', () => {
  const { sim, a } = duel(null, { pieces: [piece('mousetrap', 9, 6)] });
  Object.assign(a, { x: 760, y: 500 }); sim.players[1].x = 1000;
  run(sim, 2.5, () => sim.result);
  assert.deepEqual(sim.result.selfTrapped, ['a']);
  assert.deepEqual(sim.result.traps, {});
});

test('dust-up: the turret fires, the fan blows, the tray glides, and all of them turn', () => {
  const t = duel(null, { pieces: [piece('turret', 4, 6, 1)] });
  Object.assign(t.a, { x: 1000 }); Object.assign(t.b, { x: 620, y: 530 });
  run(t.sim, 3, () => t.b.out);
  assert.ok(t.b.out); assert.deepEqual(t.sim.credit.traps, { a: 1 });
  const f = duel(null, { pieces: [piece('fan', 9, 6)] });
  Object.assign(f.a, { x: 500 }); Object.assign(f.b, { x: 760, y: 440 });
  run(f.sim, 0.4);
  assert.ok(f.b.y < 440, 'the fan holds a bunny up');
  const y = duel(null, { pieces: [piece('tray', 9, 1, 1)] });
  const tray = y.sim.plats.find((p) => p.piece === 'tray'), from = tray.y;
  run(y.sim, 1.6);
  assert.ok(tray.y > from + 60 && Math.abs(tray.vx) < 1);
});

test('dust-up: a fall soon after a shove counts for whoever shoved', () => {
  const { sim, b } = duel();
  sim.push(b, 0, -10, 'a');
  Object.assign(b, { x: 440, y: 800 });
  run(sim, 1, () => b.out);
  assert.deepEqual(sim.credit.kos, { a: 1 });
});

test('dust-up: Extra Fluff takes the first hit, never a fall', () => {
  const { sim, a, b } = duel(null, { fluff: true });
  sim.ko(b, 'a', 'popped');
  assert.ok(!b.out && !b.fluff);
  run(sim, 1);
  sim.ko(b, 'a', 'popped');
  assert.ok(b.out);
  const d = duel(null, { fluff: true });
  Object.assign(d.a, { x: 440, y: 800 }); run(d.sim, 1);
  assert.ok(d.a.out && a);
});

test('dust-up: pieces fit the grid, and stay off platforms, each other and the starting spots', () => {
  const at = (kind, x, y, rot = 0) => ({ kind, x, y, rot }), no = (p, placed = []) => P.blocked('bookshelf', placed, p);
  assert.equal(no(at('plank', 8, 3)), null);
  assert.match(no(at('plank', 18, 2)), /off the stage/);
  assert.match(no(at('plank', 0, 8, 1)), /off the stage/);
  assert.match(no(at('fan', 7, 7)), /already/);
  assert.match(no(at('fan', 9, 3), [at('plank', 8, 3)]), /already/);
  assert.match(no(at('fan', 8, 6)), /start/);
  for (const bad of [at('piano', 1, 1), at('plank', 1.5, 1), at('plank', 1, 1, 2), at('fan', '1', 1), at('plank', NaN, 1)]) assert.ok(no(bad));
  assert.equal(no(at('gulp', 6, 6)), null, 'nozzles go anywhere');
  const placed = [at('plank', 8, 3), at('fan', 8, 4), at('fan', 12, 4)];
  assert.deepEqual(P.swallowed(placed, at('crumb', 10, 3)), [placed[0]], 'any touch takes the whole piece');
  assert.equal(P.swallowed(placed, at('hose', 8, 3)).length, 2);
  assert.equal(P.swallowed(placed, at('gulp', 10, 3)).length, 2);
  const n = P.nearest('bookshelf', [], at('plank', 7, 7));
  assert.equal(P.blocked('bookshelf', [], n), null);
});

test('dust-up: the pile has more nozzles the fuller the level is', () => {
  const share = (n) => { let c = 0; for (let i = 0; i < 300; i++) c += P.pile(n, 6).filter((k) => P.NOZZLES[k]).length; return c / 1800; };
  assert.equal(share(7), 0);
  assert.ok(share(8) > 0 && share(8) < share(16) && share(16) < share(26) && share(26) < 1);
  assert.equal(share(P.FULL), 1);
});

test('dust-up: every level seats eight bunnies, and bots finish on it however full it gets', () => {
  for (const [level, L] of Object.entries(LEVELS)) {
    assert.equal(new Set(L.spawns.map(String)).size, 8, level);
    const eight = createSim({ level, rng: seeded(3), fighters: Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i })) });
    run(eight, C.READY + 0.7);
    assert.equal(eight.players.filter((p) => !p.out && p.ground).length, 8, level);
    const rng = seeded(5), pieces = [];
    for (let round = 0; round < 24; round++) {
      for (let k = 0; k < 2; k++) {
        const kinds = Object.keys(P.PIECES), kind = kinds[pieces.length % kinds.length];
        const spot = P.nearest(level, pieces, { kind, x: Math.floor(rng() * 20), y: Math.floor(rng() * 10), rot: Math.floor(rng() * P.ALL[kind].turns) });
        if (spot) pieces.push({ ...spot, id: pieces.length + 1, by: 'p' + (pieces.length % 6) });
      }
      const sim = createSim({ level, pieces, rng, gadgets: deal([], rng), fluff: round % 3 === 0, fighters: Array.from({ length: 6 }, (_, i) => ({ id: 'p' + i, bot: true })) });
      run(sim, 200, () => { for (const p of sim.players) assert.ok(p.out || p.y > -900, `${level}: flew to ${p.y}`); return sim.result; });
      assert.ok(sim.result, `${level} with ${pieces.length} pieces never ended`);
    }
  }
});

test('dust-up: a blasted platform never flings a bunny into orbit', () => {
  const { sim, a, b } = duel(null, { pieces: [piece('plank', 8, 3)] });
  const plank = sim.plats.find((p) => p.piece);
  Object.assign(a, { x: plank.x, y: plank.y - 45, marble: 9 }); b.marble = 9; plank.hp = 99;
  for (let i = 0; i < 4; i++) sim.blast(plank.x, plank.y + 40, 120, { how: 'popped' });
  let top = 0, fastest = 0;
  run(sim, 1.5, () => { top = Math.min(top, a.y); fastest = Math.max(fastest, Math.hypot(plank.vx, plank.vy)); return false; });
  assert.ok(top > -500 && fastest <= 901, `${top}, ${fastest}`);
});
