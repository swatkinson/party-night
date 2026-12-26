// Trap Tank — the pure rules: dealing, cleaning drawings, counting votes.
const test = require('node:test');
const assert = require('node:assert');
const R = require('../lib/rules');
const { THEMES, CONTENT } = require('../lib/content');

const { rooms: ROOMS, items: ITEMS } = CONTENT.classic;

test('trap-tank rules: rooms are all different and avoid repeats', () => {
  const ids = Array.from({ length: 10 }, (_, i) => 'p' + i);
  const history = {};
  for (let round = 0; round < 1; round++) {
    const a = R.assignRooms(ids, ROOMS.length, history);
    assert.strictEqual(new Set(Object.values(a)).size, 10);
    for (const id of ids) (history[id] ||= []).push(a[id]);
  }
  const b = R.assignRooms(ids, ROOMS.length, history);
  for (const id of ids) assert.ok(!history[id].includes(b[id]), 'nobody gets the same room twice in a row');
  assert.ok(ROOMS.length >= 10 && ITEMS.length >= 30);
});

test('trap-tank rules: items are dealt without duplicates', () => {
  const ids = Array.from({ length: 10 }, (_, i) => 'p' + i);
  const d = R.dealItems(ids, ITEMS);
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

// ---------- themes ----------
require('../public/themes/classic');
require('../public/themes/christmas');
const PAGE = globalThis.THEMES; // the browser half: words, art and sounds
const FESTIVE = /christmas|xmas|santa|\bsnow|sleigh|sleet|reindeer|festive|holiday|jingle|carol|\belf\b|\belves\b|nutcracker|gingerbread|fruitcake|toboggan|wreath|ornament|mistletoe|turkey|[🎄🎅🤶🎁⛄☃❄🦌🔔🌲]/iu;

test('trap-tank themes: both have the same amount of everything, with no repeats', () => {
  const [a, b] = THEMES.map((t) => CONTENT[t]);
  assert.deepStrictEqual(Object.keys(a), Object.keys(b));
  for (const k of Object.keys(a)) assert.strictEqual(a[k].length, b[k].length, `${k}: as many in both themes`);
  for (const t of THEMES) {
    const c = CONTENT[t];
    assert.ok(c.rooms.length >= 10 && c.items.length >= 30, `${t}: enough for ten players`);
    for (const list of [c.rooms.map((r) => r.name), c.items, c.twists, c.pitchCards]) assert.strictEqual(new Set(list).size, list.length);
  }
});

test('trap-tank themes: the pages have the same words, art and sounds to fill in both', () => {
  const shape = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : true);
  assert.deepStrictEqual(Object.keys(PAGE).sort(), [...THEMES].sort());
  assert.deepStrictEqual(shape(PAGE.classic), shape(PAGE.christmas));
  for (const t of THEMES) for (const v of Object.values(PAGE[t].words)) assert.ok(v.trim());
});

test('trap-tank themes: nothing festive in classic, and Christmas keeps its own', () => {
  assert.doesNotMatch(JSON.stringify([CONTENT.classic, PAGE.classic, require('../game.json')]), FESTIVE);
  assert.match(PAGE.christmas.words.premise, /Christmas Eve/);
  for (const x of ['a tangle of Christmas lights', "Grandma's fruitcake", 'a nutcracker', 'a pile of snow']) assert.ok(CONTENT.christmas.items.includes(x));
  assert.ok(CONTENT.christmas.rooms.some((r) => r.name === 'Living Room Tree' && r.icon === '🎁'));
});
