// Taylor's Highly Specific Music Game — tests. A fake TV says each song is ready (no audio is fetched),
// fake phones answer, and the timings are shrunk so a whole game takes a second or two.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const game = require('../server');
const SONGS = require('../songs.json');

Object.assign(game.timing, { intro: 40, load: 3000, guess: 4000, ladderSteps: [300, 300, 300, 300, 300, 300], ladderGap: 100, mashup: 4000, reveal: 40, scores: 40, allIn: 20 });

const SLUG = 'taylor';
const byId = new Map(SONGS.map((s) => [s.id, s]));
// Which option indexes are right, worked out the way a cheater can't: from the ids only the TV gets
const rightOf = (tvState) => tvState.play.ids.map((id) => tvState.options.findIndex((o) => o.title === byId.get(id).title && o.artist === byId.get(id).artist));

async function setupRoom(hub, names = ['Ana', 'Ben']) {
  const room = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, room);
  await tv.call('tv:hello');
  await tv.call('tv:audio', { on: true });
  const phones = [];
  for (const name of names) {
    const p = await connect(hub, SLUG, room);
    p.id = (await p.call('join', { name })).id;
    assert.ok(p.id, 'joined ' + name);
    phones.push(p);
  }
  return { room, tv, phones };
}

// The TV reports ready for the next song; resolves with the TV's guess state
async function nextSong(tv) {
  const { token } = await tv.next('state', (s) => s.phase === 'loading' && s.token > (tv.lastToken || 0));
  tv.lastToken = token;
  await tv.call('tv:ready', { token });
  return tv.next('state', (s) => s.phase === 'guess' && s.token === token);
}

test('taylor: a quick game plays through every round to the podium', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { tv, phones: [a, b] } = await setupRoom(hub);
  t.after(() => [tv, a, b].forEach((s) => s.close()));

  assert.match((await b.call('start')).error || '', /VIP/);
  assert.match((await b.call('settings', { length: 'quick' })).error || '', /VIP/);
  await a.call('settings', { length: 'quick', era: 'late' });
  assert.ok((await a.call('start')).ok);

  const rounds = game.LENGTHS.quick.rounds;
  let expectA = 0;
  for (let r = 0; r < rounds.length; r++) {
    const per = rounds[r] === 'mashup' ? 2 : 3;
    for (let q = 0; q < per; q++) {
      const g = await nextSong(tv);
      assert.strictEqual(g.round.key, rounds[r]);
      const right = rightOf(g);
      assert.ok(right.every((i) => i >= 0), 'the answer is among the options');
      // Phones see the options but never which is right
      const ps = await a.next('state', (s) => s.phase === 'guess' && s.token === g.token);
      assert.deepStrictEqual(ps.options, g.options);
      assert.strictEqual(ps.correct, null);
      assert.ok(!JSON.stringify(ps).includes(String(g.play.ids[0])), 'phones never get the track id');
      for (const id of g.play.ids) assert.ok(byId.get(id).year >= 2015, 'late-2010s era only');
      const wrong = [...g.options.keys()].filter((i) => !right.includes(i));
      if (right.length === 2) {
        assert.match((await a.call('answer', { choice: right[0], token: g.token })).error, /two/);
        assert.ok((await a.call('answer', { choices: right, token: g.token })).ok);
        assert.ok((await b.call('answer', { choices: wrong.slice(0, 2), token: g.token })).ok);
      } else {
        assert.ok((await a.call('answer', { choice: right[0], token: g.token })).ok);
        assert.ok((await b.call('answer', { choice: wrong[0], token: g.token })).ok);
      }
      const rev = await tv.next('state', (s) => s.phase === 'reveal' && s.token === g.token);
      assert.deepStrictEqual([...rev.answer.correct].sort(), [...right].sort());
      const pa = rev.players.find((p) => p.name === 'Ana');
      const pb = rev.players.find((p) => p.name === 'Ben');
      assert.ok(pa.gained > 100, 'right answers score');
      assert.strictEqual(pb.gained, 0, 'wrong answers score nothing');
      assert.strictEqual(rev.answer.first.name, 'Ana');
      expectA += pa.gained;
      assert.strictEqual(pa.score, expectA);
      if (rounds[r] === 'ladder') assert.strictEqual(pa.gained, 1000 + 100, 'locked in on the first clip: full points + first bonus');
      if (rounds[r] === 'mashup') assert.ok(pa.gained > 1000, 'two songs: double points');
    }
  }
  const fin = await tv.next('state', (s) => s.phase === 'final');
  assert.strictEqual(fin.final.podium[0].name, 'Ana');
  assert.ok(fin.final.awards.length >= 1);
  const pf = await a.next('state', (s) => s.phase === 'final');
  assert.strictEqual(pf.me.rank, 1);
  // Play again resets the scores
  await a.call('start');
  const again = await tv.next('state', (s) => s.phase === 'intro');
  assert.ok(again.players.every((p) => p.score === 0));
});

