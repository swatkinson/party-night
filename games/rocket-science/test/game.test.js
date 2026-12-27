// Rocket Science — tests. Run with `npm test`. They boot the hub with only this game and play through it
// with fake phones and a fake TV over Socket.IO. Add a test for each rule the game has.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');

test('rocket-science: players join, the VIP starts, taps count', async (t) => {
  const hub = await startHub({ only: ['rocket-science'] });
  t.after(hub.close);
  const room = await hub.createRoom('rocket-science'); // what happens when a TV opens /rocket-science/tv
  const tv = await connect(hub, 'rocket-science', room);
  await tv.call('tv:hello');
  const a = await connect(hub, 'rocket-science', room);
  const b = await connect(hub, 'rocket-science', room);
  t.after(() => [tv, a, b].forEach((s) => s.close()));

  assert.ok((await a.call('join', { name: 'Ana' })).id);
  assert.ok((await b.call('join', { name: 'Ben' })).id);
  assert.match((await b.call('join', { name: 'ana' })).error || '', /already/);

  assert.ok((await b.call('start')).error, 'only the VIP can start');
  await a.call('start');
  await b.call('tap');
  await b.call('tap');
  const s = await tv.next('state', (st) => st.taps === 2);
  assert.strictEqual(s.phase, 'playing');
  assert.strictEqual(s.players.find((p) => p.name === 'Ben').score, 2);

  assert.ok((await b.call('finish')).error, 'only the VIP can end it');
  await a.call('finish');
  assert.strictEqual((await b.next('state', (st) => st.phase === 'over')).me.score, 2);
  await a.call('backToLobby');
  await tv.next('state', (st) => st.phase === 'lobby');
});
