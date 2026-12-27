// Forgery's rules, played through lib/engine.js with a pretend clock.
const test = require('node:test');
const assert = require('node:assert');
const { game, ART } = require('./helpers');
const cfg = require('../lib/config');
const { createMatcher } = require('../lib/matcher');
const kinds = require('../lib/kinds');
const { key, tidy, you } = require('../lib/text');

// Plays everything to the end, voting at random, and returns the exhibits it saw
function playOut(G) {
  const { e, g, ids } = G, seen = [];
  G.until(() => {
    if (g.phase === 'create' && !G.busy) { G.busy = true; G.answer(); }
    if (g.phase !== 'create') G.busy = false;
    if (g.phase === 'vote') for (const id of ids) { const f = g.ex.frames.filter((x) => !x.by.includes(id)); const pick = f[Math.floor(Math.random() * f.length)].id; if (id === g.ex.artist) e.favourite(id, pick); else e.vote(id, pick); }
    if (g.phase === 'match') for (const id of ids) { const mine = g.master.frames.filter((f) => f.author !== id); mine.forEach((f, i) => e.match(id, { frame: f.id, n: e.player(mine[(i + 1) % mine.length].author).n })); e.matchDone(id); }
    if (g.phase === 'talk') { seen.push({ round: g.ex.round, artist: g.ex.artist }); e.next(g.seq); }
    if (g.phase === 'unveil' && g.master.shown) e.next(g.seq);
    return g.phase === 'final';
  }, 6_000_000);
  return seen;
}

for (const [n, length, collection, sketchbook] of [[3, 'full', 3, 3], [4, 'full', 4, 4], [5, 'full', 5, 5], [7, 'full', 4, 3], [8, 'full', 4, 4], [4, 'quick', 4, 0], [8, 'quick', 8, 0]]) {
  test(`forgery: a ${length} game with ${n} players has the right exhibits`, () => {
    const G = game(n, { settings: { length } });
    const seen = playOut(G);
    assert.strictEqual(seen.filter((x) => x.round === 'collection').length, collection);
    assert.strictEqual(seen.filter((x) => x.round === 'sketchbook').length, sketchbook);
    for (const id of G.ids) assert.strictEqual(seen.filter((x) => x.artist === id).length, n < 6 && length === 'full' ? 2 : 1);
    assert.strictEqual(G.g.catalogue.length, collection + sketchbook + n);
    assert.strictEqual(G.g.final.winners.length > 0, true);
    G.e.toLobby();
    assert.strictEqual(G.g.phase, 'lobby');
    assert.deepStrictEqual([G.g.catalogue, G.g.ex, G.g.master], [[], null, null], 'nothing people said is kept');
  });
}

test('forgery: fakes go from the fewest votes to the most, and the truth is always last', () => {
  const orders = new Set();
  for (let i = 0; i < 40; i++) {
    const G = game(8), { e, g } = G;
    G.answer(); G.phase('vote');
    const o = G.others(), truth = g.ex.truth.id;
    // o[0]'s fake gets 3 votes, o[1]'s and o[2]'s one each, the truth 2, the rest none
    e.vote(o[1], G.frameOf(o[0])); e.vote(o[2], G.frameOf(o[0])); e.vote(o[3], G.frameOf(o[0]));
    e.vote(o[0], G.frameOf(o[1])); e.vote(o[4], G.frameOf(o[2])); e.vote(o[5], truth); e.vote(o[6], truth);
    e.favourite(G.artist(), G.frameOf(o[3]));
    assert.strictEqual(g.phase, 'reveal');
    const s = g.ex.steps;
    assert.deepStrictEqual(s.map((x) => x.type), ['sweep', 'slash', 'slash', 'slash', 'stamp', 'ribbon', 'points']);
    assert.strictEqual(s[0].fakes.length, 4);
    assert.deepStrictEqual(new Set([s[1].frame, s[2].frame]), new Set([G.frameOf(o[1]), G.frameOf(o[2])]));
    assert.strictEqual(s[3].frame, G.frameOf(o[0]));
    assert.strictEqual(s[3].fell.length, 3);
    assert.strictEqual(s[4].frame, truth);
    assert.ok(s[1].pause < s[3].pause, 'pauses grow');
    orders.add(s[1].frame === G.frameOf(o[1]));
  }
  assert.strictEqual(orders.size, 2, 'ties go in random order');
});

test('forgery: points for finding, fooling, being found and the favourite fake', () => {
  const G = game(4), { e, g } = G;
  G.answer(); G.phase('vote');
  const [a, b, c] = G.others(), artist = G.artist();
  e.vote(a, g.ex.truth.id); e.vote(b, G.frameOf(a)); e.vote(c, G.frameOf(a)); e.favourite(artist, G.frameOf(c));
  assert.strictEqual(G.score(a), 0, 'no points before the stamp');
  G.phase('talk');
  assert.deepStrictEqual([artist, a, b, c].map(G.score), [50, 300, 0, 100]);
});

