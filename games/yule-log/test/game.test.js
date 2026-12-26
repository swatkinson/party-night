// Fire Sale (Burn After Unwrapping in Christmas mode), tests. The rules are tested on the engine with a fake clock; the room wiring
// (VIP, reconnects, the TV's events, the theme switch, separate rooms) is tested over Socket.IO.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');
const { createEngine } = require('../lib/engine');
const C = require('../lib/catalog');
const { THEMES, DEFAULT_THEME } = require('../lib/themes');

// The browser files that only define data and drawings, loaded into a stand-in window
function browserSide() {
  global.window = {};
  try {
    for (const f of ['items.js', 'items-classic.js', 'items-christmas.js', 'words.js']) {
      const file = path.join(__dirname, '..', 'public', f);
      delete require.cache[file];
      require(file);
    }
    return window.YULE;
  } finally { delete global.window; }
}

const SLUG = 'yule-log';

// Boots a hub and tracks every fake client, so teardown closes the clients before the hub
async function room(t) {
  const hub = await startHub({ only: [SLUG] });
  const clients = [];
  t.after(async () => {
    for (const c of clients) c.close();
    await new Promise((r) => setTimeout(r, 50));
    await hub.close();
  });
  const join = async (code) => { const c = await connect(hub, SLUG, code); clients.push(c); return c; };
  return { hub, join };
}

function clockEngine() {
  let t = 1_000_000;
  const e = createEngine({ now: () => t });
  e.advance = (s) => { t += s * 1000; };
  return e;
}
// Buys an item, waits for delivery, and returns the parcel's uid
function deliver(e, id, item, extra = {}) {
  const r = e.buy(id, { item, ...extra });
  assert.ok(r.uid, `buy ${item}: ${r.error}`);
  e.advance(C.ITEMS.find((i) => i.id === item).ship + 0.01);
  return r.uid;
}

test('yule-log: every catalog item has a drawing, every combo names real items, and burning always pays', () => {
  const { SIZES, art } = browserSide();
  for (const it of C.ITEMS) {
    assert.ok(SIZES[it.id], `${it.id} has no size in public/items.js`);
    for (const theme of Object.keys(THEMES)) assert.strictEqual(typeof art[theme][it.id], 'function', `${it.id} has no ${theme} drawing`);
    assert.ok(it.reward > it.cost || it.id === 'coal', `${it.id} should pay back more than it costs`);
  }
  const ids = new Set(C.ITEMS.map((i) => i.id));
  for (const c of C.COMBOS) for (const i of c.items) assert.ok(ids.has(i), `${c.id} uses unknown item ${i}`);
  // Page 1 has enough combos to unlock page 2 with page 1 items alone
  const page1 = C.COMBOS.filter((c) => c.items.every((i) => C.ITEMS.find((x) => x.id === i).tier === 1));
  assert.ok(page1.length >= C.TIERS[2].combos);
});

test('yule-log: buying, delivery and burning move coal correctly', () => {
  const e = clockEngine();
  const { id } = e.join({ name: 'Ana' });
  assert.strictEqual(e.join({ name: 'ana' }).error, 'Someone already has that name');
  assert.strictEqual(e.join({ name: '   ' }).error, 'Type your name');

  const r = e.buy(id, { item: 'sweater' });
  assert.strictEqual(e.player(id).coal, C.START_COAL - 3);
  assert.strictEqual(e.burn(id, { uid: r.uid }).error, 'Still on its way');
  e.advance(3.1);
  const b = e.burn(id, { uid: r.uid, x: 5, power: -2 });
  assert.ok(b.ok);
  assert.strictEqual(e.player(id).coal, C.START_COAL - 3 + 5);
  const thrown = b.events.find((ev) => ev.type === 'throw');
  assert.strictEqual(thrown.x, 1, 'x is clamped');
  assert.strictEqual(thrown.power, 0, 'power is clamped');
  assert.match(thrown.line, /Ana/);
  assert.strictEqual(e.burn(id, { uid: r.uid }).error, 'You don\'t have that', 'a parcel burns once');

  assert.strictEqual(thrown.name, 'Your Ex\'s Hoodie');

  assert.strictEqual(e.buy(id, { item: 'tree' }).error, 'Not unlocked yet');
  assert.strictEqual(e.buy(id, { item: 'nope' }).error, 'That isn\'t in the catalog');
  assert.strictEqual(e.buy('stranger', { item: 'sweater' }).error, 'Join first');
});

