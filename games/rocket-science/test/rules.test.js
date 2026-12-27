// The rules, played through lib/engine.js with made-up packs, a fake clock and repeatable luck
const test = require('node:test');
const assert = require('node:assert');
const Board = require('../public/board');
const { Game, POWERS, TIMING } = require('../lib/engine');
const formats = require('../lib/formats');
const { packs, showdown, seeded, fakeClock } = require('./fixtures');

function table(n = 3, { seed = 1, relics = 6, ...opts } = {}) {
  const clock = fakeClock();
  const g = new Game({ packs: packs(8), showdown, clock, rng: seeded(seed), ...opts });
  for (let i = 0; i < n; i++) g.join(`P${i}`);
  g.act(null, 'relics', { relics });
  assert.ok(g.act(null, 'start').ok);
  g.explained = new Set(['shop', 'showdown', 'event']);
  const until = (...steps) => { for (let i = 0; i < 200 && !steps.includes(g.step); i++) clock.next(); assert.ok(steps.includes(g.step), `stuck in ${g.step}, wanted ${steps}`); };
  until('ready');
  const right = () => formats[g.q.item.format].solution(g.q.dealt);
  const wrong = () => { const s = right(); return Array.isArray(s) ? [s[1], s[0], s[2], s[3]] : g.q.item.format === 'slider' ? g.q.dealt.view.max : (s + 1) % 4; };
  const answer = (p, ok) => g.act(p.pid, 'answer', { n: g.q.n, answer: ok ? right() : wrong() });
  // Put the active player on a tile, as if they'd just landed there
  const land = (tile) => { g.active.pos = tile; g.arrive(); };
  const play = (ok, alongRight = false) => { until('question'); for (const p of g.others()) answer(p, alongRight); answer(g.active, ok); assert.strictEqual(g.step, 'reveal'); clock.next(); };
  return { g, clock, until, right, wrong, answer, land, play };
}
const colorTile = Board.tiles.findIndex((t) => t.type === 'color');

test('board: 49 spaces, six ordinary tiles per colour, and the distances in the spec', () => {
  assert.strictEqual(Board.tiles.length, 49);
  for (let s = 0; s < 6; s++) assert.strictEqual(Board.tiles.filter((t) => t.type === 'color' && t.slot === s).length, 6);
  const count = (type) => Board.tiles.filter((t) => t.type === type).length;
  assert.deepStrictEqual([count('hub'), count('planet'), count('rainbow'), count('event')], [1, 6, 3, 3]);
  assert.strictEqual(Board.distances(Board.planet(0))[Board.planet(1)], 9);
  assert.strictEqual(Board.distances(Board.planet(0))[Board.planet(3)], 12);
  assert.strictEqual(Board.distances(Board.HUB)[Board.planet(4)], 6);
});

test('board: rolls use the full number, planets and the hub can end them early, and nothing doubles back', () => {
  assert.strictEqual(Object.keys(Board.destinations(Board.HUB, 1)).length, 6);
  // From beside planet 0 (tile 7): the planet, or away from it
  const near = Board.destinations(7, 5);
  assert.ok(near[Board.planet(0)], 'a planet needs no exact roll');
  assert.ok(!near[6], 'one step the other way is not a full roll of 5');
  // From a spoke, the hub is offered early, and you can also fly through it
  const spoke = Board.destinations(2, 4);
  assert.ok(spoke[Board.HUB]);
  assert.ok(Object.values(spoke).some((path) => path.includes(Board.HUB) && path.at(-1) !== Board.HUB));
  for (let from = 0; from < 49; from++) for (let roll = 1; roll <= 12; roll++) {
    const all = Object.entries(Board.destinations(from, roll));
    assert.ok(all.length, `somewhere to go from ${from} with ${roll}`);
    for (const [end, path] of all) {
      assert.strictEqual(new Set(path).size, path.length);
      assert.ok(path.length - 1 === roll || ['planet', 'hub'].includes(Board.tiles[end].type));
      for (let i = 1; i < path.length; i++) assert.ok(Board.tiles[path[i - 1]].near.includes(path[i]));
      assert.ok(path.slice(1, -1).every((t) => Board.tiles[t].type !== 'planet'), 'planets always stop you');
    }
  }
  const holed = Board.destinations(Board.HUB, 3, (t) => t === 1);
  assert.deepStrictEqual(holed[1], [0, 1], 'a black hole stops you');
  assert.ok(!holed[3]);
});

