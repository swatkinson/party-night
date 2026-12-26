// The rules on a fake clock: no sockets, no waiting.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createEngine } = require('../lib/engine');
const { smudge } = require('../lib/smudge');
const { clean } = require('../lib/art');
const { createJudge, matchWords, ratingOf } = require('../lib/judge');
const C = require('../lib/content');
const cfg = require('../lib/config');
const { classic, christmas } = C.THEMES;

const LINE = [{ k: 's', c: 0, w: 10, p: [10, 10, 200, 200] }];
function open(players = 3, score = 2) {
  let now = 1000;
  const e = createEngine({ judge: async () => ({ score }), now });
  const ids = Array.from({ length: players }, (_, i) => e.join(null, 'Elf' + i).id);
  const go = (ms) => { for (const end = now + ms; now < end;) { now = Math.min(end, now + 200); e.tick(now); } };
  return { e, ids, go, now: () => now };
}
const shift = (n, score) => { const x = open(n, score); assert.ok(!x.e.start()?.error); x.e.advance(); x.go(3000); return x; };
const soonest = (x) => [...x.e.g.orders].sort((a, b) => a.expires - b.expires)[0];
const settle = async (x) => { for (let i = 0; i < 40 && x.e.g.phase !== 'gallery'; i++) { x.go(1000); await null; } };
const drain = async (x) => { while (x.e.g.phase === 'shift') x.go(1000); await settle(x); };

test('needs three workers, takes at most eight, and names are unique', () => {
  const { e } = open(2);
  assert.match(e.start().error, /at least 3/);
  assert.match(e.join(null, 'elf0').error, /already/);
  assert.ok(e.join(null, '  ').error);
  for (let i = 2; i < 8; i++) assert.ok(e.join(null, 'Elf' + i).id);
  assert.match(e.join(null, 'Ninth').error, /full/);
});

test('a toy goes draw, paint, wrap, and nobody can touch the same toy twice', async () => {
  const x = shift(3); const { e, ids: [a, b, c] } = x;
  assert.ok(e.claim(a, 'draw').ok);
  const o = e.order(e.player(a).job.order);
  assert.ok(e.claim(a, 'draw').error, 'one job at a time');
  assert.ok(e.ship(b, o.id, LINE).error, "can't ship someone else's toy");
  assert.ok(e.ship(a, o.id, LINE).ok);
  assert.strictEqual(o.stage, 'paint');
  assert.match(e.claim(a, 'paint').error, /already worked/);
  assert.deepStrictEqual(e.bins(a)[1], { station: 'paint', count: 1, open: false, arrived: undefined, expires: undefined });
  assert.ok(e.claim(b, 'paint').ok);
  assert.match(e.claim(c, 'paint').error, /grabbed/);
  e.ship(b, o.id, [{ k: 'f', c: 3, x: 5, y: 5 }]);
  assert.ok(e.claim(b, 'wrap').error);
  assert.ok(e.claim(c, 'wrap').ok);
  e.ship(c, o.id, '  A  nice   hat ');
  assert.strictEqual(o.stage, 'sack');
  assert.strictEqual(o.tag, 'A nice hat');
  await null; await null;
  assert.strictEqual(o.rating, 'great');
  assert.deepStrictEqual(o.workers.draw.name, 'Elf0');
});

test('bins hand out the toy whose kid will leave soonest', () => {
  const x = shift(3); x.go(10_000);
  const first = soonest(x);
  x.e.claim(x.ids[0], 'draw');
  assert.strictEqual(x.e.player(x.ids[0]).job.order, first.id);
});

test('a job has no clock of its own: the only limit is how long the kid will wait', () => {
  const x = shift(3); const [a] = x.ids;
  x.e.claim(a, 'draw');
  const o = x.e.order(x.e.player(a).job.order), { expires } = o;
  while (x.e.time() < expires - 2000) x.go(200);
  assert.strictEqual(x.e.player(a).job.order, o.id, 'still drawing');
  assert.ok(x.e.ship(a, o.id, LINE).ok);
  assert.strictEqual(o.expires, expires, 'the painter gets what is left, not a fresh start');
  x.go(3000);
  assert.strictEqual(o.stage, 'coal');
});

