// Sticky Fingers: the phone. A guard gets a controller to hold without looking, and the burglar gets the
// whole museum. The burglar's own movement is guessed here straight away and corrected by the server.
(() => {
  const app = document.getElementById('app'), $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const D = window.SF_DRAW, G = window.SF_GEO, T = window.SF_TUNING, MAPS = window.SF_MAPS, W = window.SF_WORDS, L = D.LOOKS;
  const KEY = 'sticky-fingers-player';
  const socket = PARTY.socket();
  let myId = null, state = null, key = '', error = '', endsAt = 0;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  const store = (id) => { myId = id; try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* fine */ } };
  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => { error = r?.error || ''; if ($('err')) $('err').textContent = error; res(r); }));
  socket.on('connect', () => { if (myId) socket.emit('join', { id: myId }, (r) => { if (r?.error) { store(null); state = null; key = ''; render(); } }); });
  socket.on('disconnect', () => { Object.assign(inp, blank()); });
  socket.on('state', (s) => { state = s; endsAt = s.left ? performance.now() + s.left : 0; render(); });
  let lock = null;
  const wake = async () => { try { if (!lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed */ } };
  addEventListener('pointerdown', wake);

  // ---------- what the thumbs are doing ----------
  const blank = () => ({ x: 0, y: 0, tackle: false, tool: false, light: false, job: false, sack: false });
  const inp = blank();
  let sentKey = '', sentAt = 0;
  function push() {
    if (state?.phase !== 'play' || !state.me?.role) return;
    const now = performance.now(), k = `${inp.x.toFixed(2)} ${inp.y.toFixed(2)} ${inp.tackle}${inp.tool}${inp.light}${inp.job}${inp.sack}`, burglar = state.me.role === 'burglar', moving = inp.x || inp.y;
    // Buttons go at once; the rest often enough to feel live, and now and then in case one got lost
    if (k === sentKey ? now - sentAt < (burglar && moving ? 45 : 120) : now - sentAt < 24 && k.split(' ')[2] === sentKey.split(' ')[2]) return;
    sentKey = k; sentAt = now;
    socket.emit('in', { ...inp, x: +inp.x.toFixed(3), y: +inp.y.toFixed(3), s: Math.round(now) });
  }
  setInterval(push, 16);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Object.assign(inp, blank()); sticks?.rest(); push(); } });
  let sticks = null;
  const hold = (k) => (on) => { inp[k] = on; push(); };

  // ---------- a moment of the heist ----------
  const live = D.smoother();
  let mine = null, own = null, past = [], ripples = [], world = null, worldKey = '', news = { text: '', until: 0 }, told = new Set(), lit = false;
  socket.on('f', (f) => {
    if (state?.me?.role === 'burglar') { if (!f.me) return; live.push(f); correct(f); hud(f); } else if (f.charge !== undefined) { mine = f; guardHud(); }
  });
  const tell = (text, ms = 2600) => { news = { text, until: performance.now() + ms }; };
  const once = (id, text) => { if (state?.round === 0 && !told.has(id)) { told.add(id); tell(text, 4200); } };
  socket.on('ev', (list) => {
    for (const e of list) {
      if (e.type === 'noise') ripples.push({ x: e.x, y: e.y, big: e.big, born: performance.now() });
      if (e.type === 'vent') { own = { x: e.x, y: e.y }; past = []; tell('Caught! Back through a vent. Move: you’re safe for 3 seconds', 3200); navigator.vibrate?.([90, 50, 200]); }
      if (e.type === 'done' && e.kind !== 'exit') { navigator.vibrate?.(60); tell(e.kind === 'fuse' ? 'Snip! They can’t tell until they look' : 'Yoink! It’s in the sack', 1800); }
      if (e.type === 'alarm') tell('ALARM! Every exit is open. RUN!', 3500);
      if (e.type === 'beep') tell('You tripped a sensor!', 1800);
      if (e.type === 'smoke' || e.type === 'pose') tell(e.type === 'pose' ? 'Hold still… push the stick to step down' : 'Poof!', 1800);
      if (e.type === 'sack') tell('Bagged them!', 1500);
      if (e.type === 'picked') tell('Click. It’s open', 1300);
    }
  });
  // Where the burglar will be when the server hears about it. Same walls and same speeds as sim/heist.js
  function predict(dt) {
    const f = live.latest(); if (!f || !own || state.phase !== 'play') return;
    if (f.me.pose >= 0 || f.can.doing) { own = { x: own.x + (f.me.x - own.x) * 0.3, y: own.y + (f.me.y - own.y) * 0.3 }; past = []; return; }
    const m = Math.min(1, Math.hypot(inp.x, inp.y)), B = T.burglar;
    if (m >= B.dead && !(inp.job && f.can.job && m < B.dead + 0.31)) {
      const v = (m >= B.runAt ? B.run : Math.min(1, m / 0.5) * B.sneak) * (f.me.safe > 0 ? B.safeBoost : 1), a = Math.atan2(inp.y, inp.x);
      own = { ...G.walk(world.M, own.x, own.y, Math.cos(a) * v, Math.sin(a) * v, dt, T.body, f.locks), a };
    }
    past.push({ s: performance.now(), x: own.x, y: own.y }); if (past.length > 90) past.shift();
  }
  function correct(f) {
    if (!own) { own = { x: f.me.x, y: f.me.y }; return; }
    const then = past.find((p) => p.s >= f.ack) || past.at(-1); if (!then) return;
    const ex = f.me.x - then.x, ey = f.me.y - then.y, off = Math.hypot(ex, ey);
    if (off > 1.6) { own = { x: f.me.x, y: f.me.y }; past = []; return; }
    const k = off > 0.5 ? 0.3 : 0.12; own.x += ex * k; own.y += ey * k; for (const p of past) { p.x += ex * k; p.y += ey * k; }
  }

  // ---------- the burglar's screen ----------
  let lastDraw = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastDraw) / 1000); lastDraw = now;
    if (endsAt && $('left')) { const n = Math.max(0, Math.ceil((endsAt - now) / 1000)); if ($('left').textContent !== String(n)) $('left').textContent = n; }
    const c = $('museum'); if (!c || !state?.board) return;
    const q = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (c.width !== Math.round(w * q) || c.height !== Math.round(h * q)) { c.width = Math.round(w * q); c.height = Math.round(h * q); sticks?.rest(); }
    const ppt = Math.max(w / 19, h / 20), k = JSON.stringify([state.board, Math.round(ppt)]);
    if (k !== worldKey) { worldKey = k; world = D.world(G.compile(MAPS[state.board.map]), state.board.chosen, Math.min(56, Math.round(ppt * Math.min(q, 1.5)))); }
    predict(dt);
    const f = live.at(); if (!f) return;
    const M = world.M, me = { ...f.me, ...(own || {}) }, t = now / 1000, ctx = c.getContext('2d'), wide = w > h;
    if (inp.x || inp.y) me.face = Math.atan2(inp.y, inp.x);
    const vw = w / ppt, vh = h / ppt, eye = wide ? 0.5 : 0.42;
    const cx = Math.max(-2, Math.min(M.w - vw + 2, me.x - vw / 2)), cy = Math.max(-2.5, Math.min(M.h - vh + (wide ? 2 : 5), me.y - vh * eye));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#080C28'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(ppt * q, 0, 0, ppt * q, -cx * ppt * q, -cy * ppt * q);
    ripples = ripples.filter((r) => now - r.born < 1500);
    const want = f.alarm ? 'exit' : f.left.fuse ? 'fuse' : 'art', cast = (g) => state.cast.guards.find((x) => x.id === g.id);
    world.render(ctx, {
      t, dark: 0.34, alarm: f.alarm, known: { fuse: f.fuse.map((x) => x === 1), art: f.art.map((x) => x === 1), plinths: f.plinths.map((p) => (p === 'me' ? 'empty' : p)) },
      guards: f.guards.map((g) => ({ ...g, name: cast(g)?.name, look: cast(g)?.look ?? 0 })), open: f.open, locks: f.locks, smokes: f.smokes, sensors: f.sensors, ripples: ripples.map((r) => ({ ...r, age: (now - r.born) / 1000 })),
      burglar: { ...me, busy: f.can.doing, safe: f.me.safe > 0, moving: Math.hypot(inp.x, inp.y) > 0.14 || f.me.moving, running: Math.hypot(inp.x, inp.y) >= T.burglar.runAt }, loot: 1 - f.left.art / T.need.art,
      under: (g) => {
        world.spots[want].forEach((s, i) => { if (f[want][i] === 1) return; const x = s.x + s.fx * 0.6, y = s.y + s.fy * 0.6; D.circle(g, x, y, 0.72 + 0.1 * Math.sin(t * 4)); g.strokeStyle = want === 'fuse' ? '#FFD23F' : want === 'art' ? '#FF5DA2' : '#4CFF9A'; g.lineWidth = 0.12; g.stroke(); if (f[want][i]) { g.beginPath(); g.arc(x, y, 0.72, -Math.PI / 2, -Math.PI / 2 + f[want][i] * Math.PI * 2); g.lineWidth = 0.24; g.stroke(); } });
        if (f.me.tool === 'statue' && f.me.pose < 0) M.plinths.forEach((p, i) => { if (f.plinths[i] === 'empty') { D.circle(g, p.x, p.y, 0.62); g.strokeStyle = 'rgba(76,255,154,.75)'; g.lineWidth = 0.08; g.setLineDash([0.2, 0.15]); g.stroke(); g.setLineDash([]); } });
      },
    });
    // Off the edge of the screen: an arrow for each guard
    ctx.setTransform(q, 0, 0, q, 0, 0);
    for (const g of f.guards) {
      const x = (g.x - cx) * ppt, y = (g.y - cy) * ppt; if (x > 0 && x < w && y > 0 && y < h) continue;
      const a = Math.atan2(y - h * eye, x - w / 2), pad = 30, k2 = Math.min((w / 2 - pad) / Math.abs(Math.cos(a) || 1e-6), (h * (y < h * eye ? eye : 1 - eye) - pad) / Math.abs(Math.sin(a) || 1e-6)), far = Math.hypot(g.x - me.x, g.y - me.y), z = Math.max(0.55, 1.35 - far / 26);
      ctx.save(); ctx.translate(w / 2 + Math.cos(a) * k2, h * eye + Math.sin(a) * k2); ctx.rotate(a); ctx.scale(z, z); D.poly(ctx, [[20, 0], [-10, -14], [-3, 0], [-10, 14]]); ctx.fillStyle = L[cast(g)?.look ?? 0].color; ctx.strokeStyle = '#080C28'; ctx.lineWidth = 4; ctx.stroke(); ctx.fill(); ctx.restore();
    }
    // The whole museum, small
    const mw = wide ? Math.min(180, w * 0.22) : Math.min(150, w * 0.38), z = mw / M.w, mx = w - mw - 12, my = 12;
    ctx.globalAlpha = 0.86; ctx.drawImage(world.base, mx, my, mw, M.h * z); ctx.fillStyle = 'rgba(8,12,40,.45)'; ctx.fillRect(mx, my, mw, M.h * z); ctx.globalAlpha = 1;
    const dot = (x, y, r, col) => { D.circle(ctx, mx + x * z, my + y * z, r); ctx.fillStyle = col; ctx.fill(); };
    world.spots[want].forEach((s, i) => { if (f[want][i] !== 1) dot(s.x, s.y, 3, want === 'fuse' ? '#FFD23F' : want === 'art' ? '#FF5DA2' : '#4CFF9A'); }); for (const g of f.guards) dot(g.x, g.y, 3.6, L[cast(g)?.look ?? 0].color); dot(me.x, me.y, 5, '#0B0F1A'); dot(me.x, me.y, 3.6, '#fff');
    if (f.me.lit) { const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.62); g.addColorStop(0, 'rgba(255,59,92,0)'); g.addColorStop(1, `rgba(255,59,92,${0.5 + 0.2 * Math.sin(t * 14)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    if ($('say')) { const s = now < news.until ? news.text : ''; if ($('say').textContent !== s) $('say').textContent = s; }
  }
  const cls = (e, name, on) => { if (e && e.classList.contains(name) !== !!on) e.classList.toggle(name, !!on); };
  const put = (e, html) => { if (e && e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } };
  function hud(f) {
    if (!$('goal')) return;
    if (f.me.lit && !lit) { navigator.vibrate?.(40); once('lit', 'They see you! Break line of sight: corners, doors'); } lit = f.me.lit;
    if (f.me.running) once('loud', 'Running is loud: they see ripples. Push gently to sneak');
    if (f.can.sack) once('sack', 'You’re behind them. Sack!');
    const left = Math.max(0, state.board.clock - f.t), mm = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    put($('goal'), `${f.alarm ? 'Get out! Any exit' : f.left.fuse ? `Cut ${f.left.fuse} fuse box${f.left.fuse > 1 ? 'es' : ''}` : `Steal ${f.left.art} painting${f.left.art > 1 ? 's' : ''}`}<small>${SF_ICONS.life.repeat(f.lives)} · ${mm}${f.me.lit ? ' · SEEN' : f.me.running ? ' · loud' : ''}</small>`); cls($('goal'), 'run', f.alarm);
    const J = $('job'); cls(J, 'gone', !f.can.job); put($('jobt'), `${{ fuse: 'Cut', art: 'Steal', exit: 'Escape', lock: 'Pick lock' }[f.can.job] || ''}<small>hold</small>`); if (J) J.firstChild.style.height = (1 - f.can.part) * 100 + '%';
    const S = $('sack'); cls(S, 'hot', f.can.sack); cls(S, 'off', !f.can.sack); S.firstChild.style.height = Math.min(1, f.can.sackWait / T.sack.cooldown) * 100 + '%';
    const w = W.burglar[f.me.tool], U = $('tool'); if (w) put($('toolt'), `${w.icon}<small>${f.me.pose >= 0 ? 'Step down' : w.use}${f.me.tool === 'statue' ? '' : ' ×' + f.me.uses}</small>`); cls(U, 'off', !f.can.tool); cls(U, 'hot', f.can.tool && f.me.tool === 'statue');
    cls(document.querySelector('.zone'), 'loud', f.me.running);
  }
  function guardHud() {
    const f = mine; if (!$('charge') || !f) return;
    $('charge').style.transform = `scaleX(${f.charge})`;
    put($('news'), f.state === 'sacked' ? `Sacked! A friend can free you (${Math.ceil(f.left)})` : f.state === 'zapped' ? 'Zapped!' : f.state === 'down' ? 'Missed!' : f.state === 'shame' ? 'That was a real statue.' : f.state === 'won' ? 'Got them!' : f.boost ? 'On them! Faster!' : f.charge < 0.25 ? 'Keep walking, your light’s dying' : '');
    const w = W.guard[f.tool], max = { taser: T.taser.cooldown, keys: T.keys.cooldown }[f.tool] || 1, U = $('tool'); if (!w || !U) return;
    put($('toolt'), `<i>${w.icon}</i> ${w.use ? (f.tool === 'sensor' && !f.hasSensor ? 'Pick up' : w.use) : w.name}<small>${f.wait > 1 ? Math.ceil(f.wait) + ' s' : w.use ? '' : 'always on'}</small>`); U.firstChild.style.height = (max > 1 ? Math.min(1, f.wait / max) * 100 : 0) + '%'; cls(U, 'off', !w.use);
  }

  // ---------- screens ----------
  const seg = (name, now, list) => `<div class="seg">${list.map(([v, text]) => `<button data-set="${name}" data-v="${v}" class="${v === now ? 'on' : ''}">${text}</button>`).join('')}</div>`;
  const face = (look) => D.face(look, 90);
  const click = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  function render() {
    const s = state, me = s?.me, k = !me ? 'join' : s.phase === 'play' && me.role ? `play ${s.round} ${me.role} ${me.tool}` : s.phase === 'play' ? 'wait' : JSON.stringify([s.phase, me, s.isVip, s.settings, s.round, s.phase === 'pick' || s.phase === 'lobby' ? [s.cast, s.players] : 0, s.final, s.vipId]);
    if (k === key) return; key = k; sticks = null; Object.assign(inp, blank());
    const err = `<p class="err" id="err">${esc(error)}</p>`; app.className = '';
    if (!me) {
      const typed = $('name')?.value || '';
      app.innerHTML = `<h1>Sticky Fingers</h1><p>Type your name to join the night shift. Sooner or later, you’re the burglar.</p><form id="f"><input id="name" maxlength="12" autocomplete="off" autocapitalize="words" placeholder="Your name" value="${esc(typed)}"><br><br><button class="main">Join</button></form>${err}`;
      $('f').onsubmit = async (e) => { e.preventDefault(); const r = await send('join', { name: $('name').value }); if (r?.id) store(r.id); };
      return;
    }
    app.style.setProperty('--c', L[me.look].color);
    if (me.waiting && s.phase !== 'lobby') { app.innerHTML = `<div class="mid"><h2>You’re in from the next game</h2><p class="muted">Watch the TV. No helping the burglar.</p></div>`; return; }
    if (s.phase === 'lobby') {
      app.innerHTML = `<div class="me"><img src="${face(me.look)}" alt=""><div><h2>${esc(me.name)}</h2><p class="muted">${me.pad ? 'Controller linked' : s.isVip ? 'You’re the VIP' : 'You’re in'}</p></div><button id="look">Change hat</button></div>
        ${s.isVip ? `<div class="set"><b>How to play</b>${seg('mode', s.settings.mode, [['turns', 'Take turns'], ['team', 'Team up']])}<p class="muted">${s.settings.mode === 'team' ? 'Everyone’s a guard, against a bot burglar. One round.' : 'Everyone is the burglar once. The best heist wins.'}</p></div>
        <div class="set"><b>Museum</b>${seg('map', s.settings.map, [['random', 'Surprise'], ['old', 'Old'], ['modern', 'Modern']])}</div><div class="set"><b>Bots</b>${seg('skill', s.settings.skill, [['easy', 'Easy'], ['normal', 'Normal'], ['mean', 'Mean']])}</div>
        <button class="main" id="go">Everyone’s in, start</button>` : `<p>★ ${esc(s.players.find((p) => p.id === s.vipId)?.name)} starts the game. ${s.players.length} of 6 in.</p>`}${err}<p class="muted">Best with the phone on its side when you’re the burglar.</p>`;
      for (const b of app.querySelectorAll('[data-set]')) b.onclick = () => send('settings', { [b.dataset.set]: b.dataset.v });
      click('look', () => send('look')); click('go', () => send('start'));
    } else if (s.phase === 'teach') {
      app.innerHTML = `<div class="mid"><h2>Look at the TV</h2><p>Half a minute on how the night works.</p>${me.role === 'burglar' ? '<br><p class="secret">You’re the burglar first. Get ready to hide your screen!</p>' : ''}</div>${s.isVip ? '<button class="quiet" id="skip">Skip it</button>' : ''}`;
      click('skip', () => send('skip'));
    } else if (s.phase === 'pick') {
      const thief = me.role === 'burglar', list = thief ? W.burglar : W.guard, taken = thief ? {} : Object.fromEntries(s.cast.guards.filter((g) => g.id !== me.id && g.tool).map((g) => [g.tool, g.name])), full = !thief && Object.keys(W.guard).every((x) => taken[x]);
      const top = scrollY;
      app.innerHTML = `${thief ? `<p class="secret">Turn your screen away from the others!</p><h2>You’re the burglar</h2><div class="jobs"><div><b>1. Cut 2 fuse boxes.</b> Any two. Hold for 3 seconds.</div><div><b>2. Steal 3 paintings.</b> Any three. Hold for 4 seconds.</div><div><b>3. Get out.</b> The alarm goes off and every exit opens. Run!</div><div class="muted">Push the stick gently to sneak. Running is loud. You have three lives.</div></div><p>Pick one tool. They won’t know which.</p>` : `<h2>Pick your tool</h2><p>Talk it over: one of each. ${esc(s.cast.burglar.name)} is the burglar.</p>`}<p class="muted"><span id="left"></span> seconds</p>
        <div class="tools">${Object.entries(list).map(([id, w]) => `<button data-tool="${id}" class="${me.tool === id ? 'on' : ''}" ${taken[id] && !full ? 'disabled' : ''}><i>${w.icon}</i><div><b>${w.name}</b>${taken[id] ? ` · ${esc(taken[id])}` : ''}<span>${w.text}</span></div></button>`).join('')}</div>${err}`;
      scrollTo(0, top);
      for (const b of app.querySelectorAll('[data-tool]')) b.onclick = () => send('pick', { tool: b.dataset.tool });
    } else if (s.phase === 'ready' || s.phase === 'play') {
      if (!me.role) return;
      app.className = 'play'; const wait = s.phase === 'ready';
      if (me.role === 'burglar') {
        if (wait) { live.clear(); own = null; past = []; ripples = []; news = { text: '', until: 0 }; lit = false; }
        app.innerHTML = `<div class="heist"><canvas id="museum"></canvas><div class="goal" id="goal"></div><div class="say" id="say"></div><div class="zone"></div><div class="btn sack off" id="sack"><div class="fill"></div><span>${SF_ICONS.sack}<small>Sack</small></span></div><div class="btn tool" id="tool"><span id="toolt"></span></div><div class="btn job gone" id="job"><div class="fill"></div><span id="jobt"></span></div>${wait ? '<div class="count"><span id="left"></span><p>Screen hidden? That’s you in the stripes.</p></div>' : ''}</div>`;
        THUMBS.button($('sack'), hold('sack')); THUMBS.button($('job'), hold('job'));
        if (live.latest()) hud(live.latest());
      } else {
        app.innerHTML = `<div class="pad"><div class="top"><img src="${face(me.look)}" alt=""><b>${esc(me.name)}</b><div class="charge"><i id="charge"></i></div></div><div class="news" id="news"></div><div class="zone"></div><div class="btn light" id="light"><span>Hold light still</span></div><div class="btn tool" id="tool"><div class="fill" style="height:0"></div><span id="toolt"></span></div><div class="btn tackle" id="tackle"><span>TACKLE</span></div>${wait ? '<div class="count"><span id="left"></span><p>Look at the TV. Left thumb moves you.</p></div>' : ''}</div>`;
        THUMBS.button($('tackle'), hold('tackle')); THUMBS.button($('light'), hold('light')); guardHud();
      }
      sticks = THUMBS.stick(app.querySelector('.zone'), (x, y) => { inp.x = x; inp.y = y; push(); }); THUMBS.button($('tool'), hold('tool'));
    } else if (s.phase === 'replay') {
      const r = s.results.at(-1);
      app.innerHTML = `<div class="mid"><h2>${esc(W.end[r.reason])}</h2><p>${r.id === me.id ? 'Your heist' : `${esc(r.name)}’s heist`}: <b>${r.points} points</b></p><p class="muted">Watch the TV. Now you all find out.</p></div>${s.isVip ? `<button class="main" id="next">${s.round + 1 < s.rounds ? 'Next burglar' : 'See who won'}</button><button class="quiet" id="lob">End the game</button>` : ''}${err}`;
      click('next', () => send('next')); click('lob', () => send('lobby'));
    } else if (s.phase === 'final') {
      const f = s.final, won = f.team ? f.won : f.rows[0]?.id === me.id, a = f.awards.find((x) => x.player === me.id);
      app.innerHTML = `<h2>${f.team ? (f.won ? 'The museum is safe!' : 'The bot got away!') : won ? 'You’re the best thief here' : `${esc(f.rows[0]?.name || 'Nobody')} wins`}</h2>${a ? `<div class="prize"><b>${esc(a.title)}</b>${esc(a.why)}</div>` : ''}
        <div class="score">${f.team ? f.helpers.map((x) => `<div style="--c:${L[x.look].color}"><span>${esc(x.name)}</span><span>${x.catches} caught</span></div>`).join('') : f.rows.map((x) => `<div style="--c:${L[x.look].color}"><span>${esc(x.name)}</span><span>${x.points}</span></div>`).join('')}</div>
        ${s.isVip ? '<button class="main" id="go">Play again</button><button class="quiet" id="lob">Change settings</button>' : '<p class="muted">The VIP can start another one.</p>'}${err}${PARTY.backButton()}`;
      click('go', () => send('start')); click('lob', () => send('lobby'));
    }
  }
  const THUMBS = window.SF_THUMBS;
  render(); requestAnimationFrame(loop);
})();