test('forgery: a forgery that matches the truth is not hung, and locks the vote for a bonus', () => {
  const G = game(4), { e, g } = G;
  G.phase('commission'); const artist = G.artist(), [a, b, c] = G.others();
  G.answer({ [artist]: 'Stealing a canoe!!', [a]: 'steal the canoes' }); G.phase('vote');
  assert.deepStrictEqual(g.ex.knew, [a]);
  assert.strictEqual(g.ex.frames.length, 4, 'a museum fake fills the gap');
  assert.strictEqual(g.ex.frames.filter((f) => f.type === 'museum').length, 1);
  assert.ok(e.vote(a, G.frameOf(b)).error);
  const museum = g.ex.frames.find((f) => f.type === 'museum').id;
  e.vote(b, museum); e.vote(c, g.ex.truth.id); e.favourite(artist, museum);
  assert.ok(g.ex.steps.some((s) => s.type === 'knew'));
  assert.deepStrictEqual(g.ex.steps.find((s) => s.type === 'stamp').found, [e.player(c).n], 'the match is kept for its own moment');
  G.phase('talk');
  assert.deepStrictEqual([artist, a, b, c].map(G.score), [100, 150, 0, 100], 'a museum fake scores nobody');
});

test('forgery: two forgeries that match share a frame, and both score', () => {
  const G = game(5), { e, g } = G;
  G.phase('commission'); const artist = G.artist(), [a, b, c, d] = G.others();
  G.answer({ [a]: 'a goose', [b]: 'Goose.' }); G.phase('vote');
  assert.strictEqual(g.ex.frames.length, 4);
  assert.strictEqual(G.frameOf(a), G.frameOf(b));
  assert.ok(e.vote(b, G.frameOf(a)).error, 'a shared frame is your own');
  e.vote(c, G.frameOf(a)); e.vote(d, G.frameOf(a)); e.vote(a, G.frameOf(c)); e.vote(b, G.frameOf(c)); e.favourite(artist, G.frameOf(b));
  G.phase('talk');
  assert.deepStrictEqual([a, b, c, d].map(G.score), [300, 300, 200, 0]);
});

test('forgery: Jev joins answers that mean the same, only when sure, and a late reply does nothing', async () => {
  const ask = (sure) => createMatcher({ jev: { ask: async (state, qs) => Object.fromEntries(Object.keys(qs).map((k) => { const [i, j] = k.slice(1).split('_'); return [k, { noul: [state['a' + i], state['a' + j]].sort().join('|') === 'nicking a kayak|stealing a canoe' ? sure : .3 }]; })) } });
  for (const [sure, knew] of [[.95, 1], [.6, 0]]) {
    const G = game(4, { matcher: ask(sure) });
    const artist = G.artist(), [a] = G.others();
    G.answer({ [artist]: 'stealing a canoe', [a]: 'nicking a kayak' });
    await new Promise(setImmediate);
    G.phase('vote');
    assert.strictEqual(G.g.ex.knew.length, knew);
  }
  let reply;
  const G = game(4, { matcher: () => new Promise((r) => { reply = r; }) });
  G.answer(); G.phase('vote');
  const before = JSON.stringify(G.g.ex.frames);
  reply([[0, 1], [1, 2]]);
  await new Promise(setImmediate);
  assert.strictEqual(JSON.stringify(G.g.ex.frames), before);
  assert.deepStrictEqual(G.g.ex.pairs, []);
  assert.deepStrictEqual(await createMatcher({ jev: { ask: async () => null } })('q', ['a', 'b']), [], 'no Jev, no matches');
});

test('forgery: one call to Jev per exhibit, small enough to send, with everything it needs', async () => {
  const calls = [];
  const m = createMatcher({ jev: { ask: async (state, qs) => { calls.push({ state, questions: qs }); return null; } } });
  await m('q'.repeat(120), Array(8).fill('x'.repeat(60)));
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(Object.keys(calls[0].questions).length, 28);
  assert.ok(JSON.stringify(calls[0]).length < 11_000, 'lib/jev.js refuses more than 12,000 characters');
});

