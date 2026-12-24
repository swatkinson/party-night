// Taylor's Highly Specific Music Game — server. setup(ctx) runs once per room. The server owns the
// game: the playlist, the answers, the timers and the scores. Phones only ever get the four options
// (never which one is right), and the TV gets the track ids it has to play.
//
// Audio: songs.json lists 2010s hits by Apple track id. The TV fetches each song's 30-second Apple
// preview (which Apple cuts around the hook) through this server: `audio/<id>` looks up the preview,
// downloads it once and keeps it in ctx.dataDir, so a song only ever leaves Apple once. The TV then
// finds the loudest stretch (the chorus) and plays it straight, backwards, muffled, slowed and so on
// with Web Audio. See docs/adr/0008-taylor-apple-previews.md.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');

const SONGS = require('./songs.json');
const BY_ID = new Map(SONGS.map((s) => [String(s.id), s]));

const MAX_PLAYERS = 12;
const NAME_MAX = 16;

// Timings in ms. Tests shrink them through module.exports.timing.
const timing = {
  intro: 6000, // round title card
  load: 12000, // how long the TV gets to fetch and decode a song before it's skipped
  guess: 20000, // a normal question
  ladderSteps: [500, 1000, 2000, 4000, 8000, 14000], // Bit by Bit clip lengths
  ladderGap: 2500, // thinking time after each Bit by Bit clip
  mashup: 25000,
  reveal: 9000,
  scores: 7000,
  allIn: 1200, // pause after the last player locks in
};

// The round types. `fx` tells the TV how to play the clip.
const ROUNDS = {
  hook: { name: 'Straight to the Hook', blurb: 'No intros. No 40-second music video skits. Just the chorus. Faster answers score more.', fx: 'normal', icon: '🎤' },
  ladder: { name: 'Bit by Bit', blurb: 'Half a second. Then one. Then two. Lock in early for big points, but you only get one guess.', fx: 'normal', icon: '⏱️' },
  karaoke: { name: 'Karaoke Night', blurb: 'We took the singer out. You know every word. Prove it.', fx: 'novocals', icon: '🎙️' },
  wall: { name: 'Party Next Door', blurb: "It's 2014. Your neighbours are having a better night than you, and it's coming through the wall.", fx: 'muffled', icon: '🧱' },
  rewind: { name: 'Rewind', blurb: 'The chorus, played backwards. Hidden messages not included.', fx: 'reverse', icon: '⏪' },
  slowed: { name: 'Slowed + Reverb', blurb: 'Every banger the way YouTube served it to you at 3 AM.', fx: 'slowed', icon: '🌙' },
  helium: { name: 'Helium Hits', blurb: 'Sped up and pitched up, like a 2010s nightcore edit.', fx: 'helium', icon: '🎈' },
  mashup: { name: 'Double Trouble', blurb: 'Two choruses at once. Name both songs for double points.', fx: 'mashup', icon: '🎧' },
};
const LENGTHS = {
  quick: { label: 'Quick (~10 min)', rounds: ['hook', 'ladder', 'rewind', 'mashup'] },
  standard: { label: 'Standard (~18 min)', rounds: ['hook', 'ladder', 'karaoke', 'rewind', 'slowed', 'mashup'] },
  marathon: { label: 'Marathon (~25 min)', rounds: ['hook', 'ladder', 'karaoke', 'wall', 'rewind', 'slowed', 'helium', 'mashup'] },
};
const ERAS = {
  all: { label: 'All of the 2010s', from: 2010, to: 2019 },
  early: { label: 'Early 2010s (2010–2014)', from: 2010, to: 2014 },
  late: { label: 'Late 2010s (2015–2019)', from: 2015, to: 2019 },
};
const PER_ROUND = 3;
const PER_MASHUP = 2;
const LADDER_POINTS = [1000, 800, 600, 450, 300, 200];

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const label = (s) => ({ title: s.title, artist: s.artist });
const mainArtist = (s) => s.artist.split(/ ft\. | & |, | and /)[0].toLowerCase();

