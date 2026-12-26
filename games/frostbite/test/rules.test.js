// Sandcastle Siege: the rules, played directly against the engine with a fast clock.
const test = require('node:test');
const assert = require('node:assert');
const { createEngine } = require('../lib/engine');
const cfg = require('../lib/config');

const run = (E, secs) => { for (let i = 0; i < secs / cfg.TICK; i++) E.step(cfg.TICK); };
function game(n = 2) {
  const E = createEngine({ rand: () => 0.5 });
  const ids = Array.from({ length: n }, (_, i) => E.join(null, 'P' + i).id);
  return { E, ids };
}

test('frostbite: start gives everyone fish and a build break', () => {
  const { E, ids } = game(2);
  assert.strictEqual(E.start().ok, true);
  assert.strictEqual(E.g.phase, 'break');
  for (const id of ids) assert.strictEqual(E.player(id).fish, cfg.RULES.startFish);
  run(E, cfg.RULES.firstBreak + 0.1);
  assert.strictEqual(E.g.phase, 'wave', 'the break ends on its own');
});

test('frostbite: everyone tapping Ready starts the wave early', () => {
  const { E, ids } = game(3);
  E.start();
  E.setReady(ids[0], true);
  E.setReady(ids[1], true);
  assert.strictEqual(E.g.phase, 'break');
  E.leave(ids[2]); // someone who left doesn't hold the team up
  E.setReady(ids[0], true);
  assert.strictEqual(E.g.phase, 'wave');
});

test('frostbite: building, upgrading someone else\'s tower, and scrapping', () => {
  const { E, ids: [a, b] } = game(2);
  E.start();
  const cost = cfg.TOWERS.snowballer.levels[0].cost;
  assert.strictEqual(E.build(a, 3, 'snowballer').ok, true);
  assert.strictEqual(E.player(a).fish, cfg.RULES.startFish - cost);
  assert.match(E.build(b, 3, 'frost').error, /already/);
  assert.match(E.build(b, 99, 'frost').error, /pad/);
  assert.match(E.build(b, 2, 'laser').error, /pad/);
  // b chips in on a's tower
  const up = cfg.TOWERS.snowballer.levels[1].cost;
  assert.strictEqual(E.upgrade(b, 3).ok, true);
  assert.strictEqual(E.g.towers[3].level, 1);
  assert.strictEqual(E.player(b).fish, cfg.RULES.startFish - up);
  // only the builder can scrap, for 60% of everything spent on it
  assert.match(E.sell(b, 3).error, /built/);
  const before = E.player(a).fish;
  assert.strictEqual(E.sell(a, 3).ok, true);
  assert.strictEqual(E.player(a).fish, before + Math.floor((cost + up) * cfg.SELL_BACK));
  assert.strictEqual(E.g.towers[3], null);
});

test('frostbite: you can only spend fish you have, and only while playing', () => {
  const { E, ids: [a] } = game(1);
  assert.match(E.build(a, 0, 'snowballer').error, /Not now/, 'not in the lobby');
  E.start();
  E.player(a).fish = 10;
  assert.match(E.build(a, 0, 'aurora').error, /150 shells/);
  assert.match(E.repair(a).error, /one piece/);
  E.g.igloo.hp = 20;
  E.player(a).fish = 60;
  assert.strictEqual(E.repair(a).ok, true);
  assert.strictEqual(E.g.igloo.hp, 20 + cfg.RULES.repair.hp);
  assert.strictEqual(E.player(a).fish, 10);
});

test('frostbite: thrown snowballs hit after their flight and need a reload', () => {
  const { E, ids: [a, b] } = game(2);
  E.start();
  assert.match(E.throwAt(a, 300, 560).error, /Wait/, 'no throwing between waves');
  E.skipBreak();
  run(E, 4); // let a few penguins out
  const target = E.g.enemies[0];
  assert.ok(target, 'crabs walk out of the sea');
  const hp = target.hp;
  assert.strictEqual(E.throwAt(a, target.x, target.y).ok, true);
  assert.match(E.throwAt(a, target.x, target.y).error, /Reloading/);
  assert.match(E.throwAt(b, NaN, 3).error, /aim/);
  assert.strictEqual(target.hp, hp, 'not hit yet: the snowball is in the air');
  // freeze the target so the snowball lands where it was aimed
  target.frozenUntil = E.g.time + 5;
  run(E, cfg.RULES.throw.flight + 0.1);
  assert.ok(target.hp < hp || !E.g.enemies.includes(target), 'the snowball landed');
  assert.strictEqual(E.player(a).stats.throws, 1);
});

