// The rules on their own, on a fake clock: dealing, voting, ties, scoring and input checks.
const test = require('node:test');
const assert = require('node:assert');
const { createEngine } = require('../lib/engine');
const { clean } = require('../lib/art');
const cfg = require('../lib/config');
const { THEMES } = require('../public/kinds');
const { CONTENT } = require('../lib/content');

const DOT = [{ k: 's', c: 1, w: 30, p: [100, 100, 200, 200] }];

function game(names = ['Ana', 'Ben', 'Cal', 'Dee'], rand, theme = 'classic') {
  const e = createEngine(rand ? { rand } : {});
  let t = 1000;
  e.setTime(t);
  e.setTheme(theme);
  const ids = names.map((n) => e.join(null, n).id);
  const later = (s) => { t += s * 1000; e.tick(t); };
  return { e, g: e.g, ids, later };
}
// Plays draw and write for everyone, leaving the game in assemble
function toAssemble({ e, g, ids }) {
  e.start();
  e.advance(); // intro → draw
  assert.strictEqual(g.phase, 'draw');
  for (const id of ids) for (const s of [0, 1]) assert.ok(e.submitDrawing(id, s, DOT).ok);
  assert.strictEqual(g.phase, 'write', 'draw ends early when everyone is done');
  ids.forEach((id, i) => { for (let k = 0; k < 3; k++) assert.ok(e.submitLabel(id, `label ${i}-${k}`).ok); });
  assert.strictEqual(g.phase, 'assemble');
}

test('rules: hands are made of other players\' work', () => {
  const G = game();
  toAssemble(G);
  const r = G.e.round();
  for (const id of G.ids) {
    const p = G.e.player(id);
    assert.strictEqual(p.hand.drawings.length, 3);
    assert.strictEqual(p.hand.labels.length, 4);
    for (const d of p.hand.drawings) assert.notStrictEqual(G.e.drawingOf(r, d).by, id, 'no own drawings when others are available');
    for (const l of p.hand.labels) assert.notStrictEqual(G.e.labelOf(r, l).by, id);
    assert.strictEqual(new Set(p.hand.drawings).size, 3, 'no repeats in a hand');
  }
});

for (const [theme, house] of [['classic', 'the Kitchen Staff'], ['christmas', 'the Elves']]) test(`rules: a short pool fills with own work, then ${house}`, () => {
  const G = game(['Ana', 'Ben', 'Cal'], undefined, theme);
  const { e, g, ids } = G;
  e.start(); e.advance();
  assert.ok(e.submitDrawing(ids[0], 0, DOT).ok); // only one drawing in the whole room
  e.advance(); // time's up
  assert.ok(e.submitLabel(ids[1], 'only label').ok);
  e.advance();
  assert.strictEqual(g.phase, 'assemble');
  const r = e.round();
  const ana = e.player(ids[0]);
  assert.strictEqual(ana.hand.drawings.length, 3);
  assert.ok(ana.hand.drawings.some((d) => e.drawingOf(r, d).by === ids[0]), 'her own drawing fills the gap');
  assert.ok(ana.hand.drawings.some((d) => e.drawingOf(r, d).by === null), 'the house fills the rest');
  assert.strictEqual(e.name(null), house);
  assert.ok(ana.hand.labels.map((l) => e.labelOf(r, l)).filter((l) => !l.by).every((l) => CONTENT[theme].labels.ornament.includes(l.text)), 'with this theme\'s labels');
  assert.ok(ana.hand.labels.some((l) => e.labelOf(r, l).by === null));
  assert.strictEqual(new Set(ana.hand.labels.map((l) => e.labelOf(r, l).text)).size, 4, 'house labels are not repeated in a hand');
});