test('a shift opens with a pile of letters, and the floor never overflows', () => {
  for (const n of [3, 8]) {
    const x = shift(n); x.go(20_000);
    assert.ok(x.e.g.orders.length >= n * 2, `${x.e.g.orders.length} kids for ${n} elves`);
    for (let i = 0; i < 100; i++) { x.go(1000); assert.ok(x.e.active().length <= cfg.floorSpace(n)); }
  }
});

test('dropping out mid-job: a started toy ships, an untouched one goes back in the bin', () => {
  const x = shift(3); const [a, b] = x.ids;
  x.e.claim(a, 'draw'); x.e.claim(b, 'draw');
  const oa = x.e.order(x.e.player(a).job.order), ob = x.e.order(x.e.player(b).job.order);
  x.e.draft(a, oa.id, LINE);
  x.e.leave(a); x.e.leave(b);
  x.go(5000);
  assert.strictEqual(oa.by, a, 'a moment offline costs nothing');
  x.go(8000);
  assert.strictEqual(oa.stage, 'paint');
  assert.strictEqual(ob.stage, 'draw');
  assert.strictEqual(ob.by, null);
  assert.ok(!ob.touched.includes(b));
  assert.strictEqual(x.e.join(b).id, b, 'and they can come back');
});

test('a kid who runs out of patience takes the toy with them', () => {
  const x = shift(3); const [a] = x.ids;
  const o = soonest(x);
  while (x.e.time() < o.expires - 5000) x.go(200);
  x.e.claim(a, 'draw');
  x.go(6000);
  assert.strictEqual(o.stage, 'coal');
  assert.strictEqual(x.e.player(a).job, null);
  assert.match(x.e.player(a).notice.text, /gave up/);
  assert.ok(x.e.ship(a, o.id, LINE).error);
});

test('the gallery shows how far the coal kids\' toys got, half-done work included', async () => {
  const x = shift(3); const [a, b, c] = x.ids, PAINT = [{ k: 'f', c: 3, x: 5, y: 5 }];
  x.e.claim(a, 'draw'); const o = x.e.order(x.e.player(a).job.order); x.e.ship(a, o.id, LINE);
  x.e.claim(b, 'paint'); x.e.draft(b, o.id, PAINT);
  x.e.claim(c, 'draw'); const o2 = x.e.order(x.e.player(c).job.order); // never puts pen to paper
  await drain(x);
  const { kids } = x.e.g.steps.find((s) => s.type === 'coal'), of = (q) => kids.find((k) => k.kid === q.kid);
  assert.deepStrictEqual([of(o).reached, of(o).by.name, of(o).sketch, of(o).paint], ['paint', 'Elf1', LINE, PAINT]);
  assert.deepStrictEqual([of(o2).reached, of(o2).by.name, of(o2).sketch], ['draw', 'Elf2', null]);
  assert.ok(kids.some((k) => k.reached === 'draw' && !k.by));
});

test('a whole lazy game: only coal, a negative score, and the worst grade', async () => {
  const x = open(3); x.e.start();
  for (let s = 0; s < 3; s++) {
    assert.strictEqual(x.e.g.phase, 'intro');
    x.e.advance();
    await drain(x);
    const { g } = x.e, kids = g.results[s].kids;
    assert.strictEqual(kids, cfg.kidsIn(s, 3, .68 ** s), 'a disaster brings a smaller rush');
    assert.strictEqual(g.results[s].coal, kids, 'every kid in the shift turned up');
    assert.strictEqual(g.results[s].points, kids * -7);
    assert.deepStrictEqual(g.steps.map((t) => t.type), ['coal', 'score']);
    x.e.advance(); x.e.advance(); x.e.advance(); x.e.advance();
  }
  assert.strictEqual(x.e.g.phase, 'final');
  assert.strictEqual(x.e.g.final.title, "You're All Fired");
  assert.strictEqual(x.e.g.final.top, null);
  x.e.toLobby();
  assert.strictEqual(x.e.g.phase, 'lobby');
  assert.ok(!x.e.start()?.error, 'and it can be played again');
});

