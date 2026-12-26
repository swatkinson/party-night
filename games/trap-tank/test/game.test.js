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
    p.secret = (await p.call('join', { name })).id; // kept on the phone, used to rejoin
    assert.ok(p.secret, `${name} joins`);
    p.id = (await p.next('state', (s) => s.me)).me.id; // the public id every view uses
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
  assert.strictEqual((await again.call('join', { id: b.secret })).id, b.secret);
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
  await a2.call('join', { id: a.secret });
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

test('trap-tank: a double tap or a held key skips one pitch, not two', async (t) => {
  const { tv, phones } = await lobby(t);
  const [a] = phones;
  await a.call('start');
  await a.call('advance');
  await phase(tv, 'draw');
  for (const p of phones) await p.call('submit', { strokes: DOODLE, trap: 'T' });
  const first = await phase(tv, 'pitch', (s) => s.pitch.idx === 0);
  const pitcher = phones.find((p) => p.id === first.pitch.pid);
  await Promise.all([pitcher.call('pitchDone', { step: first.step }), pitcher.call('pitchDone', { step: first.step }), a.call('advance', { step: first.step })]);
  const second = await phase(tv, 'pitch', (s) => s.pitch.idx === 1);
  await new Promise((r) => setTimeout(r, 100));
  const now = await tv.next('state');
  assert.strictEqual(now.pitch.idx, 1, 'only one pitch was skipped');
  assert.strictEqual(now.step, second.step);
});

test('trap-tank: no view leaks a secret id, and nobody can vote or join as someone else', async (t) => {
  const { hub, room, tv, phones } = await toVote(t);
  const [a, b] = phones;
  const views = [await tv.next('state'), ...(await Promise.all(phones.map((p) => p.next('state'))))];
  for (const v of views) for (const p of phones) assert.ok(!JSON.stringify(v).includes(p.secret), 'secret ids stay on their own phone');
  // Joining with a public id read off the ballot doesn't take anyone over
  const thief = await connect(hub, SLUG, room);
  t.after(() => thief.close());
  assert.ok((await thief.call('join', { id: b.id })).error);
  assert.match((await a.call('vote', { pid: a.id })).error, /own/);
});

test('trap-tank: a phone that drops in the lobby keeps its place, and blank pads are refused', async (t) => {
  const { hub, room, tv, phones: [a, b, c] } = await lobby(t);
  a.close();
  await tv.next('state', (s) => s.players.find((p) => p.id === a.id)?.connected === false);
  const back = await connect(hub, SLUG, room);
  t.after(() => back.close());
  assert.strictEqual((await back.call('join', { id: a.secret })).id, a.secret, 'same player after a lobby drop');
  const st = await tv.next('state', (s) => s.players.every((p) => p.connected));
  assert.strictEqual(st.vipId, a.id, 'and still the VIP');
  await back.call('start');
  await back.call('advance');
  await phase(tv, 'draw');
  assert.match((await b.call('submit', { strokes: [{ c: -1, w: 30, p: [10, 10, 50, 50] }], trap: 'Ghost Trap' })).error, /Draw/, 'eraser-only is a blank pad');
  await b.call('draft', { trap: 'Name Only' });
  await back.call('submit', { strokes: DOODLE, trap: 'Real' });
  await c.call('submit', { strokes: DOODLE, trap: 'Also Real' });
  await back.call('advance');
  const pitch = await phase(tv, 'pitch');
  assert.strictEqual(pitch.pitch.total, 2, 'a named but empty pad is not pitched');
});

test('trap-tank: rooms open in classic, and only the VIP or the TV can switch to Christmas mode', async (t) => {
  const { hub, room, tv, phones: [a, b] } = await lobby(t);
  assert.strictEqual((await phase(tv, 'lobby')).theme, 'classic');
  assert.strictEqual((await phase(a, 'lobby')).theme, 'classic');

  assert.match((await b.call('theme', { theme: 'christmas' })).error, /VIP/);
  const visitor = await connect(hub, SLUG, room); // on the join screen, not a player yet
  t.after(() => visitor.close());
  assert.strictEqual((await visitor.next('theme')).theme, 'classic');
  assert.match((await visitor.call('theme', { theme: 'christmas' })).error, /VIP/);
  for (const theme of ['easter', '', null, 1, ['christmas'], '__proto__', undefined]) assert.ok((await a.call('theme', { theme })).error, `${theme} is refused`);
  assert.ok((await a.call('theme')).error);
  assert.strictEqual((await tv.next('state')).theme, 'classic');

  assert.ifError((await a.call('theme', { theme: 'christmas' })).error);
  for (const c of [tv, a, b]) await c.next('state', (s) => s.theme === 'christmas');
  await visitor.next('theme', (m) => m.theme === 'christmas'); // the join screen changes too
  assert.ifError((await tv.call('theme', { theme: 'classic' })).error);
  for (const c of [tv, a, b]) await c.next('state', (s) => s.theme === 'classic');
});

test('trap-tank: the theme deals its own content, holds through the game, a reload and play again', async (t) => {
  const { CONTENT } = require('../lib/content');
  const { hub, room, tv, phones: [a, b, c] } = await lobby(t);
  await tv.call('theme', { theme: 'christmas' });
  await a.call('settings', { rounds: 1 });
  await a.call('start');
  const brief = await phase(b, 'brief');
  assert.strictEqual(brief.theme, 'christmas');
  assert.ok(CONTENT.christmas.twists.includes(brief.twist));
  assert.ok(brief.mine.items.every((i) => CONTENT.christmas.items.includes(i)));
  assert.ok(CONTENT.christmas.rooms.some((r) => r.name === brief.mine.room.name && r.icon === brief.mine.room.icon));
  for (const who of [a, tv]) assert.match((await who.call('theme', { theme: 'classic' })).error, /Not now/);

  b.close();
  const back = await connect(hub, SLUG, room);
  t.after(() => back.close());
  await back.call('join', { id: b.secret });
  assert.strictEqual((await phase(back, 'brief')).theme, 'christmas');

  await a.call('advance');
  await phase(tv, 'draw');
  for (const p of [a, back, c]) await p.call('submit', { strokes: DOODLE, trap: 'T' });
  for (const next of ['pitch', 'pitch', 'pitch', 'vote', 'reveal']) { await phase(tv, next); await a.call('advance'); }
  await phase(tv, 'final');
  assert.match((await a.call('theme', { theme: 'classic' })).error, /Not now/);
  await a.call('again');
  assert.strictEqual((await phase(tv, 'lobby')).theme, 'christmas');
  assert.ifError((await a.call('theme', { theme: 'classic' })).error);
  await phase(tv, 'lobby', (s) => s.theme === 'classic');

  // Another room is untouched by any of it
  await a.call('theme', { theme: 'christmas' });
  const tv2 = await connect(hub, SLUG, await hub.createRoom(SLUG));
  t.after(() => tv2.close());
  await tv2.call('tv:hello');
  assert.strictEqual((await phase(tv2, 'lobby')).theme, 'classic');
});