for (const theme of ['classic', 'christmas']) test(`rules: ${theme} cookie shapes are dealt per slot and never twice to one player`, () => {
  const { e, g, ids } = game(undefined, undefined, theme);
  e.start();
  while (g.round < 2) e.advance();
  assert.strictEqual(g.rounds[2].kind, 'cookie');
  for (const id of ids) {
    const shapes = e.player(id).slots.map((s) => s.shape);
    assert.ok(shapes.every((s) => Object.hasOwn(THEMES[theme].SHAPES, s)));
    assert.notStrictEqual(shapes[0], shapes[1]);
  }
});

test('rules: bad drawing ops are dropped or clamped', () => {
  const out = clean('ornament', [
    { k: 's', c: 99, w: 9999, p: [-500, 50, 'x', 2, 300, 9000] },
    { k: 'f', c: 3, x: 5000, y: -9 },
    { k: 'k', w: 30, p: [1, 2] }, // sprinkles are cookies only
    { k: 'evil' }, null, 'str',
    { k: 's', c: 2, w: 20, p: [] },
  ]);
  assert.deepStrictEqual(out, [{ k: 's', c: 11, w: 90, p: [-20, 50, 300, 620] }, { k: 'f', c: 3, x: 599, y: 0 }]);
  assert.deepStrictEqual(clean('cookie', [{ k: 'f', c: 1, x: 2, y: 2 }, { k: 's', c: -1, w: 20, p: [1, 1] }]), [{ k: 's', c: 0, w: 20, p: [1, 1] }], 'no fills or erasing on cookies');
  const huge = clean('sweater', Array.from({ length: 1000 }, () => ({ k: 's', c: 1, w: 50, p: Array(400).fill(10) })));
  assert.ok(huge.length <= 300 && huge.reduce((n, o) => n + o.p.length, 0) <= 20000, 'size-capped');
  assert.deepStrictEqual(clean('nope', DOT), []);

  const { e, ids } = game();
  e.start(); e.advance();
  assert.match(e.submitDrawing(ids[0], 0, [{ k: 's', c: -1, w: 30, p: [1, 1] }]).error, /Draw something/, 'eraser-only is empty');
  assert.match(e.submitDrawing(ids[0], 1, DOT).error, /already/, 'slots go in order');
  assert.ok(e.submitDrawing(ids[0], 0, 'garbage').error);
});

test('rules: labels are trimmed, capped and limited to three', () => {
  const { e, g, ids } = game();
  e.start(); e.advance(); e.advance();
  assert.strictEqual(g.phase, 'write');
  assert.ok(e.submitLabel(ids[0], '   ').error);
  assert.ok(e.submitLabel(ids[0], { evil: true }).error, 'only text');
  e.submitLabel(ids[0], 'x'.repeat(200));
  const r = e.round();
  assert.ok(r.labels.every((l) => l.text.length <= cfg.LABEL_MAX));
  e.submitLabel(ids[0], 'two\n\nlines\u0007');
  assert.ok(r.labels.some((l) => l.text === 'two lines'));
  while (e.player(ids[0]).labels.length < 3) e.submitLabel(ids[0], 'more');
  assert.ok(e.submitLabel(ids[0], 'fourth').error);
  assert.ok(e.submitDrawing(ids[0], 0, DOT).error, 'wrong phase is ignored');
});

