// Hat Trick: tests. They boot the hub with only this game and play it with fake phones and a fake TV.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');

const SLUG = 'hat-trick';
const DECK_DIR = path.join(__dirname, '..', 'deck');
const deck = JSON.parse(fs.readFileSync(path.join(DECK_DIR, 'deck.json'), 'utf8'));
const files = deck.map((c) => ({ ...c, bytes: fs.readFileSync(path.join(DECK_DIR, c.file)) }));

// The picture URL never names the anime, so the test works out the answer the way a cheater
// would have to: by downloading the picture and comparing it with the deck.
async function answerFor(hub, room, tvState) {
  const r = await hub.get(`/${SLUG}/${room}/${tvState.picture.url}`);
  assert.strictEqual(r.status, 200);
  const buf = Buffer.from(await r.arrayBuffer());
  const card = files.find((c) => c.bytes.equals(buf));
  assert.ok(card, 'the picture is one of the deck files');
  return tvState.choices.indexOf(card.anime);
}

async function setupRoom(t, names) {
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

test('deck: every card has a picture, a title and a hat position', () => {
  assert.ok(deck.length >= 15, `at least 15 pictures (have ${deck.length})`);
  const titles = new Set();
  for (const c of deck) {
    assert.ok(fs.existsSync(path.join(DECK_DIR, c.file)), c.file);
    assert.ok(c.anime && !titles.has(c.anime), `unique anime title: ${c.anime}`);
    titles.add(c.anime);
    assert.ok(c.w > 0 && c.h > 0, `${c.file} has a size`);
    for (const k of ['x', 'y']) assert.ok(c.hat[k] >= 0 && c.hat[k] <= 1, `${c.file} hat.${k}`);
    assert.ok(c.hat.r > 0 && c.hat.r < 0.6, `${c.file} hat.r`);
    assert.ok(fs.statSync(path.join(DECK_DIR, c.file)).size < 400_000, `${c.file} is small`);
  }
});

test('hat-trick: a full game with speed scoring, streaks and a double final round', async (t) => {
  const { hub, room, tv, phones: [ana, ben] } = await setupRoom(t, ['Ana', 'Ben']);
  const dup = await connect(hub, SLUG, room);
  t.after(() => dup.close());
  assert.match((await dup.call('join', { name: 'ana' })).error || '', /already/);
  assert.ok((await ben.call('start')).error, 'only the VIP can start');
  assert.ok((await ben.call('rounds', { rounds: 6 })).error, 'only the VIP picks rounds');
  assert.ok((await ana.call('rounds', { rounds: 7 })).error, 'rounds must be an offered option');
  await ana.call('rounds', { rounds: 6 });
  assert.ok(!(await ana.call('start')).error);

  const seen = new Set();
  let anaScore = 0;
  for (let round = 1; round <= 6; round++) {
    await tv.next('state', (s) => s.phase === 'intro' && s.round === round);
    assert.ok((await ana.call('answer', { choice: 0 })).error, 'no answering during the intro');
    await ben.call('next'); // not the VIP: ignored
    await ana.call('next');
    const g = await tv.next('state', (s) => s.phase === 'guess' && s.round === round);
    assert.strictEqual(g.answer, undefined, 'the TV is not told the answer while guessing');
    assert.strictEqual(g.choices.length, 4);
    assert.strictEqual(new Set(g.choices).size, 4, 'four different choices');
    const pg = await ben.next('state', (s) => s.phase === 'guess' && s.round === round);
    assert.strictEqual(pg.answer, undefined, 'phones are not told the answer while guessing');
    assert.ok(!seen.has(g.picture.url));
    seen.add(g.picture.url);

    const right = await answerFor(hub, room, g);
    assert.ok(right >= 0);
    assert.ok(!(await ana.call('answer', { choice: right })).error);
    assert.ok((await ana.call('answer', { choice: (right + 1) % 4 })).error, 'one answer per round');
    await ben.call('answer', { choice: (right + 1) % 4 });

    // Everyone answered, so the reveal comes early
    const r = await tv.next('state', (s) => s.phase === 'reveal' && s.round === round);
    assert.strictEqual(g.choices[right], r.answer.anime);
    const a = r.players.find((p) => p.name === 'Ana');
    const b = r.players.find((p) => p.name === 'Ben');
    assert.strictEqual(a.right, true);
    assert.strictEqual(b.right, false);
    assert.strictEqual(b.gained, 0);
    // Answered almost instantly, so close to the 1000 maximum, plus the streak bonus from round 3,
    // all doubled in the final round
    const base = a.gained / (round === 6 ? 2 : 1) - (round >= 3 ? 150 : 0);
    assert.ok(base >= 900 && base <= 1000, `round ${round}: speed points ${base}`);
    anaScore += a.gained;
    assert.strictEqual(a.score, anaScore);
    const pr = await ben.next('state', (s) => s.phase === 'reveal' && s.round === round);
    assert.strictEqual(pr.right, false);
    assert.strictEqual(pr.place, 2);
    await ana.call('next');
  }
  const end = await tv.next('state', (s) => s.phase === 'podium');
  const a = end.players.find((p) => p.name === 'Ana');
  assert.strictEqual(a.bestStreak, 6);
  assert.strictEqual(a.rightCount, 6);
  assert.strictEqual(end.picture, undefined);

  // Play again resets the scores
  await ana.call('start');
  const again = await tv.next('state', (s) => s.phase === 'intro' && s.round === 1);
  assert.ok(again.players.every((p) => p.score === 0));
});

test('hat-trick: bad input is rejected and an old picture link stops working', async (t) => {
  const { hub, room, tv, phones: [ana] } = await setupRoom(t, ['Ana']);
  const fresh = await connect(hub, SLUG, room);
  t.after(() => fresh.close());
  assert.match((await fresh.call('join', { name: '   ' })).error, /name/);
  assert.ok((await fresh.call('answer', { choice: 0 })).error, 'not a player');
  await ana.call('start');
  await ana.call('next');
  const g = await tv.next('state', (s) => s.phase === 'guess');
  for (const choice of [-1, 4, 1.5, '0', null]) assert.ok((await ana.call('answer', { choice })).error, `rejects ${choice}`);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/pic/nope`)).status, 404);
  await ana.call('answer', { choice: 0 });
  await tv.next('state', (s) => s.phase === 'reveal');
  await ana.call('next');
  await tv.next('state', (s) => s.phase === 'intro' && s.round === 2);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/${g.picture.url}`)).status, 404, 'last round\'s picture is gone');
});

