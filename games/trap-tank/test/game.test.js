// Trap Tank — plays through the game with a fake TV and fake phones over Socket.IO.
process.env.TRAP_TANK_GRACE_MS = '600'; // dropped phones stop counting after 0.6 s instead of 12 s
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');

const SLUG = 'trap-tank';
const DOODLE = [{ c: 1, w: 14, p: [100, 100, 200, 220, 300, 180] }];

async function lobby(t, names = ['Ana', 'Ben', 'Cy']) {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const room = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, room);
  await tv.call('tv:hello');
  const phones = [];
  for (const name of names) {
    const p = await connect(hub, SLUG, room);
    p.id = (await p.call('join', { name })).id;
    assert.ok(p.id, `${name} joins`);
    phones.push(p);
  }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  return { hub, room, tv, phones };
}
const phase = (client, ph, extra = () => true) => client.next('state', (s) => s.phase === ph && extra(s));

// Start a one-round game and get everyone to the vote
async function toVote(t, opts) {
  const ctx = await lobby(t, opts);
  const { tv, phones } = ctx;
  const [a] = phones;
  await a.call('settings', { rounds: 1 });
  assert.ifError((await a.call('start')).error);
  await phase(tv, 'brief');
  await a.call('advance');
  await phase(tv, 'draw');
  for (const [i, p] of phones.entries()) assert.ifError((await p.call('submit', { strokes: DOODLE, trap: `Trap ${i}` })).error);
  const pitch = await phase(tv, 'pitch');
  for (let i = 0; i < pitch.pitch.total; i++) {
    const s = await phase(tv, 'pitch', (x) => x.pitch.idx === i);
    const pitcher = phones.find((p) => p.id === s.pitch.pid);
    assert.ifError((await pitcher.call('pitchDone')).error);
  }
  await phase(tv, 'vote');
  return ctx;
}

test('trap-tank: a full round from lobby to final, with the Den picking one winner', async (t) => {
  const { tv, phones } = await lobby(t);
  const [a, b, c] = phones;
  assert.match((await b.call('start')).error || '', /VIP/);
  assert.match((await b.call('settings', { rounds: 1 })).error || '', /VIP/);
  await a.call('settings', { rounds: 1, drawSecs: 999, pitchSecs: 30 });
  const set = await tv.next('state', (s) => s.settings.rounds === 1);
  assert.strictEqual(set.settings.drawSecs, 90, 'unknown values are ignored');
  assert.strictEqual(set.settings.pitchSecs, 30);

  await a.call('start');
  const brief = await phase(a, 'brief');
  assert.ok(brief.mine.room.name && brief.mine.items.length === 3 && brief.mine.card, 'each phone gets a room, three items and a pitch card');
  const tvBrief = await phase(tv, 'brief');
  assert.strictEqual(new Set(tvBrief.house.map((h) => h.room.name)).size, 3, 'every player defends a different room');
  assert.strictEqual(tvBrief.mine, undefined);

  assert.match((await b.call('advance')).error || '', /VIP/);
  await tv.call('advance'); // the TV can advance too
  await phase(tv, 'draw');
  assert.match((await a.call('submit', { strokes: [], trap: 'Nothing' })).error, /Draw/);
  assert.match((await a.call('submit', { strokes: DOODLE, trap: '   ' })).error, /name/);
  await a.call('submit', { strokes: DOODLE, trap: 'The Gravy Avalanche' });
  await b.call('submit', { strokes: [{ c: 99, w: 7, p: [-50, 9000, 'x', 3] }, ...DOODLE], trap: 'Ben Trap' });
  await c.call('submit', { strokes: DOODLE, trap: 'Cy Trap' });

  const pitch = await phase(tv, 'pitch');
  const art = await tv.next('art');
  assert.strictEqual(Object.keys(art).length, 3, 'all three drawings are sent once pitching starts');
  const benArt = art[`1:${b.id}`];
  assert.deepStrictEqual(benArt[0], { c: 8, w: 14, p: [0, 750] }, 'bad strokes are clamped by the server');

  // Reactions reach the TV, but not from the pitcher
  const pitcher = phones.find((p) => p.id === pitch.pitch.pid);
  const other = phones.find((p) => p !== pitcher);
  assert.ok((await pitcher.call('react', { k: 0 })).error);
  const got = tv.next('reaction');
  await other.call('react', { k: 1 });
  assert.strictEqual((await got).k, 1);
  assert.ok((await other.call('react', { k: 9 })).error);

  for (let i = 0; i < 3; i++) {
    const s = await phase(tv, 'pitch', (x) => x.pitch.idx === i);
    const who = phones.find((p) => p.id === s.pitch.pid);
    const notWho = phones.find((p) => p !== who && p !== a);
    if (notWho) assert.match((await notWho.call('pitchDone')).error || '', /not your pitch/);
    await who.call('pitchDone');
  }

  const vote = await phase(a, 'vote');
  assert.strictEqual(vote.options.length, 2, 'a phone never sees its own trap on the ballot');
  assert.ok(!vote.options.some((o) => o.pid === a.id));
  assert.match((await a.call('vote', { pid: a.id })).error, /own/);
  assert.match((await a.call('vote', { pid: 'nobody' })).error, /not in the Den/);
  await a.call('vote', { pid: b.id });
  assert.match((await a.call('vote', { pid: c.id })).error, /already/);
  await c.call('vote', { pid: b.id });
  await b.call('vote', { pid: a.id });

  const rev = await phase(tv, 'reveal');
  assert.deepStrictEqual(rev.result.winners.map((w) => w.pid), [b.id], 'only first place wins');
  assert.strictEqual(rev.result.votes, 2);
  assert.strictEqual(rev.players.find((p) => p.id === b.id).trophies, 1);
  assert.strictEqual(rev.players.find((p) => p.id === a.id).trophies, 0, 'second place gets nothing');

  await a.call('advance');
  const fin = await phase(tv, 'final');
  assert.deepStrictEqual(fin.champions, [b.id]);
  assert.strictEqual(fin.hall.length, 1);
  assert.strictEqual(fin.hall[0].trap, 'Ben Trap');

  await a.call('again');
  const back = await phase(tv, 'lobby');
  assert.ok(back.players.every((p) => p.trophies === 0));
});

