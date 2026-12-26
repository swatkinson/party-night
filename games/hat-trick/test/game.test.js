// Hat Trick: tests. They boot the hub with only this game and play it with fake phones and a fake TV.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');

const SLUG = 'hat-trick';
const THEMES = require('../public/themes');
const DECK_DIRS = { classic: path.join(__dirname, '..', 'deck', 'classic'), christmas: path.join(__dirname, '..', 'deck') };
const decks = Object.fromEntries(Object.entries(DECK_DIRS).map(([theme, dir]) => [theme,
  JSON.parse(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8')).map((c) => ({ ...c, bytes: fs.readFileSync(path.join(dir, c.file)) }))]));
const FESTIVE = /christmas|xmas|santa|\belfs?\b|\belves\b|snow|sleigh|jingle|candy|noel|reindeer|🎄|🎅|🎁|⛄|❄|🔔/i;

// The picture URL never names the anime, so the test works out the answer the way a cheater
// would have to: by downloading the picture and comparing it with the deck.
async function answerFor(hub, room, tvState, theme = 'classic') {
  const r = await hub.get(`/${SLUG}/${room}/${tvState.picture.url}`);
  assert.strictEqual(r.status, 200);
  const buf = Buffer.from(await r.arrayBuffer());
  const card = decks[theme].find((c) => c.bytes.equals(buf));
  assert.ok(card, 'the picture is in the ' + theme + ' deck');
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

// Width and height from a JPEG's frame header
function jpegSize(b) {
  for (let i = 2; i < b.length;) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc2) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return {};
}

for (const [theme, deck] of Object.entries(decks)) {
  test(`${theme} deck: every card has a picture, a title, a hat position and a source`, () => {
    assert.ok(deck.length >= 20, `more pictures than the longest game (have ${deck.length})`);
    const titles = new Set();
    for (const c of deck) {
      assert.ok(c.anime && !titles.has(c.anime), `unique anime title: ${c.anime}`);
      titles.add(c.anime);
      assert.ok(c.character, `${c.file} names the character`);
      assert.match(c.source, /^https:\/\//, `${c.file} has a source`);
      assert.deepStrictEqual(jpegSize(c.bytes), { h: c.h, w: c.w }, `${c.file} is the size deck.json says`);
      assert.ok(c.w <= 1280 && c.h <= 900, `${c.file} is at most 1280x900`);
      for (const k of ['x', 'y']) assert.ok(c.hat[k] >= 0 && c.hat[k] <= 1, `${c.file} hat.${k}`);
      assert.ok(c.hat.r > 0 && c.hat.r < 0.6, `${c.file} hat.r`);
      assert.ok(c.bytes.length < 400_000, `${c.file} is small`);
    }
  });
}

test('themes: both are complete, and classic has nothing festive', () => {
  assert.deepStrictEqual(Object.keys(THEMES), Object.keys(DECK_DIRS));
  assert.deepStrictEqual(Object.keys(THEMES.classic).sort(), Object.keys(THEMES.christmas).sort());
  for (const T of Object.values(THEMES)) {
    assert.strictEqual(new Set(T.icons).size, 4, 'one icon per answer');
    for (const v of Object.values(T)) assert.ok(typeof v === 'function' ? v(2) : v.length);
  }
  const words = Object.values(THEMES.classic).map((v) => (typeof v === 'function' ? v(1) + v(2) : String(v))).join('\n');
  assert.doesNotMatch(words, FESTIVE);
  assert.doesNotMatch(JSON.stringify(decks.classic.map(({ bytes, ...c }) => c)), FESTIVE);
  for (const f of ['game.json', 'cover.svg', 'public/tv.html', 'public/phone.html']) {
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), FESTIVE, f);
  }
  // The pages only mention Christmas for the switch itself
  for (const f of ['public/tv.js', 'public/phone.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/Christmas mode|'christmas'/g, ''), FESTIVE, f);
  }
});

test('themes: both sound kits have the same sounds', () => {
  const window = {};
  new Function('window', fs.readFileSync(path.join(__dirname, '..', 'public', 'sound.js'), 'utf8'))(window);
  const { classic, christmas } = window.SFX.kits;
  assert.deepStrictEqual(Object.keys(classic), Object.keys(christmas));
});

test('hat-trick: the VIP and the TV can switch the theme in the lobby; others and bad values are refused', async (t) => {
  const { hub, room, tv, phones: [ana, ben] } = await setupRoom(t, ['Ana', 'Ben']);
  assert.strictEqual((await tv.next('state', (s) => s.players.length === 2)).theme, 'classic', 'classic is the default');
  assert.ok((await ben.call('theme', { theme: 'christmas' })).error, 'not the VIP');
  const guest = await connect(hub, SLUG, room);
  t.after(() => guest.close());
  assert.ok((await guest.call('theme', { theme: 'christmas' })).error, 'not a player');
  for (const theme of ['easter', '', null, 1, ['christmas'], '__proto__', undefined]) {
    assert.ok((await ana.call('theme', { theme })).error, `rejects ${theme}`);
  }
  assert.ok((await ana.call('theme')).error);
  assert.ok(!(await ana.call('theme', { theme: 'christmas' })).error);
  const v = await tv.next('state', (s) => s.theme === 'christmas');
  assert.strictEqual(v.deckSize, decks.christmas.length);
  await ben.next('state', (s) => s.theme === 'christmas');
  await guest.next('theme', (s) => s.theme === 'christmas'); // the join screen follows too
  assert.ok(!(await tv.call('theme', { theme: 'classic' })).error);
  assert.strictEqual((await ana.next('state', (s) => s.theme === 'classic')).theme, 'classic');
});

test('hat-trick: Christmas mode uses the Christmas deck, is locked mid-game, and survives a reconnect and play again', async (t) => {
  const { hub, room, tv, phones: [ana] } = await setupRoom(t, ['Ana']);
  const room2 = await hub.createRoom(SLUG);
  const tv2 = await connect(hub, SLUG, room2);
  t.after(() => tv2.close());
  await ana.call('theme', { theme: 'christmas' });
  await ana.call('rounds', { rounds: 6 });
  await ana.call('start');
  assert.ok((await ana.call('theme', { theme: 'classic' })).error, 'not mid-game');
  assert.ok((await tv.call('theme', { theme: 'classic' })).error, 'not mid-game from the TV either');
  let phone = ana;
  for (let round = 1; round <= 6; round++) {
    await phone.call('next', { from: 'intro' });
    const g = await tv.next('state', (s) => s.phase === 'guess' && s.round === round);
    assert.strictEqual(g.theme, 'christmas');
    const choice = await answerFor(hub, room, g, 'christmas');
    if (round === 2) {
      ana.close();
      phone = await connect(hub, SLUG, room);
      t.after(() => phone.close());
      await phone.call('join', { id: ana.id });
      assert.strictEqual((await phone.next('state', (s) => s.phase === 'guess')).theme, 'christmas');
    }
    await phone.call('answer', { choice });
    await tv.next('state', (s) => s.phase === 'reveal' && s.round === round);
    await phone.call('next', { from: 'reveal' });
  }
  assert.strictEqual((await tv.next('state', (s) => s.phase === 'podium')).theme, 'christmas');
  assert.ok((await phone.call('theme', { theme: 'classic' })).error, 'not on the podium');
  await phone.call('start');
  assert.strictEqual((await tv.next('state', (s) => s.phase === 'intro' && s.round === 1)).theme, 'christmas');
  await phone.call('backToLobby');
  assert.strictEqual((await tv.next('state', (s) => s.phase === 'lobby')).theme, 'christmas');
  await tv2.call('tv:hello');
  assert.strictEqual((await tv2.next('state')).theme, 'classic', 'the other room is not affected');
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