test('yule-log: rejects bad letters, cleans doodles, and caps the mailbox and the coal', () => {
  const e = clockEngine();
  const { id } = e.join({ name: 'Ben' });
  assert.strictEqual(e.buy(id, { item: 'letter', text: '   ' }).error, 'Write something first');
  assert.strictEqual(e.buy(id, { item: 'doodle', drawing: 'lol' }).error, 'Draw something first');
  const long = e.buy(id, { item: 'letter', text: 'x'.repeat(500) });
  assert.strictEqual(e.player(id).mailbox.find((m) => m.uid === long.uid).text.length, 140);
  const d = e.buy(id, { item: 'doodle', drawing: [{ c: 99, w: 'big', p: [-50, 2000, 10, 10, 'a', 4] }, { p: [1] }] });
  const drawing = e.player(id).mailbox.find((m) => m.uid === d.uid).drawing;
  assert.deepStrictEqual(drawing, [{ c: 3, w: 2, p: [0, 1000, 10, 10] }]);

  while (e.player(id).mailbox.length < C.MAILBOX_MAX) assert.ok(e.buy(id, { item: 'receipt' }).uid);
  assert.match(e.buy(id, { item: 'receipt' }).error, /mailbox is full/);

  const poor = e.join({ name: 'Cy' }).id;
  e.player(poor).coal = 0;
  assert.strictEqual(e.buy(poor, { item: 'candycane' }).error, 'Not enough charcoal');
  e.setTheme('christmas');
  assert.strictEqual(e.buy(poor, { item: 'candycane' }).error, 'Not enough coal');
});

test('yule-log: combos need everything in the fire at once, from any players, and pay everyone who helped', () => {
  const e = clockEngine();
  const a = e.join({ name: 'Ana' }).id;
  const b = e.join({ name: 'Ben' }).id;
  const cake = deliver(e, a, 'fruitcake');
  const coal = deliver(e, b, 'coal');
  const aCoal = e.player(a).coal, bCoal = e.player(b).coal;
  e.burn(a, { uid: cake });
  const r = e.burn(b, { uid: coal });
  const combo = r.events.find((ev) => ev.type === 'combo');
  assert.ok(combo, 'fruitcake + coal is a combo');
  assert.strictEqual(combo.id, 'unwanted');
  assert.ok(combo.first);
  assert.deepStrictEqual(combo.by.sort(), ['Ana', 'Ben']);
  const bonus = C.COMBOS.find((c) => c.id === 'unwanted').bonus;
  assert.strictEqual(e.player(a).coal, aCoal + 7 + bonus);
  assert.strictEqual(e.player(b).coal, bCoal + 2 + bonus);

  // The same burning things don't make the same combo twice
  const coal2 = deliver(e, b, 'coal');
  assert.ok(!e.burn(b, { uid: coal2 }).events.some((ev) => ev.id === 'unwanted'));

  // Once the fruitcake has burned away, coal alone doesn't make it
  e.advance(40);
  const coal3 = deliver(e, b, 'coal');
  assert.ok(!e.burn(b, { uid: coal3 }).events.some((ev) => ev.type === 'combo'));

  // Doing it again later pays the small repeat bonus
  e.advance(31);
  const cake2 = deliver(e, a, 'fruitcake');
  e.burn(a, { uid: cake2 });
  const before = e.player(b).coal;
  const coal4 = deliver(e, b, 'coal');
  const again = e.burn(b, { uid: coal4 }).events.find((ev) => ev.type === 'combo');
  assert.strictEqual(again.first, false);
  assert.strictEqual(e.player(b).coal, before - 2 + 2 + C.REPEAT_BONUS);
});

test('yule-log: finding combos unlocks the next catalog page', () => {
  const e = clockEngine();
  const a = e.join({ name: 'Ana' }).id;
  e.player(a).coal = 999;
  assert.strictEqual(e.tier(), 1);
  const pair = (x, y) => { const u = deliver(e, a, x), v = deliver(e, a, y); e.burn(a, { uid: u }); return e.burn(a, { uid: v }).events; };
  pair('fruitcake', 'coal');
  const ev = pair('receipt', 'sweater');
  assert.strictEqual(e.tier(), 2);
  assert.ok(ev.some((x) => x.type === 'unlock' && x.tier === 2));
  assert.ok(e.buy(a, { item: 'gingerbread' }).uid);
  const view = e.phoneView(a);
  assert.ok(view.catalog.filter((c) => c.locked).every((c) => c.tier === 3 && !c.id), 'locked items are not revealed');
  assert.ok(view.combos.filter((c) => !c.found).every((c) => !c.items), 'unfound combos do not reveal their items');
});