test('taylor: rejects bad input and enforces the TV sound', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const room = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, room, { timeout: 8000 }); // waits out a whole song below
  await tv.call('tv:hello');
  const a = await connect(hub, SLUG, room);
  const b = await connect(hub, SLUG, room);
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  assert.ok((await a.call('join', { name: '  Ana  ' })).id);
  assert.match((await b.call('join', { name: 'ANA' })).error, /already/);
  assert.match((await b.call('join', { name: '   ' })).error, /name/);
  assert.ok((await b.call('join', { name: 'Ben' })).id);

  assert.match((await a.call('start')).error, /sound/);
  await tv.call('tv:audio', { on: true });
  assert.match((await a.call('answer', { choice: 0, token: 1 })).error, /late/i, 'no answers in the lobby');
  await a.call('settings', { length: 'nope', era: 'nope' });
  const lobby = await tv.next('state', (s) => s.phase === 'lobby');
  assert.deepStrictEqual(lobby.settings, { length: 'standard', era: 'all' });
  await a.call('start');
  assert.match((await b.call('advance')).error, /VIP/);
  const g = await nextSong(tv);
  assert.match((await tv.call('tv:ready', { token: g.token })).error, /Stale/, 'ready twice does nothing');
  assert.match((await a.call('answer', { choice: 0, token: g.token - 1 })).error, /late/i, 'old token');
  assert.match((await a.call('answer', { choice: 9 })).error, /late/i, 'missing token');
  assert.match((await a.call('answer', { choice: 9, token: g.token })).error, /Pick/);
  assert.match((await a.call('answer', { choice: '1', token: g.token })).error, /Pick/);
  assert.ok((await a.call('answer', { choice: 1, token: g.token })).ok);
  assert.match((await a.call('answer', { choice: 2, token: g.token })).error, /already/);
  assert.match((await a.call('settings', { length: 'quick' })).error, /Not during/);
  // Phones can't pretend to be the TV
  assert.match((await b.call('tv:ready', { token: g.token })).error, /Stale/);
  // Ben never answers: the timer still ends the song
  const rev = await tv.next('state', (s) => s.phase === 'reveal');
  assert.strictEqual(rev.players.find((p) => p.name === 'Ben').gained, 0);
  await a.call('backToLobby');
  await tv.next('state', (s) => s.phase === 'lobby');
});

test('taylor: a phone that drops mid-song rejoins as the same player', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { room, tv, phones: [a, b] } = await setupRoom(hub);
  t.after(() => [tv, a, b].forEach((s) => s.close()));
  await a.call('start');
  let g = await nextSong(tv);
  const right = rightOf(g);
  await b.call('answer', { choice: right[0], token: g.token });
  b.close();
  // With Ben gone, Ana is the only one left to answer, so it ends as soon as she does
  await a.call('answer', { choice: right[0], token: g.token });
  const rev = await tv.next('state', (s) => s.phase === 'reveal');
  const benScore = rev.players.find((p) => p.name === 'Ben').score;
  assert.ok(benScore > 0);
  g = await nextSong(tv);
  const b2 = await connect(hub, SLUG, room);
  t.after(() => b2.close());
  assert.strictEqual((await b2.call('join', { id: b.id })).id, b.id);
  const st = await b2.next('state', (s) => s.phase === 'guess');
  assert.strictEqual(st.me.name, 'Ben');
  assert.strictEqual(st.me.score, benScore);
  assert.strictEqual(st.options.length, 4);
  const players = (await tv.next('state', (s) => s.players.every((p) => p.connected))).players;
  assert.strictEqual(players.length, 2);
  // Late joiners can jump in mid-game
  const c = await connect(hub, SLUG, room);
  t.after(() => c.close());
  assert.ok((await c.call('join', { name: 'Cal' })).id);
  assert.ok((await c.call('answer', { choice: 0, token: g.token })).ok);
});

test('taylor: a song the TV cannot load is swapped for a spare', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { tv, phones: [a] } = await setupRoom(hub, ['Ana']);
  t.after(() => [tv, a].forEach((s) => s.close()));
  await a.call('start');
  const first = await tv.next('state', (s) => s.phase === 'loading');
  await tv.call('tv:failed', { token: first.token });
  const swapped = await tv.next('state', (s) => s.phase === 'loading' && s.token > first.token);
  assert.notDeepStrictEqual(swapped.play.ids, first.play.ids);
  assert.strictEqual(swapped.round.q, 1, 'still the first song of the round');
});

test('taylor: two rooms run separate games', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const one = await setupRoom(hub, ['Ana']);
  const two = await setupRoom(hub, ['Zed']);
  t.after(() => [one.tv, two.tv, ...one.phones, ...two.phones].forEach((s) => s.close()));
  assert.notStrictEqual(one.room, two.room);
  await one.phones[0].call('start');
  await one.tv.next('state', (s) => s.phase === 'intro');
  const other = await two.tv.next('state', (s) => s.phase === 'lobby');
  assert.deepStrictEqual(other.players.map((p) => p.name), ['Zed']);
  const st = await two.tv.next('state');
  assert.strictEqual(st.phase, 'lobby');
});

test('taylor: the song list is all 2010s and the media routes only serve listed songs', async (t) => {
  assert.ok(SONGS.length >= 150, `${SONGS.length} songs`);
  for (const s of SONGS) {
    assert.ok(s.year >= 2010 && s.year <= 2019, `${s.title} is from the 2010s`);
    assert.ok(Number.isInteger(s.id) && s.title && s.artist);
  }
  assert.strictEqual(new Set(SONGS.map((s) => s.id)).size, SONGS.length, 'no duplicate tracks');
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const room = await hub.createRoom(SLUG);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/audio/123`)).status, 404);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/art/..%2F..%2Fetc`)).status, 404);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/tv`)).status, 200);
  assert.strictEqual((await hub.get(`/${SLUG}/${room}/`)).status, 200);
});
