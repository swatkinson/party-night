// lib/jev.js: answers when it can, null (never an exception) when it can't, and the daily caps hold.
const test = require('node:test');
const assert = require('node:assert');
const { createJev, jevFor, MODEL } = require('../lib/jev');

const Q = { ok: { type: 'noul', instructions: 'Is it ok?' }, team: { type: 'choice', criteria: { red: 'r', blue: 'b' } }, how: { type: 'score', criteria: ['low', 'high'] } };
const GOOD = { ok: { type: 'noul', noul: .9 }, team: { type: 'choice', choice: 'red' }, how: { type: 'score', score: .7 } };
const reply = (answers) => async () => ({ ok: true, json: async () => ({ answers }) });
const make = (fetch, more) => createJev({ key: () => 'k', fetch, log: () => {}, ...more });

test('sends the state and questions, and returns the answers', async () => {
  let sent;
  const jev = make(async (url, o) => { sent = { url, ...o }; return reply(GOOD)(); })('a');
  assert.deepStrictEqual(await jev.ask({ word: 'hi' }, Q), GOOD);
  assert.strictEqual(sent.headers.Authorization, 'Bearer k');
  assert.deepStrictEqual(JSON.parse(sent.body), { model: MODEL, state: { word: 'hi' }, questions: Q });
});

test('resolves to null whenever it cannot answer', async () => {
  const bad = {
    'network down': async () => { throw new Error('down'); },
    'error status': async () => ({ ok: false, status: 402 }),
    'no answers': async () => ({ ok: true, json: async () => ({}) }),
    'an answer is missing': reply({ ok: GOOD.ok }),
    'not a number': reply({ ...GOOD, ok: { noul: '1' } }),
    'unknown choice': reply({ ...GOOD, team: { choice: 'toString' } }),
  };
  for (const [why, f] of Object.entries(bad)) assert.strictEqual(await make(f)('a').ask({}, Q), null, why);

  let calls = 0;
  const count = async () => { calls++; return reply(GOOD)(); };
  assert.strictEqual(await make(count, { key: () => undefined })('a').ask({}, Q), null, 'no key');
  assert.strictEqual(await make(count)('a').ask({ x: 'y'.repeat(20_000) }, Q), null, 'too long');
  assert.strictEqual(await make(count)('a').ask({}, { x: { type: 'essay' } }), null, 'unsupported type');
  assert.strictEqual(calls, 0, 'none of those reach the network');
});

test('gives up on a slow answer', async () => {
  const hang = (_url, { signal }) => new Promise((_, no) => {
    const alive = setTimeout(() => {}, 5000);
    signal.addEventListener('abort', () => { clearTimeout(alive); no(signal.reason); });
  });
  assert.strictEqual(await make(hang, { timeout: 20 })('a').ask({}, Q), null);
});

test('caps are shared by all games, and by all rooms of one game, and reset daily', async () => {
  let day = 'mon';
  const forGame = make(reply(GOOD), { cap: 3, today: () => day });
  const asks = async (slug, opts) => !!(await forGame(slug, opts).ask({}, Q));
  assert.ok(await asks('small', { cap: 1 }));
  assert.ok(!await asks('small', { cap: 1 }), "a second room can't get past the game's own cap");
  assert.ok(await asks('big'));
  assert.ok(await asks('big'));
  assert.ok(!await asks('other'), 'the shared cap is used up');
  day = 'tue';
  assert.ok(await asks('small', { cap: 1 }));
});

test('the test runner never has a key', async () => {
  assert.ok(!process.env.OPENROUTER_API_KEY, 'run tests with `npm test`, which removes OPENROUTER_API_KEY');
  assert.strictEqual(await jevFor('test').ask({}, Q), null);
});