test('turns: right goes again, wrong passes, and the order never changes', () => {
  const { g, land, play, until } = table(3);
  const order = g.players.map((p) => p.pid);
  const first = g.active.pid;
  land(colorTile); play(true);
  assert.strictEqual(g.step, 'ready');
  assert.strictEqual(g.active.pid, first);
  land(colorTile); play(false);
  for (let i = 1; i <= 4; i++) {
    until('ready');
    assert.strictEqual(g.active.pid, order[i % 3]);
    land(Board.planet(0)); play(false);
  }
});

test('oxygen: drains only while the active question is open, carries over, and running out is wrong', () => {
  const { g, clock, land, until, answer } = table(3);
  clock.tick(5000);
  assert.strictEqual(g.oxygenLeft(), TIMING.oxygen);
  land(colorTile); until('question');
  clock.tick(20000);
  assert.strictEqual(g.oxygenLeft(), 70000);
  answer(g.active, true);
  clock.tick(3000); // the others' last seconds cost nothing
  assert.strictEqual(g.oxygenLeft(), 70000);
  until('ready');
  assert.strictEqual(g.oxygenLeft(), 70000);
  const me = g.active;
  land(colorTile); until('question');
  clock.tick(70001);
  assert.ok(g.q.closing);
  until('reveal');
  assert.strictEqual(g.q.right, false);
  until('ready');
  assert.notStrictEqual(g.active, me);
  assert.strictEqual(g.oxygenLeft(), TIMING.oxygen);
});

test('playing along: stardust for the others only, 4 more seconds after the active player, and no early peeking', () => {
  const { g, clock, land, until, answer } = table(3);
  land(colorTile); until('question');
  const [a, b] = g.others();
  answer(a, true);
  for (const view of [g.tvView(), g.phoneView(b.pid), g.phoneView(g.active.pid)]) {
    const s = JSON.stringify(view);
    assert.ok(!s.includes('"key"') && !s.includes('solution') && !s.includes('results'));
    assert.strictEqual(view.q.locked, 1);
  }
  assert.ok(answer(a, false).error, 'one answer each');
  answer(g.active, true);
  assert.strictEqual(g.step, 'question');
  clock.tick(3900);
  assert.strictEqual(g.step, 'question');
  clock.tick(200);
  assert.strictEqual(g.step, 'reveal');
  assert.deepStrictEqual([g.active.dust, a.dust, b.dust], [0, 1, 0]);
});

test('planets: a hard question for the relic, retry after a miss, ordinary once owned', () => {
  const { g, land, play, until } = table(2);
  const p = g.active;
  land(Board.planet(2)); until('question');
  assert.strictEqual(g.q.item.level, 3);
  assert.strictEqual(g.q.pack, g.packs[2]);
  play(false);
  until('ready'); land(colorTile); play(false); // the other player's turn
  until('ready');
  assert.strictEqual(g.active, p);
  assert.ok(g.publicView().retry);
  assert.ok(g.act(p.pid, 'retry').ok);
  play(true);
  assert.strictEqual(g.step, 'relic');
  assert.deepStrictEqual(p.relics, [2]);
  until('ready');
  assert.strictEqual(g.active, p, 'they keep going');
  land(Board.planet(2)); until('question');
  assert.ok(g.q.item.level < 3);
  play(false);
  assert.strictEqual(p.retry, false);
});

