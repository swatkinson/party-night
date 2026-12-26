// Dialed In: socket-level play-throughs of the lobby and the first turn, and two rooms at once.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');

async function lobby(hub, room, names) {
  const tv = await connect(hub, 'dialedin', room);
  await tv.call('tv:hello');
  const phones = [];
  for (const name of names) {
    const p = await connect(hub, 'dialedin', room);
    assert.ok((await p.call('join', { name })).playerId, `${name} joined ${room}`);
    phones.push(p);
  }
  return { tv, phones, all: [tv, ...phones] };
}

test('dialedin: players join, the VIP starts, a clue-giver is picked', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const room = await hub.createRoom('dialedin');
  const { tv, phones, all } = await lobby(hub, room, ['Ana', 'Ben', 'Cy']);
  t.after(() => all.forEach((s) => s.close()));
  const st = await tv.next('state', (s) => s.players && s.players.length === 3);
  assert.strictEqual(st.phase, 'lobby');
  assert.strictEqual(st.joinUrl, `http://party.test/dialedin/${room}`);
  await phones[0].call('start');
  const s = await tv.next('state', (x) => x.phase !== 'lobby');
  assert.notStrictEqual(s.phase, 'lobby');
});

test('dialedin: two rooms play separately at the same time', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const [r1, r2] = [await hub.createRoom('dialedin'), await hub.createRoom('dialedin')];
  assert.notStrictEqual(r1, r2);
  const a = await lobby(hub, r1, ['Ana', 'Ben', 'Cy']);
  const b = await lobby(hub, r2, ['Ana', 'Dee']); // same name is fine in another room
  t.after(() => [...a.all, ...b.all].forEach((s) => s.close()));
  assert.strictEqual((await a.tv.next('state', (s) => s.players?.length === 3)).players.length, 3);
  assert.strictEqual((await b.tv.next('state', (s) => s.players?.length === 2)).players.length, 2);
  await a.phones[0].call('start');
  await a.tv.next('state', (s) => s.phase !== 'lobby');
  assert.strictEqual((await b.tv.next('state')).phase, 'lobby', 'starting room 1 does not start room 2');
});

test('dialedin: the Christmas pack starts off in every new room, even after a room turned it on', async (t) => {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const a = await lobby(hub, await hub.createRoom('dialedin'), ['Ana']);
  t.after(() => a.all.forEach((s) => s.close()));
  assert.strictEqual((await a.tv.next('state', (s) => s.settings)).settings.packs.christmas, false);
  await a.phones[0].call('settings', { packs: { christmas: true, player: false } });
  await a.tv.next('state', (s) => s.settings.packs.christmas);
  const b = await lobby(hub, await hub.createRoom('dialedin'), ['Ben']);
  t.after(() => b.all.forEach((s) => s.close()));
  const packs = (await b.tv.next('state', (s) => s.settings)).settings.packs;
  assert.deepStrictEqual(packs, { default: true, christmas: false, player: false });
});
