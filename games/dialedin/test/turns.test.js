// Dialed In: a turn played through over sockets: the required clue, New card reaching every phone,
// Rush starting on the clue, scoring, a reconnect mid-turn, and the How to play tutorial.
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

async function startTurn(g) {
  await g.phones[0].call('start');
  const s = await g.tv.next('state', (x) => x.phase === 'clue', 3000);
  const giver = g.phones.find((p) => p.id === s.turn.psychicId);
  const guessers = g.phones.filter((p) => p !== giver);
  return { s, giver, guessers };
}

test('dialedin: nobody can lock in until the clue-giver types a clue', async (t) => {
  const g = await setupGame(t);
  const { giver, guessers } = await startTurn(g);
  const before = await guessers[0].next('state', (x) => x.phase === 'clue');
  assert.strictEqual(before.turn.clueReady, false);
  assert.strictEqual(before.turn.target, null, 'guessers never see the target');
  assert.deepStrictEqual(await guessers[0].call('lock', { value: 40 }), { error: 'Wait for the clue' });
  assert.deepStrictEqual(await giver.call('clueText', { text: '   ' }), { error: 'Type a clue first' });
  assert.ok((await guessers[0].call('clueText', { text: 'nope' })).error, 'only the clue-giver sets the clue');
  assert.deepStrictEqual(await giver.call('clueText', { text: 'Coffee' }), { ok: true });
  const after = await guessers[0].next('state', (x) => x.turn?.clueReady);
  assert.strictEqual(after.turn.clue.text, 'Coffee');
  assert.deepStrictEqual(await guessers[0].call('lock', { value: 40 }), { ok: true });
  // once a guess is in, the clue is fixed and the card can't be swapped
  assert.ok((await giver.call('clueText', { text: 'Tea' })).error);
});

test('dialedin: New card reaches every phone, and only works before the clue', async (t) => {
  const g = await setupGame(t);
  const { s, giver, guessers } = await startTurn(g);
  const first = s.turn.card;
  let card = first;
  for (let i = 0; i < 5 && card.left === first.left && card.right === first.right; i++) { // a redraw could repeat by chance
    await guessers[0].call('newCard'); // ignored: not the clue-giver
    await giver.call('newCard');
    card = (await g.tv.next('state', (x) => x.turn && (x.turn.card.left !== first.left || x.turn.card.right !== first.right), 500).catch(() => s)).turn.card;
  }
  assert.notDeepStrictEqual(card, first, 'the card changed');
  for (const p of guessers) {
    const v = await p.next('state', (x) => x.turn?.card.left === card.left && x.turn.card.right === card.right);
    assert.strictEqual(v.turn.card.right, card.right, `${p.name}'s phone has the new card`);
  }
  await giver.call('clueText', { text: 'Pizza' });
  await g.tv.next('state', (x) => x.turn?.clueReady);
  await giver.call('newCard');
  const still = await g.tv.next('state', (x) => x.turn?.clueReady);
  assert.deepStrictEqual(still.turn.card, card, 'no new card once the clue is out');
});

test('dialedin: scoring a full turn, with a reconnect in the middle', async (t) => {
  const g = await setupGame(t);
  const { giver, guessers } = await startTurn(g);
  const target = (await giver.next('state', (x) => x.turn?.target != null)).turn.target;
  await giver.call('clueText', { text: 'Coffee' });
  // the second guesser's phone drops and comes back as the same player
  guessers[1].close();
  const again = await connect(g.hub, 'dialedin', g.room);
  t.after(() => again.close());
  assert.strictEqual((await again.call('join', { playerId: guessers[1].id })).playerId, guessers[1].id);
  const back = await again.next('state', (x) => x.phase === 'clue');
  assert.strictEqual(back.turn.clue.text, 'Coffee', 'rejoined mid-turn with the clue on screen');
  await guessers[0].call('lock', { value: target }); // bullseye: 4
  await again.call('lock', { value: target > 50 ? target - 4 : target + 4 }); // 4 away: 3 points
  const r = await g.tv.next('state', (x) => x.phase === 'reveal');
  const d = r.turn.results.deltas;
  assert.strictEqual(d[guessers[0].id], 4);
  assert.strictEqual(d[guessers[1].id], 3);
  // the average is 2 away from the target (3 points), +2 Mind Meld since everyone scored
  assert.strictEqual(d[giver.id], 5);
});

test('dialedin: Rush starts its clock when the clue arrives', (t) => {
  const { Game } = require('../game');
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dialedin-'));
  const game = new Game({ update() {}, sketch() {}, aims() {}, sfx() {} }, { dataDir });
  t.after(() => { game.clearTimers(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const a = game.join({ name: 'Ana' }).playerId, b = game.join({ name: 'Ben' }).playerId;
  game.updateSettings({ twists: false, normalRounds: 1, doubleRounds: 0, finale: false });
  game.start();
  game.clearTimers(); // skip the round intro and the wheel: play a Rush turn directly
  game.beginTurn({ psychicId: a, card: { left: 'Cold', right: 'Hot' }, twist: 'rush' });
  game.clearTimers();
  game.enterClue();
  assert.strictEqual(game.turn.rushEndsAt, null, 'no clock before the clue');
  assert.deepStrictEqual(game.lock(b, 50), { error: 'Wait for the clue' });
  assert.deepStrictEqual(game.setClueText(a, 'Soup'), { ok: true });
  assert.ok(game.turn.rushEndsAt > Date.now(), 'the clock runs once the clue is out');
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