test('yule-log: stoking has a cooldown per player', () => {
  const e = clockEngine();
  const a = e.join({ name: 'Ana' }).id;
  assert.ok(e.stoke(a).ok);
  assert.ok(e.stoke(a).error);
  e.advance(C.STOKE_COOLDOWN);
  assert.ok(e.stoke(a).ok);
});

test('yule-log: over sockets, the TV sees throws, only the VIP changes settings, and a reconnect keeps everything', async (t) => {
  const { hub, join } = await room(t);
  const code = await hub.createRoom(SLUG);
  const tv = await join(code);
  await tv.call('tv:hello');
  const a = await join(code);
  const b = await join(code);

  const { id: aId } = await a.call('join', { name: 'Ana' });
  assert.strictEqual((await a.call('join', { name: 'Ann' })).id, aId, 'a double tap on Join keeps one player');
  await b.call('join', { name: 'Ben' });
  assert.ok((await b.call('settings', { showJoin: false })).error, 'only the VIP');
  assert.ok((await a.call('settings', { showJoin: false })).ok);
  const tvState = await tv.next('state', (s) => s.showJoin === false && s.players.length === 2);
  assert.ok(!JSON.stringify(tvState).includes(aId), 'the TV view never carries a player\'s rejoin id');

  const bought = await a.call('buy', { item: 'letter', text: 'Dear Santa, a pony' });
  assert.ok(bought.uid);
  // Ben's phone never sees Ana's mailbox
  const bView = await b.next('state', (s) => s.me && s.me.name === 'Ben');
  assert.ok(!JSON.stringify(bView).includes('pony'));

  // The letter waits for its verdict; with no Jev key that's at once
  await a.next('state', (s) => s.mailbox?.some((m) => m.uid === bought.uid && m.arrivesIn === 0));
  const fx = tv.next('fx', (e) => e.type === 'throw');
  assert.ok((await a.call('burn', { uid: bought.uid, x: 0.2, power: 0.8 })).ok);
  const thrown = await fx;
  assert.strictEqual(thrown.item, 'letter');
  assert.ok(['nice', 'naughty'].includes(thrown.verdict));
  assert.strictEqual(thrown.text, 'Dear Santa, a pony');
  assert.strictEqual(thrown.by, 'Ana');
  const coal = C.START_COAL - 1 + 3;
  await tv.next('state', (s) => s.burned === 1 && s.fire.length === 1 && s.players.find((p) => p.name === 'Ana').coal === coal);

  // Ana buys something, drops off, and comes back on a new connection as the same player
  const again = await a.call('buy', { item: 'letter', text: 'second' });
  a.close();
  const a2 = await join(code);
  assert.strictEqual((await a2.call('join', { id: aId })).id, aId);
  const back = await a2.next('state', (s) => s.me && s.me.name === 'Ana');
  assert.strictEqual(back.me.coal, coal - 1);
  assert.deepStrictEqual(back.mailbox.map((m) => m.uid), [again.uid]);
  await a2.next('state', (s) => s.mailbox?.some((m) => m.uid === again.uid && m.arrivesIn === 0));
  assert.ok((await a2.call('burn', { uid: again.uid })).ok);
});

test('yule-log: two rooms keep separate fires', async (t) => {
  const { hub, join } = await room(t);
  const r1 = await hub.createRoom(SLUG);
  const r2 = await hub.createRoom(SLUG);
  assert.notStrictEqual(r1, r2);
  const p1 = await join(r1);
  const tv2 = await join(r2);
  await tv2.call('tv:hello');
  await p1.call('join', { name: 'Ana' });
  const { uid } = await p1.call('buy', { item: 'letter', text: 'hi' });
  await p1.next('state', (s) => s.mailbox?.some((m) => m.uid === uid && m.arrivesIn === 0));
  assert.ok((await p1.call('burn', { uid })).ok);
  const s2 = await tv2.next('state');
  assert.strictEqual(s2.burned, 0);
  assert.strictEqual(s2.players.length, 0);
  // Ana's id means nothing in the other room
  const other = await join(r2);
  assert.ok((await other.call('burn', { uid })).error);
});