test('rules: king of the hill, voting rights and scoring', () => {
  const G = game();
  const { e, g, ids } = G;
  toAssemble(G);
  const r = e.round();
  // Everyone builds; Ana builds a sweater-less ornament entry from her hand
  for (const id of ids) { const h = e.player(id).hand; assert.ok(e.assemble(id, { drawing: h.drawings[0], label: h.labels[0] }).ok); }
  assert.strictEqual(g.phase, 'showdown');
  assert.strictEqual(r.order.length, 4);
  const S = cfg.SCORE;
  let matchups = 0;
  while (g.phase === 'showdown') {
    const m = r.matchup;
    assert.strictEqual(m.stage, 'vote');
    assert.strictEqual(m.a, r.champ, 'the champion defends');
    const inIt = [e.entry(m.a).by, e.entry(m.b).by];
    for (const id of inIt) assert.match(e.vote(id, 'a').error, /in this one/);
    const voters = ids.filter((id) => !inIt.includes(id));
    assert.strictEqual(voters.length, 2);
    const before = new Map(ids.map((id) => [id, e.player(id).score]));
    e.vote(voters[0], 'b'); e.vote(voters[1], 'b');
    assert.strictEqual(m.stage, 'result', 'ends when all voters are in');
    assert.strictEqual(m.winner, 'b');
    // Expected: 2 votes × 100 to b's artist and to b's writer; +100 to b's assembler
    const eb = e.entry(m.b), exp = new Map(ids.map((id) => [id, 0]));
    exp.set(e.drawingOf(r, eb.drawing).by, exp.get(e.drawingOf(r, eb.drawing).by) + 2 * S.vote);
    exp.set(e.labelOf(r, eb.label).by, exp.get(e.labelOf(r, eb.label).by) + 2 * S.vote);
    exp.set(eb.by, exp.get(eb.by) + S.win);
    const champNext = m.b;
    const last = r.next === r.order.length - 1;
    e.advance();
    if (last) {
      // Crowned: assembler, artist and writer each +300
      exp.set(eb.by, exp.get(eb.by) + S.crown);
      exp.set(e.drawingOf(r, eb.drawing).by, exp.get(e.drawingOf(r, eb.drawing).by) + S.crown);
      exp.set(e.labelOf(r, eb.label).by, exp.get(e.labelOf(r, eb.label).by) + S.crown);
      assert.strictEqual(r.crowned, champNext);
    } else assert.strictEqual(r.champ, champNext);
    for (const id of ids) assert.strictEqual(e.player(id).score - before.get(id), exp.get(id), `score for ${e.player(id).name}`);
    matchups++;
  }
  assert.strictEqual(matchups, 3, 'N-1 matchups');
  assert.strictEqual(g.phase, 'roundEnd');
});

test('rules: a tie goes to a casting vote', () => {
  let flip = 0.9;
  const G = game(['Ana', 'Ben', 'Cal', 'Dee'], () => flip);
  const { e, g, ids } = G;
  toAssemble(G);
  e.advance(); // auto-assemble everyone
  assert.strictEqual(g.phase, 'showdown');
  const r = e.round(), m = r.matchup;
  assert.ok(r.entries.every((x) => x.auto));
  const voters = ids.filter((id) => ![e.entry(m.a).by, e.entry(m.b).by].includes(id));
  e.vote(voters[0], 'a'); e.vote(voters[1], 'b');
  assert.strictEqual(m.stage, 'result');
  assert.ok(m.tie);
  assert.strictEqual(m.winner, 'b', 'rand ≥ .5 picks b');
  assert.ok(g.ends - e.time() > cfg.TIMES.result * 1000, 'a tie gets extra time for the flourish');
  flip = 0.1;
});

test('rules: VIP leaving hands it on, a leaver never blocks, late joiners are audience', () => {
  const G = game();
  const { e, g, ids, later } = G;
  assert.strictEqual(g.vip, ids[0]);
  e.start(); e.advance();
  e.leave(ids[0]);
  assert.strictEqual(g.vip, ids[1], 'next connected player is VIP');
  for (const id of ids.slice(1)) for (const s of [0, 1]) e.submitDrawing(id, s, DOT);
  assert.strictEqual(g.phase, 'draw', 'a dropped phone gets a grace period');
  later(cfg.GRACE + 1);
  assert.strictEqual(g.phase, 'write', 'the one who left is not waited for after it');
  const late = e.join(null, 'Late');
  assert.ok(late.audience);
  assert.ok(e.submitLabel(late.id, 'hi').error, 'audience doesn\'t write');
  later(cfg.TIMES.write + 1);
  assert.strictEqual(g.phase, 'assemble', 'timers move things on');
  later(cfg.TIMES.assemble + 1);
  assert.strictEqual(g.phase, 'showdown');
  assert.ok(e.player(ids[0]).entry, 'a disconnected player still gets an entry');
  assert.ok(e.voters().some((p) => p.id === late.id) || [e.entry(e.round().matchup.a).by].includes(late.id) === false);
  assert.ok(e.vote(late.id, 'a').ok, 'audience votes');
  assert.ok(e.react(late.id, 'heart'));
  for (let i = 0; i < 10; i++) e.react(late.id, 'heart');
  assert.strictEqual(e.react(late.id, 'heart'), null, 'reactions are rate-limited');
  assert.strictEqual(e.react(late.id, 'bomb'), null);
});

