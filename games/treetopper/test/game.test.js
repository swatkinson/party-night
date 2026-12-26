// Through the hub with a fake TV and phones: a whole 4-player game, reconnects, a late joiner, and
// two rooms side by side. Timers are shrunk so the clock-driven parts run fast.
const test = require('node:test');
const assert = require('node:assert');
const { startHub, connect } = require('../../../test/helpers');
const cfg = require('../lib/config');
const SLUG = 'treetopper';
Object.assign(cfg.TIMES, { intro: 30, draw: 30, write: 30, assemble: 30, vote: 30, result: 30, tie: 1, roundEnd: 30, finale: 0.4 });
cfg.TICK_MS = 50;

const LINE = [{ k: 's', c: 1, w: 30, p: [100, 100, 300, 300, 400, 120] }];
const SPRINKLES = [{ k: 'k', w: 40, p: [100, 100, 300, 300] }];

async function room(t, hub, names) {
  const code = await hub.createRoom(SLUG);
  const tv = await connect(hub, SLUG, code, { timeout: 5000 });
  await tv.call('tv:hello');
  const phones = [];
  for (const name of names) { const p = await connect(hub, SLUG, code, { timeout: 5000 }); p.id = (await p.call('join', { name })).id; p.name = name; phones.push(p); }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  return { code, tv, phones };
}