test('trap-tank: a tie for first means every tied trap gets built', async (t) => {
  const { tv, phones: [a, b, c] } = await toVote(t);
  await a.call('vote', { pid: b.id });
  await b.call('vote', { pid: c.id });
  await c.call('vote', { pid: a.id });
  const rev = await phase(tv, 'reveal');
  assert.strictEqual(rev.result.winners.length, 3);
  assert.ok(rev.players.every((p) => p.trophies === 1));
});

test('trap-tank: nobody voting means nothing gets built', async (t) => {
  const { tv, phones: [a] } = await toVote(t);
  await a.call('advance');
  const rev = await phase(tv, 'reveal');
  assert.deepStrictEqual(rev.result.winners, []);
  await a.call('advance');
  const fin = await phase(tv, 'final');
  assert.deepStrictEqual(fin.champions, []);
});

test('trap-tank: a phone that reloads mid-drawing gets its drawing back', async (t) => {
  const { hub, room, tv, phones: [a, b, c] } = await lobby(t);
  await a.call('start');
  await a.call('advance');
  await phase(tv, 'draw');
  await b.call('draft', { strokes: DOODLE, trap: 'Half Done' });
  b.close();
  await tv.next('state', (s) => s.players.find((p) => p.id === b.id)?.connected === false);
  // Everyone else locking in doesn't cut off a phone that's only reloading
  await a.call('submit', { strokes: DOODLE, trap: 'A' });
  await c.call('submit', { strokes: DOODLE, trap: 'C' });
  const again = await connect(hub, SLUG, room);
  t.after(() => again.close());
  const mine = again.next('mine');
  assert.strictEqual((await again.call('join', { id: b.id })).id, b.id);
  const m = await mine;
  assert.deepStrictEqual(m.strokes, DOODLE);
  assert.strictEqual(m.trap, 'Half Done');
  const st = await phase(again, 'draw');
  assert.strictEqual(st.me.id, b.id);

  // The VIP gets the crown back after a reload
  a.close();
  await tv.next('state', (s) => s.vipId === b.id);
  const a2 = await connect(hub, SLUG, room);
  t.after(() => a2.close());
  await a2.call('join', { id: a.id });
  await tv.next('state', (s) => s.vipId === a.id);
});

test('trap-tank: the clock running out uses drafts, skips blank traps, and a missing voter does not stall the Den', async (t) => {
  const { tv, phones: [a, b, c] } = await lobby(t);
  await a.call('start');
  await a.call('advance');
  await phase(tv, 'draw');
  await a.call('draft', { strokes: DOODLE });
  await b.call('draft', { strokes: DOODLE, trap: 'Bucket' });
  // Cy draws nothing at all
  await a.call('advance'); // as if time ran out
  const pitch = await phase(tv, 'pitch');
  assert.strictEqual(pitch.pitch.total, 2, 'a blank trap is not pitched');
  const art = await tv.next('art');
  assert.ok(!(`1:${c.id}` in art));
  await a.call('advance');
  const second = await phase(tv, 'pitch', (s) => s.pitch.idx === 1);
  const names = [pitch.pitch.trap, second.pitch.trap].sort();
  assert.deepStrictEqual(names, ['Bucket', 'The Untitled Trap']);
  await a.call('advance');
  const vote = await phase(c, 'vote');
  assert.strictEqual(vote.options.length, 2, 'players without a trap still vote');
  await a.call('vote', { pid: b.id });
  await b.call('vote', { pid: a.id });
  c.close(); // Cy leaves without voting: the vote closes without waiting for them
  const rev = await phase(tv, 'reveal');
  assert.strictEqual(rev.result.winners.length, 2);
});

test('trap-tank: late joiners wait, and two rooms do not affect each other', async (t) => {
  const one = await lobby(t);
  await one.phones[0].call('start');
  await phase(one.tv, 'brief');
  const late = await connect(one.hub, SLUG, one.room);
  t.after(() => late.close());
  assert.match((await late.call('join', { name: 'Dee' })).error, /in progress/);

  const room2 = await one.hub.createRoom(SLUG);
  assert.notStrictEqual(room2, one.room);
  const tv2 = await connect(one.hub, SLUG, room2);
  await tv2.call('tv:hello');
  const z = await connect(one.hub, SLUG, room2);
  t.after(() => [tv2, z].forEach((s) => s.close()));
  assert.ok((await z.call('join', { name: 'Ana' })).id, 'the same name is free in another room');
  const s2 = await phase(tv2, 'lobby', (s) => s.players.length === 1);
  assert.strictEqual(s2.players.length, 1);
  assert.match((await z.call('start')).error, /at least 3/);
});
