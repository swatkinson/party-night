// The two themes: who may switch, when, what it reaches, and that they are the same game underneath.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');
const { ROUNDS, CRAFTS, LAYOUT_IDS, THEMES, DEFAULT_THEME } = require('../public/kinds');
const { CONTENT } = require('../lib/content');
const Words = require('../public/words');
const { clean, visible } = require('../lib/art');
const cfg = require('../lib/config');
const SLUG = 'treetopper';
const FESTIVE = /christmas|xmas|santa|\belf\b|\belves\b|\bnoel\b|\byule|reindeer|snow|sleigh|jingle|mistletoe|holly|merry|festive|bauble|ornament|stocking|north pole|gingerbread|mince pie|\bcarol|nutcracker|sweater|knit|\bcocoa|🎄|🎅|🎁|⛄|❄|🔔|🤶|🦌/i;

async function room(t, hub, names = ['Ana', 'Ben', 'Cal']) {
  const code = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, code, { timeout: 5000 });
  await tv.call('tv:hello');
  const phones = [];
  for (const name of names) { const p = await connect(hub, SLUG, code, { timeout: 5000 }); p.id = (await p.call('join', { name })).id; phones.push(p); }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  return { code, tv, phones };
}
const themed = (theme) => (s) => s.theme === theme;

test('theme: classic by default; the VIP and the TV switch it in the lobby, nobody else', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { code, tv, phones: [a, b] } = await room(t, hub);
  const other = await room(t, hub);
  assert.strictEqual((await tv.next('state')).theme, 'classic');
  assert.strictEqual((await b.next('state')).theme, 'classic');

  assert.ok((await b.call('theme', { theme: 'christmas' })).error, 'not the VIP');
  const stranger = await connect(hub, SLUG, code);
  t.after(() => stranger.close());
  assert.ok((await stranger.call('theme', { theme: 'christmas' })).error, 'not somebody who hasn\'t joined');
  assert.deepStrictEqual(await stranger.next('theme'), { theme: 'classic' }, 'the join screen knows the theme');
  assert.strictEqual((await tv.next('state')).theme, 'classic');

  assert.ok((await a.call('theme', { theme: 'christmas' })).ok);
  await tv.next('state', themed('christmas'));
  await b.next('state', themed('christmas'));
  await stranger.next('theme', themed('christmas'));
  assert.match(await (await hub.get(`/${SLUG}/${code}/`)).text(), /data-theme="christmas"/, 'a reloaded page starts in it');
  assert.deepStrictEqual(await (await hub.get(`/${SLUG}/${code}/prompts.json`)).json(), CONTENT.christmas.prompts);

  assert.ok((await tv.call('theme', { theme: 'classic' })).ok);
  await a.next('state', themed('classic'));
  for (const bad of ['easter', '', 'constructor', '__proto__', null, 1, ['christmas'], { a: 1 }]) assert.ok((await a.call('theme', { theme: bad })).error, `rejects ${JSON.stringify(bad)}`);
  assert.ok((await a.call('theme')).error);
  assert.strictEqual((await a.next('state')).theme, 'classic');
  assert.match(await (await hub.get(`/${SLUG}/${code}/tv`)).text(), /data-theme="classic"/);
  assert.deepStrictEqual(await (await hub.get(`/${SLUG}/${code}/prompts.json`)).json(), CONTENT.classic.prompts);

  await tv.call('theme', { theme: 'christmas' });
  assert.strictEqual((await other.tv.next('state')).theme, 'classic', 'the room next door is untouched');
});

test('theme: locked during a game, kept through a reconnect and play again', async (t) => {
  const saved = { ...cfg.TIMES };
  Object.assign(cfg.TIMES, { intro: 30, draw: 30, write: 30, assemble: 30, vote: 30, result: 30, roundEnd: 30, finale: 30 });
  t.after(() => Object.assign(cfg.TIMES, saved));
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { code, tv, phones: [a, b] } = await room(t, hub);
  await a.call('theme', { theme: 'christmas' });
  assert.ok((await a.call('start')).ok);
  let s = await tv.next('state', (x) => x.phase === 'intro');
  assert.strictEqual(s.theme, 'christmas');
  assert.ok((await a.call('theme', { theme: 'classic' })).error, 'not mid-game');
  assert.ok((await tv.call('theme', { theme: 'classic' })).error, 'not from the TV either');

  b.close();
  const b2 = await connect(hub, SLUG, code);
  t.after(() => b2.close());
  await b2.call('join', { id: b.id });
  assert.strictEqual((await b2.next('state')).theme, 'christmas');

  // Hurry through the whole game: everything is made by the Elves, on Christmas cutters
  while (s.phase !== 'podium') {
    if (s.phase === 'showdown') { assert.strictEqual(s.showdown.a.artist, 'the Elves'); if (s.round === 2) assert.ok(THEMES.christmas.SHAPES[s.showdown.a.shape]); }
    await tv.call('advance', { seq: s.seq });
    const seq = s.seq;
    s = await tv.next('state', (x) => x.seq > seq);
  }
  assert.ok((await a.call('theme', { theme: 'classic' })).error, 'not on the podium');
  await a.call('lobby');
  assert.strictEqual((await tv.next('state', (x) => x.phase === 'lobby')).theme, 'christmas', 'play again keeps it');
  assert.ok((await a.call('theme', { theme: 'classic' })).ok);
});

