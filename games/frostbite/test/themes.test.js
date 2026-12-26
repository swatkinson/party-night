// Sandcastle Siege: both themes are complete, and the classic one has nothing left over from Christmas.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const WORDS = require('../public/words');
const cfg = require('../lib/config');

const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const FESTIVE = /christmas|xmas|santa|sleigh|jingle|festive|holiday|merry|penguin|igloo|snow|\bic(?:e|y)\b|frost|freez|frozen|blizzard|avalanche|aurora|northern|cocoa|\bfish\b|candy|wreath|\u{1F384}|\u{1F385}|\u{1F381}|\u26C4|\u2744|\u2603|\u{1F41F}|\u{1F427}/iu;

// Every string in a theme, with the functions called
function texts(v, at = '') {
  if (typeof v === 'function') return [[at, v('Ana', 7)]];
  if (typeof v === 'string') return [[at, v]];
  return Object.entries(v).flatMap(([k, x]) => texts(x, at + '.' + k));
}
const shape = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);

test('frostbite: both themes have words for everything in the rules', () => {
  assert.deepStrictEqual(Object.keys(WORDS), cfg.THEMES);
  assert.deepStrictEqual(shape(WORDS.classic), shape(WORDS.christmas));
  for (const W of Object.values(WORDS)) {
    assert.deepStrictEqual(Object.keys(W.towers), Object.keys(cfg.TOWERS));
    assert.deepStrictEqual(Object.keys(W.enemies), Object.keys(cfg.ENEMIES));
    assert.deepStrictEqual(Object.keys(W.difficulty), Object.keys(cfg.DIFFICULTY));
    assert.strictEqual(W.waves.length, cfg.WAVES.length);
    for (const [at, text] of texts(W)) assert.ok(typeof text === 'string' && text.trim(), at);
  }
});

test('frostbite: the classic theme has no Christmas or ice in its words, menu entry or pages', () => {
  // the one ice allowed on a beach
  for (const [at, text] of texts(WORDS.classic)) assert.doesNotMatch(text.replace('Ice cream', ''), FESTIVE, at);
  const { title, tagline, description, tags } = require('../game.json');
  for (const text of [title, tagline, description, ...tags]) assert.doesNotMatch(text, FESTIVE);
  for (const f of ['tv.html', 'phone.html']) {
    const page = pub(f).replace(/<!--.*?-->|<script.*?<\/script>/gs, '');
    assert.match(page, /data-theme="classic"/);
    assert.match(page, /<title>Sandcastle Siege/);
    assert.doesNotMatch(page, FESTIVE);
  }
  const cover = fs.readFileSync(path.join(__dirname, '..', 'cover.svg'), 'utf8').replace(/base64,[^)]*/g, '');
  assert.match(cover, /SANDCASTLE/);
  assert.doesNotMatch(cover, FESTIVE);
});

test('frostbite: both themes have all the art and draw every tower and zombie', () => {
  const calls = [];
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => noop, set: () => true });
  const c = new Proxy({}, { get: (_t, k) => (...args) => { calls.push(k); if (args.some((n) => typeof n === 'number' && !Number.isFinite(n))) throw new Error(`${String(k)}(${args})`); return noop; }, set: () => true });
  const window = {};
  const document = { createElement: () => ({ getContext: () => c }) };
  const box = vm.createContext({ window, document, Math, get ART() { return window.ART; } });
  for (const f of ['art.js', 'art-classic.js', 'art-christmas.js']) vm.runInContext(pub(f), box);
  const { classic, christmas } = window.ART;
  assert.deepStrictEqual(shape(classic), shape(christmas));
  const map = { path: cfg.PATH, slots: cfg.SLOTS, igloo: cfg.IGLOO };
  for (const A of [classic, christmas]) {
    const draw = (fn) => { calls.length = 0; fn(); assert.ok(calls.length > 2); };
    for (const type of Object.keys(cfg.ENEMIES)) for (const flags of [0, 1, 2, 3]) draw(() => A.enemy(c, type, 5, 5, 30, 1.5, 2, flags, flags > 1));
    for (const [type, { levels }] of Object.entries(cfg.TOWERS)) levels.forEach((_l, i) => draw(() => A.tower(c, type, i, 5, 5, '#fff', 1, 2, 0.5)));
    for (const hp of [30, 12, 0, -3]) draw(() => A.base(c, cfg.IGLOO, hp, 30, 1, 0));
    draw(() => A.background(map));
    draw(() => A.mini.background(c, map));
    Object.keys(cfg.ENEMIES).forEach((_k, i) => draw(() => A.mini.enemy(c, i, 5, 5)));
    for (const k of ['ball', 'shell']) draw(() => A[k](c, 5, 5, 0.5, 1));
    for (const k of ['lob', 'splat']) draw(() => A[k](c, 5, 5, 0.5, '#fff'));
    draw(() => A.beam(c, 0, 0, 50, 50, 2, 1));
    draw(() => A.sweep(c, 300, 0.5));
  }
});
