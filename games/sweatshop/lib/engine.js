// The rules, with no sockets and no real clock: server.js calls tick(now) and the actions; tests and
// the simulator drive it with a fake clock. Times are in milliseconds.
const C = require('./content');
const { smudge } = require('./smudge');
const { clean } = require('./art');
const { ratingOf } = require('./judge');
const cfg = require('./config');

const NEXT = { draw: 'paint', paint: 'wrap', wrap: 'sack' };
const WORK = { draw: 'sketch', paint: 'paint', wrap: 'tag' }; // what each station adds to a toy
const STATIONS = ['draw', 'paint', 'wrap'];
const NAME_MAX = 14, TOY_MAX = 60, TOYS_EACH = 20;
const AWAY = 10_000; // how long a dropped phone keeps its toy
const LOBBY_GRACE = 25_000, VIP_GRACE = 10_000;
const INTRO = [14_000, 6_000, 6_000];
const JUDGE_WAIT = 6_000, CLOSING_MIN = 3_000;

function createEngine({ judge, rng = Math.random, now: startNow = Date.now(), speed = 1 }) {
  let now = startNow;
  const T = (ms) => ms / speed;
  const g = {
    theme: 'classic', // or 'christmas': what everything says and looks like, never how it plays
    phase: 'lobby', // lobby → intro → shift → closing → gallery → (next intro | final) → lobby
    players: [], vip: null, tts: true, voices: null,
    pool: [], // players' toy ideas not used yet
    used: new Set(), // built-in toys already seen in this room
    shift: 0, phaseEnds: 0, results: [], orders: [], step: 0, stage: 'playing',
  };
  let nextId = 1;
  const words = () => C.THEMES[g.theme]; // everything said in this room

  const pick = (a) => a[Math.floor(rng() * a.length)];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Deals lines without repeats until the list runs out
  const deck = (list) => { let d = []; return () => { if (!d.length) d = shuffle(list); return d.pop(); }; };
  const player = (id) => g.players.find((p) => p.id === id);
  const here = () => g.players.filter((p) => p.connected);
  const order = (id) => g.orders.find((o) => o.id === id);
  const active = () => g.orders.filter((o) => STATIONS.includes(o.stage));
  const fail = (error) => ({ error });

  // ---------- people ----------
  function join(id, name) {
    const back = id && player(id);
    if (back) { back.connected = true; return { id: back.id }; }
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (!name) return fail('Type your name');
    if (g.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail('Someone already has that name');
    if (g.players.length >= cfg.MAX_PLAYERS) return fail(words().SAY.full);
    const taken = g.players.map((p) => p.n);
    const n = Array.from({ length: cfg.MAX_PLAYERS }, (_, i) => i).find((i) => !taken.includes(i));
    const p = { id: Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join(''), n, name, connected: true, leftAt: 0, toys: 0, job: null, notice: null, stats: { draw: 0, paint: 0, wrap: 0 } };
    g.players.push(p);
    fixVip();
    return { id: p.id };
  }
  function leave(id) {
    const p = player(id);
    if (p) { p.connected = false; p.leftAt = now; }
  }
  function fixVip() {
    const v = player(g.vip);
    if (v && (v.connected || now - v.leftAt < VIP_GRACE)) return;
    const next = here()[0];
    if (next) g.vip = next.id; else if (!v) g.vip = null;
  }
  function submitToy(id, text) {
    const p = player(id);
    if (!p) return fail('Join first');
    if (g.phase !== 'lobby') return fail(words().SAY.open);
    text = String(text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TOY_MAX);
    if ((text.match(/[\p{L}\p{N}]/gu) || []).length < 3) return fail('Type a toy idea first');
    if (p.toys >= TOYS_EACH) return fail(`That's plenty! ${TOYS_EACH} toys each.`);
    if (g.pool.some((t) => t.toLowerCase() === text.toLowerCase())) return fail('Someone already asked for that');
    p.toys++;
    g.pool.push(text);
    return { ok: true, toys: p.toys };
  }

  // Everything on the screens changes at once, so only between games. It stays for the next one.
  function setTheme(theme) {
    if (g.phase !== 'lobby') return fail(words().SAY.open);
    if (!C.isTheme(theme)) return fail('No such theme');
    g.theme = theme;
    return { ok: true };
  }

  // ---------- shifts ----------
  function start() {
    if (g.phase !== 'lobby') return fail('Already started');
    if (here().length < cfg.MIN_PLAYERS) return fail(words().SAY.few(cfg.MIN_PLAYERS));
    g.players = here();
    for (const p of g.players) p.stats = { draw: 0, paint: 0, wrap: 0 };
    g.results = [];
    g.pace = 1;
    intro(0);
  }
  function intro(k) {
    g.shift = k;
    g.phase = 'intro';
    g.orders = []; g.queue = [];
    for (const p of g.players) { p.job = null; p.notice = null; }
    g.phaseEnds = now + T(INTRO[k]);
  }
  function toysFor(count) {
    // Spread the players' own ideas over what's left of the game, so every one of them turns up
    const shiftsLeft = cfg.SHIFTS.length - g.shift;
    const mine = shuffle(g.pool).slice(0, Math.min(count, Math.ceil(g.pool.length / shiftsLeft)));
    g.pool = g.pool.filter((t) => !mine.includes(t));
    const { TOYS } = words();
    let fresh = TOYS.filter((t) => !g.used.has(t));
    if (fresh.length < count) { g.used.clear(); fresh = TOYS; }
    const built = shuffle(fresh).slice(0, count - mine.length);
    built.forEach((t) => g.used.add(t));
    return shuffle([...mine, ...built]);
  }
  function openShift() {
    const S = cfg.SHIFTS[g.shift];
    const team = Math.max(cfg.MIN_PLAYERS, here().length);
    const count = cfg.kidsIn(g.shift, team, g.pace);
    const win = T(cfg.orderWindow(team) * 1000);
    g.phase = 'shift';
    g.opened = now;
    g.phaseEnds = now + win; // when the letters stop
    g.spots = cfg.floorSpace(team);
    g.patience = T(cfg.patienceFor(g.shift, team, g.pace) * 1000);
    const names = shuffle(C.KID_NAMES), W = words(), grumpy = deck(W.GRUMPY), furious = deck(W.FURIOUS), yay = deck(W.HAPPY_EXIT), boo = deck(W.COAL_EXIT);
    // A crowd is waiting at the door; the rest trickle in until just before the window closes
    const first = Math.ceil(count * cfg.RUSH);
    const gap = (win - T(8000)) / Math.max(1, count - first);
    g.queue = toysFor(count).map((toy, i) => ({
      at: now + (i < first ? T(i * 900) : (i - first + 1) * gap + (rng() - .5) * gap * .5),
      order: {
        id: nextId++, toy, kid: { name: names[i % names.length], look: Math.floor(rng() * 1e6) },
        lines: { grumpy: grumpy(), furious: furious(), yay: yay(), boo: boo() },
        calm: .8 + rng() * .4, // some kids are worse than others, so a crowd doesn't storm out all at once
        stage: 'draw', by: null, touched: [], workers: {}, sketch: null, paint: null, tag: null,
        smudge: smudge(toy, S.smudge, rng), score: null, rating: null,
      },
    })).sort((a, b) => a.at - b.at);
  }

  function release(o) { const p = o.by && player(o.by); if (p) p.job = null; o.by = null; }

  function claim(id, station) {
    const p = player(id);
    if (!p || g.phase !== 'shift') return fail('Not now');
    if (p.job) return fail('Finish the one you have first');
    if (!STATIONS.includes(station)) return fail('No such station');
    const bin = g.orders.filter((o) => o.stage === station && !o.by);
    const o = bin.sort((a, b) => a.expires - b.expires).find((x) => !x.touched.includes(id));
    if (!o) return fail(bin.length ? 'You already worked on those!' : 'Too slow, somebody grabbed it');
    o.by = id;
    p.job = { order: o.id, station, draft: null };
    p.notice = null;
    return { ok: true };
  }
  function draft(id, orderId, work) {
    const p = player(id);
    if (!p?.job || p.job.order !== orderId) return fail('Not your toy');
    p.job.draft = tidy(p.job.station, work);
  }
  const tidy = (station, work) => (station === 'wrap'
    ? String(work ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TOY_MAX)
    : clean(work, station));
  function ship(id, orderId, work) {
    const p = player(id);
    if (!p?.job || p.job.order !== orderId) return fail('That toy is gone');
    const o = order(orderId), { station } = p.job;
    const done = work === undefined ? p.job.draft ?? tidy(station, station === 'wrap' ? '' : []) : tidy(station, work);
    o[WORK[station]] = done;
    o.workers[station] = { n: p.n, name: p.name };
    o.touched.push(id);
    p.stats[station]++;
    release(o);
    o.stage = NEXT[station];
    if (o.stage === 'sack') {
      o.doneAt = now;
      o.judging = Promise.resolve(judge(o.toy, o.tag)).then((r) => { o.score = r.score; o.rating = ratingOf(r.score); });
    }
    return { ok: true };
  }

  // ---------- gallery ----------
  function openGallery() {
    const W = words(), shiftName = W.SHIFTS[g.shift];
    const asks = deck(W.ASK), gives = deck(W.DELIVER), blanks = deck(W.DELIVER_BLANK), coal = deck(W.COAL);
    const react = { great: deck(W.REACT.great), okay: deck(W.REACT.okay), bad: deck(W.REACT.bad) };
    const made = g.orders.filter((o) => o.stage === 'sack').sort((a, b) => a.doneAt - b.doneAt);
    const missed = g.orders.filter((o) => o.stage === 'coal');
    const count = (r) => made.filter((o) => o.rating === r).length;
    const tally = { great: count('great'), okay: count('okay'), bad: count('bad'), coal: missed.length };
    const points = Object.entries(tally).reduce((s, [k, n]) => s + n * cfg.POINTS[k], 0);
    const kids = g.orders.length;
    const share = kids ? missed.length / kids : 0;
    g.pace = cfg.nextPace(g.pace, share);
    const mood = points < kids * 3 && share <= .35 ? 'junk' : !missed.length ? 'none' : share <= .15 ? 'few' : share <= .35 ? 'some' : 'lots';
    const toys = made.map((o) => {
      const line = react[o.rating](), give = o.tag ? gives() : blanks(), names = { toy: o.toy, tag: o.tag };
      return {
        type: 'toy', kid: o.kid, toy: o.toy, tag: o.tag, sketch: o.sketch, paint: o.paint, smudge: o.smudge, workers: o.workers, rating: o.rating, points: cfg.POINTS[o.rating], score: o.score,
        ask: C.fill(asks(), names), give: C.fill(give.replace('{!}', ''), names),
        reveal: give.indexOf('{'), // where in `give` the caption starts: the TV shows the drawing as the worker says it
        react: typeof line === 'string' ? { say: C.fill(line, names) } : { act: line.act },
      };
    });
    g.results.push({ name: shiftName, ...tally, kids, points, toys });
    g.steps = [...toys];
    if (missed.length) g.steps.push({ type: 'coal', kids: missed.map((o) => ({ kid: o.kid, toy: C.withArticle(o.toy), line: coal(), reached: o.reached, by: o.dropper || null, sketch: o.sketch, paint: o.paint, tag: o.tag })) });
    g.steps.push({ type: 'score', name: shiftName, ...tally, kids, points, total: total(), boss: pick(W.BOSS[mood]), last: g.shift === cfg.SHIFTS.length - 1 });
    g.phase = 'gallery';
    g.step = 0; g.stage = 'playing';
  }
  const total = () => g.results.reduce((s, r) => s + r.points, 0);
  function finish() {
    const kids = g.results.reduce((s, r) => s + r.kids, 0);
    const best = kids * cfg.POINTS.great;
    const [, title, line] = words().GRADES.find(([min]) => (best ? total() / best : 0) >= min);
    const toys = g.results.flatMap((r) => r.toys).sort((a, b) => b.score - a.score);
    g.final = {
      total: total(), best, title, line, shifts: g.results.map(({ toys: _t, ...r }) => r),
      top: toys[0] || null, flop: toys.length > 1 ? toys[toys.length - 1] : null,
      crew: g.players.map((p) => ({ n: p.n, name: p.name, ...p.stats })),
    };
    g.phase = 'final';
  }
  // The one button that moves things along. `seen` is what the presser was looking at, so a tap that
  // arrives just after things moved on doesn't skip something nobody saw.
  function advance(seen = {}) {
    if (g.phase === 'intro') { openShift(); return { ok: true }; }
    if (g.phase === 'gallery') {
      if (seen.step !== undefined && (seen.step !== g.step || seen.stage !== g.stage)) return { ok: true, stale: true };
      if (g.stage === 'playing') g.stage = 'done';
      else if (g.step < g.steps.length - 1) { g.step++; g.stage = 'playing'; }
      else if (g.shift < cfg.SHIFTS.length - 1) intro(g.shift + 1);
      else finish();
      return { ok: true };
    }
    return fail('Nothing to skip');
  }
  // The TV says the animation finished by itself
  function played(step) { if (g.phase === 'gallery' && step === g.step) g.stage = 'done'; }
  function toLobby() {
    g.phase = 'lobby'; g.orders = []; g.queue = []; g.steps = []; g.results = []; g.final = null;
    for (const p of g.players) { p.job = null; p.notice = null; p.toys = 0; }
  }

  // ---------- the clock ----------
  // Returns true when something changed that clients should hear about
  function tick(t) {
    now = Math.max(now, t);
    let changed = false;
    const vip = g.vip;
    fixVip();
    if (vip !== g.vip) changed = true;
    if (g.phase === 'lobby') {
      const n = g.players.length;
      g.players = g.players.filter((p) => p.connected || now - p.leftAt < LOBBY_GRACE);
      if (n !== g.players.length) { fixVip(); changed = true; }
    }
    if (g.phase === 'intro' && now >= g.phaseEnds) { openShift(); changed = true; }
    if (g.phase === 'shift') {
      while (g.queue.length && g.queue[0].at <= now && active().length < g.spots) {
        const o = g.queue.shift().order;
        o.arrived = now; o.expires = now + g.patience * o.calm;
        g.orders.push(o);
        changed = true;
      }
      for (const o of active()) {
        if (now >= o.expires) {
          const p = o.by && player(o.by);
          // Remember how far it got, down to what was on somebody's phone, for the gallery
          o.reached = o.stage;
          if (p) { o.dropper = { n: p.n, name: p.name }; if (p.job.draft?.length) o[WORK[o.stage]] = p.job.draft; }
          release(o);
          if (p) p.notice = { id: nextId++, text: words().SAY.left(o.kid.name) };
          o.stage = 'coal';
          changed = true;
        } else if (o.by) {
          const p = player(o.by);
          if (p.connected || now - p.leftAt < T(AWAY)) continue;
          // Somebody who dropped out without starting puts the toy back; otherwise it ships as it is
          if (!p.job.draft?.length) release(o); else ship(p.id, o.id);
          changed = true;
        }
      }
      if (!g.queue.length && !active().length) { g.phase = 'closing'; g.phaseEnds = now + T(CLOSING_MIN); g.closed = now; changed = true; }
    }
    if (g.phase === 'closing') {
      const waiting = g.orders.filter((o) => o.stage === 'sack' && o.rating === null);
      if (now >= g.phaseEnds && (!waiting.length || now >= g.closed + T(JUDGE_WAIT))) {
        for (const o of waiting) { o.score = 1; o.rating = 'okay'; } // the judge never answered: be nice
        openGallery();
        changed = true;
      }
    }
    return changed;
  }

  // What a bin looks like to one player: how many toys wait there, whether any is theirs to take, and
  // the patience of the kid they'd get
  const bins = (id) => STATIONS.map((station) => {
    const waiting = g.orders.filter((o) => o.stage === station && !o.by);
    const next = waiting.filter((o) => !o.touched.includes(id)).sort((a, b) => a.expires - b.expires)[0];
    return { station, count: waiting.length, open: !!next, arrived: next?.arrived, expires: next?.expires };
  });

  return { g, words, join, leave, submitToy, setTheme, start, claim, draft, ship, advance, played, toLobby, tick, player, here, order, active, bins, time: () => now };
}

module.exports = { createEngine, STATIONS };