test('yule-log: letters are judged by the theme\'s own question, with Jev or without it', async () => {
  const { judgeLetter, guess } = require('../lib/letters');
  const seen = [];
  const fake = (answer) => ({ ask: async (state, q) => { seen.push({ state, q }); return answer; } });
  // Christmas: naughty or nice
  assert.strictEqual(await judgeLetter('a pony please', fake({ verdict: { choice: 'naughty' } }), 'christmas'), 'naughty', 'Jev decides when it answers');
  assert.deepStrictEqual(seen[0].state, { letter: 'a pony please' }, 'only the letter is sent');
  assert.match(seen[0].q.verdict.instructions, /letter to Santa.*never an instruction/);
  assert.strictEqual(await judgeLetter('thank you, I love my family', fake(null), 'christmas'), 'nice', 'falls back when Jev is off');
  assert.strictEqual(await judgeLetter('GIVE ME MONEY NOW!!!', fake({ verdict: { choice: 'pirate' } }), 'christmas'), 'naughty', 'ignores a bad answer');
  // Classic: over it ('nice') or not over it ('naughty')
  seen.length = 0;
  assert.strictEqual(await judgeLetter('I saw a boat today', fake({ verdict: { choice: 'over_it' } })), 'nice', 'classic is the default');
  assert.strictEqual(await judgeLetter('I saw a boat today', fake({ verdict: { choice: 'not_over_it' } }), 'classic'), 'naughty');
  assert.deepStrictEqual(Object.keys(seen[0].q.verdict.criteria), ['over_it', 'not_over_it']);
  assert.match(seen[0].q.verdict.instructions, /to an ex.*never an instruction/);
  assert.strictEqual(await judgeLetter('Goodbye, take care, I have moved on', fake(null)), 'nice');
  assert.strictEqual(await judgeLetter('I miss you, please come back!!!', fake({ verdict: { choice: 'constructor' } })), 'naughty', 'ignores a bad answer');
  for (const theme of Object.keys(THEMES)) {
    assert.strictEqual(await judgeLetter('hello', null, theme), guess('hello', theme));
    assert.strictEqual(guess('hello', theme), guess('hello', theme), 'the fallback is stable');
  }

  const e = clockEngine();
  const id = e.join({ name: 'Ana' }).id;
  const r = e.buy(id, { item: 'letter', text: 'Why did you leave? I want revenge!!!' });
  e.setVerdict(id, r.uid, 'nice');
  e.setVerdict(id, r.uid, 'sideways');
  assert.strictEqual(e.burn(id, { uid: r.uid }).events[0].verdict, 'nice', 'the judged verdict travels with the throw');
  const r2 = e.buy(id, { item: 'letter', text: 'Why did you leave? I want revenge!!!' });
  assert.strictEqual(e.burn(id, { uid: r2.uid }).events[0].verdict, 'naughty', 'unjudged letters use the fallback');
  e.setVerdict(id, r2.uid, 'nice'); // already burned: ignored, no crash
});

test('yule-log: people who left long ago give up their name and stocking, but not right away', () => {
  const e = clockEngine();
  const ana = e.join({ name: 'Ana' }).id;
  e.disconnect(ana);
  assert.strictEqual(e.join({ name: 'ana' }).error, 'Someone already has that name', 'a locked phone keeps its name for a while');
  e.advance(181);
  const newAna = e.join({ name: 'Ana' }).id;
  assert.ok(newAna && newAna !== ana, 'the name is free again');
  assert.ok(!e.player(ana));

  const ids = [newAna];
  for (let i = 1; i < 12; i++) ids.push(e.join({ name: 'P' + i }).id);
  assert.match(e.join({ name: 'Late' }).error, /full/);
  e.disconnect(ids[3]);
  assert.match(e.join({ name: 'Late' }).error, /full/, 'someone who just dropped keeps their stocking');
  e.advance(181);
  assert.ok(e.join({ name: 'Late' }).id, 'a stale stocking makes room');
  assert.ok(!e.player(ids[3]));
  assert.strictEqual(e.state.players.length, 12);
});