test('frostbite: kills pay every player, and cleared waves pay a bonus', () => {
  const { E, ids: [a, b] } = game(2);
  E.start();
  for (let s = 0; s < cfg.SLOTS.length; s++) E.g.towers[s] = { type: 'aurora', level: 2, owner: a, invested: 0, cd: 0, target: null };
  E.skipBreak();
  const fishB = E.player(b).fish;
  let guard = 0;
  while (E.g.phase === 'wave' && guard++ < 4000) E.step(cfg.TICK);
  assert.strictEqual(E.g.phase, 'break');
  assert.strictEqual(E.g.wave, 1);
  const bounty = cfg.ENEMIES.shambler.bounty * 10;
  assert.strictEqual(E.player(b).fish, fishB + bounty + cfg.RULES.waveBonus(0), 'b earns from a\'s towers too');
  assert.strictEqual(E.player(a).stats.kills, 10);
  assert.strictEqual(E.g.igloo.hp, cfg.RULES.iglooHp);
});

test('frostbite: penguins that reach the igloo bite it, and the game is lost at zero', () => {
  const { E } = game(1);
  E.start();
  E.g.igloo.hp = 3;
  E.skipBreak();
  let guard = 0;
  while (E.g.phase === 'wave' && guard++ < 20000) E.step(cfg.TICK);
  assert.strictEqual(E.g.phase, 'over');
  assert.strictEqual(E.g.result.won, false);
  assert.strictEqual(E.g.result.wave, 1);
  assert.ok(E.g.result.awards.length >= 1, 'everyone gets an award');
});

test('frostbite: a well-built fort wins all ten waves, and the VIP can go again', () => {
  const { E, ids: [a] } = game(1);
  E.start();
  for (let s = 0; s < cfg.SLOTS.length; s++) E.g.towers[s] = { type: s % 2 ? 'aurora' : 'mortar', level: 2, owner: a, invested: 0, cd: 0, target: null };
  let guard = 0;
  while (E.g.phase !== 'over' && guard++ < 200000) { E.step(cfg.TICK); if (E.g.phase === 'break') E.skipBreak(); }
  assert.strictEqual(E.g.result.won, true);
  assert.strictEqual(E.g.result.stars, 3);
  assert.strictEqual(E.backToLobby().ok, true);
  assert.strictEqual(E.g.phase, 'lobby');
  E.start();
  assert.strictEqual(E.g.towers.filter(Boolean).length, 0, 'a new game starts with an empty field');
});

test('frostbite: the avalanche needs most of the team holding at once', () => {
  const { E, ids } = game(4);
  E.start();
  E.skipBreak();
  run(E, 6);
  E.g.aval.meter = cfg.RULES.avalanche.kills;
  assert.strictEqual(E.holdNeed(), 3);
  E.hold(ids[0], true);
  E.hold(ids[1], true);
  run(E, 1);
  assert.strictEqual(E.g.aval.meter, cfg.RULES.avalanche.kills, 'two of four is not enough');
  assert.ok(E.g.enemies.length > 0);
  // phones repeat the hold every 0.4s while the button is down
  for (let k = 0; k < 5; k++) { for (const id of ids.slice(0, 3)) E.hold(id, true); run(E, 0.4); }
  assert.strictEqual(E.g.aval.meter < cfg.RULES.avalanche.kills, true, 'it fired and the meter emptied');
  assert.ok(E.g.enemies.every((e) => e.frozenUntil > E.g.time), 'survivors are frozen');
});

test('frostbite: a held button lets go by itself if the phone stops repeating it', () => {
  const { E, ids } = game(1);
  E.start();
  E.skipBreak();
  E.g.aval.meter = cfg.RULES.avalanche.kills;
  E.hold(ids[0], true);
  assert.strictEqual(E.holders(), 1);
  run(E, 1.0); // not enough to fire (1.5s) but the hold is still fresh
  assert.strictEqual(E.holders(), 1);
  run(E, 0.4);
  assert.strictEqual(E.holders(), 0);
});

test('frostbite: late joiners get fish to catch up; names are unique and trimmed', () => {
  const { E } = game(1);
  assert.match(E.join(null, '  p0 ').error, /already/);
  assert.match(E.join(null, '   ').error, /name/);
  E.start();
  E.g.wave = 4;
  const late = E.join(null, 'Latecomer');
  assert.strictEqual(E.player(late.id).fish, cfg.RULES.lateFish(4));
});

test('frostbite: more players means tougher penguins', () => {
  const hp = (n) => { const { E } = game(n); E.start(); E.skipBreak(); run(E, 0.2); return E.g.enemies[0].max; };
  assert.ok(hp(4) > hp(1) * 3);
});