test('power-ups: prices, a limit of three, and when they can be used', () => {
  const { g, clock, until, land } = table(3);
  const p = g.active;
  p.dust = 100;
  land(Board.HUB);
  assert.strictEqual(g.step, 'shop');
  assert.ok(g.act(p.pid, 'buy', { power: 'toString' }).error);
  assert.ok(g.act(g.others()[0].pid, 'buy', { power: 'half' }).error);
  for (const k of ['half', 'tank', 'reroute']) g.act(p.pid, 'buy', { power: k });
  assert.strictEqual(p.dust, 100 - POWERS.half.cost - POWERS.tank.cost - POWERS.reroute.cost);
  assert.ok(g.act(p.pid, 'buy', { power: 'half' }).error, 'three at most');
  assert.ok(g.act(p.pid, 'use', { power: 'half' }).error, 'no question open');
  g.act(p.pid, 'leave'); until('question');
  clock.tick(10000);
  g.act(p.pid, 'use', { power: 'tank' });
  assert.strictEqual(g.oxygenLeft(), 100000);
  const before = g.q.item.id;
  const { pack } = g.q;
  g.act(p.pid, 'use', { power: 'reroute' });
  until('question');
  assert.notStrictEqual(g.q.item.id, before);
  assert.strictEqual(g.q.pack, pack);
  assert.strictEqual(g.history.get(pack.id, before), 'missed');
  assert.strictEqual(g.oxygenLeft(), 100000);
  g.act(p.pid, 'use', { power: 'half' });
  assert.deepStrictEqual(p.powers, []);
  const mine = JSON.stringify(g.phoneView(p.pid).q.view);
  assert.notStrictEqual(mine, JSON.stringify(g.phoneView(g.others()[0].pid).q.view), 'only the active player is helped');
  assert.ok(g.act(p.pid, 'use', { power: 'half' }).error);
});

test('Half-Life: choices, pairs and ranges', () => {
  const rng = seeded(4);
  const c = formats.choice.deal({ answer: 'a', wrong: ['b', 'c', 'd'] }, rng);
  const { gone } = formats.choice.half(c, rng);
  assert.strictEqual(gone.length, 2);
  assert.ok(!gone.includes(c.key));
  const m = formats.match.deal({ pairs: [['a', '1'], ['b', '2'], ['c', '3'], ['d', '4']] }, rng);
  for (const [l, r] of formats.match.half(m, rng).locked) assert.strictEqual(m.key[l], r);
  const s = formats.slider.deal({ answer: 7, min: 0, max: 40, step: 1, within: 2 });
  for (let i = 0; i < 200; i++) { const h = formats.slider.half(s, rng); assert.ok(h.min >= 0 && h.max <= 40 && h.max - h.min === 20 && h.min <= 7 && h.max >= 7); }
  assert.strictEqual(formats.truefalse.half(), null);
});

test('Double Burn rolls two dice', () => {
  const { g } = table(2);
  g.active.powers = ['double'];
  g.act(g.active.pid, 'use', { power: 'double' });
  assert.strictEqual(g.info.dice.length, 2);
});

test('black holes: only on nearby empty tiles; they stop the next other player and vanish', () => {
  const { g, clock, until } = table(2);
  const [me] = [g.active];
  const [other] = g.others();
  me.powers = ['hole', 'hole'];
  other.pos = 2;
  for (const tile of [Board.HUB, Board.planet(0), 2, 'x', undefined, 99, -1, null]) assert.ok(g.act(me.pid, 'use', { power: 'hole', target: tile }).error, `not on ${tile}`);
  assert.ok(g.act(me.pid, 'use', { power: 'hole', target: 3 }).ok);
  assert.ok(g.act(me.pid, 'use', { power: 'hole', target: 3 }).error, 'one hole per tile');
  assert.strictEqual(g.step, 'ready');
  assert.strictEqual(g.stops(me)(3), false, 'the owner flies over');
  g.endTurn(); until('ready');
  g.routes = Board.destinations(2, 4, g.stops(other));
  assert.ok(g.routes[3], 'stops them at the hole');
  assert.ok(!g.routes[4]);
  g.travel(3);
  assert.ok(g.info.caught);
  clock.next();
  assert.strictEqual(g.holes.length, 0);
  until('question');
});

test('Wormhole: swaps places, still rolls, and gives nothing', () => {
  const { g, until } = table(2);
  const me = g.active;
  const [other] = g.others();
  me.powers = ['wormhole'];
  other.pos = Board.planet(1); other.retry = true;
  me.pos = 5;
  g.act(me.pid, 'use', { power: 'wormhole', target: other.pid });
  assert.deepStrictEqual([me.pos, other.pos, other.retry], [Board.planet(1), 5, false]);
  until('ready');
  assert.strictEqual(g.publicView().retry, false);
  assert.deepStrictEqual(me.relics, []);
  me.powers = ['wormhole'];
  other.pos = Board.HUB; other.ready = true;
  assert.ok(g.act(me.pid, 'use', { power: 'wormhole', target: other.pid }).error, 'a launch-ready player on the hub is safe');
});

