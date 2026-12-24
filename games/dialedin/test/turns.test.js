// Dialed In: whole rounds played through: everyone writing at once, the clues one by one, the finale's
// lines, twists, scoring, drops and reconnects, and the How to play tutorial.
process.env.DIALED_SPEED = '0.05'; // short intros and timers (read when the game module loads)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { startHub, connect } = require('../../../test/helpers');

async function setupGame(t, names = ['Ana', 'Ben', 'Cy'], settings = {}) {
  const hub = await startHub({ only: ['dialedin'] });
  t.after(hub.close);
  const room = await hub.createRoom('dialedin');
  const tv = await connect(hub, 'dialedin', room);
  await tv.call('tv:hello');
  const phones = [];
  for (const name of names) {
    const p = await connect(hub, 'dialedin', room);
    p.id = (await p.call('join', { name })).playerId;
    p.name = name;
    phones.push(p);
  }
  t.after(() => [tv, ...phones].forEach((s) => s.close()));
  await phones[0].call('settings', { twists: false, normalRounds: 1, doubleRounds: 0, finale: false, ...settings });
  return { hub, room, tv, phones };
}

// A bare engine, for steps that would be slow or random over sockets
function engine(t, names, settings) {
  const { Game } = require('../game');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dialedin-'));
  const game = new Game({ update() {}, aims() {}, sfx() {} }, { dataDir });
  t.after(() => { game.clearTimers(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const ids = names.map((name) => game.join({ name }).playerId);
  game.updateSettings({ twists: false, normalRounds: 1, doubleRounds: 0, finale: false, ...settings });
  game.start();
  game.clearTimers();
  return { game, ids };
}

const writing = (p) => p.next('state', (x) => x.phase === 'write' && x.write.mine);

test('dialedin: everyone writes at once, seeing only their own card and target', async (t) => {
  const g = await setupGame(t);
  const [ana, ben, cy] = g.phones;
  await ana.call('start');
  const views = [];
  for (const p of g.phones) views.push(await writing(p));
  for (const v of views) {
    assert.ok(v.write.mine.target >= 9 && v.write.mine.target <= 91);
    assert.strictEqual(v.write.mine.done, false);
  }
  assert.strictEqual(new Set(views.map((v) => JSON.stringify(v.write.mine.card))).size, 3, 'a card each');
  const tv = await g.tv.next('state', (x) => x.phase === 'write');
  assert.strictEqual(tv.write.mine, null, 'the TV shows no targets');
  assert.ok(!JSON.stringify(tv).includes('"target"'));
  // the clue is required
  assert.deepStrictEqual(await ana.call('clueSubmit', { text: '   ' }), { error: 'Type a clue first' });
  assert.deepStrictEqual(await ana.call('clueSubmit', { text: 'Coffee' }), { ok: true });
  // it can be reopened while others write, and comes back as it was
  await ana.call('clueEdit');
  const again = await ana.next('state', (x) => x.write && !x.write.mine.done);
  assert.strictEqual(again.write.mine.draft, 'Coffee');
  await ana.call('clueSubmit', { text: 'Espresso' });
  await ben.call('clueSubmit', { text: 'Soup' });
  assert.strictEqual((await g.tv.next('state')).phase, 'write', 'still waiting for Cy');
  await cy.call('clueSubmit', { text: 'Lava' });
  const s = await g.tv.next('state', (x) => x.phase === 'clue');
  assert.strictEqual(s.turnsInRound, 3);
  assert.strictEqual(s.turn.target, null);
});

test('dialedin: New card swaps your own card, only before you send the clue', async (t) => {
  const g = await setupGame(t);
  const [ana, ben] = g.phones;
  await ana.call('start');
  const a = (await writing(ana)).write.mine, b = (await writing(ben)).write.mine;
  await ana.call('newCard');
  const a2 = (await ana.next('state', (x) => x.write && x.write.mine.card.left !== a.card.left)).write.mine;
  assert.deepStrictEqual((await ben.next('state')).write.mine.card, b.card, "Ben's card stays");
  await ana.call('clueSubmit', { text: 'Pizza' });
  await ana.call('newCard');
  assert.deepStrictEqual((await ana.next('state', (x) => x.write?.mine.done)).write.mine.card, a2.card);
});

test('dialedin: a full round, clue by clue, with scoring and a reconnect in the middle', async (t) => {
  const g = await setupGame(t);
  await g.phones[0].call('start');
  const target = {};
  for (const p of g.phones) target[p.id] = (await writing(p)).write.mine.target;
  for (const p of g.phones) await p.call('clueSubmit', { text: `clue of ${p.name}` });
  const played = new Set();
  let s = await g.tv.next('state', (x) => x.phase === 'clue');
  for (let k = 0; k < 3; k++) {
    const author = g.phones.find((p) => p.id === s.turn.psychicId);
    const guessers = g.phones.filter((p) => p !== author);
    played.add(author.id);
    assert.strictEqual(s.turn.clue.text, `clue of ${author.name}`);
    assert.strictEqual((await guessers[0].next('state', (x) => x.turn?.no === s.turn.no)).turn.target, null, 'guessers never see the target');
    if (k === 0) { // the second guesser's phone drops and comes back as the same player
      const i = g.phones.indexOf(guessers[1]), old = guessers[1];
      old.close();
      const back = await connect(g.hub, 'dialedin', g.room);
      t.after(() => back.close());
      assert.strictEqual((await back.call('join', { playerId: old.id })).playerId, old.id);
      assert.strictEqual((await back.next('state', (x) => x.phase === 'clue')).turn.clue.text, s.turn.clue.text);
      g.phones[i] = guessers[1] = Object.assign(back, { id: old.id, name: old.name });
    }
    const at = target[author.id];
    await author.call('lock', { value: at }); // ignored: it's their own clue
    await guessers[0].call('lock', { value: at }); // bullseye: 4
    await guessers[1].call('lock', { value: at > 50 ? at - 4 : at + 4 }); // 4 away: 3 points
    const r = await g.tv.next('state', (x) => x.phase === 'reveal' && x.turn.no === s.turn.no);
    const d = r.turn.results.deltas;
    assert.strictEqual(d[guessers[0].id], 4);
    assert.strictEqual(d[guessers[1].id], 3);
    assert.strictEqual(d[author.id], 5, 'the average is 2 away (3 points), +2 Mind Meld');
    await g.tv.call('next');
    if (k < 2) s = await g.tv.next('state', (x) => x.phase === 'clue' && x.turn.no > s.turn.no);
  }
  assert.strictEqual(played.size, 3, 'every clue was played once');
  const end = await g.tv.next('state', (x) => x.phase === 'final');
  assert.strictEqual(end.players.reduce((n, p) => n + p.score, 0), 36);
});

test('dialedin: the finale: one card, a target each, a line for every clue', async (t) => {
  const g = await setupGame(t, ['Ana', 'Ben', 'Cy'], { normalRounds: 0, finale: true });
  const [ana, ben, cy] = g.phones;
  await ana.call('start');
  const v = [];
  for (const p of g.phones) v.push((await writing(p)).write.mine);
  assert.deepStrictEqual(v[0].card, v[1].card);
  assert.deepStrictEqual(v[1].card, v[2].card);
  const ts = v.map((m) => m.target).sort((a, b) => a - b);
  assert.ok(ts[1] - ts[0] >= 17.9 && ts[2] - ts[1] >= 17.9, `slices don't overlap: ${ts}`);
  await ana.call('newCard'); // ignored: the card is shared
  assert.deepStrictEqual((await ana.next('state')).write.mine.card, v[0].card);
  for (const p of g.phones) await p.call('clueSubmit', { text: `clue ${p.name}` });
  const target = Object.fromEntries(g.phones.map((p, i) => [p.id, v[i].target]));
  const L = (await ana.next('state', (x) => x.phase === 'lines')).lines;
  assert.strictEqual(L.clues.length, 3);
  assert.strictEqual(L.myTarget, target[ana.id]);
  assert.ok(!('target' in L.clues[0]), "nobody gets the others' targets");
  // a line for every clue but your own
  assert.deepStrictEqual(await ana.call('linesLock', { values: { [ben.id]: target[ben.id] } }), { error: 'Place a line for every clue' });
  assert.deepStrictEqual(await ana.call('linesLock', { values: { [ben.id]: target[ben.id], [cy.id]: target[cy.id], [ana.id]: 1, nope: 5 } }), { ok: true });
  assert.deepStrictEqual(await ben.call('linesLock', { values: { [ana.id]: target[ana.id], [cy.id]: 'x' } }), { error: 'Place a line for every clue' });
  await ben.call('linesLock', { values: { [ana.id]: target[ana.id], [cy.id]: target[cy.id] } });
  await cy.call('linesLock', { values: { [ana.id]: target[ana.id], [ben.id]: target[ben.id] } });
  let no = 0;
  for (let k = 0; k < 3; k++) {
    const r = await g.tv.next('state', (x) => x.phase === 'reveal' && x.turn.no > no);
    no = r.turn.no;
    assert.strictEqual(r.turn.target, target[r.turn.psychicId]);
    assert.strictEqual(r.turn.results.guesses.length, 2);
    for (const q of g.phones) assert.strictEqual(r.turn.results.deltas[q.id], q.id === r.turn.psychicId ? 12 : 8, 'double points');
    await g.tv.call('next');
  }
  const end = await g.tv.next('state', (x) => x.phase === 'final');
  assert.deepStrictEqual(end.players.map((p) => p.score), [28, 28, 28]);
});

test('dialedin: finale slices stay apart for any number of players', () => {
  const { spreadTargets, gapTarget } = require('../game');
  for (let n = 1; n <= 12; n++) for (let k = 0; k < 50; k++) {
    const xs = spreadTargets(n).sort((a, b) => a - b);
    assert.strictEqual(xs.length, n);
    assert.ok(xs[0] >= 9 && xs[n - 1] <= 91);
    const min = n > 1 ? Math.min(18, 65.6 / (n - 1)) - 0.2 : 0;
    for (let i = 1; i < n; i++) assert.ok(xs[i] - xs[i - 1] >= min, `${n} players: ${xs}`);
    const extra = gapTarget(xs);
    assert.ok(extra >= 9 && extra <= 91 && !xs.includes(extra));
  }
});

test('dialedin: twists shape how a clue is written, and Rush runs while guessing', (t) => {
  const { game, ids: [a, b, c] } = engine(t, ['Ana', 'Ben', 'Cy']);
  game.startWrite();
  game.addEntry(a, { twist: 'oneword' });
  game.addEntry(b, { twist: 'emoji' });
  game.addEntry(c, { twist: 'sketch' });
  assert.deepStrictEqual(game.submitClue(a, { text: 'hot soup' }), { error: 'One word only!' });
  assert.deepStrictEqual(game.submitClue(b, { text: 'hi' }), { error: 'Pick at least one emoji' });
  assert.deepStrictEqual(game.submitClue(c), { error: 'Draw something first' });
  game.setClueEmoji(b, ['🔥', '🔥', '🔥', '🔥']);
  assert.strictEqual(game.book.entries[b].clue.emoji.length, 3);
  game.sketch(c, { newStroke: true, pts: [[0.1, 0.1], [2, 0.5], ['x', 1]] });
  assert.deepStrictEqual(game.book.entries[c].clue.sketch, [[[0.1, 0.1], [1, 0.5]]]);
  game.beginTurn({ psychicId: a, card: { left: 'Cold', right: 'Hot' }, twist: 'rush', target: 50, clue: { text: 'Soup', emoji: [], sketch: [] } });
  assert.strictEqual(game.turn.rushEndsAt, null, 'the wheel is still spinning');
  game.enterClue();
  assert.ok(game.turn.rushEndsAt > Date.now());
});

test('dialedin: when the clock runs out, typed clues still count and empty ones are skipped', (t) => {
  const { game, ids: [a, b, c] } = engine(t, ['Ana', 'Ben', 'Cy']);
  game.startWrite();
  game.submitClue(a, { text: 'Coffee' });
  game.draftClue(b, 'Half-typed');
  game.endWrite();
  assert.deepStrictEqual([...game.book.queue].sort(), [a, b].sort());
  assert.strictEqual(game.book.entries[b].clue.text, 'Half-typed');
  assert.ok(!game.book.queue.includes(c));
});

test('dialedin: a phone that drops while writing gets a moment, then the round goes on', (t) => {
  const { game, ids: [a, b, c] } = engine(t, ['Ana', 'Ben', 'Cy']);
  game.startWrite();
  game.submitClue(a, { text: 'Coffee' });
  game.disconnect(c);
  game.submitClue(b, { text: 'Tea' });
  assert.strictEqual(game.phase, 'write', 'Cy only just dropped');
  game.players.get(c).droppedAt = Date.now() - 60000;
  game.checkWritten();
  assert.strictEqual(game.phase, 'clue');
  const late = game.join({ name: 'Dee' }).playerId;
  assert.strictEqual(game.view(late).phase, 'clue', 'a late joiner can guess right away');
});

test('dialedin: How to play: the VIP and TV drive it, stale auto-advances are ignored', async (t) => {
  const g = await setupGame(t, ['Ana', 'Ben'], { twists: true, powerups: { double: true, eraser: false, peek: false, steal: false } });
  const [vip, other] = g.phones;
  await other.call('tutorial', { action: 'start' });
  assert.strictEqual((await g.tv.next('state')).tutorial, null, 'only the VIP or TV can start it');
  await vip.call('tutorial', { action: 'start' });
  let s = await g.tv.next('state', (x) => x.tutorial);
  assert.strictEqual(s.tutorial.step, 0);
  const { steps } = require('../public/js/tutorial');
  const list = steps(s.settings);
  assert.strictEqual(s.tutorial.count, list.length);
  assert.ok(list.some((x) => x.id === 'twists'), 'twists are on, so they get a step');
  assert.deepStrictEqual(list.find((x) => x.id === 'powers').powers, ['double'], 'only the power-ups that are on');
  const seq0 = s.tutorial.seq;
  await vip.call('tutorial', { action: 'next' });
  s = await g.tv.next('state', (x) => x.tutorial?.step === 1);
  // the TV finishing step 0's narration late must not skip step 1
  await g.tv.call('tutorial', { action: 'auto', step: 0, seq: seq0 });
  await g.tv.call('tutorial', { action: 'auto', step: 1, seq: s.tutorial.seq });
  s = await g.tv.next('state', (x) => x.tutorial?.step === 2);
  assert.strictEqual(s.tutorial.step, 2);
  await vip.call('tutorial', { action: 'prev' });
  assert.strictEqual((await g.tv.next('state', (x) => x.tutorial?.step === 1)).tutorial.step, 1);
  // turning twists off removes that step from the count
  await vip.call('settings', { twists: false });
  assert.strictEqual((await g.tv.next('state', (x) => x.tutorial && !x.settings.twists)).tutorial.count, list.length - 1);
  // starting the game ends the tutorial
  await vip.call('start');
  s = await g.tv.next('state', (x) => x.phase !== 'lobby');
  assert.strictEqual(s.tutorial, null);
});