test('forgery: no voting for your own, twice, as the artist, or too early', () => {
  const G = game(4), { e, g } = G;
  G.answer(); G.phase('hang');
  const [a, b] = G.others(), artist = G.artist();
  assert.ok(e.vote(a, g.ex.truth.id).error);
  G.phase('vote');
  assert.ok(e.vote(a, G.frameOf(a)).error);
  assert.ok(e.vote(a, 'nope').error);
  assert.ok(e.vote('stranger', g.ex.truth.id).error);
  assert.ok(!e.vote(a, G.frameOf(b))?.error);
  assert.ok(e.vote(a, g.ex.truth.id).error);
  assert.ok(e.vote(artist, G.frameOf(b)).error);
  assert.ok(e.favourite(artist, g.ex.truth.id).error);
  assert.ok(e.favourite(a, G.frameOf(b)).error);
  const ends = g.ends;
  e.extend();
  assert.strictEqual(g.ends, ends + 15_000);
  assert.ok(e.extend().error, 'one extension');
});

test('forgery: two swaps, only for the artist, and the clock accepts', () => {
  const G = game(4), { e, g } = G, artist = G.artist(), [a] = G.others(), first = g.ex.q.id;
  assert.ok(e.swap(a).error);
  e.swap(artist); const second = g.ex.q.id; e.swap(artist);
  assert.strictEqual(new Set([first, second, g.ex.q.id]).size, 3);
  assert.ok(e.swap(artist).error);
  assert.ok(e.accept(a).error);
  G.phase('create');
  assert.ok(g.at <= 40_000 + cfg.T.tutorial);
  assert.ok(e.swap(artist).error);
});

test('forgery: at time up, drafts are used; an empty artist gets one extension, then it is stolen', () => {
  let G = game(4), { e, g } = G;
  G.phase('create');
  const [a, b] = G.others();
  e.draft(a, { key: g.ex.key, value: 'half a thou' });
  G.submit(b, 'done');
  G.until(() => g.ex.extended);
  assert.strictEqual(g.phase, 'create');
  e.draft(G.artist(), { key: g.ex.key, value: 'Fine, a duck' });
  G.phase('vote');
  assert.deepStrictEqual(g.ex.frames.filter((f) => f.type !== 'museum').map((f) => f.value).sort(), ['done', 'fine, a duck', 'half a thou']);

  G = game(4); ({ e, g } = G);
  const artist = G.artist();
  G.phase('create'); G.phase('stolen');
  assert.ok(G.ids.every((id) => G.score(id) === 0));
  G.phase('commission');
  assert.notStrictEqual(G.artist(), artist);
});

test('forgery: a player who leaves is never waited for, and their exhibits are dropped', () => {
  const G = game(4), { e, g } = G;
  G.phase('create');
  const artist = G.artist();
  e.leave(artist);
  assert.strictEqual(g.phase, 'stolen');
  G.phase('commission'); G.phase('create');
  G.others().concat(G.artist()).forEach((id) => { if (id !== artist) G.submit(id, 'w' + id); });
  assert.strictEqual(g.phase, 'curate', 'nobody waited');
  G.phase('vote');
  const seen = [G.artist()];
  G.until(() => { if (g.phase === 'talk') e.next(); if (g.phase === 'commission') seen.push(g.ex.artist); return g.round === 'master'; }, 3_000_000);
  assert.ok(!seen.includes(artist));
});

test('forgery: a locked phone is waited for briefly, then not, and comes back as the same player', () => {
  const G = game(4), { e, g } = G;
  G.answer(); G.phase('vote');
  const [a, b, c] = G.others();
  e.vote(a, g.ex.truth.id); e.vote(b, g.ex.truth.id); e.favourite(G.artist(), G.frameOf(a));
  e.lost(c); G.go(10_000);
  assert.strictEqual(g.phase, 'vote');
  G.go(10_500);
  assert.strictEqual(g.phase, 'reveal');
  assert.strictEqual(e.join(c).id, c);
  assert.strictEqual(e.player(c).connected, true);
});