test('rules: relaxed timers and sweater choices', () => {
  const G = game();
  const { e, g, ids } = G;
  assert.ok(e.setRelaxed(true).ok);
  e.start(); e.advance();
  assert.strictEqual(g.ends - e.time(), cfg.TIMES.draw * 1.5 * 1000);
  assert.ok(e.setRelaxed(false).error, 'settings are for the lobby');
  // Skip to the sweater round's assemble step
  while (!(g.round === 1 && g.phase === 'assemble')) e.advance();
  const h = e.player(ids[0]).hand;
  assert.ok(e.assemble(ids[0], { drawing: 'nope', label: h.labels[0] }).error);
  assert.ok(e.assemble(ids[0], { drawing: h.drawings[1], label: h.labels[2], colour: 3, layout: 'fairisle' }).ok);
  const en = e.entry(e.player(ids[0]).entry);
  assert.deepStrictEqual([en.colour, en.layout], [3, 'fairisle']);
  assert.ok(e.assemble(ids[0], { drawing: h.drawings[0], label: h.labels[0] }).error, 'one entry each');
  const h2 = e.player(ids[1]).hand;
  e.assemble(ids[1], { drawing: h2.drawings[0], label: h2.labels[0], colour: 99, layout: '<script>' });
  const en2 = e.entry(e.player(ids[1]).entry);
  assert.deepStrictEqual([en2.colour, en2.layout], [0, THEMES.classic.LAYOUTS[0].id], 'bad choices fall back');
});

test('rules: relaxed timers stretch the showdown vote too', () => {
  const G = game();
  const { e, g } = G;
  e.setRelaxed(true);
  e.start();
  while (g.phase !== 'showdown') e.advance();
  assert.strictEqual(g.ends - e.time(), cfg.TIMES.vote * 1.5 * 1000);
});

test('rules: once the ink budget cuts a stroke, later fills are dropped', () => {
  const long = Array.from({ length: 1200 }, (_, i) => (i * 7) % 600);
  const ops = Array.from({ length: 20 }, () => ({ k: 's', c: 1, w: 12, p: long })).concat({ k: 'f', c: 2, x: 300, y: 300 });
  const out = clean('ornament', ops);
  assert.ok(out.reduce((n, o) => n + (o.p ? o.p.length : 0), 0) <= 20000);
  assert.ok(!out.some((o) => o.k === 'f'), 'no fill after a cut outline');
  assert.ok(clean('ornament', [DOT[0], { k: 'f', c: 2, x: 5, y: 5 }]).some((o) => o.k === 'f'), 'fills stay when nothing was cut');
});

test('rules: mid-game, a dropped player can take their seat back by name', () => {
  const G = game();
  const { e, g, ids } = G;
  e.start();
  e.leave(ids[2]);
  const r = e.join(null, 'cal');
  assert.strictEqual(r.id, ids[2], 'same seat, same id');
  assert.strictEqual(e.player(ids[2]).connected, true);
  assert.ok(e.join(null, 'Ben').error, 'a connected player keeps their name');
  assert.notStrictEqual(g.phase, 'lobby');
});