test('treetopper: a whole game over sockets, with reconnects, a late joiner and a second room', async (t) => {
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { code, tv, phones } = await room(t, hub, ['Ana', 'Ben', 'Cal', 'Dee']);
  let [a, b, c, d] = phones;
  const other = await room(t, hub, ['Zed', 'Yan', 'Xi']);

  // VIP-only actions
  assert.ok((await b.call('start')).error, 'only the VIP starts');
  assert.ok((await b.call('tv:hello')).error, 'a phone cannot make itself the TV');
  assert.ok((await b.call('advance', {})).error, 'so it still cannot skip steps');
  assert.ok((await tv.call('join', { name: 'Telly' })).error, 'the TV cannot join as a player');
  assert.ok((await b.call('relaxed', { on: true })).error);
  assert.ok((await a.call('relaxed', { on: true })).ok);
  await tv.next('state', (s) => s.relaxed === true);
  assert.ok((await tv.call('relaxed', { on: false })).ok, 'the TV can do what the VIP can');
  assert.strictEqual((await a.call('join', { name: 'ana' })).id, undefined, 'names are unique');

  assert.ok((await a.call('start')).ok);
  let s = await tv.next('state', (x) => x.phase === 'intro');
  assert.ok((await b.call('advance', { seq: s.seq })).error, 'only the VIP hurries');

  const state = (p, test) => p.next('state', test);
  const tvAt = (phase, extra = () => true) => tv.next('state', (x) => x.phase === phase && extra(x));
  const kinds = ['ornament', 'sweater', 'cookie'];
  let late = null;

  for (let round = 0; round < 3; round++) {
    s = await tvAt('intro', (x) => x.round === round);
    assert.strictEqual(s.kind, kinds[round]);
    await a.call('advance', { seq: s.seq });
    s = await tvAt('draw', (x) => x.round === round);
    const ops = round === 2 ? LINE.map((o) => ({ ...o, c: 2 })).concat(SPRINKLES) : LINE;

    if (round === 0) {
      // A phone reloads mid-drawing: its first drawing is safe and its draft of the second comes back
      assert.ok((await b.call('drawing', { slot: 0, ops })).ok);
      await b.call('draft', { slot: 1, ops: LINE.concat(LINE) });
      b.close();
      const b2 = await connect(hub, SLUG, code, { timeout: 5000 });
      t.after(() => b2.close());
      const resume = b2.next('resume');
      assert.strictEqual((await b2.call('join', { id: b.id })).id, b.id);
      const r = await resume;
      assert.strictEqual(r.slot, 1);
      assert.strictEqual(r.ops.length, 2);
      const mine = await state(b2, (x) => x.phase === 'draw');
      assert.strictEqual(mine.draw.slot, 1, 'back at the second drawing');
      b2.id = b.id; b = b2;
      assert.ok((await b.call('drawing', { slot: 1, ops })).ok);
    }
    if (round === 2) {
      const mine = await state(c, (x) => x.phase === 'draw' && x.round === 2);
      assert.strictEqual(mine.draw.shapes.length, 2, 'two cookie cutters dealt');
    }
    for (const p of [a, b, c, d]) for (const slot of [0, 1]) await p.call('drawing', { slot, ops });
    assert.ok((await late?.call('drawing', { slot: 0, ops }))?.error ?? true, 'the audience does not draw');

    await tvAt('write', (x) => x.round === round);
    for (const [i, p] of [a, b, c, d].entries()) for (let k = 0; k < 3; k++) assert.ok((await p.call('label', { text: `${p.name} label ${k}` })).ok, `label ${i}`);

    await tvAt('assemble', (x) => x.round === round);
    for (const p of [a, b, c, d]) {
      const mine = await state(p, (x) => x.phase === 'assemble' && x.assemble);
      assert.strictEqual(mine.assemble.drawings.length, 3);
      assert.strictEqual(mine.assemble.labels.length, 4);
      assert.ok(mine.assemble.labels.every((l) => !l.text.startsWith(p.name)), 'labels in a hand are other people\'s');
      if (p === d && round === 0) continue; // Dee runs out of time and gets auto-assembled
      assert.ok((await p.call('assemble', { drawing: mine.assemble.drawings[0].id, label: mine.assemble.labels[0].id, colour: 2, layout: 'drop' })).ok);
    }
    if (round === 0) await a.call('advance', { seq: (await tvAt('assemble')).seq });

    // Showdown: everyone not in the matchup votes for the champion
    s = await tvAt('showdown', (x) => x.round === round);
    assert.strictEqual(s.showdown.of, 3, 'N-1 matchups');
    if (round === 0) {
      // Someone arrives late: they watch, vote and react, but don't make anything
      late = await connect(hub, SLUG, code, { timeout: 5000 });
      t.after(() => late.close());
      const j = await late.call('join', { name: 'Eve' });
      assert.ok(j.audience);
      late.id = j.id; late.name = 'Eve';
      const ls = await state(late, (x) => x.me);
      assert.ok(ls.me.aud);
      assert.ok((await late.call('react', { kind: 'heart' })).ok);
      assert.ok((await late.call('react', { kind: 'snow' })).error, 'the other theme\'s reaction');
      const fly = tv.next('react', (x) => x.kind === 'cake');
      await late.call('react', { kind: 'cake' });
      assert.strictEqual((await fly).kind, 'cake');
    }
    let seen = 0;
    while (true) {
      s = await tvAt('showdown', (x) => x.showdown.stage === 'vote' && x.seq > (seen || 0));
      seen = s.seq;
      if (round === 1 && s.showdown.index === 1) {
        // A phone drops mid-vote and comes back to the same vote
        c.close();
        const c2 = await connect(hub, SLUG, code, { timeout: 5000 });
        t.after(() => c2.close());
        await c2.call('join', { id: c.id });
        c2.id = c.id; c2.name = c.name; c = c2;
        const back = await state(c, (x) => x.phase === 'showdown');
        assert.strictEqual(back.showdown.index, 1);
        assert.strictEqual(back.showdown.myVote, null);
      }
      for (const p of [a, b, c, d, late]) {
        const v = await state(p, (x) => x.phase === 'showdown' && x.seq === s.seq);
        if (v.showdown.mine) assert.match((await p.call('vote', { side: 'b' })).error, /in this one/);
        else assert.ok((await p.call('vote', { side: 'a' })).ok);
      }
      s = await tvAt('showdown', (x) => x.showdown.stage === 'result' && x.seq > seen);
      seen = s.seq;
      assert.strictEqual(s.showdown.winner, 'a');
      assert.strictEqual(s.showdown.tally.a, 3, 'two players and the audience voted');
      assert.ok(s.showdown.a.artist && s.showdown.a.writer && s.showdown.a.assembler, 'credits');
      const last = s.showdown.index === s.showdown.of;
      await tv.call('advance', { seq: s.seq });
      if (last) break;
    }
    s = await tvAt('roundEnd', (x) => x.round === round);
    assert.ok(s.crowned && s.crowned.label);
    assert.strictEqual(s.standings.length, 4, 'the audience is not on the scoreboard');
    const total = s.standings.reduce((n, p) => n + p.score - p.before, 0);
    // 3 matchups × 3 votes × 200 + 3 wins × 100 + crown 3 × 300
    assert.strictEqual(total, 3 * 3 * 200 + 3 * 100 + 900, 'points handed out this round');
    await a.call('advance', { seq: s.seq });
  }

  // The finale plays itself (its timer is tiny here) and lands on the podium
  s = await tvAt('finale');
  assert.ok(s.finale.leader);
  assert.ok(s.finale.ornament.champ && s.finale.ornament.losers.length === 3);
  assert.ok(s.finale.sweater.champ.layout);
  assert.ok(s.finale.cookie.champ.shape);
  await tvAt('podium');
  assert.ok((await b.call('lobby')).error);
  assert.ok((await a.call('lobby')).ok);
  s = await tvAt('lobby');
  assert.deepStrictEqual(s.players.map((p) => p.name).sort(), ['Ana', 'Ben', 'Cal', 'Dee', 'Eve']);
  assert.ok(s.players.every((p) => !p.aud), 'the late joiner plays next time');

  // The other room never moved
  const o = await other.tv.next('state');
  assert.strictEqual(o.phase, 'lobby');
  assert.deepStrictEqual(o.players.map((p) => p.name), ['Zed', 'Yan', 'Xi']);
});

test('treetopper: steps end on their own when time runs out', async (t) => {
  const saved = { ...cfg.TIMES };
  Object.assign(cfg.TIMES, { intro: 0.2, draw: 0.3, write: 0.3, assemble: 0.3, vote: 0.3, result: 0.2, roundEnd: 0.2 });
  t.after(() => Object.assign(cfg.TIMES, saved));
  const hub = await startHub({ only: [SLUG] });
  t.after(hub.close);
  const { tv, phones: [a, b] } = await room(t, hub, ['Ana', 'Ben', 'Cal']);
  await a.call('start');
  await tv.next('state', (x) => x.phase === 'draw');
  await b.call('drawing', { slot: 0, ops: LINE });
  await a.call('draft', { slot: 0, ops: LINE }); // never sent: the draft counts at the buzzer
  const s = await tv.next('state', (x) => x.phase === 'showdown');
  assert.ok(s.showdown.a && s.showdown.b, 'nobody finished anything and the game still moved on');
  const r = await tv.next('state', (x) => x.phase === 'roundEnd');
  assert.ok(r.crowned);
});