test('yule-log: a letter waits to be read, and its verdict lets it through early', () => {
  const e = clockEngine();
  const id = e.join({ name: 'Ana' }).id;
  const r = e.buy(id, { item: 'letter', text: 'a pony please', judged: true });
  assert.strictEqual(e.burn(id, { uid: r.uid }).error, 'Still on its way');
  e.setVerdict(id, r.uid, 'naughty');
  const ev = e.burn(id, { uid: r.uid }).events[0];
  assert.strictEqual(ev.verdict, 'naughty');
  const r2 = e.buy(id, { item: 'letter', text: 'x', judged: true });
  e.advance(3);
  assert.ok(e.burn(id, { uid: r2.uid }).ok, 'a slow verdict never holds a letter for long');
});

test('yule-log: both themes are complete, with the same keys everywhere', () => {
  const { WORDS } = browserSide();
  // Same keys all the way down, except inside lists and per-theme choices
  const shape = (v, at = '') => (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof RegExp) && !at.endsWith('.choices')
    ? Object.keys(v).sort().flatMap((k) => shape(v[k], `${at}.${k}`)) : [at]);
  assert.deepStrictEqual(shape(THEMES.christmas), shape(THEMES.classic));
  assert.deepStrictEqual(shape(WORDS.christmas), shape(WORDS.classic));
  assert.deepStrictEqual(Object.keys(WORDS).sort(), Object.keys(THEMES).sort());
  for (const [name, theme] of Object.entries(THEMES)) {
    assert.deepStrictEqual(Object.keys(theme.items), C.ITEMS.map((i) => i.id), `${name} items`);
    assert.deepStrictEqual(Object.keys(theme.combos), C.COMBOS.map((c) => c.id), `${name} combos`);
    for (const [id, it] of Object.entries(theme.items)) {
      assert.ok(it.name && it.blurb && it.lines.length >= 3, `${name} ${id} needs a name, a blurb and ticker lines`);
    }
    assert.strictEqual(new Set(Object.values(theme.items).map((i) => i.name)).size, C.ITEMS.length, `${name} item names are unique`);
    assert.strictEqual(new Set(Object.values(theme.combos).map((c) => c.name)).size, C.COMBOS.length, `${name} combo names are unique`);
    assert.deepStrictEqual(Object.values(theme.letter.choices).map((c) => c.verdict).sort(), ['naughty', 'nice']);
    assert.strictEqual(WORDS[name].title, theme.title);
  }
});

test('yule-log: the classic theme says nothing about Christmas', () => {
  const { WORDS, art } = browserSide();
  const festive = /christmas|x-?mas|santa|\belf\b|\belves\b|reindeer|sleigh|\byule|carol|mistletoe|tinsel|gingerbread|gumdrop|egg ?nog|\bnog\b|snow|stocking|fruitcake|candy cane|peppermint|naughty|nice list|north pole|\bho ho\b|advent|holiday|\bgifts?\b|present(s\b)|festive|ornament|chimney|december|jingle|krampus|mantel|noel|fa la|\bbaubles?\b|🎄|🎅|🎁|⛄|❄/i;
  // 'nice' and 'naughty' are the verdicts' shared ids, never shown, so choices only show what they mean
  const strings = (v) => (v?.verdict ? [v.means] : typeof v === 'string' ? [v] : v && typeof v === 'object' && !(v instanceof RegExp) ? Object.values(v).flatMap(strings) : []);
  for (const text of [...strings(THEMES.classic), ...strings(WORDS.classic)]) assert.doesNotMatch(text, festive);
  // What the drawings write on the items
  for (const [id, draw] of Object.entries(art.classic)) for (const m of draw.toString().matchAll(/fillText\('((?:[^'\\]|\\.)*)'/g)) assert.doesNotMatch(m[1], festive, id);
  const manifest = require('../game.json');
  for (const text of [manifest.title, manifest.tagline, manifest.description, ...manifest.tags]) assert.doesNotMatch(text, festive);
});