// ---------- Apple previews, fetched once and cached on disk (shared by every room) ----------
const inflight = new Map();
const APPLE = /^https:\/\/[a-z0-9.-]+\.(apple\.com|mzstatic\.com)\//;
async function lookup(id) {
  const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&entity=song`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`lookup ${r.status}`);
  const t = ((await r.json()).results || []).find((x) => String(x.trackId) === id);
  if (!t) throw new Error('not found');
  return t;
}
function cached(dataDir, kind, id) {
  const dir = path.join(dataDir, kind);
  const file = path.join(dir, `${id}.${kind === 'audio' ? 'm4a' : 'jpg'}`);
  if (fs.existsSync(file)) return Promise.resolve(file);
  const key = file;
  if (!inflight.has(key)) {
    inflight.set(key, (async () => {
      const t = await lookup(id);
      const url = kind === 'audio' ? t.previewUrl : String(t.artworkUrl100 || '').replace(/100x100bb/, '600x600bb');
      if (!APPLE.test(url || '')) throw new Error('no preview');
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`${kind} ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 1000 || buf.length > 8e6) throw new Error('bad size');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file + '.tmp', buf);
      fs.renameSync(file + '.tmp', file);
      return file;
    })().finally(() => inflight.delete(key)));
  }
  return inflight.get(key);
}
function mediaRoute(ctx, kind) {
  return async (req, res) => {
    const id = String(req.params.id);
    if (!BY_ID.has(id)) return res.status(404).end();
    try {
      const file = await cached(ctx.dataDir, kind, id);
      res.set('Cache-Control', 'public, max-age=604800');
      res.type(kind === 'audio' ? 'audio/mp4' : 'image/jpeg').sendFile(file);
    } catch (e) {
      ctx.log(`${kind} ${id}: ${e.message}`);
      res.status(502).end();
    }
  };
}