async function make(x, tag) {
  const [a, b, c] = x.ids;
  x.e.claim(a, 'draw'); const o = x.e.player(a).job.order;
  x.e.ship(a, o, LINE); x.e.claim(b, 'paint'); x.e.ship(b, o, []); x.e.claim(c, 'wrap'); x.e.ship(c, o, tag);
  await null; await null;
}
test('scoring, and the gallery waits for the button', async () => {
  const x = shift(3, 1);
  await make(x, 'hat'); await make(x, '');
  await drain(x);
  const { g } = x.e, r = g.results[0];
  assert.strictEqual(r.okay, 2);
  assert.strictEqual(r.points, 2 * 5 - 7 * r.coal);
  assert.strictEqual(r.okay + r.coal, r.kids);
  for (const toy of g.steps.filter((i) => i.type === 'toy')) {
    assert.ok(toy.reveal > 0 && !toy.give.includes('{'), toy.give);
    if (toy.tag) assert.match(toy.give.slice(toy.reveal), /^(an? )?hat/i, 'the drawing appears on the caption');
  }
  x.go(120_000);
  assert.strictEqual(g.step, 0, 'nothing moves by itself');
  x.e.advance({ step: 0, stage: 'playing' });
  assert.strictEqual(g.stage, 'done', 'first press jumps to the end of the animation');
  assert.ok(x.e.advance({ step: 0, stage: 'playing' }).stale, 'a late Skip does not jump past the toy');
  assert.strictEqual(g.step, 0);
  x.e.advance({ step: 0, stage: 'done' });
  assert.strictEqual(g.step, 1);
  assert.strictEqual(g.stage, 'playing');
  x.e.played(0); assert.strictEqual(g.stage, 'playing', 'an old "finished" is ignored');
  x.e.played(1); assert.strictEqual(g.stage, 'done');
});

test('a clean shift brings a bigger rush, a disaster a smaller one, within limits', () => {
  for (const n of [3, 5, 8]) for (const s of [1, 2]) {
    assert.ok(cfg.kidsIn(s, n, cfg.nextPace(1, 0)) >= cfg.kidsIn(s, n));
    assert.ok(cfg.patienceFor(s, n, cfg.nextPace(1, 0)) < cfg.patienceFor(s, n));
    assert.ok(cfg.kidsIn(s, n, cfg.nextPace(1, .8)) < cfg.kidsIn(s, n));
    assert.ok(cfg.kidsIn(s, n, 9) <= 45 && cfg.kidsIn(s, n, 0) >= 4);
  }
});

test('a judge that never answers does not hang the shift', async () => {
  let now = 0;
  const e = createEngine({ judge: () => new Promise(() => {}), now });
  const x = { e, ids: ['A', 'B', 'C'].map((n) => e.join(null, n).id), go: (ms) => { for (let i = 0; i < ms; i += 200) e.tick(now += 200); } };
  e.start(); e.advance(); x.go(200);
  await make(x, 'hat');
  await drain(x);
  assert.strictEqual(e.g.results[0].okay, 1);
});

test("every player's toy idea turns up in one game", async () => {
  const x = open(3); const ideas = Array.from({ length: 14 }, (_, i) => `A strange thing ${i}`);
  ideas.forEach((t, i) => assert.ok(x.e.submitToy(x.ids[i % 3], t).ok));
  assert.match(x.e.submitToy(x.ids[0], 'a STRANGE thing 3').error, /already/);
  assert.ok(x.e.submitToy(x.ids[0], '!!').error);
  x.e.start();
  const seen = new Set();
  for (let s = 0; s < 3; s++) {
    x.e.advance(); await drain(x);
    x.e.g.orders.forEach((o) => seen.add(o.toy));
    while (x.e.g.phase === 'gallery') x.e.advance();
  }
  for (const t of ideas) assert.ok(seen.has(t), t);
});

test('the VIP passes on only after a grace period', () => {
  const x = open(3); const [a, b] = x.ids;
  assert.strictEqual(x.e.g.vip, a);
  x.e.leave(a); x.go(5000);
  assert.strictEqual(x.e.g.vip, a);
  x.go(6000);
  assert.strictEqual(x.e.g.vip, b);
});

