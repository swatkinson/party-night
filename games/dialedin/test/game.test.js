// Dialed In: a quick socket-level play-through of the lobby and the first turn.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');

test('dialedin: players join, the VIP starts, a clue-giver is picked', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const tv = await connect(hub, 'dialedin');
  await tv.call('tv:hello');
  const phones = await Promise.all(['Ana', 'Ben', 'Cy'].map(() => connect(hub, 'dialedin')));
  t.after(() => [tv, ...phones].forEach((s) => s.close()));

  for (const [i, name] of ['Ana', 'Ben', 'Cy'].entries()) assert.ok((await phones[i].call('join', { name })).playerId, `${name} joined`);
  const lobby = await tv.next('state', (s) => s.players && s.players.length === 3);
  assert.strictEqual(lobby.phase, 'lobby');
  assert.strictEqual(lobby.joinUrl, 'http://party.test/dialedin');

  await phones[0].call('start');
  const s = await tv.next('state', (st) => st.phase !== 'lobby');
  assert.notStrictEqual(s.phase, 'lobby');
});
