// Dust-Up: the TV. Runs the fight (sim/) with the controllers plugged into this computer and the input
// phones send through the server, draws it, and reports who won. Everything else comes from the server.
(() => {
  const { ARENAS, RULES } = window.DU_ARENAS, G = window.DU_GADGETS, ART = window.DU_ART, SND = window.DU_SOUND, SPR = window.DU_SPRITES;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const stage = $('stage'), ui = $('ui'), g = $('c').getContext('2d');
  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit); fit();

  const page = Math.random().toString(36).slice(2);
  const socket = PARTY.socket();
  let state = null, sim = null, view = ART.createView(), fightNo = 0, sent = false, key = '', drawn = [], toastTimer, counted = 0;
  const color = (p) => ART.LOOKS[p.look % ART.LOOKS.length].fur;
  const who = (id) => state?.players.find((p) => p.id === id);

  socket.on('connect', () => socket.emit('tv:hello', { page }));
  socket.on('state', (s) => { state = s; state.until = performance.now() + s.left; render(); });
  socket.on('in', (d) => sim?.input(d.id, d));

  // ---------- controllers ----------
  const pads = PartyPads.create({ keyboard: true });
  const seats = pads.seats({ connect: () => PARTY.socket({ forceNew: true }), join: (pad, n) => ({ name: 'Bunny ' + n }), max: 8 });
  const menu = new Map(); // seat → { card, ask } while drafting
  const picking = (seat) => { if (!menu.has(seat)) menu.set(seat, { card: 0, ask: null }); return menu.get(seat); };
  function toast(text) { SND.play('no'); document.querySelector('.toast')?.remove(); const e = document.createElement('div'); e.className = 'toast'; e.textContent = text; ui.append(e); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.remove(), 2600); }
  const act = async (from, event, data) => { const r = await from(event, data); if (r?.error && !r.needSlot) toast(r.error); return r; };
  const tvSend = (event, data) => new Promise((res) => socket.emit(event, data || {}, res));

  seats.on('refused', (_pad, why) => toast(why));
  seats.on('join', (seat) => { SND.play('pick'); seat.pad?.rumble(0.5, 0.5, 120); });
  seats.on('lost', (seat) => toast(`${who(seat.id)?.name || 'A controller'} lost its controller. Press the bottom button on any controller to take over.`));
  seats.on('press', (seat, b) => {
    if (!state) return;
    const vip = seat.id === state.vipId;
    if (state.phase === 'lobby') {
      if (b === 'X') { seat.send('look'); SND.play('ui'); }
      if (b === 'BACK' || b === 'B') { seat.send('leave').then(() => seat.leave()); }
      if (vip) lobbyKeys(b, seat.send);
      else if (b === 'START') act(seat.send, 'start');
    } else if (state.phase === 'draft') draftKeys(seat, b);
    else if (state.phase === 'podium' && vip) { if (b === 'START' || b === 'A') act(seat.send, 'start'); if (b === 'BACK' || b === 'B') act(seat.send, 'lobby'); }
  });
  function lobbyKeys(b, from) {
    const T = [3, 5, 7];
    if (b === 'START') act(from, 'start');
    if (b === 'RB') act(from, 'settings', { bots: state.bots + 1 });
    if (b === 'LB') act(from, 'settings', { bots: Math.max(0, state.bots - 1) });
    if (b === 'Y') act(from, 'settings', { target: T[(T.indexOf(state.target) + 1) % 3] });
    if (['RB', 'LB', 'Y'].includes(b)) SND.play('ui');
  }
  async function draftKeys(seat, b) {
    const p = who(seat.id), m = picking(seat);
    if (!p || p.picked || !p.offer) return;
    if (m.ask) {
      const slot = { X: 0, Y: 1, B: 2 }[b];
      if (slot !== undefined) { const id = m.ask; m.ask = null; await act(seat.send, 'pick', { id, slot }); SND.play('pick'); } else if (b === 'A' || b === 'BACK') { m.ask = null; render(); }
      return;
    }
    if (b === 'LEFT' || b === 'RIGHT') { m.card = (m.card + (b === 'LEFT' ? -1 : 1) + p.offer.length) % p.offer.length; SND.play('ui'); render(); }
    if (b === 'A') {
      const id = p.offer[m.card];
      const r = await act(seat.send, 'pick', { id });
      if (r?.needSlot) { m.ask = id; render(); } else if (!r?.error) SND.play('pick');
    }
  }
  // The stick moves the draft cursor too
  const pushed = new Map();
  function stickMenus() {
    if (state?.phase !== 'draft') return;
    for (const seat of seats.list()) {
      const x = seat.pad?.stick.x || 0, dpad = seat.pad?.down('LEFT') || seat.pad?.down('RIGHT');
      const d = dpad || Math.abs(x) < 0.55 ? 0 : Math.sign(x);
      if (d && d !== pushed.get(seat)) draftKeys(seat, d < 0 ? 'LEFT' : 'RIGHT');
      pushed.set(seat, d);
    }
  }
  function localInput() {
    if (!sim) return;
    for (const seat of seats.list()) {
      const pad = seat.pad;
      sim.input(seat.id, pad ? { x: pad.stick.x, y: pad.stick.y, ax: pad.aim.x, ay: pad.aim.y, jump: pad.down('A') || pad.down('LB') || pad.down('LT'), g: [pad.down('X') || pad.down('RB'), pad.down('Y') || pad.down('RT'), pad.down('B')] } : {});
    }
  }

  // ---------- keyboard and sound ----------
  const unlock = () => SND.unlock().then(() => { if (SND.ready()) $('sound').hidden = true; }).catch(() => {});
  $('sound').onclick = (e) => { unlock(); e.target.blur(); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    if (e.key === 'm' || e.key === 'M') SND.mute();
    if (e.key === 'Enter' && (state?.phase === 'lobby' || state?.phase === 'podium')) act(tvSend, 'start');
    if (e.key === 'Escape' && state && state.phase !== 'lobby') act(tvSend, 'lobby');
    if (state?.phase === 'lobby') { if (e.key === '=' || e.key === '+') lobbyKeys('RB', tvSend); if (e.key === '-') lobbyKeys('LB', tvSend); }
  });

  // ---------- screens ----------
  const face = (p, w = 300, h = 276, extra = '') => `<canvas width="${w}" height="${h}" data-look="${p.look}" ${extra}></canvas>`;
  const seatOf = (p) => seats.byId(p.id);
  const pocketsHtml = (p, ask) => [0, 1, 2].map((i) => { const q = p.gadgets[i]; return `<div class="pocket ${ask ? 'ask' : ''}">${q ? `<img src="${SPR[q.id]}" alt="">${ask ? `<i>${esc(seatOf(p)?.pad?.label(['X', 'Y', 'B'][i]) || i + 1)}</i>` : q.level > 1 ? `<i>${q.level}</i>` : ''}` : ''}</div>`; }).join('');

  const SCREENS = {
    lobby: (s) => `<div class="lobby"><h1 class="logo">Dust-Up<span class="tag">Last bunny out of the vacuum wins.</span></h1>
      <div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="code fat">${esc(s.room)}</div><div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
      <div class="seats">${s.players.map((p) => `<div class="seat ${p.connected ? '' : 'off'}">${face(p)}<b style="color:${color(p)}">${p.id === s.vipId ? '★ ' : ''}${esc(p.name)}</b><small>${p.bot ? 'Bot' : seatOf(p) ? (seatOf(p).pad ? esc(seatOf(p).pad.keyboard ? seatOf(p).pad.id : 'Controller') : 'Controller lost') : 'Phone'}</small></div>`).join('')}
        ${s.players.length < 8 ? `<div class="seat empty"><div>Press ${PartyPads.glyph('A')} to join<br><br>or scan with a phone<br><small>Keyboard: Space or right Shift</small></div></div>` : ''}</div></div>
      <div class="bar"><span>First to <b>${s.target}</b> ${PartyPads.glyph('Y')}</span><span>Bots <b>${s.bots}</b> ${PartyPads.glyph('LB')} ${PartyPads.glyph('RB')}</span><span>Change fur ${PartyPads.glyph('X')}</span><span>Leave ${PartyPads.glyph('B')}</span><span>★ starts: ${PartyPads.glyph('START')} or Enter</span></div>`,
    draft: (s) => {
      const list = s.players, cols = list.length <= 2 ? list.length : list.length <= 4 ? 2 : list.length <= 6 ? 3 : 4;
      return `<div class="panel ${cols > 3 ? 'dense' : ''}"><header><h2>${s.round === 1 ? 'Grab a gadget' : 'Grab another gadget'}</h2><span class="clock fat" id="clock"></span></header>
      <div class="drafts" style="--cols:${cols}">${list.map((p) => {
        const seat = seatOf(p), m = seat && picking(seat), ask = m?.ask;
        const body = p.picked || !p.offer ? '<div class="done">Ready!</div>' : seat ? `<div class="cards">${p.offer.map((id, i) => { const own = p.gadgets.find((q) => q.id === id); return `<div class="card ${i === m.card ? 'on' : ''}"><img src="${SPR[id]}" alt=""><b>${esc(G[id].name)}</b><span>${esc(own ? G[id].up : G[id].blurb)}</span>${own ? `<em>Level ${own.level + 1}</em>` : ''}</div>`; }).join('')}</div>
          <div class="hint">${ask ? `Swap out which one? Press its button. ${seat.pad?.glyph('A') || ''} goes back.` : cols > 3 ? esc(G[p.offer[m.card]]?.blurb || '') : `Choose, then press ${seat.pad?.glyph('A') || 'A'}`}</div>` : '<div class="done">Choosing on their phone…</div>';
        return `<div class="draft" style="--c:${color(p)}"><div class="who">${esc(p.name)}<span class="pips">${p.wins} of ${s.target}</span></div><div class="pockets">${pocketsHtml(p, ask)}</div>${body}</div>`;
      }).join('')}</div></div>`;
    },
    fight: (s) => `<div class="hud">${s.fighters.map(who).filter(Boolean).map((p) => `<div class="chip" id="chip-${p.id}" style="--c:${color(p)}">${esc(p.name)}${p.gadgets.map((q) => `<div class="g"><img src="${SPR[q.id]}" alt=""><i></i></div>`).join('')}</div>`).join('')}</div>
      <div class="title" id="title"><h2>${esc(ARENAS[s.arena].name)}</h2>${s.rule !== 'none' ? `<p>${esc(RULES[s.rule].name)}: ${esc(RULES[s.rule].blurb)}</p>` : ''}</div>`,
    tally: (s) => {
      const w = who(s.last?.winner), list = [...s.players].sort((a, b) => b.wins - a.wins || b.kos - a.kos);
      return `<div class="panel"><header><h2>${w ? `${esc(w.name)} survives!` : 'Nobody survives!'}</h2><span>First to ${s.target}</span></header><div class="scores">${list.map((p) => `<div class="score" style="--c:${color(p)}">${face(p, 156, 144)}<b>${esc(p.name)}</b><div class="dots">${Array.from({ length: s.target }, (_, i) => `<i class="${i < p.wins ? 'on' : ''} ${p === w && i === p.wins - 1 ? 'new' : ''}"></i>`).join('')}</div><span>${p.kos} KO${p.kos === 1 ? '' : 's'}</span></div>`).join('')}</div></div>`;
    },
    podium: (s) => {
      const w = who(s.last?.winner) || s.players[0], best = [...s.players].sort((a, b) => b.kos - a.kos)[0];
      return `<div class="panel podium">${w ? `${face(w, 840, 780)}<h2>${esc(w.name)} wins!</h2><p style="font-size:30px">Winning pockets: ${w.gadgets.map((q) => esc(G[q.id].name) + (q.level > 1 ? ` level ${q.level}` : '')).join(', ')}</p>${best?.kos ? `<p style="font-size:26px">Most knock-outs: ${esc(best.name)}, with ${best.kos}</p>` : ''}` : ''}</div>
      <div class="bar"><span>★ Play again ${PartyPads.glyph('START')} or Enter</span><span>Lobby ${PartyPads.glyph('B')} or Esc</span></div>`;
    },
  };
  // Keep trying: after a network drop the server may not know this TV again yet
  function report(result, fight) {
    tvSend('tv:result', { fight, ...result }).then((r) => { if (r?.error) setTimeout(() => { if (state?.phase === 'fight' && state.fight === fight) report(result, fight); }, 700); });
  }
  function startFight(s) {
    fightNo = s.fight; sent = false; counted = 0;
    sim = window.DU_SIM.createSim({ arena: s.arena, rule: s.rule, fighters: s.fighters.map(who).filter(Boolean).map((p) => ({ id: p.id, look: p.look, bot: p.bot, gadgets: p.gadgets })) });
    window.DU_DEBUG = sim; // handy in the browser console
  }
  function render() {
    const s = state;
    if (!s) return;
    if (!s.host) { ui.innerHTML = '<div class="block"><div>Dust-Up is running on another screen.<br>Reload this page to play here instead.</div></div>'; sim = null; key = ''; return; }
    if (s.phase === 'fight' && s.fight !== fightNo) startFight(s);
    if (s.phase === 'lobby' || s.phase === 'draft') sim = null;
    if (s.phase !== 'draft') menu.clear();
    // Rebuild only when something on this screen changed, so animations don't restart
    const k = s.phase + (s.phase === 'fight' ? s.fight : JSON.stringify([s.players, s.vipId, s.target, s.bots, s.round, [...menu].map(([a, m]) => [a.id, m]), s.phase === 'lobby' ? seats.list().map((x) => [x.id, !!x.pad]) : 0]));
    if (k === key) return;
    if (!key.startsWith(s.phase)) { SND.music(true, s.phase === 'fight' ? 1.12 : 0.92); if (s.phase === 'podium') SND.play('win'); }
    key = k;
    ui.innerHTML = SCREENS[s.phase](s);
    drawn = [...ui.querySelectorAll('canvas[data-look]')];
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
        if (e.name === 'ko') { socket.emit('tv:out', { id: e.id, fight: fightNo }); seats.byId(e.id)?.pad?.rumble(1, 1, 380); $('chip-' + e.id)?.classList.add('out'); } else if (LOUD[e.name]) for (const x of seats.list()) x.pad?.rumble(0.35, 0.2, 90);
      }
      view.draw(g, sim, ARENAS[sim.arena], Object.fromEntries((state?.players || []).map((p) => [p.id, p.name])), dt, T);
      const t = $('title'); if (t && sim.t > 1.7) t.hidden = true;
      const n = Math.floor(sim.t / 0.53); if (n > counted && counted < 3) { counted = n; SND.play(n >= 3 ? 'go' : 'count'); }
      if (state.phase === 'fight') for (const p of sim.players) { const c = $('chip-' + p.id); if (c) c.querySelectorAll('.g i').forEach((bar, i) => { bar.style.height = (p.cd[i] / p.cdMax[i]) * 100 + '%'; }); }
      if (sim.result && !sent) { sent = true; report(sim.result, fightNo); }
    } else {
      lobbyBg ||= ART.backdrop(ARENAS.couch);
      g.drawImage(lobbyBg, 0, 0); ART.vacuum(g, 985, T, false);
    }
    for (const c of drawn) { const q = c.getContext('2d'); q.clearRect(0, 0, c.width, c.height); ART.bunny(q, c.width / 2, c.height * 0.64, c.width * 0.25, { look: +c.dataset.look, t: T, aim: { x: Math.sin(T + +c.dataset.look), y: 0.1 }, squash: Math.max(0, Math.sin(T * 5 + +c.dataset.look)) * 0.18 }); }
    const c = $('clock'); if (c) c.textContent = Math.max(0, Math.ceil((state.until - now) / 1000));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
