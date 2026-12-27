// The bots, the ranking and the prizes.
const test = require('node:test');
const assert = require('node:assert');
const { play } = require('../design/simulate.js');
const { guardBots, burglarBot, guardTool, burglarTool } = require('../sim/bots.js');
const { random, GUARD_TOOLS, BURGLAR_TOOLS } = require('../sim/heist.js');
const { rank, awards, blank } = require('../sim/awards.js');
const views = require('../sim/views.js');
const { plain, run } = require('./lib.js');

test('bots finish heists on every map, with every tool, some each way', () => {
  const ends = [];
  let seed = 100;
  for (const map of ['old', 'modern']) for (const tool of BURGLAR_TOOLS) for (const guards of [3, 5]) { const r = play({ map, guards, tool, skill: 'normal', seed: seed++ }); assert.ok(r.time <= 240.1); ends.push(r); }
  assert.ok(ends.some((r) => r.escaped) && ends.some((r) => !r.escaped));
  assert.ok(ends.reduce((n, r) => n + r.fuses + r.art, 0) > ends.length, 'they get things done');
});

test('Mean bots catch more than Easy ones', () => {
  const lost = (skill) => { let n = 0; for (let seed = 1; seed <= 8; seed++) n += 3 - play({ map: seed % 2 ? 'old' : 'modern', guards: 3, skill, seed }).lives; return n; };
  assert.ok(lost('mean') > lost('easy'));
});

test('bots only read the view they’re given', () => {
  const h = plain(), board = views.board(h), deep = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && deep(v)); return Object.freeze(o); };
  const team = guardBots({ M: h.M, board, skill: 'normal', rnd: random(1) }), thief = burglarBot({ M: h.M, board, skill: 'normal', rnd: random(2) });
  run(h, 1);
  const out = team.think(deep(views.tv(h)), [], h.guards.map((g) => g.id));
  assert.equal(Object.keys(out).length, 3);
  const i = thief.think(deep(views.burglar(h))); assert.ok(Number.isFinite(i.x) && Number.isFinite(i.y));
});

test('bots don’t take a tool somebody has, until they’re all gone', () => {
  const rnd = random(3), taken = [];
  for (let i = 0; i < 5; i++) taken.push(guardTool(taken, rnd));
  assert.deepEqual([...taken].sort(), [...GUARD_TOOLS].sort()); assert.ok(GUARD_TOOLS.includes(guardTool(taken, rnd))); assert.ok(BURGLAR_TOOLS.includes(burglarTool(rnd)));
});

test('the ranking: points, then catches, then the faster heist', () => {
  const rows = [{ id: 'a', points: 5, catches: 1, time: 50 }, { id: 'b', points: 5, catches: 2, time: 90 }, { id: 'c', points: 8, catches: 0, time: 200 }, { id: 'd', points: 5, catches: 1, time: 40 }];
  assert.deepEqual(rank(rows).map((r) => r.id), ['c', 'b', 'd', 'a']);
});

test('prizes: one each, to whoever earned it', () => {
  const p = (id, more) => ({ id, name: id, totals: { ...blank(), ...more } });
  const got = awards([p('a', { statues: 3, friendly: 1 }), p('b', { statues: 1, friendly: 1 }), p('c', { shave: 0.5 }), p('d', {})]);
  assert.deepEqual(got.map((x) => [x.id, x.player]), [['statues', 'a'], ['friendly', 'b'], ['shave', 'c']]);
});
