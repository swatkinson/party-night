// Hat Trick: server. setup(ctx) runs once per room, so everything inside it is one room's state.
// Each round the TV shows a tight crop of a hat from an anime picture and slowly zooms out.
// Phones pick the anime from four choices; faster right answers score more.
const express = require('express');
const fs = require('fs');
const path = require('path');
const { qrRoute } = require('../../lib/qr');

const MAX_PLAYERS = 12;
const NAME_MAX = 16;
const ROUND_OPTIONS = [6, 10, 15];
const INTRO_MS = 2500; // "Round 3" splash before the picture appears
const GUESS_MS = 15000; // the picture zooms from the hat to the whole scene over this time
const REVEAL_MS = 7000;
const ALL_IN_MS = 900; // pause after the last answer before the reveal
const MAX_POINTS = 1000;
const MIN_POINTS = 100;
const STREAK_AT = 3; // third right answer in a row earns the streak bonus
const STREAK_BONUS = 150;

// Each theme has its own folder of pictures with a deck.json. The rules are the same in both;
// words and art are in public/themes.js.
const DECK_DIRS = {
  classic: path.join(__dirname, 'deck', 'classic'), // anime characters known for their hats
  christmas: path.join(__dirname, 'deck'), // Santa hats
};
const THEMES = Object.keys(DECK_DIRS);
// Extra wrong answers so the choices don't always come from the pictures in the deck
const DECOYS = [
  'Naruto', 'One Piece', 'Sailor Moon', 'Pokémon', 'Attack on Titan', 'Demon Slayer',
  'My Hero Academia', 'Jujutsu Kaisen', 'Spy x Family', 'Chainsaw Man', 'Death Note', 'Fullmetal Alchemist',
  'Hunter x Hunter', 'Bleach', 'Cowboy Bebop', 'Neon Genesis Evangelion', 'Sword Art Online', 'K-On!',
  'Lucky Star', 'Toradora!', 'Bocchi the Rock!', 'Kaguya-sama: Love Is War', 'Konosuba', 'Haikyu!!',
  'Mob Psycho 100', 'One Punch Man', 'Frieren', 'Oshi no Ko', 'Steins;Gate', 'Re:Zero', 'Gintama',
  'Doraemon', 'Detective Conan', 'Azumanga Daioh', 'Laid-Back Camp', 'Love Live!', 'Fruits Basket',
  'Ouran High School Host Club', 'Nichijou', 'Cardcaptor Sakura', 'Yu-Gi-Oh!', 'Tokyo Ghoul',
  'Kill la Kill', 'Dr. Stone', 'Blue Lock', 'Hellsing',
];

