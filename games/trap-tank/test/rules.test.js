// Trap Tank — the pure rules: dealing, cleaning drawings, counting votes.
const test = require('node:test');
const assert = require('node:assert');
const R = require('../lib/rules');
const { ROOMS, ITEMS } = require('../lib/content');

test('trap-tank rules: rooms are all different and avoid repeats', () => {
  const ids = Array.from({ length: 10 }, (_, i) => 'p' + i);
  const history = {};
  for (let round = 0; round < 1; round++) {
    const a = R.assignRooms(ids, history);
    assert.strictEqual(new Set(Object.values(a)).size, 10);
    for (const id of ids) (history[id] ||= []).push(a[id]);
  }
  const b = R.assignRooms(ids, history);
  for (const id of ids) assert.ok(!history[id].includes(b[id]), 'nobody gets the same room twice in a row');
  assert.ok(ROOMS.length >= 10 && ITEMS.length >= 30);
});

test('trap-tank rules: items are dealt without duplicates', () => {
  const ids = Array.from({ length: 10 }, (_, i) => 'p' + i);
  const d = R.dealItems(ids);
  const all = Object.values(d).flat();
  assert.strictEqual(all.length, 30);
  assert.strictEqual(new Set(all).size, 30);
});

test('trap-tank rules: drawings from phones are cleaned and capped', () => {
  assert.deepStrictEqual(R.cleanDrawing('nope'), []);
  assert.deepStrictEqual(R.cleanDrawing([null, { c: 'x', p: [1, 2] }, { c: 0, p: [] }]), []);
  assert.deepStrictEqual(R.cleanDrawing([{ c: -5, w: 30, p: [1.4, 2.6, 2000, -3] }]), [{ c: -1, w: 30, p: [1, 3, 1000, 0] }]);
  const huge = Array.from({ length: 900 }, () => ({ c: 0, w: 6, p: Array(3000).fill(5) }));
  const out = R.cleanDrawing(huge);
  assert.ok(out.length <= 500);
  assert.ok(out.reduce((a, s) => a + s.p.length / 2, 0) <= 30000);
  assert.strictEqual(R.cleanName('  a   b '.padEnd(80, 'x')).length, 40);
});

test('trap-tank rules: only first place wins, ties share it, self-votes never count', () => {
  assert.deepStrictEqual(R.tally({ a: 'b', c: 'b', b: 'a' }, ['a', 'b', 'c']), { winners: ['b'], votes: 2 });
  assert.deepStrictEqual(R.tally({ a: 'b', b: 'a' }, ['a', 'b', 'c']), { winners: ['a', 'b'], votes: 1 });
  assert.deepStrictEqual(R.tally({ a: 'a' }, ['a', 'b']), { winners: [], votes: 0 });
  assert.deepStrictEqual(R.tally({}, ['a', 'b']), { winners: [], votes: 0 });
});