test('showdowns: the closest wins and moves the loser; the challenger can lose', () => {
  const { g, clock, land, until } = table(3);
  const me = g.active;
  const [other, third] = g.others();
  other.pos = 5;
  land(5);
  assert.strictEqual(g.step, 'challenge');
  assert.ok(g.act(me.pid, 'challenge', { target: third.pid }).error, 'only someone on your tile');
  g.act(me.pid, 'challenge', { target: other.pid });
  assert.ok(g.act(third.pid, 'guess', { answer: 70 }).error);
  g.act(me.pid, 'guess', { answer: 10 });
  assert.ok(!JSON.stringify(g.publicView()).includes('"answers"'));
  g.act(other.pid, 'guess', { answer: 60 });
  assert.strictEqual(g.step, 'showdownReveal');
  assert.strictEqual(g.duel.winner, other.pid);
  clock.next();
  assert.ok(g.act(me.pid, 'throw', { tile: 6 }).error);
  for (const t of [Board.planet(0), Board.HUB, 5, 40, undefined]) assert.ok(g.act(other.pid, 'throw', { tile: t }).error, `not to ${t}`);
  g.holes = [{ tile: 4, owner: null }];
  assert.ok(g.act(other.pid, 'throw', { tile: 4 }).ok);
  assert.strictEqual(me.pos, 4);
  until('question');
  assert.strictEqual(g.holes.length, 1, "being thrown doesn't set off a black hole");
  assert.strictEqual(g.q.pack, g.packs[Board.tiles[4].slot], 'the question is for the tile they ended up on');
});

test('showdowns: ties go to the first to lock in, no answer loses, and silence changes nothing', () => {
  const duel = (guesses) => {
    const { g, clock, land } = table(2);
    const me = g.active;
    const [other] = g.others();
    other.pos = 5; land(5);
    g.act(me.pid, 'challenge', { target: other.pid });
    for (const [who, a] of guesses) g.act((who === 'me' ? me : other).pid, 'guess', { answer: a });
    if (g.step === 'showdown') clock.next();
    const winner = g.duel.winner && (g.duel.winner === me.pid ? 'me' : 'other');
    clock.next();
    return [winner, g.step];
  };
  assert.deepStrictEqual(duel([['other', 60], ['me', 80]]), ['other', 'throw']);
  assert.deepStrictEqual(duel([['me', 80], ['other', 60]]), ['me', 'throw']);
  assert.deepStrictEqual(duel([['me', 0]]), ['me', 'throw']);
  assert.deepStrictEqual(duel([]), [null, 'lead']);
});

test('showdowns: once per turn, and never on the hub', () => {
  const { g, land } = table(2);
  const [other] = g.others();
  g.active.dust = 0;
  other.pos = Board.HUB; land(Board.HUB);
  assert.strictEqual(g.step, 'lead');
  other.pos = 5; g.challenged = true; land(5);
  assert.strictEqual(g.step, 'lead');
});