function loadDeck(dir) {
  let list = [];
  try { list = JSON.parse(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8')); } catch { /* no deck yet */ }
  return list.filter((c) => c && c.file && c.anime && c.hat && fs.existsSync(path.join(dir, c.file)))
    .map((c) => ({ ...c, path: path.join(dir, c.file) }));
}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const token = () => Math.random().toString(36).slice(2, 12);

function setup(ctx) {
  const { router } = ctx;
  const io = ctx.io;
  const pub = path.join(__dirname, 'public');
  const decks = Object.fromEntries(THEMES.map((t) => [t, loadDeck(DECK_DIRS[t])]));
  for (const t of THEMES) if (!decks[t].length) ctx.log('no pictures found for the theme', t);

  // ---------- state ----------
  const game = {
    phase: 'lobby', // lobby → intro → guess → reveal → … → podium
    theme: 'classic', // changes only in the lobby, so a whole game uses one deck
    players: [], // { id, name, connected, score, streak, answer, answeredMs, gained, right, bestStreak }
    vipId: null,
    rounds: 10,
    round: 0, // 1-based once playing
    order: [], // deck cards for this game
    card: null, // the current card
    choices: [],
    pic: null, // random token the TV fetches the current picture by, so the URL never names the anime
    phaseAt: 0,
    timer: null,
  };
  const player = (id) => game.players.find((p) => p.id === id);
  const ensureVip = () => {
    if (!player(game.vipId)?.connected) game.vipId = game.players.find((p) => p.connected)?.id || null;
  };
  const deck = () => decks[game.theme];
  const isFinal = () => game.round === game.rounds;

  // ---------- routes ----------
  router.get('/', (_req, res) => res.sendFile(path.join(pub, 'phone.html')));
  router.get('/tv', (_req, res) => res.sendFile(path.join(pub, 'tv.html')));
  router.get('/qr.png', qrRoute(ctx.publicUrl + '/'));
  router.get('/pic/:token', (req, res) => {
    if (!game.card || req.params.token !== game.pic) return res.status(404).end();
    res.set('cache-control', 'no-store').sendFile(game.card.path);
  });
  router.use(express.static(pub, { index: false }));

  // ---------- views ----------
  const elapsed = () => Date.now() - game.phaseAt;
  const roundInfo = () => ({ round: game.round, rounds: game.rounds, final: isFinal() });
  const publicPlayers = () => game.players.map((p) => ({
    id: p.id, name: p.name, connected: p.connected, score: p.score, streak: p.streak,
    answered: p.answer != null,
    // What everyone picked only shows once the round is over
    ...(game.phase === 'reveal' || game.phase === 'podium' ? { right: p.right, gained: p.gained, answeredMs: p.answeredMs } : {}),
    ...(game.phase === 'podium' ? { bestStreak: p.bestStreak || 0, rightCount: p.rightCount || 0 } : {}),
  }));
  const picture = () => game.card && {
    url: 'pic/' + game.pic, w: game.card.w, h: game.card.h, hat: game.card.hat,
  };
  function tvView() {
    const v = {
      phase: game.phase, theme: game.theme, room: ctx.room, joinUrl: ctx.publicUrl, players: publicPlayers(), vipId: game.vipId,
      rounds: game.rounds, deckSize: deck().length, elapsed: elapsed(),
      introMs: INTRO_MS, guessMs: GUESS_MS, revealMs: REVEAL_MS, ...roundInfo(),
    };
    if (game.phase === 'guess' || game.phase === 'reveal') { v.picture = picture(); v.choices = game.choices; }
    if (game.phase === 'reveal') v.answer = { anime: game.card.anime, character: game.card.character || '' };
    return v;
  }
  function phoneView(id) {
    const me = player(id);
    const v = {
      phase: game.phase, theme: game.theme, isVip: id === game.vipId, count: game.players.length, rounds: game.rounds,
      elapsed: elapsed(), guessMs: GUESS_MS, ...roundInfo(),
      me: me && { id: me.id, name: me.name, score: me.score, streak: me.streak },
    };
    if (game.phase === 'guess' || game.phase === 'reveal') {
      v.choices = game.choices;
      v.myAnswer = me ? me.answer : null;
    }
    if (game.phase === 'reveal' && me) {
      v.answer = game.card.anime;
      v.right = me.right;
      v.gained = me.gained;
    }
    if (game.phase === 'reveal' || game.phase === 'podium') {
      const ranked = [...game.players].sort((a, b) => b.score - a.score);
      v.place = me ? ranked.findIndex((p) => p.id === me.id) + 1 : 0;
    }
    return v;
  }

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
        else s.emit('theme', { theme: game.theme }); // a phone still on the join screen
      }
    });
  }

  // ---------- game flow ----------
  const later = (ms, fn) => { clearTimeout(game.timer); game.timer = setTimeout(() => { fn(); broadcast(); }, ms); };
  const setPhase = (phase) => { game.phase = phase; game.phaseAt = Date.now(); };
  ctx.onClose(() => clearTimeout(game.timer));

  function startGame() {
    game.order = shuffle([...deck()]).slice(0, Math.min(game.rounds, deck().length));
    game.rounds = game.order.length;
    game.round = 0;
    // Phones that dropped out of the lobby are kept until now so they can rejoin; the game starts without them
    game.players = game.players.filter((p) => p.connected);
    for (const p of game.players) Object.assign(p, { score: 0, streak: 0, bestStreak: 0, rightCount: 0 });
    nextRound();
  }

  function nextRound() {
    game.round += 1;
    if (game.round > game.rounds) { setPhase('podium'); game.card = null; game.pic = null; clearTimeout(game.timer); return; }
    game.card = game.order[game.round - 1];
    game.pic = token();
    const pool = shuffle([...new Set([...deck().map((c) => c.anime), ...DECOYS])].filter((t) => t !== game.card.anime));
    game.choices = shuffle([game.card.anime, ...pool.slice(0, 3)]);
    for (const p of game.players) Object.assign(p, { answer: null, answeredMs: null, gained: 0, right: false });
    setPhase('intro');
    later(INTRO_MS, startGuess);
  }

  function startGuess() {
    setPhase('guess');
    later(GUESS_MS, reveal);
  }

  function reveal() {
    const mult = isFinal() ? 2 : 1;
    for (const p of game.players) {
      p.right = p.answer != null && game.choices[p.answer] === game.card.anime;
      if (p.right) {
        const left = Math.max(0, 1 - p.answeredMs / GUESS_MS);
        let pts = Math.round((MIN_POINTS + (MAX_POINTS - MIN_POINTS) * left) / 10) * 10;
        p.streak += 1;
        p.rightCount = (p.rightCount || 0) + 1;
        p.bestStreak = Math.max(p.bestStreak || 0, p.streak);
        if (p.streak >= STREAK_AT) pts += STREAK_BONUS;
        p.gained = pts * mult;
        p.score += p.gained;
      } else {
        p.streak = 0;
        p.gained = 0;
      }
    }
    setPhase('reveal');
    later(REVEAL_MS, nextRound);
  }

  // Ends the guessing early once every connected player has answered
  function checkAllIn() {
    if (game.phase !== 'guess') return;
    const active = game.players.filter((p) => p.connected);
    if (active.length && active.every((p) => p.answer != null)) later(ALL_IN_MS, reveal);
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

    socket.emit('theme', { theme: game.theme });
    on('tv:hello', () => { socket.data.tv = true; });

    on('join', ({ id, name }) => {
      const back = typeof id === 'string' && player(id);
      if (back) { back.connected = true; socket.data.playerId = back.id; return { id: back.id }; }
      if (me()) return { id: me().id }; // this socket already has a player: never make a second one
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
      if (!name) return { error: 'Type your name' };
      if (game.players.length >= MAX_PLAYERS) return { error: 'The game is full' };
      if (game.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: 'Someone already has that name' };
      // Late joiners jump straight in with zero points: it's a five-minute game
      const p = { id: token(), name, connected: true, score: 0, streak: 0, bestStreak: 0, rightCount: 0, answer: null, answeredMs: null, gained: 0, right: false };
      game.players.push(p);
      socket.data.playerId = p.id;
      return { id: p.id };
    });

    on('rounds', ({ rounds }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (game.phase !== 'lobby') return { error: 'Not now' };
      if (!ROUND_OPTIONS.includes(rounds)) return { error: 'Pick 6, 10 or 15' };
      game.rounds = rounds;
    });

    on('theme', ({ theme }) => {
      if (!isVip()) return { error: 'Only the VIP can change that' };
      if (game.phase !== 'lobby') return { error: 'Not now' };
      if (!THEMES.includes(theme)) return { error: 'Pick classic or christmas' };
      game.theme = theme;
    });

    on('start', () => {
      if (!isVip()) return { error: 'Only the VIP can start' };
      if (game.phase !== 'lobby' && game.phase !== 'podium') return { error: 'Already playing' };
      if (!game.players.some((p) => p.connected)) return { error: 'Need at least one player' };
      if (!deck().length) return { error: 'No pictures loaded' };
      if (game.phase === 'podium') game.rounds = ROUND_OPTIONS.includes(game.rounds) ? game.rounds : 10;
      startGame();
    });

    on('answer', ({ choice }) => {
      const p = me();
      if (!p || game.phase !== 'guess') return { error: 'Not now' };
      if (p.answer != null) return { error: 'You already answered' };
      if (!Number.isInteger(choice) || choice < 0 || choice >= game.choices.length) return { error: 'Pick one of the answers' };
      p.answer = choice;
      p.answeredMs = Math.min(elapsed(), GUESS_MS);
      checkAllIn();
    });

    // VIP or TV: skip the splash or the reveal
    // `from` names the phase the sender saw, so a double tap can't also skip the next round's splash
    on('next', ({ from }) => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      if (from !== undefined && from !== game.phase) return { error: 'Not now' };
      if (game.phase === 'intro') startGuess();
      else if (game.phase === 'reveal') nextRound();
      else return { error: 'Not now' };
    });

    on('backToLobby', () => {
      if (!isVip()) return { error: 'Only the VIP can do that' };
      clearTimeout(game.timer);
      setPhase('lobby');
      game.card = null;
      game.pic = null;
      game.players = game.players.filter((p) => p.connected);
      if (!ROUND_OPTIONS.includes(game.rounds)) game.rounds = 10;
    });

    socket.on('disconnect', () => {
      const p = me();
      const still = p && [...io.sockets.values()].some((s) => s !== socket && s.data.playerId === p.id);
      if (p && !still) {
        p.connected = false;
        checkAllIn();
        broadcast();
      }
    });
  });
}

module.exports = { setup };
