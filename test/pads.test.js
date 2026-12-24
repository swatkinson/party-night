// Controllers: hub/public/pads.js, driven by fake gamepads and sockets.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('./helpers');
const PartyPads = require('../hub/public/pads.js');

const fakePad = (index, { id = 'Xbox Controller', buttons = [], axes = [0, 0, 0, 0] } = {}) => ({
  index, id, connected: true, mapping: 'standard', axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })),
});
function rig(options = {}) {
  let list = [], t = 0;
  const pads = PartyPads.create({ auto: false, read: () => list, now: () => t, ...options });
  t = 1000;
  const log = [];
  for (const e of ['connect', 'disconnect', 'press', 'release']) pads.on(e, (p, b) => log.push([e, p.key, b].filter(Boolean).join(' ')));
  return { pads, log, set: (...l) => { list = l; pads.poll(); }, at: (ms) => { t = ms; } };
}

test('reports connects, single presses, releases and disconnects', () => {
  const r = rig();
  r.set(fakePad(0, { buttons: [0] }));
  r.set(fakePad(0, { buttons: [0] }));
  r.set(fakePad(0), fakePad(2, { buttons: [2] }));
  r.set(null, null, fakePad(2, { buttons: [2] }));
  assert.deepEqual(r.log, ['connect pad0', 'press pad0 A', 'release pad0 A', 'connect pad2', 'press pad2 X', 'disconnect pad0']);
});

test('a button held since the last page is not a press', () => {
  const r = rig();
  r.at(100);
  r.set(fakePad(0, { buttons: [0] }));
  r.at(2000);
  r.set(fakePad(0, { buttons: [0] }));
  r.set(fakePad(0));
  r.set(fakePad(0, { buttons: [0] }));
  assert.equal(r.log.filter((l) => l === 'press pad0 A').length, 1);
});

test('sticks have a deadzone and never exceed 1; the D-pad moves too', () => {
  assert.deepEqual(PartyPads.stick(0.1, -0.1), { x: 0, y: 0 });
  assert.ok(Math.hypot(...Object.values(PartyPads.stick(1, 1))) <= 1.0001);
  assert.ok(PartyPads.stick(0.25, 0).x < 0.1);
  const r = rig();
  r.set(fakePad(0, { buttons: [15] }));
  assert.deepEqual(r.pads.list()[0].stick, { x: 1, y: 0 });
});

test('labels follow the brand, and glyphs are safe HTML', () => {
  const r = rig();
  r.set(fakePad(0, { id: 'DualSense Wireless Controller (Vendor: 054c)' }), fakePad(1, { id: 'Pro Controller (Vendor: 057e)' }), fakePad(2));
  assert.deepEqual(r.pads.list().map((p) => p.label('A')), ['✕', 'B', 'A']);
  assert.ok(!PartyPads.glyph('START', '<b>').includes('<b>'));
  r.pads.list()[0].rumble(); // no motor: must not throw
});

test('two players can share a keyboard', () => {
  const r = rig({ keyboard: true });
  const ev = (code) => ({ code, target: {}, preventDefault() {} });
  r.pads.poll();
  assert.equal(r.pads.list().length, 0);
  r.pads.key(ev('KeyD'), true);
  r.pads.key(ev('ArrowLeft'), true);
  const [a, b] = r.pads.list();
  assert.equal(a.stick.x, 1);
  assert.equal(b.stick.x, -1);
  r.pads.key(ev('KeyD'), false);
  r.pads.poll();
  assert.equal(a.stick.x, 0);
});

test('seats join a real room as players, survive a lost controller and a TV reload', async () => {
  const hub = await startHub({ only: ['sleighguard'] });
  const code = await hub.createRoom('sleighguard');
  const { io } = require('socket.io-client');
  const saved = new Map();
  const store = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  const options = {
    connect: () => io(`${hub.url}/${code}`, { path: '/sleighguard/socket.io', transports: ['websocket'], forceNew: true }),
    join: (_pad, n) => ({ name: 'Pad ' + n }), store,
  };
  const when = (seats, event) => new Promise((res) => { const off = seats.on(event, (...a) => { off(); res(a); }); });
  const tv = await connect(hub, 'sleighguard', code);
  await tv.call('tv:hello');
  let seats;
  try {
    const r = rig();
    seats = r.pads.seats(options);
    let done = when(seats, 'join');
    r.set(fakePad(0, { buttons: [0] }));
    const [one] = await done;
    done = when(seats, 'join');
    r.set(fakePad(0), fakePad(1, { buttons: [0] }));
    await done;
    const s = await tv.next('state', (x) => x.players.length === 2);
    assert.deepEqual(s.players.map((p) => p.name), ['Pad 1', 'Pad 2']);
    assert.equal(s.vipId, one.id);

    r.set(null, fakePad(1));
    assert.equal(one.pad, null);
    r.set(fakePad(3, { buttons: [0] }), fakePad(1));
    assert.equal(one.pad.key, 'pad3');
    assert.equal(seats.list().length, 2);

    // the TV reloads: both players come back without anyone pressing anything
    const ids = seats.list().map((x) => x.id);
    for (const x of seats.list()) x.socket.close();
    const r2 = rig();
    seats = r2.pads.seats(options);
    await when(seats, 'state');
    await tv.next('state', (x) => x.players.length === 2 && x.players.every((p) => p.connected));
    assert.deepEqual(seats.list().map((x) => x.id), ids);
  } finally {
    for (const x of seats?.list() || []) x.socket.close();
    tv.close();
    await hub.close();
  }
});

test('rooms serve pads.js and the hub serves the controller check', async () => {
  const hub = await startHub({ only: ['sleighguard'] });
  try {
    const code = await hub.createRoom('sleighguard');
    assert.match(await (await hub.get(`/sleighguard/${code}/pads.js`)).text(), /PartyPads/);
    assert.equal((await hub.get('/pads')).status, 200);
    assert.equal(typeof (await (await hub.get('/api/games')).json())[0].controllers, 'boolean');
  } finally { await hub.close(); }
});
