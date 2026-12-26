// Music data, bots, slow motion and awards.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const M = require('../public/music.js');
const { createSim } = require('../public/sim/sim.js');
const { SKILLS } = require('../public/sim/bots.js');
const { deal } = require('../public/sim/gadgets.js');
const LEVELS = require('../public/sim/levels.js');
const P = require('../public/sim/pieces.js');
const { awards } = require('../server.js');
const seeded = (n) => { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

test('dust-up: every song is well formed, and every level has its own band', () => {
  for (const [name, S] of Object.entries(M.SONGS)) for (const id of S.form) {
    const sec = S.sections[id];
    assert.equal(sec.chords.length, sec.lead.length, `${name} ${id}`);
    for (const line of sec.lead) { const n = line.split(' ').filter(Boolean).length; assert.ok([0, 8, 16].includes(n), `${name} ${id}: "${line}"`); assert.ok(M.read(line).every((q) => Number.isInteger(q.d))); }
  }
  for (const level of Object.keys(LEVELS)) { assert.ok(M.MOODS[level], level); assert.ok(M.SONGS[M.fightSong(level)]); }
  // sound.js can play every instrument named here
  const sound = fs.readFileSync(path.join(__dirname, '../public/sound.js'), 'utf8');
  for (const song of Object.keys(M.SONGS)) for (const mood of Object.keys(M.MOODS)) for (const heat of [0, 1, 2]) for (let n = 0; n < M.length(song); n++) for (const e of M.bar(song, mood, n, heat)) {
    assert.ok(e.at >= 0 && e.at < 17 && e.l > 0 && e.v > 0 && e.v <= 1 && e.n > 20 && e.n < 100, JSON.stringify(e));
    assert.ok(sound.includes(`\n    ${e.i}: `), e.i);
  }
  assert.ok(M.bar('scrap', 'bookshelf', 4, 1).length > M.bar('scrap', 'bookshelf', 4, 0).length, 'hotter is fuller');
  assert.ok(M.tempo('scrap', 'clock', 2) > M.tempo('scrap', 'clock', 0));
});

test('dust-up: every gadget has its own sound', () => {
  const { GADGETS } = require('../public/sim/gadgets.js');
  const use = fs.readFileSync(path.join(__dirname, '../public/sound.js'), 'utf8').split('const USE = {')[1].split('\n  };')[0];
  for (const id of Object.keys(GADGETS)) assert.match(use, new RegExp(`\\b${id}: `));
});

test('dust-up: bots stay on their feet and go after someone who stands still', () => {
  const run = (skill) => {
    let idle = 0, falls = 0, kos = 0, n = 0;
    for (const level of Object.keys(LEVELS)) for (let i = 0; i < 6; i++) {
      const rng = seeded(1000 + n * 77), sim = createSim({ level, skill, rng, gadgets: deal([], rng), fighters: [{ id: 'idle' }, { id: 'a', bot: true }, { id: 'b', bot: true }, { id: 'c', bot: true }] });
      while (!sim.result) { sim.step(1 / 60); for (const e of sim.events.splice(0)) if (e.name === 'ko') { kos++; if (sim.fell.includes(e.id)) falls++; } }
      n++; if (sim.result.winner === 'idle') idle++;
    }
    return { idle: idle / n, falls: falls / kos };
  };
  const normal = run('normal');
  assert.ok(normal.idle < 0.3, `standing still won ${normal.idle}`);
  assert.ok(normal.falls < 0.15, `${normal.falls} of knock-outs were falls`);
  assert.deepEqual(Object.keys(SKILLS), ['easy', 'normal', 'mean']);
});

test('dust-up: slow motion runs the same fight, slower', () => {
  const make = () => createSim({ level: 'bookshelf', rng: seeded(5), fighters: [{ id: 'a' }, { id: 'b' }] });
  const full = make(), slow = make();
  for (let i = 0; i < 120; i++) full.step(1 / 60);
  for (let i = 0; i < 120 * 4; i++) slow.step(1 / 60, 0.25);
  assert.ok(Math.abs(full.t - slow.t) < 0.02);
  assert.ok(Math.abs(full.players[0].y - slow.players[0].y) < 1);
});

test('dust-up: sneaky bots only place where it fits, and a nozzle where the junk is', () => {
  const rng = seeded(9);
  for (const level of Object.keys(LEVELS)) {
    const placed = [];
    for (let i = 0; i < 40; i++) { const kind = Object.keys(P.PIECES)[i % 17], s = P.cunning(level, placed, kind, rng); if (!s) continue; assert.equal(P.blocked(level, placed, s), null); placed.push({ id: i, ...s }); }
    assert.ok(placed.length > 30);
    assert.ok(P.swallowed(placed, P.cunning(level, placed, 'gulp', rng)).length >= 2);
  }
});

test('dust-up: awards go to different people, for doing something', () => {
  const p = (id, stats) => ({ id, points: 0, stats: { traps: 0, own: 0, kos: 0, fell: 0, first: 0, quiet: 0, ...stats } });
  assert.deepEqual(awards([p('a'), p('b')]), []);
  const list = awards([p('a', { traps: 4, own: 2, kos: 5 }), p('b', { traps: 1, own: 1, kos: 3 }), p('c', { quiet: 6, first: 3 })]);
  assert.deepEqual(list.map((a) => a.to), ['a', 'b', 'c']);
  assert.equal(list[0].title, 'Most Dangerous Decorator');
  assert.ok(awards(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => p(id, { traps: 3, own: 3, kos: 3, fell: 3, first: 3, quiet: 3 }))).length === 4);
});
