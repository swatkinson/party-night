// What a TV has been asked: draw order, resets, sharing between rooms and hostile ids
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const history = require('../lib/history');
const { Deck } = require('../lib/deck');
const { pack, showdown, seeded } = require('./fixtures');

const tmp = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rocket-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
const ID = 'abcdef0123456789abcd';

test('draws unseen questions first, then missed ones, then starts the pack again', () => {
  const p = pack(1);
  const h = history.inMemory();
  const deck = () => new Deck({ packs: [p], showdown, history: h, rng: seeded(2) });
  p.questions.forEach((q, i) => h.set(p.id, q.id, i < 3 ? 'missed' : 'right'));
  h.clear(p.id);
  for (const q of p.questions) if (q.id !== 't1-010') h.set(p.id, q.id, q.id < 't1-003' ? 'missed' : 'right');
  const d = deck();
  assert.strictEqual(d.question(p, false).id, 't1-010', 'the only unseen one');
  h.set(p.id, 't1-010', 'right');
  assert.deepStrictEqual([d.question(p, false).id, d.question(p, false).id, d.question(p, false).id].sort(), ['t1-000', 't1-001', 't1-002']);
  ['t1-000', 't1-001', 't1-002'].forEach((id) => h.set(p.id, id, 'right'));
  const next = d.question(p, false);
  assert.ok(next && !['t1-000', 't1-001', 't1-002', 't1-010'].includes(next.id), 'not one from this game');
  assert.strictEqual(h.count(p.id, p.questions.map((q) => q.id)), 0, 'history cleared');
});

test('never repeats within a game while others remain, and hard draws fall back to the nearest level', () => {
  const p = pack(1);
  const h = history.inMemory();
  const d = new Deck({ packs: [p], showdown, history: h, rng: seeded(2) });
  const seen = new Set();
  const levels = [];
  for (let i = 0; i < 100; i++) { const q = d.question(p, true); assert.ok(!seen.has(q.id)); seen.add(q.id); levels.push(q.level); h.set(p.id, q.id, 'right'); }
  assert.ok(levels.slice(0, 35).every((l) => l === 3) && levels.slice(35, 70).every((l) => l === 2) && levels.slice(70).every((l) => l === 1));
  assert.ok(d.question(p, true), 'and then it carries on');
  for (let i = 0; i < 90; i++) assert.ok(d.closest());
  for (let i = 0; i < 50; i++) assert.ok(d.statement().q);
});

test('history is kept on disk per TV and shared between rooms', (t) => {
  const dir = tmp(t);
  const a = history.forTv(dir, ID);
  const b = history.forTv(dir, ID); // a second room on the same TV, at the same time
  a.set('geo', 'g-1', 'right');
  b.set('geo', 'g-2', 'missed');
  a.set('geo', 'g-3', 'right');
  a.close(); a.close();
  assert.strictEqual(b.get('geo', 'g-3'), 'right');
  b.close();
  const later = history.forTv(dir, ID);
  assert.deepStrictEqual(['g-1', 'g-2', 'g-3', 'g-4'].map((q) => later.get('geo', q)), ['right', 'missed', 'right', undefined]);
  assert.strictEqual(history.forTv(dir, 'zzzzzzzzzzzzzzzzzzzz').get('geo', 'g-1'), undefined, "another TV's history is its own");
  later.clear('geo');
  assert.strictEqual(later.get('geo', 'g-1'), undefined);
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'history')), [`${ID}.json`], 'no temporary files left');
});

test('hostile TV ids never reach the disk, and a damaged file is not fatal', (t) => {
  const dir = tmp(t);
  for (const id of ['../../../etc/passwd', 'abcdef0123456789/../x', `${ID}\0`, 'A'.repeat(20), 'short', 'a'.repeat(500), 42, null, { toString: () => ID }, '__proto__']) {
    const h = history.forTv(dir, id);
    h.set('geo', 'g-1', 'right');
    assert.strictEqual(h.get('geo', 'g-1'), 'right');
  }
  assert.deepStrictEqual(fs.readdirSync(dir), []);
  fs.mkdirSync(path.join(dir, 'history'));
  fs.writeFileSync(path.join(dir, 'history', `${ID}.json`), '{"decks": {"geo"');
  assert.strictEqual(history.forTv(dir, ID).get('geo', 'g-1'), undefined);
});