// Same keys all the way down, and the same number of things in every list
function sameShape(a, b, at) {
  if (Array.isArray(a)) { assert.ok(Array.isArray(b) && a.length === b.length, `${at}: same number`); return; }
  if (a && typeof a === 'object') { assert.deepStrictEqual(Object.keys(b).sort(), Object.keys(a).sort(), at); for (const k of Object.keys(a)) sameShape(a[k], b[k], `${at}.${k}`); return; }
  assert.strictEqual(typeof b, typeof a, at); assert.ok(b !== '' && b != null, at);
}

test('theme: both themes are complete and play by the same numbers', () => {
  assert.strictEqual(DEFAULT_THEME, 'classic');
  const { classic, christmas } = THEMES;
  for (const th of [classic, christmas]) {
    for (const kind of ROUNDS) {
      const { palette, name, one, label, write, writeHow, ...numbers } = th.KINDS[kind];
      assert.deepStrictEqual(numbers, CRAFTS[kind], `${kind}: sizes and brushes come from CRAFTS`);
      assert.strictEqual(palette.length, CRAFTS[kind].colours);
      assert.strictEqual(new Set(palette).size, palette.length, 'no colour twice');
      assert.ok(palette.every((c) => /^#[0-9A-F]{6}$/i.test(c)));
      assert.ok(name && one && label && write && writeHow);
    }
    assert.strictEqual(th.BASES.length, 8);
    assert.strictEqual(Object.keys(th.SHAPES).length, 15);
    assert.deepStrictEqual(th.LAYOUTS.map((l) => l.id), LAYOUT_IDS);
    assert.strictEqual(th.REACTIONS.length, 4);
    for (const s of Object.values(th.SHAPES)) assert.ok(s.parts.length && s.parts.every((q) => Object.values(q)[0].every(Number.isFinite)), s.name);
  }
  for (const [name, w] of Object.entries(Words)) assert.deepStrictEqual(Object.keys(w.emoji).sort(), [...THEMES[name].REACTIONS].sort());
  // Reactions differ by one, so they're compared above and left out here
  sameShape({ ...Words.christmas, emoji: {} }, { ...Words.classic, emoji: {} }, 'words');
  for (const kind of ROUNDS) {
    for (const part of ['prompts', 'labels']) {
      assert.strictEqual(CONTENT.classic[part][kind].length, CONTENT.christmas[part][kind].length, `${part}.${kind}`);
      assert.strictEqual(new Set(CONTENT.classic[part][kind]).size, CONTENT.classic[part][kind].length, 'no repeats');
    }
    for (const th of ['classic', 'christmas']) {
      assert.ok(CONTENT[th].labels[kind].every((l) => l.length <= cfg.LABEL_MAX));
      for (let k = 0; k < 6; k++) { const ops = CONTENT[th].drawing(kind, k); assert.ok(visible(ops)); assert.deepStrictEqual(clean(kind, ops), ops, `${th} house ${kind} ${k} is a legal drawing`); }
    }
  }
});

test('theme: classic has no Christmas in it', () => {
  const texts = [];
  const collect = (v, at) => { if (typeof v === 'string') texts.push([at, v]); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) collect(x, `${at}.${k}`); };
  collect(Words.classic, 'words');
  collect(CONTENT.classic, 'content');
  collect(Object.values(THEMES.classic.KINDS).map(({ name, one, label, write, writeHow }) => [name, one, label, write, writeHow]), 'kinds');
  collect(Object.values(THEMES.classic.SHAPES).map((s) => s.name), 'shapes');
  collect(THEMES.classic.LAYOUTS.map((l) => l.name), 'layouts');
  const game = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'game.json'), 'utf8'));
  collect([game.title, game.tagline, game.description, game.tags], 'game.json');
  assert.ok(texts.length > 150);
  for (const [at, text] of texts) {
    assert.doesNotMatch(text, FESTIVE, at);
    assert.ok(!text.includes('—'), `${at}: no em dashes`);
  }
  // What a page shows before its scripts run
  for (const page of ['phone.html', 'tv.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', page), 'utf8');
    assert.match(html, /data-theme="classic"/);
    assert.match(html, /<title>Bake Off/);
    assert.doesNotMatch(html.replace(/<style>.*?<\/style>|<script[^>]*>/gs, ''), FESTIVE, page);
  }
  // And the words painted straight onto the TV by the classic scenery
  for (const file of ['craft.js', 'tv.js', 'finale.js']) for (const [, text] of fs.readFileSync(path.join(__dirname, '..', 'public', 'themes', 'classic', file), 'utf8').matchAll(/text\(c, (?:'([^']*)'|"[^"]*")/g)) if (text) assert.doesNotMatch(text, FESTIVE, file);
});