test('frostbite: Cocoa Rush speeds up every tower during a wave, stacks, and has a cap', () => {
  const { E, ids: [a] } = game(1);
  E.start();
  E.player(a).fish = 1000;
  assert.match(E.cocoa(a).error, /crabs/, 'only during a wave');
  E.skipBreak();
  assert.strictEqual(E.cocoa(a).ok, true);
  assert.strictEqual(E.player(a).fish, 1000 - cfg.RULES.cocoa.cost);
  assert.strictEqual(E.cocoa(a).ok, true);
  assert.strictEqual(E.cocoa(a).ok, true);
  assert.match(E.cocoa(a).error, /already/, 'capped');
  assert.ok(Math.abs(E.cocoaLeft() - cfg.RULES.cocoa.secs * 3) < 1e-6);
  // a boosted snowballer fires faster than its normal rate
  E.g.towers[0] = { type: 'snowballer', level: 0, owner: a, invested: 0, cd: 1, target: null };
  E.step(cfg.TICK);
  assert.ok(Math.abs(E.g.towers[0].cd - (1 - cfg.TICK * cfg.RULES.cocoa.boost)) < 1e-9);
});

test('frostbite: review fixes: rejoin by name, cocoa survives the break, inherited keys, leaving completes Ready', () => {
  // someone who lost their saved id types their name again mid-game and gets their player back
  const { E, ids: [a, b] } = game(2);
  E.start();
  E.build(b, 2, 'snowballer');
  E.leave(b);
  assert.strictEqual(E.join(null, 'p1').id, b);
  assert.strictEqual(E.g.towers[2].owner, b);
  assert.match(E.join(null, 'P1').error, /already/, 'but not while they are still connected');

  // inherited keys are not difficulties or towers
  assert.match(E.build(a, 0, 'toString').error, /pad/);
  const { E: L } = game(1);
  assert.match(L.setDifficulty('constructor').error, /Unknown/);

  // if the last unready player leaves, the wave starts
  E.setReady(a, true);
  E.leave(b);
  assert.strictEqual(E.g.phase, 'wave');

  // cocoa bought at the end of a wave is kept for the next one, and shots in the air are dropped
  E.player(a).fish = 1000;
  E.cocoa(a);
  E.g.enemies = [];
  E.g.spawns = [];
  E.g.hits.push({ at: E.g.time + 5, kind: 'throw', x: 0, y: 0, dmg: 1, splash: 1, owner: a });
  E.step(cfg.TICK);
  assert.strictEqual(E.g.phase, 'break');
  assert.strictEqual(E.g.hits.length, 0);
  run(E, cfg.RULES.breakTime + 0.1);
  assert.strictEqual(E.g.phase, 'wave');
  assert.ok(E.cocoaLeft() > cfg.RULES.cocoa.secs - 0.2, 'the paid-for cocoa is all still there');
});

test('frostbite: the theme changes in the lobby only, and changes words but no rules', () => {
  const { E, ids: [a] } = game(1);
  assert.strictEqual(E.g.theme, 'classic');
  for (const bad of ['halloween', 'toString', '', null, undefined, 3, {}]) assert.match(E.setTheme(bad).error, /Unknown/);
  assert.strictEqual(E.g.theme, 'classic');
  assert.strictEqual(E.setTheme('christmas').ok, true);
  E.start();
  assert.match(E.setTheme('classic').error, /lobby/);
  E.player(a).fish = 10;
  assert.strictEqual(E.build(a, 0, 'aurora').error, 'Needs 150 fish');
  assert.match(E.repair(a).error, /igloo/);
  assert.match(E.throwAt(a, 1, 1).error, /penguins/);

  // the same seed and moves give the same fight in both themes
  const play = (theme) => {
    let s = 5;
    const X = createEngine({ rand: () => ((s = (s * 16807) % 2147483647) / 2147483647) });
    const id = X.join(null, 'Ana').id;
    X.setTheme(theme);
    X.start();
    X.build(id, 4, 'snowballer');
    X.build(id, 3, 'frost');
    let n = 0;
    while (X.g.phase !== 'over' && n++ < 200000) X.step(cfg.TICK);
    const { awards, ...rest } = X.g.result;
    return { rest, time: X.g.time, fish: X.player(id).fish, stats: X.player(id).stats, values: awards.map((w) => w.value), title: awards[0].title };
  };
  const { title: t1, ...one } = play('classic'), { title: t2, ...two } = play('christmas');
  assert.deepStrictEqual(one, two);
  assert.strictEqual(t1, 'Crab Cracker');
  assert.strictEqual(t2, 'Penguin Pulverizer');
});
