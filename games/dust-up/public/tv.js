// Dust-Up: the TV. Runs the fight (sim/) and the building cursors, with the controllers plugged into this
// computer and the input phones send through the server. Everything else comes from the server.
(() => {
  const LEVELS = window.DU_LEVELS, P = window.DU_PIECES, { GADGETS } = window.DU_GADGETS, ART = window.DU_ART, SND = window.DU_SOUND, MUS = window.DU_MUSIC, { SKILLS } = window.DU_BOTS, SPR = window.DU_SPRITES;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const stage = $('stage'), ui = $('ui'), g = $('c').getContext('2d');
  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit); fit();

  const page = Math.random().toString(36).slice(2);
  const socket = PARTY.socket();
  let state = null, sim = null, scene = null, sceneKey = '', fightNo = 0, sent = false, key = '', drawn = [], toastTimer, counted = 0, ticked = 0;
  // The drama of a fight, in real time (performance.now): frozen for a blink on a hit, slow for the last one, then the winner's moment
  let show = { freeze: 0, last: 0, at: null, won: 0, motor: 0 };
  const view = ART.createView();
  const color = (p) => ART.LOOKS[p.look % ART.LOOKS.length].fur;
  const who = (id) => state?.players.find((p) => p.id === id);
  const names = () => Object.fromEntries((state?.players || []).map((p) => [p.id, p.name]));

  socket.on('connect', () => socket.emit('tv:hello', { page }));
  socket.on('state', (s) => { state = s; state.until = performance.now() + s.left; render(); });
  socket.on('in', (d) => { if (state?.phase === 'place') handInput(d); else sim?.input(d.id, d); });
  socket.on('placed', (d) => {
    if (d.gone.length || P.ALL[d.kind].nozzle) {
      SND.play('gulp');
      for (const p of d.gone) { const c = P.centre(p); view.event({ name: 'puff', x: c.x, y: c.y }, scene); }
    } else { const c = P.centre(d); SND.play('place', { x: (c.x / P.dims(state.level).W) * 2 - 1 }); view.event({ name: 'stick', x: c.x, y: c.y }, scene); view.event({ name: 'drop', id: d.id }, scene); }
  });

  // ---------- controllers ----------
  const pads = PartyPads.create({ keyboard: true });
  const seats = pads.seats({ connect: () => PARTY.socket({ forceNew: true }), join: (pad, n) => ({ name: 'Bunny ' + n }), max: 8 });
  function toast(text, sound = 'no') { SND.play(sound); document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.textContent = text; ui.append(e); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.remove(), 2600); }
  const act = async (from, event, data) => { const r = await from(event, data); if (r?.error) toast(r.error); return r; };
  const tvSend = (event, data) => new Promise((res) => socket.emit(event, data || {}, res));

  seats.on('refused', (_pad, why) => toast(why));
  seats.on('join', (seat) => { SND.play('pick'); seat.pad?.rumble(0.5, 0.5, 120); });
  seats.on('lost', (seat) => toast(`${who(seat.id)?.name || 'A controller'} lost its controller. Press the bottom button on any controller to take over.`));
  seats.on('press', (seat, b) => {
    if (!state) return;
    const vip = seat.id === state.vipId;
    if (state.phase === 'lobby') {
      if (b === 'X') { seat.send('look'); SND.play('ui'); }
      if (b === 'B') seat.send('leave').then(() => seat.leave());
      if (vip) lobbyKeys(b, seat.send); else if (b === 'START') act(seat.send, 'start');
    } else if (state.phase === 'grab') grabKeys(seat, b);
    else if (state.phase === 'place') {
      if (b === 'A') drop(seat.id);
      if (b === 'RB' || b === 'X' || b === 'RT') turn(seat.id, 1);
      if (b === 'LB' || b === 'LT') turn(seat.id, -1);
    } else if (state.phase === 'podium' && vip) { if (b === 'START' || b === 'A') act(seat.send, 'start'); if (b === 'BACK' || b === 'B') act(seat.send, 'lobby'); }
  });
  function lobbyKeys(b, from) {
    const T = [5, 10, 15], L = ['random', ...Object.keys(LEVELS)], set = (d) => { SND.play('ui'); act(from, 'settings', d); };
    if (b === 'START') act(from, 'start');
    if (b === 'RB') set({ bots: state.bots + 1 });
    if (b === 'LB') set({ bots: Math.max(0, state.bots - 1) });
    if (b === 'Y') set({ target: T[(T.indexOf(state.target) + 1) % 3] });
    if (b === 'UP') set({ level: L[(L.indexOf(state.choice) + 1) % L.length] });
    if (b === 'DOWN') set({ fluff: !state.fluff });
    if (b === 'RIGHT' && state.bots) { const K = Object.keys(SKILLS); set({ skill: K[(K.indexOf(state.skill) + 1) % K.length] }); }
  }

  // ---------- grabbing ----------
  const at = new Map(); // player id → the card their controller is on
  function grabKeys(seat, b) {
    const p = who(seat.id), n = state.pile.length;
    if (!p || p.done) return;
    const step = { LEFT: -1, RIGHT: 1 }[b];
    if (step) {
      let i = at.get(p.id) || 0;
      for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (!state.pile[i].by) break; }
      at.set(p.id, i); SND.play('ui'); render();
    }
    if (b === 'A') act(seat.send, 'grab', { i: at.get(p.id) || 0 }).then((r) => { if (!r?.error) SND.play('pick'); });
  }
  // The stick moves the card marker too
  const pushed = new Map();
  function stickMenus() {
    if (state?.phase !== 'grab') return;
    for (const seat of seats.list()) {
      const x = seat.pad?.stick.x || 0, dpad = seat.pad?.down('LEFT') || seat.pad?.down('RIGHT');
      const d = dpad || Math.abs(x) < 0.55 ? 0 : Math.sign(x);
      if (d && d !== pushed.get(seat)) grabKeys(seat, d < 0 ? 'LEFT' : 'RIGHT');
      pushed.set(seat, d);
    }
  }

  // ---------- placing: everyone holds a piece at once ----------
  const hands = new Map(); // player id → { x, y (centre, in cells), rot, in, was, busy, note }
  function hand(p) {
    if (!hands.has(p.id)) { const i = state.players.indexOf(p); const { cols, rows } = P.dims(state.level); hands.set(p.id, { x: cols * (0.17 + (i % 4) * 0.22), y: rows * (i < 4 ? 0.25 : 0.55), rot: 0, in: { x: 0, y: 0 }, was: {} }); }
    return hands.get(p.id);
  }
  const holders = () => (state?.phase === 'place' ? state.players.filter((p) => !p.done && p.holding && !p.bot) : []);
  function spot(p) {
    const h = hand(p), s = P.size(p.holding, h.rot), { cols, rows } = P.dims(state.level);
    const lock = (v, n, max) => Math.max(0, Math.min(max - n, Math.round(v - n / 2)));
    return { kind: p.holding, x: lock(h.x, s.w, cols), y: lock(h.y, s.h, rows), rot: h.rot };
  }
  function turn(id, by) { const p = holders().find((q) => q.id === id); if (!p) return; const n = P.ALL[p.holding].turns, h = hand(p); h.rot = (h.rot + by + n) % n; if (n > 1) SND.play('ui'); }
  function drop(id) {
    const p = holders().find((q) => q.id === id), h = p && hand(p);
    if (!p || h.busy) return;
    h.busy = true;
    tvSend('tv:place', { id, ...spot(p) }).then((r) => { h.busy = false; if (r?.error) { SND.play('no'); seats.byId(id)?.pad?.rumble(0.4, 0.4, 90); } });
  }
  function handInput(d) { // from a phone
    const p = holders().find((q) => q.id === d.id);
    if (!p) return;
    const h = hand(p);
    h.in = d;
    if (d.jump && !h.was.jump) drop(d.id);
    if (d.g[0] && !h.was.turn) turn(d.id, 1);
    h.was = { jump: d.jump, turn: d.g[0] };
  }
  function moveHands(dt, now) {
    const { cols, rows } = P.dims(state.level);
    for (const p of holders()) {
      const h = hand(p), seat = seats.byId(p.id), s = seat ? seat.pad?.stick || { x: 0, y: 0 } : h.in;
      // Gentle near the middle of the stick, for lining things up
      const m = Math.hypot(s.x, s.y), v = m ? (15 * Math.min(1, m) ** 1.7) / m : 0;
      h.x = Math.max(0, Math.min(cols, h.x + s.x * v * dt)); h.y = Math.max(0, Math.min(rows, h.y + s.y * v * dt));
      // Out of time: it lands as close as possible to where it's held
      if (now > state.until && !h.busy) { const n = P.nearest(state.level, state.pieces, spot(p)); if (n) { h.busy = true; tvSend('tv:place', { id: p.id, ...n }).then(() => { h.busy = false; }); } }
    }
  }
  // Everything a fight needs is on the shoulders, so both thumbs can stay on the sticks: jump, then attack,
  // move and wild. The face buttons do the same (and are what the keyboards use)
  function localInput() {
    for (const seat of seats.list()) {
      const pad = seat.pad;
      sim.input(seat.id, pad ? { x: pad.stick.x, y: pad.stick.y, ax: pad.aim.x, ay: pad.aim.y, jump: pad.down('A') || pad.down('LB'), g: [pad.down('RB') || pad.down('X'), pad.down('LT') || pad.down('Y'), pad.down('RT') || pad.down('B')] } : {});
    }
  }

  // ---------- keyboard and sound ----------
  const unlock = () => SND.unlock().then(() => { if (SND.ready()) $('sound').hidden = true; }).catch(() => {});
  $('sound').onclick = (e) => { unlock(); e.target.blur(); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    if (k === 'm') toast(SND.mute() ? 'Sound off' : 'Sound on', 'ui');
    if (k === 'enter' && (state?.phase === 'lobby' || state?.phase === 'podium')) act(tvSend, 'start');
    if (k === 'escape' && state && state.phase !== 'lobby') act(tvSend, 'lobby');
    if (state?.phase === 'lobby') { const b = { '=': 'RB', '+': 'RB', '-': 'LB', l: 'UP', x: 'DOWN', t: 'Y', b: 'RIGHT' }[k]; if (b) lobbyKeys(b, tvSend); }
  });

  // ---------- screens ----------
  const face = (p, w = 300, h = 276, mood = '') => `<canvas width="${w}" height="${h}" data-look="${p.look}" data-mood="${mood}"></canvas>`;
  const seen = new Set(); // who has already bounced into the lobby
  const seatOf = (p) => seats.byId(p.id);
  const BTN = ['RB', 'LT', 'RT']; // attack, move, wild
  // Shoulder buttons are named differently on each brand: R1 or RB. With a mix in the room, show both
  const named = (b) => { const list = [...new Set(seats.list().filter((x) => x.pad && !x.pad.keyboard).map((x) => x.pad.label(b)))]; return list.length ? list.join(' / ') : b; };
  const G = (b, label = named(b)) => PartyPads.glyph(b, label);
  const gadgetCards = (s) => `<div class="gadgets"><span class="lead">This round<br>everyone gets</span>${s.gadgets.map((id, i) => `<div class="gadget"><img src="${SPR[id]}" alt=""><div><b>${esc(GADGETS[id].name)} ${G(BTN[i])}</b><span>${esc(GADGETS[id].blurb)}</span></div></div>`).join('')}</div>`;
  const levelName = (c) => (c === 'random' ? 'Surprise me' : LEVELS[c].name);

  const SCREENS = {
    lobby: (s) => `<div class="lobby"><h1 class="logo">Dust-Up<span class="tag">Build the mess. Survive the mess.</span></h1>
      <div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="code fat">${esc(s.room)}</div><div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
      <div class="seats">${s.players.map((p) => `<div class="seat ${p.connected ? '' : 'off'} ${seen.has(p.id) ? '' : 'new'}">${face(p)}<b style="color:${color(p)}">${p.id === s.vipId ? '★ ' : ''}${esc(p.name)}</b><small>${p.bot ? 'Bot' : seatOf(p) ? (seatOf(p).pad ? esc(seatOf(p).pad.keyboard ? seatOf(p).pad.id : 'Controller') : 'Controller lost') : 'Phone'}</small></div>`).join('')}
        ${s.players.length < 8 ? `<div class="seat empty"><div>Press ${G('A')} to join<br><br>or scan with a phone<br><small>Keyboard: Space or right Shift</small></div></div>` : ''}</div></div>
      <div class="how"><span><b>1</b>Grab some junk</span><span><b>2</b>Put it where it hurts</span><span><b>3</b>Be the last bunny standing</span></div>
      <div class="setup"><span>Level <b>${esc(levelName(s.choice))}</b> ${G('UP', '▲')}</span><span>Extra Fluff <b>${s.fluff ? 'On' : 'Off'}</b> ${G('DOWN', '▼')}</span><span>First to <b>${s.target}</b> ${G('Y')}</span><span>Bots <b>${s.bots}</b> ${G('LB')} ${G('RB')}</span>${s.bots ? `<span>They’re <b>${esc(SKILLS[s.skill].name)}</b> ${G('RIGHT', '▶')}</span>` : ''}</div>
      <div class="bar"><span>Change fur ${G('X')}</span><span>Leave ${G('B')}</span><span>★ starts: ${G('START')} or Enter</span></div>`,
    grab: (s) => `<div class="panel"><header><h2>Grab some junk</h2><span>Round ${s.round} of ${s.rounds} at most</span><span class="clock fat" id="clock"></span></header>${gadgetCards(s)}
      <div class="pile ${performance.now() - entered < 200 ? 'fresh' : ''}">${s.pile.map((it, i) => {
        const by = it.by && who(it.by), on = s.players.filter((p) => seatOf(p) && !p.done && (at.get(p.id) || 0) === i);
        return `<div class="junk ${by ? 'gone' : ''} ${P.ALL[it.kind].nozzle ? 'nozzle' : ''}" ${by ? `style="--c:${color(by)}"` : ''}><canvas width="300" height="170" data-piece="${it.kind}"></canvas><b>${esc(P.ALL[it.kind].name)}</b><span>${esc(P.ALL[it.kind].blurb)}</span>${by ? `<em>${esc(by.name)}</em>` : ''}<div class="marks">${on.map((p) => `<i style="--c:${color(p)}">${esc(p.name)}</i>`).join('')}</div></div>`;
      }).join('')}</div></div>`,
    place: (s) => `<div class="buildbar"><span class="clock fat" id="clock"></span>${s.gadgets.map((id) => `<img src="${SPR[id]}" alt="">`).join('')}<span>Move with the stick</span><span>Turn ${G('LB')} ${G('RB')}</span><span>Drop ${G('A')}</span><span>Jump ${G('LB')} in the fight</span></div>`,
    fight: (s) => `<div class="hud ${s.fighters.length > 5 ? 'many' : ''}">${s.fighters.map(who).filter(Boolean).map((p) => `<div class="chip" id="chip-${p.id}" style="--c:${color(p)}"><b>${esc(p.name)}</b> <u>${p.points}</u>${s.gadgets.map((id) => `<div class="g"><img src="${SPR[id]}" alt=""><i></i></div>`).join('')}</div>`).join('')}</div>
      <div class="title" id="title"><h2>Round ${s.round}</h2></div><div class="feed" id="feed"></div>`,
    tally: (s) => {
      const w = who(s.last?.winner), list = [...s.players].sort((a, b) => b.points - a.points || b.wins - a.wins), top = Math.max(s.target, ...list.map((p) => p.points));
      const own = s.last.selfTrapped.map(who).filter(Boolean).map((p) => esc(p.name));
      const bits = (gain) => (gain ? [gain.win && `+${gain.win} survived`, gain.kos && `+${gain.kos} KO${gain.kos > 1 ? 's' : ''}`, gain.traps && `+${gain.traps} from ${gain.traps > 1 ? 'traps' : 'a trap'}`].filter(Boolean).join(', ') : '');
      const added = (p) => { const g = s.last.gain[p.id]; return g ? g.win + g.kos + g.traps : 0; };
      // Everyone starts where they stood before this round, then slides to where they are now
      const before = [...list].sort((a, b) => (b.points - added(b)) - (a.points - added(a)) || list.indexOf(a) - list.indexOf(b));
      return `<div class="panel"><header><h2>${w ? `${esc(w.name)} survives!` : 'Nobody survives!'}</h2><span>${list.some((p) => p.points >= s.target) && !s.champion ? 'Match point: win a round to finish' : `First to ${s.target}`}</span></header>
      <div class="scores">${list.map((p, i) => { const add = added(p), from = before.indexOf(p) - i; return `<div class="score ${from > 0 ? 'up' : ''}" style="--c:${color(p)};--from:${from * 86}px">${face(p, 156, 144, p === w ? 'happy' : '')}<b>${esc(p.name)}</b><div class="track"><i style="width:${((p.points - add) / top) * 100}%"></i><i class="add" style="left:${((p.points - add) / top) * 100}%;--w:${(add / top) * 100}%"></i><s style="left:${(s.target / top) * 100}%"></s></div><strong class="fat" data-from="${p.points - add}" data-to="${p.points}">${p.points - add}</strong><small>${bits(s.last.gain[p.id])}</small></div>`; }).join('')}</div>
      ${own.length ? `<p class="shame">${own.join(' and ')} got caught by ${own.length > 1 ? 'their own traps' : 'their own trap'}. Lovely craftsmanship.</p>` : ''}</div>`;
    },
    podium: (s) => {
      const w = who(s.champion), rest = s.players.filter((p) => p !== w).sort((a, b) => b.points - a.points || b.wins - a.wins), steps = [rest[0], w, rest[1]];
      return `<div class="podium ${s.awards.length ? '' : 'alone'}"><h2>${w ? `${esc(w.name)} wins!` : 'That’s a wrap!'}</h2>
        <div class="steps">${steps.map((p, i) => (p ? `<div class="step s${[2, 1, 3][i]}" style="--c:${color(p)}">${face(p, 420, 390, i === 1 ? 'happy' : i === 2 ? 'angry' : '')}<b>${esc(p.name)}</b><div><strong class="fat">${[2, 1, 3][i]}</strong><span>${p.points} point${p.points === 1 ? '' : 's'}<br>${p.wins} round${p.wins === 1 ? '' : 's'} survived</span></div></div>` : '<div class="step"></div>')).join('')}</div>
        ${s.awards.length ? `<div class="awards">${s.awards.map((a, i) => { const p = who(a.to); return p ? `<div class="award" style="--c:${color(p)};--i:${i}">${face(p, 168, 155)}<div><b>${esc(a.title)}</b><span><u>${esc(p.name)}</u> · ${esc(a.why)}</span></div></div>` : ''; }).join('')}</div>` : ''}</div>
      <div class="bar"><span>★ Play again ${G('START')} or Enter</span><span>${s.pieces.length} pieces of junk left standing</span><span>Lobby ${G('B')} or Esc</span></div>`;
    },
  };

  // ---------- who did what to whom ----------
  const VERB = { popped: 'popped', snipped: 'snipped', zapped: 'zapped', 'bowled over': 'bowled over', papercut: 'dive-bombed', flattened: 'flattened', clocked: 'clocked', bonked: 'bonked', pricked: 'spiked', toasted: 'toasted' };
  const JUNK = { snapped: 'Mousetrap', toasted: 'Toast Turret', singed: 'Candle', conked: 'Button', pricked: 'Pincushion', popped: 'Party Cracker', vacuumed: 'junk' };
  function feed(e) {
    const box = $('feed'), p = who(e.id), by = who(e.by), n = (q) => `<b style="color:${color(q)}">${esc(q.name)}</b>`;
    if (!box || !p) return;
    const fell = e.how === 'vacuumed';
    const text = e.own ? `${n(p)} met their own ${JUNK[e.how] || 'junk'}` : by && e.trap ? `${n(by)}’s ${JUNK[e.how] || 'junk'} ${fell ? 'pushed' : 'got'} ${n(p)}` : by ? (fell ? `${n(by)} fed ${n(p)} to the vacuum` : `${n(by)} ${VERB[e.how] || 'got'} ${n(p)}`) : e.self ? `${n(p)} got themselves` : fell ? `The vacuum ate ${n(p)}` : `${n(p)} got ${esc(e.how)}`;
    const d = document.createElement('div'); d.innerHTML = text; box.append(d);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => d.remove(), 5000);
  }
  function banner(text, ms, cls = '') { const t = $('title'); if (!t) return; t.hidden = false; t.className = 'title ' + cls; t.innerHTML = `<h2>${text}</h2>`; clearTimeout(banner.t); if (ms) banner.t = setTimeout(() => { t.hidden = true; }, ms); }

  function startFight(s) {
    fightNo = s.fight; sent = false; counted = 0;
    show = { freeze: 0, last: 0, at: null, won: 0, motor: 0 };
    sim = window.DU_SIM.createSim({ level: s.level, pieces: s.pieces, fluff: s.fluff, gadgets: s.gadgets, skill: s.skill, fighters: s.fighters.map(who).filter(Boolean).map((p) => ({ id: p.id, look: p.look, bot: p.bot })) });
    window.DU_DEBUG = sim; // handy in the browser console
  }
  // Keep trying: after a network drop the server may not know this TV again yet
  function report(result, fight) {
    tvSend('tv:result', { fight, ...result }).then((r) => { if (r?.error) setTimeout(() => { if (state?.phase === 'fight' && state.fight === fight) report(result, fight); }, 700); });
  }
  let entered = 0; // when this screen came up
  function render() {
    const s = state;
    if (!s) return;
    if (!s.host) { ui.innerHTML = '<div class="block"><div>Dust-Up is running on another screen.<br>Reload this page to play here instead.</div></div>'; sim = null; key = ''; return; }
    if (s.phase === 'fight' && s.fight !== fightNo) startFight(s);
    if (s.phase !== 'fight' && s.phase !== 'tally') sim = null;
    if (s.phase !== 'fight') SND.vacuum(0);
    if (s.phase !== 'place') hands.clear();
    if (s.phase !== 'grab') at.clear();
    else for (const p of s.players) if (!p.done && s.pile[at.get(p.id) || 0]?.by) at.set(p.id, Math.max(0, s.pile.findIndex((it) => !it.by))); // someone took the card you were on
    // The level so far, standing still, behind the building screens
    const sk = s.level && s.level + JSON.stringify(s.pieces);
    if (s.level && sk !== sceneKey) { sceneKey = sk; scene = window.DU_SIM.createSim({ level: s.level, pieces: s.pieces }); }
    // Rebuild only when something on this screen changed, so animations don't restart
    const k = s.phase + (s.phase === 'fight' ? s.fight : s.phase === 'place' || s.phase === 'tally' ? s.round : s.phase === 'podium' ? s.vipId : JSON.stringify([s.players, s.vipId, s.target, s.bots, s.fluff, s.skill, s.choice, s.round, s.pile, [...at], s.phase === 'lobby' ? seats.list().map((x) => [x.id, !!x.pad]) : 0]));
    if (k === key) return;
    if (!key.startsWith(s.phase) || s.phase === 'fight') {
      if (s.phase === 'fight') SND.song(null), SND.song(MUS.fightSong(s.level), s.level);
      else if (s.phase === 'podium') SND.song('victory', 'party');
      else if (s.phase === 'grab' || s.phase === 'place') SND.song('build', s.level);
      else SND.song('lobby', 'home');
      entered = performance.now(); ticked = 0;
    }
    key = k;
    ui.innerHTML = SCREENS[s.phase](s);
    $('sound').classList.toggle('top', s.phase === 'lobby');
    for (const p of s.players) seen.add(p.id);
    drawn = [...ui.querySelectorAll('canvas[data-look]')];
    ui.querySelectorAll('canvas[data-piece]').forEach((c) => ART.icon(c, c.dataset.piece));
  }
  seats.on('back', render); seats.on('lost', render); seats.on('join', () => { key = ''; render(); });

  // The scores: a point at a time, then everyone slides into their new place
  function count(ms) {
    const n = Math.max(0, Math.floor((ms - 700) / 140));
    if (n === ticked) return;
    ticked = n;
    let more = false;
    for (const e of ui.querySelectorAll('[data-to]')) { const v = Math.min(+e.dataset.to, +e.dataset.from + n); if (+e.textContent !== v) { e.textContent = v; more = true; } }
    if (more) SND.play('point');
    if (n === 11 && ui.querySelector('.up')) SND.play('climb');
  }

  // ---------- the loop ----------
  const LOUD = { ko: 1, blast: 1, slam: 1, crumble: 1 };
  const SILENT = { shoot: 1, open: 1, dryer: 1, drop: 1 }; // the gadget that made them has its own sound
  function fight(dt, now, T) {
    localInput();
    const live = sim.players.filter((p) => !p.out), side = (x) => (x / sim.W) * 2 - 1;
    if (live.length <= 1 && !show.last && sim.players.length > 1) show.last = now;
    // Slow motion for the last knock-out, then back up to speed
    const since = (now - show.last) / 1000, slow = now < show.freeze ? 0 : show.last ? Math.min(1, 0.2 + Math.max(0, since - 0.85) * 2.2) : 1;
    if (slow) sim.step(dt, slow);
    const winner = sim.result && sim.players.find((p) => p.id === sim.result.winner);
    for (const e of sim.events.splice(0)) {
      if (!SILENT[e.name] || (e.name === 'shoot' && e.kind === 'bubble')) SND.play(e.name === 'shoot' ? 'bubble' : e.name === 'ko' && e.how === 'vacuumed' ? 'slurp' : e.name, { x: side(e.x), gadget: e.gadget });
      view.event(e, sim);
      if (e.name === 'ko') {
        socket.emit('tv:out', { id: e.id, fight: fightNo }); seats.byId(e.id)?.pad?.rumble(1, 1, 380); $('chip-' + e.id)?.classList.add('out');
        feed(e); show.at = { x: e.x, y: Math.min(e.y, sim.H - 100) }; if (e.how !== 'vacuumed') show.freeze = now + 75;
      } else if (e.name === 'fluff') seats.byId(e.id)?.pad?.rumble(0.8, 0.6, 200); else if (LOUD[e.name]) for (const x of seats.list()) x.pad?.rumble(0.35, 0.2, 90);
      if (e.name === 'vacuum') banner('The vacuum is coming!', 2200, 'warn');
    }
    // The winner takes a bow before the scores come up
    if (sim.result && !show.won) {
      show.won = now;
      SND.vacuum(0); SND.sting(winner ? 'round' : 'draw');
      banner(winner ? `${esc(who(winner.id)?.name)} survives!` : 'Nobody survives!', 0, winner?.y < 360 ? 'win low' : 'win'); // not on top of them
      if (winner) { view.confetti(winner.x, winner.y - 260, 90, 900); seats.byId(winner.id)?.pad?.rumble(0.6, 0.6, 500); }
    }
    if (show.won && !sent && now - show.won > (winner ? 1900 : 1300)) { sent = true; report(sim.result, fightNo); }

    const lead = [...state.players].sort((a, b) => b.points - a.points);
    const focus = winner ? { x: winner.x, y: winner.y - 70, w: 1050 } : show.last && show.at && since < 1.6 ? { ...show.at, w: 1150 } : null;
    view.draw(g, sim, LEVELS[sim.level], names(), dt, T, true, { focus, slow, happy: winner?.id, leader: lead[0]?.points && lead[0].points > (lead[1]?.points || 0) ? lead[0].id : null });

    if (state.phase !== 'fight' || show.won) return;
    if (counted < 3) { const n = Math.floor(sim.t / 0.53); if (n > counted) { counted = n; SND.play(n >= 3 ? 'go' : 'count'); if (n >= 3) banner('Fight!', 650, 'go'); } }
    const climb = sim.vacuum < sim.H + 80 ? 0.2 + 0.8 * Math.min(1, (sim.H - sim.vacuum) / sim.H) : 0;
    if (Math.abs(climb - show.motor) > 0.02) { show.motor = climb; SND.vacuum(climb); }
    if (climb) SND.heat(2); else if (live.length === 2 && (sim.players.length > 2 || sim.clock > 14)) SND.heat(1);
    for (const p of sim.players) { const c = $('chip-' + p.id); if (c) c.querySelectorAll('.g i').forEach((bar, i) => { bar.style.height = (p.cd[i] / p.cdMax[i]) * 100 + '%'; }); }
  }
  let last = performance.now(), lobbyBg = null;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000), T = now / 1000;
    last = now;
    pads.poll(); stickMenus();
    if (sim) fight(dt, now, T);
    else if (scene && (state?.phase === 'grab' || state?.phase === 'place')) {
      view.draw(g, scene, LEVELS[state.level], {}, dt, T);
      if (state.phase === 'place') {
        moveHands(dt, now);
        ART.building(g, state.level, state.pieces, holders().map((p) => { const h = spot(p); return { ...h, look: p.look, name: p.name, why: P.blocked(state.level, state.pieces, h) }; }), T);
      }
    } else {
      lobbyBg ||= ART.backdrop({ ...LEVELS.bookshelf, scene: 'couch', sky: ['#5a2f45', '#c9874f'] });
      g.drawImage(lobbyBg, 0, 0, 1600, 900); ART.ambient(g, 'couch', 1600, T); if (state?.phase === 'podium') ART.party(g, T); ART.vacuum(g, 985, T, false);
    }
    for (const c of drawn) { const q = c.getContext('2d'); q.clearRect(0, 0, c.width, c.height); ART.bunny(q, c.width / 2, c.height * 0.64, c.width * 0.25, { look: +c.dataset.look, mood: c.dataset.mood, t: T, aim: { x: Math.sin(T + +c.dataset.look), y: 0.1 }, squash: Math.max(0, Math.sin(T * 5 + +c.dataset.look)) * 0.18 }); }
    const c = $('clock');
    if (c) { const left = Math.max(0, Math.ceil((state.until - now) / 1000)); if (c.textContent !== String(left)) { c.textContent = left; c.classList.toggle('late', left <= 5); if (left <= 5 && left) SND.play('hurry'); } }
    if (state?.phase === 'tally') count(now - entered);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