test('smudging hides letters without leaking them and keeps the word breaks', () => {
  for (const t of new Set([...classic.TOYS, ...christmas.TOYS])) for (const amount of [.3, .5, .72]) {
    const s = smudge(t, amount);
    const len = s.reduce((n, p) => n + (p.h || p.t.length), 0);
    assert.strictEqual(len, t.length);
    const hidden = s.reduce((n, p) => n + (p.h || 0), 0), letters = t.replace(/^(a|an)\s/i, '').replace(/[^a-z0-9]/gi, '').length;
    assert.ok(hidden >= 1 && Math.abs(hidden / letters - amount) < .15, `${t}: ${hidden}/${letters}`);
    assert.strictEqual(s.map((p) => p.t || '').join('').split(' ').length, t.split(' ').length);
  }
  assert.ok(smudge('Hat', .72).some((p) => p.t));
});

test('drawings from phones are rebuilt and limited', () => {
  assert.deepStrictEqual(clean('nope', 'draw'), []);
  assert.deepStrictEqual(clean([null, { k: 's' }, { k: 's', c: 5, w: 9999, p: [1.4, 2.6, 'x', 4, 1e9, -1e9], evil: 1 }], 'draw'), [{ k: 's', c: 0, w: 120, p: [1, 3, 1050, -50] }]);
  assert.deepStrictEqual(clean([{ k: 'f', c: 2, x: 5, y: 5 }], 'draw'), [], 'no paint bucket at the drawing station');
  assert.strictEqual(clean(Array(5000).fill(LINE[0]), 'draw').length, 400);
  assert.ok(clean([{ k: 's', c: 1, w: 9, p: Array(99999).fill(5) }], 'paint')[0].p.length <= 24000);
});

test('word matching, and the judge falls back to it', async () => {
  assert.strictEqual(matchWords("A dinosaur that's also a toaster", 'toaster dinosaur'), 2);
  assert.strictEqual(matchWords("A dinosaur that's also a toaster", 'dinosuar'), 1);
  assert.strictEqual(matchWords('A shark in a tutu', 'a sad hat'), 0);
  let calls = 0, answer = { r: { score: 1.6 } };
  const judge = createJudge({ jev: { ask: async () => { calls++; return answer; } } });
  assert.deepStrictEqual(await judge('A cat', 'zzz'), { score: 1.6, by: 'jev' });
  assert.strictEqual((await judge('A cat', '  !')).by, 'blank');
  assert.strictEqual(calls, 1, 'blank tags are never sent');
  answer = { r: { score: 7 } };
  assert.strictEqual((await judge('A cat', 'cat')).score, 2, 'clamped');
  answer = null;
  assert.deepStrictEqual(await judge('A cat', 'cat'), { score: 2, by: 'words' });
  assert.deepStrictEqual([0, .4, .6, 1.4, 1.6].map(ratingOf), ['bad', 'bad', 'okay', 'okay', 'great']);
});

test('lines read properly whatever people type', () => {
  assert.strictEqual(C.fill('I wanted {a toy}!', { toy: 'A shark' }), 'I wanted a shark!');
  assert.strictEqual(C.fill('Here is your {tag}! {A tag}!', { tag: 'the ugly hat.' }), 'Here is your ugly hat! The ugly hat!');
  assert.strictEqual(C.fill("It's {a tag}!", { tag: 'orange $& {toy}' }), "It's an orange $& {toy}!");
  for (const { TOYS } of [classic, christmas]) {
    assert.strictEqual(new Set(TOYS.map((t) => t.toLowerCase())).size, TOYS.length);
    assert.ok(TOYS.every((t) => t.length <= 60));
  }
});

// ---------- themes ----------
const FESTIVE = /christmas|xmas|santa|\belf\b|\belves\b|reindeer|sleigh|\bsled\b|snow|\bcoal\b|gingerbread|candy cane|nutcracker|wreath|stocking|mistletoe|ho ho|december|krampus|\bletters?\b|\bpresents?\b|\bgifts?\b|merry|jingle|[🎄🎅🎁⛄]/iu;
// Everything in a theme, words and code alike, as `path: value` lines
const flatten = (v, at = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flatten(x, `${at}.${k}`)) : [`${at}: ${v}`]);
// The shape of a theme: its keys, and how long each list is
const shape = (v) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, shape(x)])) : typeof v);
function browserThemes() {
  const window = {}, read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
  for (const f of ['paper.js', 'themes/classic.js', 'themes/christmas.js']) vm.runInNewContext(read(f), { window, document: {} });
  return window.Themes;
}