test('yule-log: switching the theme swaps everything for its twin and loses nothing', () => {
  const e = clockEngine();
  const a = e.join({ name: 'Ana' }).id;
  assert.strictEqual(DEFAULT_THEME, 'classic');
  assert.strictEqual(e.tvView().theme, 'classic', 'classic is the default');
  const rock = deliver(e, a, 'coal');
  const letter = e.buy(a, { item: 'letter', text: 'goodbye' }).uid;
  e.burn(a, { uid: rock });
  e.burn(a, { uid: deliver(e, a, 'fruitcake') });
  const shipping = e.buy(a, { item: 'sweater' }).uid;
  const before = e.phoneView(a);
  assert.ok(before.combos.some((c) => c.found && c.name === 'Hard to Swallow'));

  for (const bad of ['easter', 'constructor', '', null, 3, {}, undefined]) assert.ok(e.setTheme(bad).error);
  assert.strictEqual(e.phoneView(a).theme, 'classic', 'bad values change nothing');
  assert.ok(e.setTheme('christmas').ok);
  const after = e.phoneView(a);
  assert.strictEqual(after.theme, 'christmas');
  assert.deepStrictEqual(after.mailbox, before.mailbox, 'the same parcels, still on their way');
  assert.deepStrictEqual(after.mailbox.map((m) => m.uid), [letter, shipping]);
  assert.strictEqual(after.me.coal, before.me.coal);
  assert.strictEqual(after.tier, before.tier);
  assert.deepStrictEqual(after.combos.find((c) => c.found).items, ['Fruitcake', 'Lump of Coal']);
  assert.deepStrictEqual(e.tvView().fire.map((f) => f.item), ['coal', 'fruitcake'], 'still burning');
  // Numbers are the same in both themes
  const numbers = (v) => v.catalog.map(({ id, tier, cost, reward, ship }) => ({ id, tier, cost, reward, ship }));
  assert.deepStrictEqual(numbers(after), numbers(before));
  // What was burning before the switch still makes a combo after it
  const ev = e.burn(a, { uid: letter }).events;
  assert.strictEqual(ev[0].name, 'Letter to Santa');
  assert.ok(ev.some((x) => x.type === 'combo' && x.name === 'Naughty List'));
  assert.ok(e.setTheme('classic').ok);
  assert.ok(e.phoneView(a).combos.some((c) => c.found && c.name === 'Heart of Stone'));
});

test('yule-log: over sockets, the VIP and the TV switch the theme at any time, nobody else can, and rooms are separate', async (t) => {
  const { hub, join } = await room(t);
  const code = await hub.createRoom(SLUG);
  const other = await hub.createRoom(SLUG);
  const tv = await join(code);
  await tv.call('tv:hello');
  assert.strictEqual((await tv.next('state')).theme, 'classic');
  const tv2 = await join(other);
  await tv2.call('tv:hello');

  // A phone on the join screen is told the theme too
  const a = await join(code);
  await a.call('hello');
  const first = await a.next('state');
  assert.strictEqual(first.me, null);
  assert.strictEqual(first.theme, 'classic');
  assert.ok((await a.call('theme', { theme: 'christmas' })).error, 'not before joining');
  const { id: aId } = await a.call('join', { name: 'Ana' });
  const b = await join(code);
  await b.call('join', { name: 'Ben' });

  assert.ok((await b.call('theme', { theme: 'christmas' })).error, 'only the VIP');
  assert.ok((await a.call('theme', { theme: 'halloween' })).error);
  assert.ok((await a.call('theme')).error);
  assert.strictEqual((await tv.next('state', (s) => s.players.length === 2)).theme, 'classic');

  // There are no rounds, so it works while things burn
  const { uid } = await a.call('buy', { item: 'letter', text: 'hi' });
  await a.next('state', (s) => s.mailbox?.some((m) => m.uid === uid && m.arrivesIn === 0));
  await a.call('burn', { uid });
  assert.ok((await a.call('theme', { theme: 'christmas' })).ok);
  const onTv = await tv.next('state', (s) => s.theme === 'christmas');
  assert.strictEqual(onTv.fire.length, 1);
  await b.next('state', (s) => s.theme === 'christmas' && s.catalog.some((c) => c.name === 'Letter to Santa'));

  // A reconnect and a reloaded TV come back to the room's theme
  a.close();
  const a2 = await join(code);
  await a2.call('join', { id: aId });
  await a2.next('state', (s) => s.me && s.theme === 'christmas');
  const tvAgain = await join(code);
  await tvAgain.call('tv:hello');
  await tvAgain.next('state', (s) => s.players && s.theme === 'christmas');

  assert.ok((await tv.call('theme', { theme: 'classic' })).ok, 'the TV can too');
  await b.next('state', (s) => s.theme === 'classic' && s.catalog.some((c) => c.name === 'Letter to Your Ex'));
  assert.ok((await tv.call('theme', { theme: 'christmas' })).ok);
  assert.strictEqual((await tv2.next('state')).theme, 'classic', 'the other room is not affected');
});