test('hat-trick: a phone that drops mid-round comes back as the same player', async (t) => {
  const { hub, room, tv, phones: [ana, ben] } = await setupRoom(t, ['Ana', 'Ben']);
  await ana.call('start');
  await ana.call('next');
  const g = await tv.next('state', (s) => s.phase === 'guess');
  await ben.call('answer', { choice: await answerFor(hub, room, g) });
  ben.close();
  await tv.next('state', (s) => s.players.find((p) => p.name === 'Ben').connected === false);
  // Ana is the only one connected and has not answered, so the round keeps going
  const ben2 = await connect(hub, SLUG, room);
  t.after(() => ben2.close());
  assert.strictEqual((await ben2.call('join', { id: ben.id })).id, ben.id);
  const back = await ben2.next('state', (s) => s.phase === 'guess');
  assert.strictEqual(back.me.name, 'Ben');
  assert.ok(back.myAnswer != null, 'the answer survived the reconnect');
  await ana.call('answer', { choice: 0 });
  const r = await tv.next('state', (s) => s.phase === 'reveal');
  assert.strictEqual(r.players.find((p) => p.name === 'Ben').right, true);
  assert.strictEqual(r.players.length, 2);
});

test('hat-trick: late joiners jump in, and two rooms are independent', async (t) => {
  const { hub, room, tv, phones: [ana] } = await setupRoom(t, ['Ana']);
  const room2 = await hub.createRoom(SLUG);
  const tv2 = await connect(hub, SLUG, room2);
  await tv2.call('tv:hello');
  const zed = await connect(hub, SLUG, room2);
  t.after(() => [tv2, zed].forEach((s) => s.close()));
  await zed.call('join', { name: 'Ana' }); // same name is fine in another room
  await ana.call('start');
  await tv.next('state', (s) => s.phase === 'intro');
  const other = await tv2.next('state', (s) => s.players.length === 1);
  assert.strictEqual(other.phase, 'lobby');

  const late = await connect(hub, SLUG, room);
  t.after(() => late.close());
  assert.ok((await late.call('join', { name: 'Cal' })).id, 'late joiner gets in');
  const s = await tv.next('state', (x) => x.players.length === 2);
  assert.strictEqual(s.players.find((p) => p.name === 'Cal').score, 0);
});

test('hat-trick: lobby drop-outs can rejoin, one player per phone, a double "next" skips nothing', async (t) => {
  const { hub, room, tv, phones: [ana, ben] } = await setupRoom(t, ['Ana', 'Ben']);
  // A second join on the same phone returns the same player instead of a ghost
  assert.strictEqual((await ben.call('join', { name: 'Benny' })).id, ben.id);
  // Ana's phone locks in the lobby: she stays listed and comes back as the VIP with the same id
  ana.close();
  await tv.next('state', (s) => s.players.find((p) => p.name === 'Ana')?.connected === false);
  const ana2 = await connect(hub, SLUG, room);
  t.after(() => ana2.close());
  assert.strictEqual((await ana2.call('join', { id: ana.id })).id, ana.id);
  const lobby = await tv.next('state', (s) => s.players.every((p) => p.connected));
  assert.strictEqual(lobby.players.length, 2);
  // Someone who drops in the lobby and never returns is left out when the game starts
  ben.close();
  await tv.next('state', (s) => s.players.find((p) => p.name === 'Ben')?.connected === false);
  await ana2.call('start');
  const intro = await tv.next('state', (s) => s.phase === 'intro');
  assert.deepStrictEqual(intro.players.map((p) => p.name), ['Ana']);

  await ana2.call('next', { from: 'intro' });
  await tv.next('state', (s) => s.phase === 'guess');
  await ana2.call('answer', { choice: 0 });
  await tv.next('state', (s) => s.phase === 'reveal');
  assert.ok(!(await ana2.call('next', { from: 'reveal' })).error);
  assert.ok((await ana2.call('next', { from: 'reveal' })).error, 'the second tap is ignored');
  const r2 = await tv.next('state', (s) => s.round === 2);
  assert.strictEqual(r2.phase, 'intro', 'round 2 still shows its splash');
});