test('every new game is classic; the theme only changes in the lobby, and stays for the next game', async () => {
  const x = open(3);
  assert.strictEqual(x.e.g.theme, 'classic');
  for (const bad of ['Christmas', '', null, 5, {}, ['christmas'], '__proto__', 'constructor']) { assert.ok(x.e.setTheme(bad).error); assert.strictEqual(x.e.g.theme, 'classic'); }
  assert.ok(x.e.setTheme('christmas').ok);
  assert.match(x.e.join(null, 'elf0').error, /already/);
  x.e.start();
  assert.ok(x.e.setTheme('classic').error, 'not mid-game');
  for (let s = 0; s < 3; s++) { x.e.advance(); await drain(x); assert.ok(x.e.setTheme('classic').error); while (x.e.g.phase === 'gallery') x.e.advance(); }
  assert.strictEqual(x.e.g.final.title, 'You Ruined Christmas');
  assert.deepStrictEqual(x.e.g.final.shifts.map((r) => r.name), ['December 1st', 'Mid-December', 'Christmas Eve']);
  assert.ok(x.e.setTheme('classic').error);
  x.e.toLobby();
  assert.strictEqual(x.e.g.theme, 'christmas');
  assert.ok(x.e.setTheme('classic').ok);
});

test('both themes are complete and play the same', () => {
  const words = ({ SWAPS, ...rest }) => shape(rest);
  assert.deepStrictEqual(words(classic), words(christmas));
  assert.deepStrictEqual(classic.GRADES.map(([min]) => min), christmas.GRADES.map(([min]) => min));
  assert.strictEqual(classic.SHIFTS.length, cfg.SHIFTS.length);
  // Every swap replaces a real toy, and nothing else differs
  const swaps = Object.entries(classic.SWAPS);
  assert.ok(swaps.every(([from, to]) => christmas.TOYS.includes(from) && !christmas.TOYS.includes(to)));
  assert.strictEqual(classic.TOYS.filter((t) => !christmas.TOYS.includes(t)).length, swaps.length);
  for (const { DELIVER, DELIVER_BLANK } of [classic, christmas]) assert.ok([...DELIVER, ...DELIVER_BLANK].every((l) => l.indexOf('{') > 0), 'the drawing needs a word to appear on');
  // On screen, only the backdrops that move may differ, and what's under the hats
  const { live: a, ...one } = browserThemes().classic, { live: b, ...two } = browserThemes().christmas;
  const looks = (t) => shape({ ...t, cast: Object.keys(t.cast) });
  assert.deepStrictEqual(looks(JSON.parse(JSON.stringify(one, (_k, v) => (typeof v === 'function' ? 'function' : v)))), looks(JSON.parse(JSON.stringify(two, (_k, v) => (typeof v === 'function' ? 'function' : v)))));
  assert.ok(a && b);
});

test('the classic theme has no Christmas in it', () => {
  const { SWAPS, ...words } = classic;
  const screen = browserThemes().classic, html = ['tv.html', 'phone.html'].map((f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8').match(/<title>.*<\/title>/)[0]);
  const manifest = JSON.stringify(require('../game.json')), cover = fs.readFileSync(path.join(__dirname, '../cover.svg'), 'utf8').replace(/base64,[^)]*/, '');
  const saysFestive = [...flatten(words), ...flatten(screen.words), ...flatten(screen.stations), ...flatten(screen.back), ...flatten(screen.sound), screen.title, screen.tvTitle, ...html, manifest, cover].filter((l) => FESTIVE.test(l.slice(l.indexOf(':') + 1)));
  assert.deepStrictEqual(saysFestive, []);
  assert.ok(flatten(christmas).filter((l) => FESTIVE.test(l)).length > 50, 'and the check would notice');
});