test('events: salvage, storm, junk, lightning and meteors', () => {
  const event = Board.tiles.findIndex((t) => t.type === 'event');
  const fire = (kind, setup = () => {}) => { const t = table(3); t.g.eventBag = [kind]; setup(t); t.land(event); t.play(true); assert.strictEqual(t.g.step, 'event'); return t; };

  let t = fire('salvage');
  assert.strictEqual(t.g.active.powers.length, 1);
  t = fire('salvage', ({ g }) => { g.active.powers = ['half', 'half', 'half']; });
  assert.strictEqual(t.g.active.dust, 3);

  t = fire('storm');
  const starter = t.g.active;
  t.until('ready'); t.land(colorTile); t.play(false, true);
  assert.deepStrictEqual(t.g.others().filter((p) => p !== starter).map((p) => p.dust).concat(t.g.active.dust).sort(), [2, 2]);
  for (let i = 0; i < 2; i++) { assert.ok(t.g.storming()); t.until('ready'); t.land(colorTile); t.play(false); }
  assert.strictEqual(t.g.active, starter);
  assert.ok(!t.g.storming(), 'one lap');

  t = fire('junk');
  assert.strictEqual(t.g.holes.length, 3);
  assert.ok(t.g.holes.every((h) => Board.tiles[h.tile].ring && t.g.stops(t.g.active)(h.tile)), 'they catch anyone');

  t = fire('lightning');
  const oxygen = t.g.oxygenLeft();
  for (let i = 0; i < 3; i++) {
    t.until('question');
    assert.strictEqual(t.g.q.item.format, 'choice');
    t.clock.tick(3000);
    for (const p of t.g.players) t.answer(p, p === t.g.active);
    assert.strictEqual(t.g.step, 'reveal');
    t.clock.next();
  }
  assert.strictEqual(t.g.step, 'ready');
  assert.strictEqual(t.g.active.dust, 6);
  assert.strictEqual(t.g.oxygenLeft(), oxygen);

  t = fire('meteor');
  const [a, b] = t.g.others();
  a.pos = 4; b.pos = Board.planet(1);
  t.until('question');
  t.answer(t.g.active, true);
  t.answer(a, false); t.answer(b, false);
  t.until('moving');
  assert.strictEqual(a.pos, 2, 'two steps towards the hub');
  assert.strictEqual(b.pos, Board.planet(1), 'planets are shelter');
  assert.strictEqual(Board.towardsHub(1, 2).length, 1, 'never into the hub');
});

test('events come from a shuffled bag that is two-thirds power-ups', () => {
  const { g } = table(2);
  const kinds = [];
  for (let i = 0; i < 12; i++) { g.event(); kinds.push(g.info.event); g.holes = []; g.active.powers = []; }
  assert.strictEqual(kinds.filter((k) => k === 'salvage').length, 8);
  assert.strictEqual(new Set(kinds).size, 5);
});

test('the final: starts on reaching the pad, keeps lit lights, asks only the rest, and ten wins', () => {
  const { g, clock, land, play, until } = table(2, { relics: 1 });
  const p = g.active;
  land(Board.planet(0)); play(true);
  until('launchReady', 'ready'); until('ready');
  assert.ok(p.ready);
  land(Board.HUB);
  assert.strictEqual(g.step, 'launchIntro');
  until('launch');
  p.powers = ['half', 'tank'];
  assert.ok(g.act(p.pid, 'use', { power: 'tank' }).error);
  assert.ok(g.act(g.others()[0].pid, 'launch', { i: 0, answer: true }).error);
  assert.ok(!JSON.stringify(g.phoneView(p.pid).launch).includes('answer":'), 'no answer before they commit');
  for (let i = 0; i < 10; i++) {
    const { q } = g.launch.current;
    assert.ok(g.act(p.pid, 'launch', { i: i + 1, answer: true }).error, 'only the current statement');
    g.act(p.pid, 'launch', { i, answer: i < 6 ? q.answer : !q.answer });
  }
  assert.strictEqual(g.step, 'launchResult');
  assert.strictEqual(p.lights.filter(Boolean).length, 6);
  clock.next();
  until('ready'); assert.notStrictEqual(g.active, p);
  land(colorTile); play(false);
  until('launchIntro', 'ready');
  assert.strictEqual(g.step, 'launchIntro', 'straight back to the launch, with no roll');
  until('launch');
  assert.strictEqual(g.launch.todo.length, 4);
  g.act(p.pid, 'launch', { i: 0, answer: g.launch.current.q.answer });
  clock.tick(60000); // time runs out
  assert.strictEqual(g.step, 'launchResult');
  assert.strictEqual(p.lights.filter(Boolean).length, 7);
  until('ready'); land(colorTile); play(false); until('launch');
  for (let i = 0; i < 3; i++) g.act(p.pid, 'launch', { i, answer: g.launch.current.q.answer });
  clock.next();
  assert.strictEqual(g.phase, 'over');
  assert.strictEqual(g.winner, p.pid);
  assert.strictEqual(g.standings[0].pid, p.pid);
  assert.ok(g.act(null, 'again').ok);
  assert.strictEqual(g.phase, 'lobby');
});

