// Sticky Fingers: the TV. Draws what the server sends, which is only what the guards can see.
(() => {
  const $ = (id) => document.getElementById(id), stage = $('stage'), canvas = $('c'), ctx = canvas.getContext('2d'), ui = $('ui');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const D = window.SF_DRAW, G = window.SF_GEO, T = window.SF_TUNING, MAPS = window.SF_MAPS, W = window.SF_WORDS, SND = window.SF_SOUND, TEACH = window.SF_TEACH, L = D.LOOKS;
  const TILE = 38, OX = 21, OY = 58;
  const socket = PARTY.socket();
  let state = null, world = null, worldKey = '', key = '', scale = 1, endsAt = 0;
  const live = D.smoother(), seen = { ripples: [], wobble: {}, chaseUntil: 0, marks: [] };
  let replay = null, replayFrom = 0, hint = null, hinted = new Set(), overText = '';
  const faces = L.map((_, i) => D.face(i)), crook = D.thiefFace();

  function fit() {
    scale = Math.min(innerWidth / 1600, innerHeight / 900); stage.style.transform = `scale(${scale})`;
    const q = Math.max(1, Math.min(1.5, scale * (devicePixelRatio || 1))); canvas.width = 1600 * q; canvas.height = 900 * q; worldKey = '';
  }
  addEventListener('resize', fit);
  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => { if (r?.error) toast(r.error); res(r); }));
  let toastTimer; const toast = (s) => { const e = $('toast'); e.textContent = s; e.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.className = ''; }, 3200); };
  const who = (id) => state?.cast?.guards.find((g) => g.id === id), person = (id) => state?.players.find((p) => p.id === id);
  const flash = (color, ms = 260) => $('flash').animate([{ opacity: 0.75, background: color }, { opacity: 0, background: color }], ms);

  socket.on('connect', () => socket.emit('tv:hello', {}));
  socket.on('state', (s) => {
    const was = state?.phase; state = s; endsAt = s.left ? performance.now() + s.left : 0;
    if (s.phase !== was) {
      if (s.phase === 'pick') { live.clear(); seen.ripples = []; seen.wobble = {}; seen.chaseUntil = 0; overText = ''; hint = null; replay = null; }
      if (s.phase === 'play') { SND.play('go'); if (s.round === 0) tell('walk', 'Your light winds up as you walk. Stand still and it fades.', 1200); }
      if (s.phase === 'final') SND.play('win');
      if (s.phase === 'teach') teachFrom = performance.now();
    }
    render(); mood();
  });
  socket.on('f', (f) => live.push(f));
  socket.on('replay', (r) => { replay = r; replayFrom = performance.now() + 700; seen.marks = []; render(); });

  // ---------- what the guards see and hear ----------
  const pan = (x) => (x / 20.5 - 1) || 0;
  function tell(id, text, wait = 0) { if (hinted.has(id) || state?.round > 0) return; if (hint && performance.now() < hint.until) return; hinted.add(id); const at = performance.now() + wait; hint = { text, at, until: at + 5200 }; }
  socket.on('ev', (list) => {
    const now = performance.now();
    for (const e of list) {
      const p = pan(e.x);
      if (e.type === 'noise') { seen.ripples.push({ x: e.x, y: e.y, big: e.big, born: now }); SND.play('step', p); tell('noise', 'Blue ripples are running feet. Go and look!'); }
      if (e.type === 'spotted') { SND.play('spotted', p); tell('spotted', 'Keep your own light on them and you run faster. Then tackle!'); }
      if (e.type === 'found') { SND.play(e.kind, 0); tell('found', 'The screen only changes when a light touches something. Tell each other!'); }
      if (e.type === 'catch') { SND.play('catch', p); flash('#FFF3C4'); overText = ''; burst = { x: e.x, y: e.y, born: now, text: e.lives ? `Caught! ${e.lives} to go` : 'Caught!' }; tell('catch', 'They’re back in the building, somewhere far from you.', 900); }
      if (e.type === 'plinth' && e.now === 'statue') tell('plinth', 'Was there always a statue there?');
      if (e.type === 'wobble') seen.wobble[e.i] = now;
      if (e.type === 'zap') { bolt = { ...e, born: now }; SND.play('zap', p); if (e.hit && e.hit !== 'burglar') toast(`${who(e.by)?.name} zapped ${who(e.hit)?.name}!`); }
      if (e.type === 'sack') { SND.play('sack', p); tell('sack', 'Sacked! A friend can touch you to pull it off.'); }
      if (e.type === 'topple') { SND.play('topple', p); flash('#CFCAC0', 150); }
      if (e.type === 'alarm') { SND.play('klaxon'); flash('#FF3B5C', 700); }
      if (e.type === 'end') { overText = W.end[e.reason]; SND.play(e.reason === 'escaped' ? 'escaped' : 'lost'); render(); }
      if (['tackle', 'miss', 'free', 'beep', 'lock', 'unlocked', 'smoke', 'pickup'].includes(e.type)) SND.play(e.type, p);
      if (e.type === 'sensor') SND.play('place', p);
    }
    mood();
  });
  let burst = null, bolt = null, teachFrom = 0;
  // The music knows only what's on the screen
  function mood() {
    if (!state) return;
    const f = live.latest(), now = performance.now();
    if (f?.burglar) seen.chaseUntil = now + 3500;
    SND.song(['lobby', 'teach', 'pick'].includes(state.phase) ? 'lobby' : state.phase === 'ready' ? null : state.phase !== 'play' ? 'after' : overText ? null : f?.alarm ? 'panic' : now < seen.chaseUntil ? 'chase' : 'prowl');
  }
  setInterval(mood, 250);

  // ---------- controllers: the same guards, with better thumbs ----------
  const pads = PartyPads.create({ keyboard: true });
  const seats = pads.seats({ connect: () => PARTY.socket({ forceNew: true }), join: () => ({ pad: true }), max: 6 });
  seats.on('refused', (_p, why) => toast(why));
  seats.on('join', () => { SND.play('join'); render(); });
  seats.on('lost', () => toast('A controller dropped out. Press the bottom button on any controller to take over.'));
  seats.on('press', (seat, b) => {
    if (!state) return;
    const vip = mine(seat) === state.vipId;
    if (state.phase === 'lobby') { if (b === 'X') seat.send('pad:next'); if (b === 'Y') seat.send('look'); if (b === 'B') { seat.send('leave'); seat.leave(); } if (b === 'START' && vip) act(); }
    if (state.phase === 'pick') { if (b === 'X' || b === 'RIGHT' || b === 'LEFT') { seat.send('pick', { tool: 'next' }); SND.play('ui'); } if (b === 'A' && who(mine(seat))?.tool) seat.send('picked'); }
    if (['teach', 'replay', 'final'].includes(state.phase) && vip && (b === 'START' || b === 'A')) act();
    if (state.phase === 'final' && vip && b === 'B') send('lobby');
  });
  const mine = (seat) => state.pads.find((p) => p.id === seat.id)?.player;
  const sent = new Map();
  function pollPads() {
    if (state?.phase !== 'play') return;
    const now = performance.now();
    for (const seat of seats.list()) {
      const p = seat.pad, i = p ? { x: +p.stick.x.toFixed(2), y: +p.stick.y.toFixed(2), tackle: p.down('A'), tool: p.down('X'), light: p.down('RT') || p.down('RB') || p.down('B') } : { x: 0, y: 0 };
      const k = JSON.stringify(i), old = sent.get(seat);
      if (old && ((old.k === k && now - old.at < 150) || now - old.at < 25)) continue;
      sent.set(seat, { k, at: now }); seat.socket.emit('in', i);
      const g = live.latest()?.guards.find((q) => q.id === mine(seat)); if (g?.heart && now - (old?.buzz || 0) > 520) { p?.rumble(0.25, 0, 90); sent.get(seat).buzz = now; } else sent.get(seat).buzz = old?.buzz;
    }
  }

  // ---------- keys, for whoever is at the computer ----------
  function act() { const next = { lobby: 'start', teach: 'skip', replay: 'next', final: 'start' }[state?.phase]; if (next) { SND.play('ui'); send(next); } }
  addEventListener('keydown', (e) => {
    sound();
    if (e.code === 'KeyF') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
    if (e.code === 'KeyM') toast(SND.mute() ? 'Sound off' : 'Sound on');
    if (e.code === 'Enter' || (e.code === 'Space' && state?.phase !== 'lobby' && !seats.list().some((s) => s.pad?.keyboard))) act();
  });
  addEventListener('pointerdown', sound);
  function sound() { SND.unlock().then(() => { $('sound').hidden = SND.ready(); mood(); }).catch(() => {}); }
  if (navigator.userActivation?.hasBeenActive) sound();

  // ---------- screens ----------
  const count = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
  const padsOf = (id) => state.pads.filter((p) => p.player === id);
  const say = { turns: 'Everyone gets a turn as the burglar', team: 'Team up: everyone against a bot burglar', easy: 'Easy bots', normal: 'Normal bots', mean: 'Mean bots' };
  function render() {
    const s = state; if (!s) return;
    const k = JSON.stringify([s.phase, s.players, s.vipId, s.settings, s.round, s.cast, s.final, s.pads, overText, s.phase === 'replay' && !!replay]);
    if (k === key) return; key = k;
    if (s.phase === 'lobby') {
      const slots = Array.from({ length: 6 }, (_, i) => s.players[i]);
      ui.innerHTML = `<div class="fill lobby"><div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="join">Scan it, or type this code</div><div class="code">${esc(s.room)}</div><div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        <div><h1>Sticky Fingers</h1><p class="tag">One of you is robbing the museum. The rest are guards, who can only see what they shine a light on.</p>
        <div class="crew">${slots.map((p) => (p ? `<div class="who" style="--c:${L[p.look].color}"><img src="${faces[p.look]}" alt=""><div>${p.id === s.vipId ? '★ ' : ''}${esc(p.name)}<small>${p.padOnly ? 'Controller, always a guard' : padsOf(p.id).length ? 'Phone + controller' : 'Phone'}</small></div></div>` : '<div class="who empty">Empty spot</div>')).join('')}</div>
        <div class="rules"><span class="chip">${s.settings.map === 'random' ? 'Surprise museum' : esc(MAPS[s.settings.map].name)}</span><span class="chip">${say[s.settings.mode]}</span><span class="chip">${say[s.settings.skill]}</span></div>
        <div class="rules">${s.pads.length ? `Controllers: ${PartyPads.glyph('X')} change whose it is, ${PartyPads.glyph('B')} leave` : `Got controllers? Press ${PartyPads.glyph('A')} (or Space) to add one`}</div>
        <div class="start">${s.players.length ? `★ ${esc(person(s.vipId)?.name)} starts from their phone. Short of people? Bots join in.` : 'One player is enough. Bots fill the gaps.'}</div></div></div>`;
    } else if (s.phase === 'teach') {
      ui.innerHTML = `<div class="fill teach" style="background:var(--night)"><h2 id="tt"></h2><p id="tx"></p><canvas id="tc" width="1530" height="720"></canvas><div class="dots">${TEACH.SCENES.map(() => '<i></i>').join('')} &nbsp; ★ can skip</div></div>`;
    } else if (s.phase === 'pick') {
      const c = s.cast, b = c.burglar;
      ui.innerHTML = `<div class="fill pick"><div class="top"><div><h2>${b.bot ? 'A bot is the burglar' : `${esc(b.name)} is the burglar`}</h2><p>${b.bot ? 'Guards, pick your tools.' : `${esc(b.name)}, turn your screen away. Guards, pick your tools together.`}</p></div><div class="clock" id="clock"></div></div>
        <div class="legend"><b>${esc(MAPS[s.board.map].name)}.</b> The burglar must cut <b style="color:#FFD23F">2 fuse boxes</b>, steal <b style="color:#FF7DB5">3 paintings</b> and get out by any <b style="color:#4CFF9A">exit</b>. This is every one of them. Exits open when the last painting goes.</div>
        <div class="cards">${c.guards.map((g) => { const w = W.guard[g.tool]; return `<div class="card ${w ? '' : 'wait'}" style="--c:${L[g.look].color}"><img src="${faces[g.look]}" alt=""><div><b>${esc(g.name)}${g.bot ? ' (bot)' : ''}</b><span>${w ? `${w.icon} ${w.name}` : g.bot ? 'Takes what’s left' : padsOf(g.id).length ? `Choosing… ${PartyPads.glyph('X')} next, ${PartyPads.glyph('A')} done` : 'Choosing…'}</span>${w && c.guards.length < 5 ? `<small>${w.text}</small>` : ''}</div></div>`; }).join('')}</div></div>`;
    } else if (s.phase === 'ready' || s.phase === 'play') {
      const c = s.cast;
      ui.innerHTML = `<div class="hud"><div><img src="${crook}" alt=""><span>${esc(c.burglar.name)}</span><span id="lives"></span></div><div class="mid" id="clock"></div><div class="end">${c.guards.map((g) => `<span class="tool" style="--c:${L[g.look].color}">${W.guard[g.tool]?.icon || ''} ${esc(g.name)}</span>`).join('')}</div></div><div id="hint"></div>
        ${s.phase === 'ready' ? `<div class="big"><b id="three">3</b><p>${c.burglar.bot ? 'Somebody’s in the museum…' : `${esc(c.burglar.name)}: screen away from the others!`}</p></div>` : overText ? `<div class="big"><div class="over">${overText}</div></div>` : ''}`;
    } else if (s.phase === 'replay') {
      ui.innerHTML = `<div class="replay"><div class="bar"><div>What really happened</div><div id="rt"></div><span>★ taps Next when you’re done shouting</span></div><div id="sheet"></div></div>`;
    } else if (s.phase === 'final') final(s);
  }
  function sheet() {
    const r = state.results.at(-1), P = T.points; if (!r || !$('sheet') || $('sheet').firstChild) return;
    const row = (n, label, pts) => (n ? `<tr><td>${label}</td><td>${pts}</td></tr>` : ''), so = [...state.results].filter((x) => !x.bot).sort((a, b) => b.points - a.points);
    $('sheet').innerHTML = `<div class="sheet"><h2>${W.end[r.reason]}</h2><table>${row(r.fuses, `${r.fuses} fuse box${r.fuses > 1 ? 'es' : ''}`, r.fuses * P.fuse)}${row(r.art, `${r.art} painting${r.art > 1 ? 's' : ''}`, r.art * P.art)}${row(r.escaped, 'Escaped', P.escape)}${row(r.escaped, `${r.lives} ${r.lives > 1 ? 'lives' : 'life'} left`, r.lives * P.life)}<tr class="sum"><td>${esc(r.name)}</td><td>${r.points}</td></tr></table>
      <p class="so">Tool: <b>${W.burglar[r.tool].icon} ${W.burglar[r.tool].name}</b> · ${count(r.time)}</p>${so.length > 1 ? `<div class="so">${so.map((x) => `<div><span>${esc(x.name)}</span><b>${x.points}</b></div>`).join('')}</div>` : ''}<p class="go">${state.round + 1 < state.rounds ? `Next up: heist ${state.round + 2} of ${state.rounds}` : 'That was the last heist'}</p></div>`;
  }
  function final(s) {
    const f = s.final, r = s.results[0], best = f.rows[0], name = f.team ? (f.won ? 'The Guards' : r.name) : best?.name;
    const loot = (x) => [x.art ? `${x.art} painting${x.art > 1 ? 's' : ''}` : '', x.fuses ? `${x.fuses} fuse box${x.fuses > 1 ? 'es' : ''}` : ''].filter(Boolean).join(' and ') || 'absolutely nothing';
    const list = f.team ? f.helpers.map((x) => ({ ...x, note: `${x.catches} catch${x.catches === 1 ? '' : 'es'}` })) : [...f.rows.map((x) => ({ ...x, note: `${x.escaped ? 'escaped, ' : ''}${loot(x)} · ${x.catches} caught`, pts: x.points })), ...f.helpers.map((x) => ({ ...x, note: `guard only · ${x.catches} caught` }))];
    ui.innerHTML = `<div class="fill final"><div class="poster"><h1>${f.team && f.won ? 'HEROES' : 'WANTED'}</h1><div class="pic"><img src="${f.team && f.won ? faces[f.helpers[0]?.look || 0] : D.thiefFace(290, 1)}" alt=""></div><h2>${esc(name)}</h2><p>${f.team ? (f.won ? 'for stopping the heist' : `for the theft of ${loot(r)}`) : `for the theft of ${best ? loot(best) : 'nothing'}`}</p><div class="cash">${f.team && f.won ? 'Well guarded!' : `$${((f.team ? r.points : best?.points || 0) * 10000).toLocaleString('en')}`}</div><p>${f.team && f.won ? '' : 'reward'}</p></div>
      <div><h3>${f.team ? 'The night shift' : 'The best thieves'}</h3><div class="ranks">${list.map((x, i) => `<div class="rank" style="--c:${L[x.look].color}"><span>${i + 1}</span><img src="${faces[x.look]}" alt=""><span>${esc(x.name)}</span><small>${esc(x.note)}</small><em>${x.pts === undefined ? '' : x.pts + ' pts'}</em></div>`).join('')}</div>
      <div class="prizes">${f.awards.slice(0, 6).map((a) => `<div class="prize"><b>${esc(a.title)}</b><i style="color:${L[person(a.player)?.look || 0].color}">${esc(person(a.player)?.name)}</i> · ${esc(a.why)}</div>`).join('')}</div></div></div><div class="again">★ can play again from their phone, or press Enter</div>`;
  }

  // ---------- drawing ----------
  function museum(board, ppt = TILE) {
    const q = canvas.width / 1600, k = JSON.stringify([board, ppt, q]);
    if (k !== worldKey) { worldKey = k; world = D.world(G.compile(MAPS[board.map]), board.chosen, Math.round(ppt * q)); }
    return world;
  }
  const at = (ppt, x, y) => { const q = canvas.width / 1600; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0B1030'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.setTransform(ppt * q, 0, 0, ppt * q, x * q, y * q); };
  const named = (g) => { const p = who(g.id); return { ...g, name: p?.name || '', look: p?.look ?? 0 }; };
  let ghost = null, heartAt = 0;
  function drawLive(f, t, now) {
    if (!f) return;
    seen.ripples = seen.ripples.filter((r) => now - r.born < 1500);
    const wobble = {}; for (const [i, born] of Object.entries(seen.wobble)) { const a = (now - born) / 1000; if (a < 0.55) wobble[i] = Math.sin(a * 23) * 0.09 * (1 - a / 0.55); else delete seen.wobble[i]; }
    // They vanish as the light leaves them, not a frame later than they should
    if (f.burglar) ghost = { ...f.burglar, at: now };
    if (now - heartAt > 640 && f.guards.some((g) => g.heart) && state.phase === 'play' && !overText) { heartAt = now; SND.play('heart'); }
    world.render(ctx, { ...f, t, known: f.known, guards: f.guards.map(named), locks: f.known.locks, wobble, ripples: seen.ripples.map((r) => ({ ...r, age: (now - r.born) / 1000 })), over: (c) => {
      if (!f.burglar && ghost && now - ghost.at < 160) D.thief(c, { ...ghost, moving: false }, t, { alpha: 0.5 * (1 - (now - ghost.at) / 160) });
      if (bolt && now - bolt.born < 260) { c.strokeStyle = '#D8FBFF'; c.lineWidth = 0.13; c.shadowColor = '#5CE1FF'; c.shadowBlur = 20; c.beginPath(); c.moveTo(bolt.x, bolt.y); for (let i = 1; i < 6; i++) c.lineTo(bolt.x + (bolt.x2 - bolt.x) * i / 6 + (Math.random() - 0.5) * 0.5, bolt.y + (bolt.y2 - bolt.y) * i / 6 + (Math.random() - 0.5) * 0.5); c.lineTo(bolt.x2, bolt.y2); c.stroke(); c.shadowBlur = 0; }
      if (burst && now - burst.born < 1500) { const a = (now - burst.born) / 1500; for (let i = 0; i < 12; i++) { const z = i * 0.52; D.circle(c, burst.x + Math.cos(z) * a * 1.8, burst.y + Math.sin(z) * a * 1.8, 0.6 * (1 - a)); c.fillStyle = `rgba(235,238,250,${0.8 * (1 - a)})`; c.fill(); } D.text(c, burst.text, Math.max(4, Math.min(37, burst.x)), Math.max(1.5, burst.y - 1 - a), 0.9, { fill: '#FFE27A', stroke: '#0A0E28' }); }
    } });
  }
  // The heist again, in about 15 seconds, with the lights on
  const REPLAY = 15;
  function drawReplay(now) {
    const r = replay, F = r.frames, end = F.at(-1)?.[0] || 1, k = Math.max(0, Math.min(1, (now - replayFrom) / 1000 / REPLAY)), t = k * end;
    let i = F.findIndex((f) => f[0] >= t); if (i < 1) i = Math.min(1, F.length - 1); if (F.length < 2) return sheet();
    const a = F[i - 1], b = F[i], q = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))), mix = (j) => a[j] + (b[j] - a[j]) * q, jump = (j) => Math.hypot(b[j] - a[j], b[j + 1] - a[j + 1]) > 2;
    const past = r.marks.filter((m) => m.t <= t), M = world.M;
    for (const m of past) if (!seen.marks.includes(m)) { seen.marks.push(m); m.shown = now; const s = { fuse: 'fuse', art: 'art', catch: 'catch', pass: 'pass', topple: 'topple', sack: 'sack', friendly: 'zap', alarm: 'klaxon', escape: 'escaped' }[m.type]; if (s && now - replayFrom < REPLAY * 1000 + 300) SND.play(s, pan(m.x)); }
    const done = (kind) => r.board.chosen[kind].map((_, n) => past.some((m) => m.type === kind && m.i === n));
    const guards = r.guards.map((g, n) => { const j = 4 + n * 3, p = jump(j) ? [b[j], b[j + 1]] : [mix(j), mix(j + 1)]; return { ...g, x: p[0], y: p[1], dir: b[j + 2], face: b[j + 2], moving: Math.hypot(b[j] - a[j], b[j + 1] - a[j + 1]) > 0.05, range: 4.5, half: g.tool === 'beam' ? T.beam.half : T.light.half, state: 'ok' }; });
    const me = jump(1) ? { x: b[1], y: b[2] } : { x: mix(1), y: mix(2) }, name = (id) => r.guards.find((g) => g.id === id)?.name || '';
    world.render(ctx, { t: now / 1000, dark: 0.32, known: { fuse: done('fuse'), art: done('art'), plinths: M.plinths.map((p, n) => (past.some((m) => m.type === 'topple' && m.i === n) ? 'broken' : p.statue ? 'statue' : 'empty')) }, alarm: past.some((m) => m.type === 'alarm') && k < 1, guards, loot: past.filter((m) => m.type === 'art').length / 3,
      burglar: { ...me, face: Math.atan2(b[2] - a[2], b[1] - a[1]), moving: true, running: true },
      under: (c) => {
        c.lineCap = c.lineJoin = 'round';
        for (const [w, col] of [[0.34, 'rgba(10,14,40,.7)'], [0.16, '#FF5DA2']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); let last = null; for (let n = 0; n < i; n++) { const f = F[n]; if (!last || Math.hypot(f[1] - last[1], f[2] - last[2]) > 2) c.moveTo(f[1], f[2]); else c.lineTo(f[1], f[2]); last = f; } if (!jump(1)) c.lineTo(me.x, me.y); c.stroke(); }
        for (const m of past) if (m.type === 'pass') { D.circle(c, m.x, m.y, 0.42); c.fillStyle = '#FFE27A'; c.fill(); D.text(c, '!', m.x, m.y + 0.03, 0.62, { fill: '#7A1F2B', weight: 900 }); } else if (m.type === 'catch') { D.circle(c, m.x, m.y, 0.42); c.fillStyle = '#FF3B5C'; c.fill(); D.text(c, '✕', m.x, m.y, 0.55); }
      },
      over: (c) => {
        const words = { fuse: () => 'Snip!', art: () => 'Yoink!', catch: (m) => `${name(m.by)} got them!`, pass: (m) => (m.posed ? `${name(m.by)} admired the statue!` : `${name(m.by)} walked right past!`), topple: (m) => `${name(m.by)} tackled a statue`, sack: (m) => `Sacked ${name(m.id)}!`, friendly: (m) => `${name(m.by)} zapped ${name(m.hit)}!`, alarm: () => 'ALARM!', escape: () => 'And they’re gone!' };
        let row = 0;
        for (const m of past.slice(-5)) { const age = (now - m.shown) / 1000; if (age > 1.6 || !words[m.type]) continue; D.text(c, words[m.type](m), Math.max(5, Math.min(36, m.x)), Math.max(1.4, m.y - 1.1 - age * 0.4 - (row++ % 3) * 0.75), m.type === 'pass' || m.type === 'catch' ? 0.95 : 0.75, { fill: m.type === 'pass' ? '#FFE27A' : m.type === 'catch' ? '#FF8DA0' : '#fff', stroke: '#0A0E28' }); }
      } });
    if ($('rt')) $('rt').textContent = `${count(t)} / ${count(end)}`;
    if (k >= 1 && now - replayFrom > (REPLAY + 1) * 1000) sheet();
  }

  let lastTick = 0;
  function loop(now) {
    requestAnimationFrame(loop); pads.poll(); pollPads();
    const s = state; if (!s) return;
    const t = now / 1000, f = live.at();
    if (s.phase === 'lobby') { // a quiet night, seen through the window
      const b = demo.board; at(46, -260 + Math.sin(t * 0.05) * 60, -70); museum(b, 46); const M = world.M, g = [0, 1, 2].map((i) => { const a = t * 0.22 + i * 2.1, x = 20.5 + Math.cos(a) * (8 + i * 3.4), y = 10.8 + Math.sin(a) * 1.4; const p = G.slide(M, x, y, 0.4); return { ...p, dir: a + Math.PI / 2 + Math.sin(t * 0.8 + i) * 0.7, face: a + Math.PI / 2, moving: true, range: 6, half: 0.4, look: i, state: 'ok' }; });
      world.render(ctx, { t, known: demo.known(M), dark: 0.72, guards: g, names: false });
    } else if (s.phase === 'teach') {
      if ($('tc')) { const n = TEACH.draw($('tc'), Math.max(0, now - teachFrom) / 1000), S = TEACH.SCENES[n]; if ($('tt').textContent !== S.title) { $('tt').textContent = S.title; $('tx').textContent = S.text; document.querySelectorAll('.dots i').forEach((e, i) => { e.className = i === n ? 'on' : ''; }); } }
    } else if (s.phase === 'pick' && s.board) {
      at(24, 50, 160); museum(s.board, 24);
      const spot = (c) => { for (const [kind, col] of [['fuse', '#FFD23F'], ['art', '#FF5DA2'], ['exit', '#4CFF9A']]) for (const q of world.spots[kind]) { D.circle(c, q.x + q.fx * 0.6, q.y + q.fy * 0.6, 0.75 + 0.1 * Math.sin(t * 3)); c.strokeStyle = col; c.lineWidth = 0.16; c.stroke(); } };
      if (f) world.render(ctx, { ...f, t, dark: 0.35, guards: f.guards.map(named).map((g) => ({ ...g, range: 0 })), names: false, over: spot });
    } else if ((s.phase === 'play' || s.phase === 'ready') && s.board) {
      at(TILE, OX, OY); museum(s.board); drawLive(f, t, now);
      const q = live.latest(), left = Math.max(0, s.board.clock - (q?.t || 0)), c = $('clock');
      if (c) { c.textContent = q?.alarm ? `ALARM  ${count(left)}` : count(left); c.className = 'mid ' + (q?.alarm ? 'hurry alarm-on' : left < 30 ? 'hurry' : ''); }
      if ($('lives') && q) { const h = [0, 1, 2].map((i) => `<span class="life ${i < q.lives ? '' : 'gone'}">${SF_ICONS.life}</span>`).join(''); if ($('lives').innerHTML !== h) $('lives').innerHTML = h; }
      if ($('hint')) { const on = hint && now > hint.at && now < hint.until && !overText; const h = on ? `<div class="hint">${esc(hint.text)}</div>` : ''; if ($('hint').dataset.h !== h) { $('hint').dataset.h = h; $('hint').innerHTML = h; } }
    } else if (s.phase === 'replay' && replay) { at(TILE, OX, OY); museum(replay.board); drawReplay(now); } else { at(1, 0, 0); }
    if (endsAt && (s.phase === 'pick' || s.phase === 'ready')) {
      const n = Math.max(0, Math.ceil((endsAt - now) / 1000)); const e = $(s.phase === 'pick' ? 'clock' : 'three'); if (e && e.textContent !== String(n)) { e.textContent = n; if (s.phase === 'ready' && n) { SND.play('count'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } else if (n <= 5 && n !== lastTick) SND.play('tick'); lastTick = n; }
    }
  }
  const demo = { board: { map: 'old', chosen: { fuse: [0, 3, 8], art: [2, 5, 9, 12, 16, 20], exit: [0, 3, 6] } }, known: (M) => ({ fuse: [0, 0, 0], art: [0, 0, 0, 0, 0, 0], plinths: M.plinths.map((p) => (p.statue ? 'statue' : 'empty')) }) };
  fit(); requestAnimationFrame(loop);
})();
