// Every real pack and the showdown deck: complete, well formed, and fair to play
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { load, checkPack, checkShowdown, checkQuestion, PACKS_DIR, SHOWDOWN } = require('../lib/packs');
const formats = require('../lib/formats');
const { pack } = require('./fixtures');

const files = fs.readdirSync(PACKS_DIR).filter((f) => f.endsWith('.json'));
const read = (f) => JSON.parse(fs.readFileSync(path.join(PACKS_DIR, f), 'utf8'));

test('there are at least 12 packs, and all of them load', () => {
  const problems = [];
  const { packs, showdown } = load({ log: (m) => problems.push(m) });
  assert.deepStrictEqual(problems, []);
  assert.ok(packs.length >= 12);
  assert.strictEqual(packs.length, files.length);
  assert.ok(showdown.length >= 150);
});
for (const f of files) {
  test(`pack ${f}`, () => {
    const p = read(f);
    assert.deepStrictEqual(checkPack(p, { full: true }), []);
    assert.strictEqual(p.id, f.replace('.json', ''));
    for (const q of p.questions) {
      const d = formats[q.format].deal(q, Math.random);
      assert.ok(formats[q.format].check(d, formats[q.format].solution(d)), `${q.id} accepts its own answer`);
    }
  });
}
test('the showdown deck', () => assert.deepStrictEqual(checkShowdown(JSON.parse(fs.readFileSync(SHOWDOWN, 'utf8')), { full: true }), []));

test('ids are unique across packs', () => {
  const seen = new Set();
  for (const f of files) { const p = read(f); for (const q of [...p.questions, ...p.statements]) { assert.ok(!seen.has(q.id), q.id); seen.add(q.id); } }
});

test('the checker catches bad questions', () => {
  const ok = { id: 'a-1', format: 'choice', q: 'Q?', answer: 'a', wrong: ['b', 'c', 'd'] };
  assert.deepStrictEqual(checkQuestion(ok), []);
  const bad = [
    { ...ok, wrong: ['b', 'c'] }, { ...ok, wrong: ['b', 'c', 'A'] }, { ...ok, q: 'x'.repeat(141) }, { ...ok, answer: 'x'.repeat(41) }, { ...ok, format: 'constructor' }, { ...ok, image: '../secret.png' }, { ...ok, audio: 'http://x' },
    { ...ok, format: 'match', pairs: [['a', '1'], ['b', '1'], ['c', '3'], ['d', '4']] },
    { ...ok, format: 'slider', answer: 50, min: 0, max: 100, step: 1, within: 5 }, // in the middle
    { ...ok, format: 'slider', answer: 200, min: 0, max: 100, step: 1, within: 5 },
    { ...ok, format: 'slider', answer: 20, min: 0, max: 100, step: 1, within: 40 },
    { ...ok, format: 'slider', answer: 20.5, min: 0, max: 100, step: 1, within: 5 },
  ];
  for (const q of bad) assert.notDeepStrictEqual(checkQuestion(q), [], JSON.stringify(q));
  const p = pack(1);
  p.statements = p.statements.map(({ format, ...s }) => s);
  assert.deepStrictEqual(checkPack(p), []);
  assert.ok(checkPack({ ...p, questions: p.questions.slice(1) }, { full: true }).length);
  p.questions[1].id = p.questions[0].id;
  assert.ok(checkPack(p).some((e) => e.includes('twice')));
});
