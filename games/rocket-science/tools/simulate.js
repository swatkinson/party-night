#!/usr/bin/env node
// Plays full games between bots in virtual time, using the real rules and the real screen timings:
//   node games/rocket-science/tools/simulate.js [games=300] [players=4] [relics=6]
// Reports game length, stardust income, and how often the leader at the halfway point wins.
// Bot thinking times are guesses at how long people take, so treat the lengths as estimates.
const { Game, POWERS, HAND } = require('../lib/engine');
const Board = require('../public/board');
const formats = require('../lib/formats');
const { packs, showdown, seeded, fakeClock } = require('../test/fixtures');

// How likely a player is to know a question of each level, and to judge a true-or-false statement
const SKILLS = { strong: { know: [0.92, 0.72, 0.5], tf: 0.85 }, middling: { know: [0.85, 0.58, 0.38], tf: 0.77 }, weak: { know: [0.75, 0.45, 0.28], tf: 0.7 } };
const MIX = ['strong', 'middling', 'middling', 'weak'];

function playOne(seed, { players = 4, relics = 6, mix = MIX, timing } = {}) {
  const rng = seeded(seed);
  const clock = fakeClock();
  const between = (a, b) => (a + rng() * (b - a)) * 1000;
  const chance = (p) => rng() < p;
  const g = new Game({ packs: packs(8), showdown, clock, rng, timing });
  const bots = Array.from({ length: players }, (_, i) => ({ pid: g.join(`Bot ${i}`).pid, skill: mix[i % mix.length] }));
  g.act(null, 'relics', { relics });
  g.act(null, 'start');
  const t0 = clock.now();
  const seen = new Set();
  const log = []; // progress over time, to find the halfway leader
  const stats = { questions: 0, showdowns: 0, planetTries: 0, planetWins: 0, turns: 0, launches: 0, bought: 0, events: 0 };
  let marked = -1;

  const act = (pid, type, data) => g.act(pid, type, typeof data === 'function' ? data() : data);
  const later = (ms, fn) => clock.set(fn, ms);
  const toGo = (p) => (p.ready ? Board.distances(p.pos)[Board.HUB] : Math.min(...[0, 1, 2, 3, 4, 5].filter((s) => !p.relics.includes(s)).map((s) => Board.distances(p.pos)[Board.planet(s)])));
  const answerFor = (bot, right) => {
    const { item, dealt } = g.q;
    const p = g.player(bot.pid);
    const d = g.dealtFor(p);
    if (right) return formats[item.format].solution(dealt);
    if (item.format === 'choice') { const w = d.view.options.map((_, i) => i).filter((i) => i !== dealt.key && !(d.view.gone || []).includes(i)); return w[Math.floor(rng() * w.length)]; }
    if (item.format === 'match') return [dealt.key[1], dealt.key[0], dealt.key[2], dealt.key[3]];
    return d.view.max;
  };

  function think() {
    if (g.phase !== 'playing') return;
    const p = g.active;
    const key = `${g.seq}:${g.step === 'launch' ? g.launch.i : ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    const bot = bots.find((b) => b.pid === p.pid);
    const skill = SKILLS[bot.skill];
    const { seq } = g;
    const doing = (ms, fn) => later(ms, () => { if (g.seq === seq && g.phase === 'playing') fn(); });
    switch (g.step) {
      case 'turn': if (g.turnNumber !== marked) { marked = g.turnNumber; stats.turns++; log.push({ at: clock.now() - t0, score: g.players.map((x) => [x.pid, x.relics.length * 10 + x.lights.filter(Boolean).length]) }); } break;
      case 'explain': doing(between(5, 9), () => act(p.pid, 'skip', { seq })); break;
      case 'ready': doing(between(1.5, 5), () => {
        const lead = [...g.players].filter((x) => x !== p).sort((a, b) => toGo(a) - toGo(b))[0];
        if (p.powers.includes('wormhole') && g.swappable(p).includes(lead.pid) && toGo(p) > toGo(lead) + 4) return act(p.pid, 'use', { power: 'wormhole', target: lead.pid });
        if (p.powers.includes('hole') && chance(0.5) && g.holeSpots(p).length) return act(p.pid, 'use', { power: 'hole', target: g.holeSpots(p)[0] });
        if (p.retry) return act(p.pid, 'retry');
        if (p.powers.includes('double') && toGo(p) > 6) return act(p.pid, 'use', { power: 'double' });
        act(p.pid, 'roll');
      }); break;
      case 'route': doing(between(2, 7), () => {
        const goals = p.ready ? [Board.HUB] : [0, 1, 2, 3, 4, 5].filter((s) => !p.relics.includes(s)).map(Board.planet);
        const cost = (t) => Math.min(...goals.map((x) => Board.distances(t)[x])) - (t === Board.HUB && p.dust >= 5 ? 3 : 0);
        act(p.pid, 'go', { tile: [...g.info.options].sort((a, b) => cost(a) - cost(b) || rng() - 0.5)[0] });
      }); break;
      case 'shop': doing(between(5, 12), () => {
        for (const w of ['wormhole', 'half', 'reroute', 'double', 'hole', 'tank']) if (p.powers.length < HAND && p.dust >= POWERS[w].cost && !p.powers.includes(w)) { act(p.pid, 'buy', { power: w }); stats.bought++; }
        act(p.pid, 'leave');
      }); break;
      case 'challenge': doing(between(2, 5), () => {
        const target = g.info.options[0];
        if (chance(0.6)) { stats.showdowns++; act(p.pid, 'challenge', { target }); } else act(p.pid, 'leave');
      }); break;
      case 'showdown': for (const pid of g.duel.sides) doing(between(6, 17), () => act(pid, 'guess', { answer: Math.round(70 + (rng() - 0.5) * 60) })); break;
      case 'throw': doing(between(3, 8), () => {
        const loser = g.player(g.duel.loser);
        const far = (t) => Math.min(...[0, 1, 2, 3, 4, 5].filter((s) => !loser.relics.includes(s)).map((s) => Board.distances(t)[Board.planet(s)]));
        act(g.duel.winner, 'throw', { tile: [...g.info.options].sort((a, b) => far(b) - far(a))[0] });
      }); break;
      case 'question': {
        stats.questions++;
        const { level, format } = g.q.item;
        const extra = format === 'match' ? 8 : format === 'slider' ? 3 : 0;
        if (g.q.planet) stats.planetTries++;
        for (const b of bots) {
          const mine = b === bot && g.q.kind === 'turn';
          const right = chance(SKILLS[b.skill].know[level - 1]);
          const knows = right || chance(0.3); // sure of themselves, rightly or not
          const quick = g.q.kind === 'lightning';
          const { n } = g.q;
          doing(quick ? between(3, 9.5) : (extra * 1000) + (knows ? between(4, 10) : between(8, 24)), () => {
            if (g.q.n !== n || g.step !== 'question') return;
            let ok = right;
            if (mine && !knows && g.player(b.pid).powers.includes('half')) { act(b.pid, 'use', { power: 'half' }); ok = chance(0.6); }
            else if (mine && !knows && g.player(b.pid).powers.includes('reroute')) return act(b.pid, 'use', { power: 'reroute' });
            if (mine && ok && g.q.planet) stats.planetWins++;
            act(b.pid, 'answer', { n, answer: answerFor(b, ok) });
          });
        }
        break;
      }
      case 'event': stats.events++; break;
      case 'launchIntro': stats.launches++; break;
      case 'launch': {
        const { i } = g.launch;
        later(between(2.5, 6), () => { if (g.seq === seq) act(p.pid, 'launch', { i, answer: chance(skill.tf) ? g.launch.current.q.answer : !g.launch.current.q.answer }); });
        break;
      }
      default:
    }
  }
  g.onChange = think;
  think();
  let guard = 0;
  while (g.phase === 'playing') {
    if (!clock.next() || ++guard > 200000) throw new Error(`game ${seed} got stuck in "${g.step}"`);
  }
  const total = clock.now() - t0;
  const half = log.filter((l) => l.at <= total / 2).at(-1).score;
  const top = Math.max(...half.map((s) => s[1]));
  const leaders = half.filter((s) => s[1] === top).map((s) => s[0]);
  const dust = g.players.map((p) => p.stats.along);
  return { minutes: total / 60000, winner: bots.find((b) => b.pid === g.winner).skill, first: g.players[0].pid === g.winner, leaders, leaderWon: leaders.includes(g.winner), dust: dust.reduce((a, b) => a + b) / dust.length, gap: g.standings.slice(1).map((s) => s.relics), ...stats };
}

function run({ games = 300, ...opts } = {}) {
  const r = Array.from({ length: games }, (_, i) => playOne(i + 1, opts));
  const avg = (f) => r.reduce((a, x) => a + f(x), 0) / r.length;
  const sorted = r.map((x) => x.minutes).sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const clear = r.filter((x) => x.leaders.length === 1);
  const n = (x) => Math.round(x * 10) / 10;
  return {
    minutes: { mean: n(avg((x) => x.minutes)), fastest10: n(at(0.1)), median: n(at(0.5)), slowest10: n(at(0.9)) },
    questions: n(avg((x) => x.questions)), turns: n(avg((x) => x.turns)), planetSuccess: `${Math.round((100 * avg((x) => x.planetWins)) / avg((x) => x.planetTries))}%`,
    stardustEach: n(avg((x) => x.dust)), stardustPer10Min: n(avg((x) => (x.dust / x.minutes) * 10)), bought: n(avg((x) => x.bought)),
    showdowns: n(avg((x) => x.showdowns)), events: n(avg((x) => x.events)), launches: n(avg((x) => x.launches)),
    halfwayLeaderWins: `${Math.round((100 * clear.filter((x) => x.leaderWon).length) / (clear.length || 1))}% (of ${clear.length} games with one leader)`,
    wins: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, `${Math.round(100 * avg((x) => (x.winner === k ? 1 : 0)))}%`])),
  };
}

module.exports = { playOne, run };
if (require.main === module) {
  const [games = 300, players = 4, relics = 6] = process.argv.slice(2).map(Number);
  console.log(`${games} games, ${players} players, ${relics} relics`);
  console.dir(run({ games, players, relics }), { depth: 4 });
}