function setup(ctx) {
  const { router } = ctx;
  const io = ctx.io;
  const pub = path.join(__dirname, 'public');

  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.get('/audio/:id', mediaRoute(ctx, 'audio'));
  router.get('/art/:id', mediaRoute(ctx, 'art'));
  router.use(express.static(pub, { index: false }));

  // ---------- state ----------
  const game = {
    phase: 'lobby', // lobby → intro → loading → guess → reveal (→ scores) … → final
    players: [], // { id, name, connected, score, gained, answer, answeredMs, firsts }
    vipId: null,
    settings: { length: 'standard', era: 'all' },
    plan: [], // [{ round, questions: [{ ids, options, correct, step }] }]
    r: 0, // round index
    q: 0, // question index within the round
    token: 0, // increments every question, so late answers and stale "ready"s are ignored
    step: -1, // Bit by Bit: which clip is playing
    endsAt: 0,
    failed: 0,
  };
  const used = new Set(); // songs already played in this room, so a second game gets new ones
  let timer = null;
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(() => { timer = null; fn(); broadcast(); }, ms); };
  ctx.onClose(() => clearTimeout(timer));

  const player = (id) => game.players.find((p) => p.id === id);
  const connected = () => game.players.filter((p) => p.connected);
  const ensureVip = () => {
    if (!player(game.vipId)?.connected) game.vipId = connected()[0]?.id || null;
  };
  const tvs = () => [...io.sockets.values()].filter((s) => s.data.tv);
  const round = () => game.plan[game.r];
  const question = () => round()?.questions[game.q];
  const kind = () => ROUNDS[round()?.round] || null;

  // ---------- building a game ----------
  function pick(pool, n) {
    let fresh = pool.filter((s) => !used.has(s.id));
    if (fresh.length < n) { for (const s of pool) used.delete(s.id); fresh = pool.slice(); }
    const out = [];
    const artists = new Set();
    for (const s of shuffle(fresh)) {
      if (out.length >= n) break;
      if (artists.has(mainArtist(s))) continue; // spread the artists out
      out.push(s); artists.add(mainArtist(s)); used.add(s.id);
    }
    return out;
  }
  function decoys(pool, answers, n) {
    const titles = new Set(answers.map((s) => s.title.toLowerCase()));
    const artists = new Set(answers.map(mainArtist));
    const near = (s) => Math.min(...answers.map((a) => Math.abs(a.year - s.year)));
    const cands = shuffle(pool.filter((s) => !titles.has(s.title.toLowerCase()) && !artists.has(mainArtist(s))))
      .sort((a, b) => (near(a) <= 2 ? 0 : 1) - (near(b) <= 2 ? 0 : 1)); // same era first: harder to rule out
    const out = [];
    for (const s of cands) {
      if (out.length >= n) break;
      if (titles.has(s.title.toLowerCase()) || artists.has(mainArtist(s))) continue;
      out.push(s); titles.add(s.title.toLowerCase()); artists.add(mainArtist(s));
    }
    return out;
  }
  function buildPlan() {
    const era = ERAS[game.settings.era];
    const pool = SONGS.filter((s) => s.year >= era.from && s.year <= era.to);
    return LENGTHS[game.settings.length].rounds.map((round) => {
      const mash = round === 'mashup';
      const per = mash ? PER_MASHUP : PER_ROUND;
      const songs = pick(pool, per * (mash ? 2 : 1) + 1); // +1 spare in case a preview fails to load
      const questions = [];
      for (let i = 0; i < per; i++) questions.push(makeQuestion(pool, mash ? songs.splice(0, 2) : songs.splice(0, 1)));
      return { round, questions, spare: songs };
    });
  }
  function makeQuestion(pool, answers) {
    const opts = shuffle([...answers, ...decoys(pool, answers, answers.length === 2 ? 4 : 3)]);
    return { ids: answers.map((s) => s.id), options: opts.map(label), correct: answers.map((s) => opts.indexOf(s)) };
  }

  // ---------- flow ----------
  function startGame() {
    game.plan = buildPlan();
    for (const p of game.players) Object.assign(p, { score: 0, gained: 0, answer: null, answeredMs: null, firsts: 0, correct: 0, fastest: null });
    game.r = 0;
    game.failed = 0;
    startRound();
  }
  function startRound() {
    game.q = 0;
    game.phase = 'intro';
    game.endsAt = Date.now() + timing.intro;
    later(timing.intro, loadQuestion);
  }
  function loadQuestion() {
    game.token++;
    game.phase = 'loading';
    game.step = -1;
    for (const p of game.players) Object.assign(p, { gained: 0, answer: null, answeredMs: null, wasRight: null, wasFirst: false });
    later(timing.load, () => {
      if (game.phase !== 'loading') return;
      if (!tvs().length) return loadQuestion(); // no TV open: wait for one instead of burning songs
      failQuestion();
    });
  }
  // The TV couldn't play this song (Apple didn't serve it): swap in the round's spare, or skip it
  function failQuestion() {
    game.failed++;
    const rd = round();
    const qn = question();
    const need = qn.ids.length;
    if (rd.spare.length >= need) {
      const era = ERAS[game.settings.era];
      const pool = SONGS.filter((s) => s.year >= era.from && s.year <= era.to);
      rd.questions[game.q] = makeQuestion(pool, rd.spare.splice(0, need));
      return loadQuestion();
    }
    nextQuestion();
  }
  function startGuess() {
    game.phase = 'guess';
    game.startedAt = Date.now();
    if (round().round === 'ladder') return ladderStep(0);
    const ms = round().round === 'mashup' ? timing.mashup : timing.guess;
    game.endsAt = Date.now() + ms;
    later(ms, reveal);
  }
  function ladderStep(i) {
    game.step = i;
    const ms = timing.ladderSteps[i] + timing.ladderGap;
    game.endsAt = Date.now() + ms;
    later(ms, () => (i + 1 < timing.ladderSteps.length ? ladderStep(i + 1) : reveal()));
  }
  function maybeAllIn() {
    const live = connected();
    if (game.phase === 'guess' && live.length && live.every((p) => p.answer != null)) {
      game.endsAt = Date.now() + timing.allIn;
      later(timing.allIn, reveal);
    }
  }
  function reveal() {
    if (game.phase !== 'guess') return;
    const qn = question();
    // Score: right answers earn more the faster they came; the first right answer gets a bonus
    const rt = round().round;
    const window = rt === 'mashup' ? timing.mashup : timing.guess;
    const speed = (p) => Math.max(0, 1 - p.answeredMs / window);
    let first = null;
    for (const p of game.players) {
      if (p.answer == null) continue;
      const picks = [].concat(p.answer);
      const hits = picks.filter((c) => qn.correct.includes(c)).length;
      let pts = 0;
      if (rt === 'ladder') pts = hits ? LADDER_POINTS[p.ladderStep] : 0;
      else pts = hits * Math.round((300 + 700 * speed(p)) / 10) * 10; // a mashup has two songs: double points
      p.wasRight = rt === 'mashup' ? hits : hits > 0;
      if (hits === qn.correct.length && (!first || p.answeredMs < first.answeredMs)) first = p;
      if (hits) { p.correct = (p.correct || 0) + 1; if (p.fastest == null || p.answeredMs < p.fastest) p.fastest = p.answeredMs; }
      p.gained = pts;
    }
    if (first) { first.gained += 100; first.firsts++; first.wasFirst = true; }
    game.first = first ? { name: first.name, ms: first.answeredMs } : null;
    for (const p of game.players) { p.score += p.gained; if (p !== first) p.wasFirst = false; }
    game.phase = 'reveal';
    game.endsAt = Date.now() + timing.reveal;
    later(timing.reveal, nextQuestion);
  }
  function nextQuestion() {
    if (game.q + 1 < round().questions.length) { game.q++; return loadQuestion(); }
    if (game.r + 1 < game.plan.length) {
      game.phase = 'scores';
      game.endsAt = Date.now() + timing.scores;
      return later(timing.scores, () => { game.r++; startRound(); });
    }
    clearTimeout(timer);
    game.phase = 'final';
  }
  // The VIP or the TV can skip the waits between questions
  function advance() {
    if (game.phase === 'intro') { clearTimeout(timer); loadQuestion(); } else if (game.phase === 'reveal') { clearTimeout(timer); nextQuestion(); } else if (game.phase === 'scores') { clearTimeout(timer); game.r++; startRound(); } else return { error: 'Not now' };
  }

  // ---------- views ----------
  const msLeft = () => Math.max(0, game.endsAt - Date.now());
  const ranked = () => [...game.players].sort((a, b) => b.score - a.score);
  const roundInfo = () => (round() ? { key: round().round, ...kind(), n: game.r + 1, of: game.plan.length, q: game.q + 1, qOf: round().questions.length } : null);
  const songOut = (id) => { const s = BY_ID.get(String(id)); return { id: s.id, title: s.title, artist: s.artist, year: s.year }; };
  const showOptions = () => ['guess', 'reveal'].includes(game.phase);
  const tvView = () => {
    const qn = question();
    return {
      phase: game.phase, room: ctx.room, joinUrl: ctx.publicUrl, vipId: game.vipId, settings: game.settings,
      lengths: LENGTHS, eras: ERAS, msLeft: msLeft(), token: game.token, step: game.step,
      ladder: { steps: timing.ladderSteps, gap: timing.ladderGap, points: LADDER_POINTS },
      players: ranked().map((p) => ({ id: p.id, name: p.name, connected: p.connected, score: p.score, gained: p.gained, answered: p.answer != null, wasRight: p.wasRight, wasFirst: !!p.wasFirst })),
      round: roundInfo(),
      // The TV needs the ids to play the songs, and the upcoming ones to preload them
      play: qn && ['loading', 'guess', 'reveal'].includes(game.phase) ? { ids: qn.ids, fx: kind().fx } : null,
      upcoming: upcomingIds(),
      options: qn && showOptions() ? qn.options : null,
      answer: qn && game.phase === 'reveal' ? { correct: qn.correct, songs: qn.ids.map(songOut), first: game.first } : null,
      final: game.phase === 'final' ? awards() : null,
      audioOn: tvs().some((s) => s.data.audio),
    };
  };
  function upcomingIds() {
    const out = [];
    for (let r = game.r; r < game.plan.length && out.length < 4; r++) {
      const qs = game.plan[r].questions;
      for (let q = r === game.r ? game.q + 1 : 0; q < qs.length && out.length < 4; q++) out.push(...qs[q].ids);
    }
    return out;
  }
  function awards() {
    const ps = ranked();
    const by = (f) => [...ps].filter(f.ok).sort(f.cmp)[0];
    const fast = by({ ok: (p) => p.fastest != null, cmp: (a, b) => a.fastest - b.fastest });
    const firsts = by({ ok: (p) => p.firsts > 0, cmp: (a, b) => b.firsts - a.firsts });
    return {
      podium: ps.slice(0, 3).map((p) => ({ name: p.name, score: p.score })),
      awards: [
        fast && { title: 'Fastest finger', name: fast.name, detail: `${(fast.fastest / 1000).toFixed(1)}s` },
        firsts && { title: 'First to know', name: firsts.name, detail: `${firsts.firsts} time${firsts.firsts === 1 ? '' : 's'}` },
      ].filter(Boolean),
      skipped: game.failed,
    };
  }
  const phoneView = (id) => {
    const p = player(id);
    const qn = question();
    const rank = ranked().indexOf(p) + 1;
    return {
      phase: game.phase, isVip: id === game.vipId, count: game.players.length, msLeft: msLeft(), token: game.token, step: game.step,
      me: p && { name: p.name, score: p.score, gained: p.gained, answer: p.answer, wasRight: p.wasRight, wasFirst: !!p.wasFirst, rank },
      settings: game.settings, lengths: LENGTHS, eras: ERAS,
      round: roundInfo(),
      ladderPoints: LADDER_POINTS,
      options: qn && showOptions() ? qn.options : null,
      picks: round()?.round === 'mashup' ? 2 : 1,
      correct: qn && game.phase === 'reveal' ? qn.correct : null,
      final: game.phase === 'final' ? awards() : null,
    };
  };

  let queued = false;
  function broadcast() {
    if (queued) return;
    queued = true;
    setImmediate(() => {
      queued = false;
      ensureVip();
      for (const s of io.sockets.values()) {
        if (s.data.tv) s.emit('state', tvView());
        else if (s.data.playerId) s.emit('state', phoneView(s.data.playerId));
      }
    });
  }

  // ---------- events ----------
  io.on('connection', (socket) => {
    const on = (event, fn) => socket.on(event, (data, ack) => {
      let result;
      try { result = fn(data && typeof data === 'object' ? data : {}) || { ok: true }; } catch (e) { ctx.log(event, e); result = { error: 'Something went wrong' }; }
      if (typeof ack === 'function') ack(result);
      broadcast();
    });
    const me = () => player(socket.data.playerId);
    const isVip = () => socket.data.tv || (socket.data.playerId && socket.data.playerId === game.vipId);

    on('tv:hello', () => { socket.data.tv = true; });
    on('tv:audio', ({ on: yes }) => { if (socket.data.tv) socket.data.audio = !!yes; });
    // The TV has fetched and decoded the current song: start the clock
    on('tv:ready', ({ token }) => {
      if (!socket.data.tv || game.phase !== 'loading' || token !== game.token) return { error: 'Stale' };
      startGuess();
    });
    on('tv:failed', ({ token }) => {
      if (!socket.data.tv || game.phase !== 'loading' || token !== game.token) return { error: 'Stale' };
      ctx.log('preview failed', question().ids.join(','));
      failQuestion();
    });

    on('join', ({ id, name }) => {
      const back = id && player(String(id));
      if (back) { back.connected = true; socket.data.playerId = back.id; return { id: back.id }; }
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      if (game.players.length >= MAX_PLAYERS) return { error: 'The game is full' };
      if (game.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name' };
      // Late joiners can jump in mid-game, starting from zero
      const p = { id: Math.random().toString(36).slice(2, 12), name, connected: true, score: 0, gained: 0, answer: null, answeredMs: null, firsts: 0, correct: 0, fastest: null };
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    on('settings', ({ length, era }) => {
      if (!isVip()) return { error: 'Only the VIP can change settings' };
      if (game.phase !== 'lobby' && game.phase !== 'final') return { error: 'Not during a game' };
      if (length in LENGTHS) game.settings.length = length;
      if (era in ERAS) game.settings.era = era;
    });

    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase !== 'lobby' && game.phase !== 'final') return { error: 'Already playing' };
      if (!connected().length) return { error: 'Need at least one player' };
      if (!tvs().some((s) => s.data.audio)) return { error: 'Turn on the TV sound first: click the TV or press any key on it' };
      startGame();
    });

    on('answer', ({ choice, choices, token }) => {
      const p = me();
      if (!p || game.phase !== 'guess' || token !== game.token) return { error: 'Too late' };
      if (p.answer != null) return { error: 'You already locked in' };
      const qn = question();
      const n = qn.options.length;
      const valid = (c) => Number.isInteger(c) && c >= 0 && c < n;
      if (qn.correct.length === 2) {
        if (!Array.isArray(choices) || choices.length !== 2 || !choices.every(valid) || choices[0] === choices[1]) return { error: 'Pick two songs' };
        p.answer = choices.slice();
      } else {
        if (!valid(choice)) return { error: 'Pick a song' };
        p.answer = choice;
      }
      p.answeredMs = Date.now() - game.startedAt;
      p.ladderStep = Math.max(0, game.step);
      maybeAllIn();
    });

    on('advance', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      return advance();
    });

    on('backToLobby', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      clearTimeout(timer);
      game.phase = 'lobby';
      game.plan = [];
      game.players = game.players.filter((p) => p.connected);
    });

    socket.on('disconnect', () => {
      const p = me();
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (p && !still) {
        p.connected = false;
        if (game.phase === 'lobby') game.players = game.players.filter((x) => x !== p);
        maybeAllIn();
      }
      broadcast();
    });
  });
}

module.exports = { setup, timing, ROUNDS, LENGTHS };