test('nobody can freeze the game: idle choices are made, and a player who leaves is passed over', () => {
  const { g, clock, until, land } = table(3);
  const first = g.active;
  clock.tick(TIMING.idle + 1);
  assert.notStrictEqual(g.step, 'ready');
  until('question', 'route', 'challenge');
  g.enter('ready', TIMING.idle, () => g.roll(false));
  g.setConnected(first.pid, false);
  clock.tick(14000);
  assert.strictEqual(g.active, first);
  clock.tick(1500);
  assert.notStrictEqual(g.active, first);
  // Coming back in time keeps the turn
  until('ready');
  const second = g.active;
  land(colorTile); until('question');
  g.setConnected(second.pid, false);
  clock.tick(10000);
  g.setConnected(second.pid, true);
  clock.tick(10000);
  assert.strictEqual(g.step, 'question');
  assert.strictEqual(g.active, second);
  // With everyone gone the game waits
  for (const p of g.players) g.setConnected(p.pid, false);
  clock.tick(10 * 60000);
  assert.strictEqual(g.active, second);
});

test('packs: the favourites win, and ties go first to someone with none of theirs in', () => {
  const g = new Game({ packs: packs(8), showdown, clock: fakeClock(), rng: seeded(3) });
  const [a, b, c] = ['A', 'B', 'C'].map((n) => g.join(n).pid);
  const fav = (pid, ...ids) => ids.forEach((i) => g.act(pid, 'fav', { pack: `pack-${i}` }));
  fav(a, 1, 2, 3, 4, 5, 6); fav(b, 1, 2); fav(c, 8);
  for (let i = 0; i < 20; i++) {
    const ids = g.choosePacks().map((k) => k.id);
    assert.strictEqual(new Set(ids).size, 6);
    for (const id of ['pack-1', 'pack-2', 'pack-8']) assert.ok(ids.includes(id));
    assert.ok(!ids.includes('pack-7'));
  }
  assert.ok(g.act(a, 'fav', { pack: 'nope' }).error);
});

test('the lobby: rocket colours are unique, the VIP picks 1 to 6 relics, and late joiners watch', () => {
  const g = new Game({ packs: packs(8), showdown, clock: fakeClock(), rng: seeded(3) });
  const [a, b] = ['A', 'B'].map((n) => g.join(n).pid);
  assert.strictEqual(g.settings.relics, 6);
  assert.ok(g.act(b, 'color', { color: g.player(a).color }).error);
  assert.ok(g.act(b, 'color', { color: 7 }).ok);
  for (const relics of [0, 7, 2.5, '3', null]) assert.ok(g.act(a, 'relics', { relics }).error);
  assert.ok(g.act(b, 'relics', { relics: 3 }).error, 'only the VIP');
  assert.ok(g.act(a, 'relics', { relics: 3 }).ok);
  assert.ok(g.act(b, 'start').error);
  assert.ok(g.act(a, 'start').ok);
  const late = g.join('Late').pid;
  assert.ok(g.phoneView(late).me.spectator);
  assert.ok(g.act(late, 'roll').error);
  g.act(a, 'end');
  g.act(a, 'again');
  assert.ok(!g.phoneView(late).me.spectator);
});

test('a song that will not load is swapped for another question', async () => {
  const clock = fakeClock();
  const g = new Game({ packs: packs(8, { audio: true }), showdown, clock, rng: seeded(5), prepare: () => Promise.reject(new Error('offline')) });
  g.join('A'); g.join('B'); g.act(null, 'start');
  while (g.step !== 'ready') clock.next();
  for (let i = 0; i < 12; i++) {
    g.active.pos = colorTile; g.ask();
    await new Promise((r) => setImmediate(r));
    clock.tick(TIMING.lead + 1);
    assert.strictEqual(g.step, 'question');
    assert.ok(!g.q.item.audio);
  }
});

test('simulation: whole games between bots finish', () => {
  const { playOne } = require('../tools/simulate');
  for (let seed = 1; seed <= 12; seed++) {
    const r = playOne(seed, { players: 2 + (seed % 7), relics: 1 + (seed % 6) });
    assert.ok(r.minutes > 2 && r.minutes < 300);
  }
});
