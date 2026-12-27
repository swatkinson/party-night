// The rule the whole game stands on: what the guards can't see, the TV and their phones are never sent.
const test = require('node:test');
const assert = require('node:assert');
const views = require('../sim/views.js');
const { createHeist, random, GUARD_TOOLS, BURGLAR_TOOLS } = require('../sim/heist.js');
const { driver } = require('../sim/bots.js');
const { plain, put, run, tap, finish, T } = require('./lib.js');
const MAPS = require('../public/shared/maps.js');

const seen = (h) => JSON.stringify([views.tv(h), views.board(h), h.guards.map((g) => views.guard(h, g.id)), h.log]);

// The strongest way to ask: play the same heist twice, differing only in what the burglar does unseen.
// Everything the guards get must be the same, to the last character.
function twins(tool, secret, more = {}) {
  const make = () => { const h = plain({ tool, tools: ['beam', 'taser', 'keys'], ...more }); put(h.burglar, 3, 4.5); return h; };
  const a = make(), b = make();
  secret(a);
  while (a.t - b.t > T.dt / 2) b.step(); // the same time has passed
  return [a, b];
}
const same = ([a, b], why) => {
  for (let i = 0; i < 60; i++) { assert.equal(a.burglar.lit, false); assert.equal(seen(a), seen(b), why); a.step(); b.step(); }
};

test('unlit, the TV can’t tell where the burglar is', () => {
  same(twins('smoke', (h) => { h.input('b', { x: 0.5, y: 0.3 }); run(h, 2); }), 'sneaking about');
  same(twins('smoke', (h) => { put(h.burglar, 9, 6); h.input('b', { x: 0.5, y: 0 }); run(h, 1.2); }), 'opening a door in the dark');
});

test('a job’s progress and end don’t show', () => {
  same(twins('smoke', (h) => { const s = h.fuse[0]; put(h.burglar, s.x, s.y); h.input('b', { job: true }); run(h, 2); }), 'half done');
  same(twins('smoke', (h) => finish(h, 'fuse', 0)), 'a fuse box cut');
  same(twins('smoke', (h) => { finish(h, 'fuse', 0); finish(h, 'fuse', 1); finish(h, 'art', 0); }), 'a painting gone');
});

test('posing, smoke and which tool it is don’t show in the dark', () => {
  same(twins('statue', (h) => { const p = h.plinths[1]; put(h.burglar, p.x - 0.9, p.y); tap(h, 'b', 'tool'); assert.equal(h.burglar.pose, 1); run(h, 6); }), 'on a plinth, wobbles and all');
  same(twins('smoke', (h) => tap(h, 'b', 'tool')), 'a smoke bomb nobody has seen');
  const [a, b] = ['decoy', 'statue'].map((tool) => plain({ tool, tools: ['beam', 'taser', 'keys'] })); same([a, b], 'the tool');
});

test('after a catch, nothing says which vent', () => {
  const h = plain({ tools: ['beam', 'taser', 'keys'] }), g = put(h.guards[0], 4, 5, 0), b = put(h.burglar, 5, 5);
  tap(h, 'g0', 'tackle'); run(h, 0.3);
  assert.equal(b.lives, 2);
  const text = JSON.stringify([views.tv(h), h.log.filter((e) => e.type !== 'catch')]);
  assert.ok(!/vent/.test(text)); assert.equal(views.tv(h).burglar, null);
  const last = h.log.at(-1); assert.ok(h.log.filter((e) => 'x' in e).every((e) => Math.hypot(e.x - b.x, e.y - b.y) > 3), JSON.stringify(last));
  assert.ok(h.whispers.some((e) => e.type === 'vent')); assert.ok(g);
});

test('lit on a plinth, they’re one more statue: the same as a real one but for a wobble', () => {
  const h = plain({ tool: 'statue', tools: ['beam', 'taser', 'keys'] }), p = h.plinths[1];
  put(h.burglar, p.x - 0.9, p.y); tap(h, 'b', 'tool');
  put(h.guards[0], p.x, p.y - 2, Math.PI / 2); h.guards[0].charge = 1; run(h, 0.3);
  const v = views.tv(h);
  assert.equal(v.burglar, null); assert.deepEqual(v.known.plinths, ['statue', 'statue', 'empty', 'statue']);
  assert.ok(v.guards.every((g) => !g.heart && !g.boost));
});

const TV_KEYS = ['t', 'alarm', 'lives', 'guards', 'burglar', 'known', 'open', 'smokes', 'sensors'].sort();
const PUBLIC = new Set(['noise', 'spotted', 'found', 'plinth', 'wobble', 'catch', 'unmask', 'tackle', 'miss', 'zap', 'sack', 'free', 'topple', 'sensor', 'pickup', 'beep', 'lock', 'unlocked', 'smoke', 'alarm', 'end']);
test('whole heists between bots, checked at every step', () => {
  let n = 0;
  for (const map of Object.values(MAPS)) for (const tool of BURGLAR_TOOLS) for (const guards of [3, 5]) {
    const seed = ++n, rnd = random(seed), h = createHeist({ map, seed, burglar: { id: 'b', tool }, guards: GUARD_TOOLS.slice(0, guards).map((x, i) => ({ id: 'g' + i, tool: x })) });
    const drive = driver(h, { board: views.board(h), skill: 'normal', rnd });
    let before = null, at = 0;
    while (!h.result && h.t < 90) {
      h.step(); drive();
      const v = views.tv(h), b = h.burglar;
      assert.deepEqual(Object.keys(v).sort(), TV_KEYS);
      assert.equal(!!v.burglar, b.lit && b.pose < 0, 'on the TV exactly while lit');
      // Anything the TV learns about a job or a plinth is true and has a light on it at that moment
      if (before) for (const kind of ['fuse', 'art']) v.known[kind].forEach((k, i) => {
        if (k === before[kind][i]) return;
        const s = h[kind][i]; assert.equal(k, s.done);
        assert.ok(h.guards.some((g) => g.range > 0 && Math.hypot(g.x - s.x, g.y - s.y) < g.range + 1.2), 'somebody was looking');
      });
      before = v.known;
      for (; at < h.log.length; at++) {
        const e = h.log[at]; assert.ok(PUBLIC.has(e.type), e.type);
        if (e.type === 'noise') assert.ok(!('real' in e) && !('fake' in e) && !('by' in e), 'a decoy sounds like anyone');
      }
    }
  }
});