test('forgery: the Master Forgery matches, scores triple, and keeps the most disputed frame for last', () => {
  const G = game(4), { e, g } = G;
  g.queue = []; e.accept(G.artist()); G.phase('create'); e.leave('x'); g.ex.subs.set(G.artist(), 'x'); G.phase('talk'); e.next();
  assert.strictEqual(g.round, 'master');
  G.phase('create');
  const q = g.master.q.id; e.skipQuestion(); assert.notStrictEqual(g.master.q.id, q);
  const [a, b, c, d] = G.ids, base = G.ids.map(G.score);
  G.answer({ [a]: 'Pineapple on pizza', [b]: 'pineapple on a pizza.', [c]: 'naps', [d]: 'cats' });
  G.phase('match');
  const f = (id) => g.master.frames.find((x) => x.author === id).id, n = (id) => e.player(id).n;
  assert.deepStrictEqual(g.master.guesses.get(a), { [f(a)]: n(a) }, 'your own is filled in');
  assert.ok(e.match(a, { frame: f(a), n: n(b) }).error);
  assert.ok(e.match(a, { frame: f(b), n: n(a) }).error);
  assert.ok(e.match(a, { frame: f(b), n: 99 }).error);
  assert.ok(e.matchDone(a).error);
  const set = (id, m) => { for (const [x, y] of m) e.match(id, { frame: f(x), n: n(y) }); e.matchDone(id); };
  set(a, [[b, b], [c, d], [d, c]]);
  set(b, [[a, a], [c, c], [d, d]]);
  set(c, [[a, b], [b, a], [d, d]]); // the same answer: either author counts
  set(d, [[a, a], [b, c], [c, b]]);
  assert.strictEqual(g.phase, 'unveil');
  assert.deepStrictEqual(e.next()?.error, 'Not now', 'the guesses come first');
  const last = g.master.order[3], spread = (x) => new Set(x.guesses.map((y) => y.guess)).size;
  assert.ok(g.master.order.every((x) => spread(x) <= spread(last)));
  assert.strictEqual(last.author, c);
  G.until(() => { if (g.phase === 'unveil' && g.master.shown) { G.go(60_000); assert.ok(g.master.shown, 'waits for Next'); e.next(); } return g.phase === 'final'; });
  assert.deepStrictEqual(G.ids.map((id, i) => G.score(id) - base[i]), [300, 900 + 150, 900 + 300, 300 + 150]);
});

test('forgery: nothing moves on after the stamp until someone asks', () => {
  const G = game(3), { g, e } = G;
  G.answer(); G.phase('vote'); G.phase('talk');
  const seq = g.seq; G.go(900_000);
  assert.strictEqual(g.phase, 'talk');
  e.next(seq); assert.strictEqual(g.phase, 'commission');
  assert.strictEqual(e.next(seq), undefined, 'a second tap on an old screen does nothing');
  assert.strictEqual(g.phase, 'commission');
});

test('forgery: answers hang alike, and drawings are clamped', () => {
  assert.strictEqual(tidy('  THE Goose!!! '), 'the goose');
  assert.strictEqual(tidy('a‮b\u0000 c\n d'), 'ab c d');
  assert.strictEqual([...tidy('x'.repeat(5000))].length, 60);
  assert.strictEqual(kinds.text.clean('   '), null);
  assert.strictEqual(kinds.text.clean({ a: 1 }), null);
  assert.strictEqual(kinds.text.clean('?!'), '?!');
  for (const [a, b] of [['a dog', 'dogs'], ['Stealing cars', 'steal a car'], ['three cats', '3 cats'], ["i'd eat it", 'eat it']]) assert.strictEqual(key(a), key(b), `${a} = ${b}`);
  for (const [a, b] of [['rats', 'cats'], ['100 dogs', '200 dogs'], ['dog bites man', 'man bites dog']]) assert.notStrictEqual(key(a), key(b), `${a} ≠ ${b}`);
  const huge = kinds.art.clean(Array.from({ length: 5000 }, () => ({ c: 0, w: 1, p: Array.from({ length: 400 }, () => 5e9) })));
  assert.ok(huge.length <= cfg.STROKES_MAX);
  assert.ok(huge.reduce((n, s) => n + s.p.length, 0) <= cfg.POINTS_MAX * 2);
  assert.ok(huge[0].p.every((v, i) => v === (i % 2 ? 800 : 1000)));
  for (const bad of [null, 'x', {}, [], [null], [{ c: 9, w: 0, p: [1, 1] }], [{ c: 0, w: 0, p: ['a', 1] }], [{ c: 0, w: 0, p: [NaN, 1] }], [{ c: 0, w: 7, p: [1, 1] }]]) assert.strictEqual(kinds.art.clean(bad), null);
  assert.deepStrictEqual(kinds.art.clean([{ c: 1, w: 0, p: [1, 2, 3], extra: 'who made this' }]), [{ c: 1, w: 0, p: [1, 2] }], 'nothing extra gets through');
});

test('forgery: player-written questions talk to the artist as "you" where the grammar allows', () => {
  for (const [q, want] of [
    ['What would {name} do?', 'What would you do?'], ['What does {name} hate?', 'What do you hate?'], ["What's in {name}'s car?", "What's in your car?"],
    ['Is {name} a spy, or what?', 'Are you a spy, or what?'], ["{name}'s worst idea?", 'Your worst idea?'], ['Draw how {name} sleeps', 'Draw how {name} sleeps'], ['What if {name} wins?', 'What if {name} wins?'], ['Worst soup?', 'Worst soup?'],
  ]) assert.strictEqual(you(q), want);
});
