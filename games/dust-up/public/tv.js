// Dust-Up: the TV. Runs the fight (sim/) and the building cursors, with the controllers plugged into this
// computer and the input phones send through the server. Everything else comes from the server.
(() => {
  const LEVELS = window.DU_LEVELS, P = window.DU_PIECES, { GADGETS } = window.DU_GADGETS, ART = window.DU_ART, SND = window.DU_SOUND, SPR = window.DU_SPRITES;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const stage = $('stage'), ui = $('ui'), g = $('c').getContext('2d');
  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit); fit();

  const page = Math.random().toString(36).slice(2);
  const socket = PARTY.socket();
  let state = null, sim = null, scene = null, sceneKey = '', fightNo = 0, sent = false, key = '', drawn = [], toastTimer, counted = 0;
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
    } else { const c = P.centre(d); SND.play('place'); view.event({ name: 'stick', x: c.x, y: c.y }, scene); }
  });

  // ---------- controllers ----------
  const pads = PartyPads.create({ keyboard: true });
  const seats = pads.seats({ connect: () => PARTY.socket({ forceNew: true }), join: (pad, n) => ({ name: 'Bunny ' + n }), max: 8 });
  function toast(text) { SND.play('no'); document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.textContent = text; ui.append(e); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.remove(), 2600); }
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
    if (k === 'm') SND.mute();
    if (k === 'enter' && (state?.phase === 'lobby' || state?.phase === 'podium')) act(tvSend, 'start');
    if (k === 'escape' && state && state.phase !== 'lobby') act(tvSend, 'lobby');
    if (state?.phase === 'lobby') { const b = { '=': 'RB', '+': 'RB', '-': 'LB', l: 'UP', x: 'DOWN', t: 'Y' }[k]; if (b) lobbyKeys(b, tvSend); }
  });

  // ---------- screens ----------
  const face = (p, w = 300, h = 276) => `<canvas width="${w}" height="${h}" data-look="${p.look}"></canvas>`;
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
      <div class="seats">${s.players.map((p) => `<div class="seat ${p.connected ? '' : 'off'}">${face(p)}<b style="color:${color(p)}">${p.id === s.vipId ? '★ ' : ''}${esc(p.name)}</b><small>${p.bot ? 'Bot' : seatOf(p) ? (seatOf(p).pad ? esc(seatOf(p).pad.keyboard ? seatOf(p).pad.id : 'Controller') : 'Controller lost') : 'Phone'}</small></div>`).join('')}
        ${s.players.length < 8 ? `<div class="seat empty"><div>Press ${G('A')} to join<br><br>or scan with a phone<br><small>Keyboard: Space or right Shift</small></div></div>` : ''}</div></div>
      <div class="setup"><span>Level <b>${esc(levelName(s.choice))}</b> ${G('UP', '▲')}</span><span>Extra Fluff <b>${s.fluff ? 'On' : 'Off'}</b> ${G('DOWN', '▼')}</span><span>First to <b>${s.target}</b> ${G('Y')}</span><span>Bots <b>${s.bots}</b> ${G('LB')} ${G('RB')}</span></div>
      <div class="bar"><span>Change fur ${G('X')}</span><span>Leave ${G('B')}</span><span>★ starts: ${G('START')} or Enter</span></div>`,
    grab: (s) => `<div class="panel"><header><h2>Grab some junk</h2><span>Round ${s.round} of ${s.rounds} at most</span><span class="clock fat" id="clock"></span></header>${gadgetCards(s)}
      <div class="pile">${s.pile.map((it, i) => {
        const by = it.by && who(it.by), on = s.players.filter((p) => seatOf(p) && !p.done && (at.get(p.id) || 0) === i);
        return `<div class="junk ${by ? 'gone' : ''} ${P.ALL[it.kind].nozzle ? 'nozzle' : ''}" ${by ? `style="--c:${color(by)}"` : ''}><canvas width="300" height="170" data-piece="${it.kind}"></canvas><b>${esc(P.ALL[it.kind].name)}</b><span>${esc(P.ALL[it.kind].blurb)}</span>${by ? `<em>${esc(by.name)}</em>` : ''}<div class="marks">${on.map((p) => `<i style="--c:${color(p)}">${esc(p.name)}</i>`).join('')}</div></div>`;
      }).join('')}</div></div>`,
    place: (s) => `<div class="buildbar"><span class="clock fat" id="clock"></span>${s.gadgets.map((id) => `<img src="${SPR[id]}" alt="">`).join('')}<span>Move with the stick</span><span>Turn ${G('LB')} ${G('RB')}</span><span>Drop ${G('A')}</span><span>Jump ${G('LB')} in the fight</span></div>`,
    fight: (s) => `<div class="hud ${s.fighters.length > 5 ? 'many' : ''}">${s.fighters.map(who).filter(Boolean).map((p) => `<div class="chip" id="chip-${p.id}" style="--c:${color(p)}"><b>${esc(p.name)}</b> <u>${p.points}</u>${s.gadgets.map((id) => `<div class="g"><img src="${SPR[id]}" alt=""><i></i></div>`).join('')}</div>`).join('')}</div>
      <div class="title" id="title"><h2>Round ${s.round}</h2></div>`,
    tally: (s) => {
      const w = who(s.last?.winner), list = [...s.players].sort((a, b) => b.points - a.points || b.wins - a.wins), top = Math.max(s.target, ...list.map((p) => p.points));
      const own = s.last.selfTrapped.map(who).filter(Boolean).map((p) => esc(p.name));
      const bits = (gain) => (gain ? [gain.win && `+${gain.win} survived`, gain.kos && `+${gain.kos} KO${gain.kos > 1 ? 's' : ''}`, gain.traps && `+${gain.traps} from ${gain.traps > 1 ? 'traps' : 'a trap'}`].filter(Boolean).join(', ') : '');
      return `<div class="panel"><header><h2>${w ? `${esc(w.name)} survives!` : 'Nobody survives!'}</h2><span>${list.some((p) => p.points >= s.target) && !s.champion ? 'Match point: win a round to finish' : `First to ${s.target}`}</span></header>
      <div class="scores">${list.map((p) => { const gain = s.last.gain[p.id], add = gain ? gain.win + gain.kos + gain.traps : 0; return `<div class="score" style="--c:${color(p)}">${face(p, 156, 144)}<b>${esc(p.name)}</b><div class="track"><i style="width:${(p.points / top) * 100}%"></i><i class="add" style="left:${((p.points - add) / top) * 100}%;width:${(add / top) * 100}%"></i><s style="left:${(s.target / top) * 100}%"></s></div><strong class="fat">${p.points}</strong><small>${bits(gain)}</small></div>`; }).join('')}</div>
      ${own.length ? `<p class="shame">${own.join(' and ')} got caught by ${own.length > 1 ? 'their own traps' : 'their own trap'}. Lovely craftsmanship.</p>` : ''}</div>`;
    },
    podium: (s) => {
      const w = who(s.champion);
      return `<div class="panel podium">${w ? `${face(w, 840, 780)}<h2>${esc(w.name)} wins!</h2><p>${w.points} points, ${w.wins} round${w.wins === 1 ? '' : 's'} survived, ${s.pieces.length} pieces of junk left standing</p>` : ''}</div>
      <div class="bar"><span>★ Play again ${G('START')} or Enter</span><span>Lobby ${G('B')} or Esc</span></div>`;
    },
  };
  function startFight(s) {
    fightNo = s.fight; sent = false; counted = 0;
    sim = window.DU_SIM.createSim({ level: s.level, pieces: s.pieces, fluff: s.fluff, gadgets: s.gadgets, fighters: s.fighters.map(who).filter(Boolean).map((p) => ({ id: p.id, look: p.look, bot: p.bot })) });
    window.DU_DEBUG = sim; // handy in the browser console
  }
  // Keep trying: after a network drop the server may not know this TV again yet
  function report(result, fight) {
    tvSend('tv:result', { fight, ...result }).then((r) => { if (r?.error) setTimeout(() => { if (state?.phase === 'fight' && state.fight === fight) report(result, fight); }, 700); });
  }
  function render() {
    const s = state;
    if (!s) return;
    if (!s.host) { ui.innerHTML = '<div class="block"><div>Dust-Up is running on another screen.<br>Reload this page to play here instead.</div></div>'; sim = null; key = ''; return; }
    if (s.phase === 'fight' && s.fight !== fightNo) startFight(s);
    if (s.phase !== 'fight' && s.phase !== 'tally' && s.phase !== 'podium') sim = null;
    if (s.phase !== 'place') hands.clear();
    if (s.phase !== 'grab') at.clear();
    else for (const p of s.players) if (!p.done && s.pile[at.get(p.id) || 0]?.by) at.set(p.id, Math.max(0, s.pile.findIndex((it) => !it.by))); // someone took the card you were on
    // The level so far, standing still, behind the building screens
    const sk = s.level && s.level + JSON.stringify(s.pieces);
    if (s.level && sk !== sceneKey) { sceneKey = sk; scene = window.DU_SIM.createSim({ level: s.level, pieces: s.pieces }); }
    // Rebuild only when something on this screen changed, so animations don't restart
    const k = s.phase + (s.phase === 'fight' ? s.fight : s.phase === 'place' ? s.round : JSON.stringify([s.players, s.vipId, s.target, s.bots, s.fluff, s.choice, s.round, s.pile, [...at], s.phase === 'lobby' ? seats.list().map((x) => [x.id, !!x.pad]) : 0]));
    if (k === key) return;
    if (!key.startsWith(s.phase)) { SND.music(true, s.phase === 'fight' ? 1.12 : 0.92); if (s.phase === 'podium') SND.play('win'); }
    key = k;
    ui.innerHTML = SCREENS[s.phase](s);
    $('sound').classList.toggle('top', s.phase === 'lobby');
    drawn = [...ui.querySelectorAll('canvas[data-look]')];
    ui.querySelectorAll('canvas[data-piece]').forEach((c) => ART.icon(c, c.dataset.piece));
  }
  seats.on('back', render); seats.on('lost', render); seats.on('join', () => { key = ''; render(); });

  // ---------- the loop ----------
  const LOUD = { ko: 1, blast: 1, slam: 1, crumble: 1 };
  let last = performance.now(), lobbyBg = null;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000), T = now / 1000;
    last = now;
    pads.poll(); stickMenus();
    if (sim) {
      localInput();
      sim.step(dt);
      for (const e of sim.events.splice(0)) {
        SND.play(e.name); view.event(e, sim);
        if (e.name === 'ko') { socket.emit('tv:out', { id: e.id, fight: fightNo }); seats.byId(e.id)?.pad?.rumble(1, 1, 380); $('chip-' + e.id)?.classList.add('out'); } else if (e.name === 'fluff') seats.byId(e.id)?.pad?.rumble(0.8, 0.6, 200); else if (LOUD[e.name]) for (const x of seats.list()) x.pad?.rumble(0.35, 0.2, 90);
      }
      view.draw(g, sim, LEVELS[sim.level], names(), dt, T, true);
      const t = $('title'); if (t && sim.t > 1.7) t.hidden = true;
      const n = Math.floor(sim.t / 0.53); if (n > counted && counted < 3) { counted = n; SND.play(n >= 3 ? 'go' : 'count'); }
      if (state.phase === 'fight') for (const p of sim.players) { const c = $('chip-' + p.id); if (c) c.querySelectorAll('.g i').forEach((bar, i) => { bar.style.height = (p.cd[i] / p.cdMax[i]) * 100 + '%'; }); }
      if (sim.result && !sent) { sent = true; report(sim.result, fightNo); }
    } else if (scene && (state?.phase === 'grab' || state?.phase === 'place')) {
      view.draw(g, scene, LEVELS[state.level], {}, dt, T);
      if (state.phase === 'place') {
        moveHands(dt, now);
        ART.building(g, state.level, state.pieces, holders().map((p) => { const h = spot(p); return { ...h, look: p.look, name: p.name, why: P.blocked(state.level, state.pieces, h) }; }), T);
      }
    } else {
      lobbyBg ||= ART.backdrop({ ...LEVELS.bookshelf, scene: 'couch', sky: ['#5a2f45', '#c9874f'] });
      g.drawImage(lobbyBg, 0, 0, 1600, 900); ART.vacuum(g, 985, T, false);
    }
    for (const c of drawn) { const q = c.getContext('2d'); q.clearRect(0, 0, c.width, c.height); ART.bunny(q, c.width / 2, c.height * 0.64, c.width * 0.25, { look: +c.dataset.look, t: T, aim: { x: Math.sin(T + +c.dataset.look), y: 0.1 }, squash: Math.max(0, Math.sin(T * 5 + +c.dataset.look)) * 0.18 }); }
    const c = $('clock'); if (c) c.textContent = Math.max(0, Math.ceil((state.until - now) / 1000));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
