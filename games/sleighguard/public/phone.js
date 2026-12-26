// Sliceguard: the phone is a joystick. Drag anywhere on the pad to fly; the blaster fires by itself.
// The screen is rebuilt only when the mode changes (join, lobby, flight, ending), so a finger on the
// pad is never interrupted by an update; the 4-a-second updates just change a few labels.
(() => {
  const { WORDS } = window.SG_WORDS;
  // the page arrives already marked with the room's theme; every view repeats it
  let theme = null, w = null, A = null;
  function applyTheme(name) {
    if (!WORDS[name] || name === theme) return;
    theme = name;
    w = WORDS[name];
    A = { ...window.SG_ART, ...window.SG_ART.themes[name] };
    document.documentElement.dataset.theme = name;
    document.title = w.title;
  }
  applyTheme(document.documentElement.dataset.theme);
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'sleighguard-player';
  const socket = PARTY.socket();
  let myId = null;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  let state = null;
  let error = '';
  let mode = '';
  let wasDown = false;

  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => {
    error = r && r.error ? r.error : '';
    const e = document.getElementById('err');
    if (e) e.textContent = error;
    res(r);
  }));

  // Rejoin quietly: an id from an old room just means this phone joins fresh
  socket.on('connect', () => {
    if (!myId) return;
    socket.emit('join', { id: myId }, (r) => {
      if (r && r.error) { myId = null; try { localStorage.removeItem(KEY); } catch { /* fine */ } render(); }
    });
  });
  socket.on('state', (s) => { state = s; applyTheme(s.theme); render(); });

  // keep the screen awake while flying
  let lock = null;
  const wake = async () => { try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed */ } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });

  // ---------- the joystick ----------
  const stick = { x: 0, y: 0, sent: '', at: 0 };
  setInterval(() => {
    const k = stick.x.toFixed(2) + ',' + stick.y.toFixed(2);
    const now = Date.now();
    if (k !== stick.sent || now - stick.at > 300) { stick.sent = k; stick.at = now; socket.emit('in', { x: stick.x, y: stick.y }); }
  }, 40);
  function bindPad(pad) {
    const base = pad.querySelector('.base'), knob = pad.querySelector('.knob'), hint = pad.querySelector('.hint');
    const R = 70;
    let id = null, ox = 0, oy = 0;
    const show = (on) => { base.style.display = knob.style.display = on ? 'block' : 'none'; if (hint) hint.style.opacity = on ? 0 : 1; };
    show(false);
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault(); wake();
      if (id !== null) return;
      id = e.pointerId; pad.setPointerCapture(id);
      const r = pad.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
      base.style.left = knob.style.left = ox + 'px'; base.style.top = knob.style.top = oy + 'px';
      show(true);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const r = pad.getBoundingClientRect();
      let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy;
      const m = Math.hypot(dx, dy);
      if (m > R) {
        // drag the base along, so the stick never "runs out" at the edge of the circle
        ox += (dx / m) * (m - R); oy += (dy / m) * (m - R);
        dx = (dx / m) * R; dy = (dy / m) * R;
        base.style.left = ox + 'px'; base.style.top = oy + 'px';
      }
      knob.style.left = ox + dx + 'px'; knob.style.top = oy + dy + 'px';
      const mag = Math.min(1, Math.hypot(dx, dy) / R);
      const dead = mag < 0.12 ? 0 : (mag - 0.12) / 0.88;
      const a = Math.atan2(dy, dx);
      stick.x = Math.cos(a) * dead; stick.y = Math.sin(a) * dead;
    });
    const end = (e) => { if (e.pointerId !== id) return; id = null; stick.x = 0; stick.y = 0; show(false); };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
  }
  // keyboard too, for playing from a laptop
  const keys = new Set();
  const keyStick = () => {
    const x = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    const y = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
    const m = Math.hypot(x, y) || 1; stick.x = x / m; stick.y = y / m;
  };
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === ' ') { send('bomb'); e.preventDefault(); return; }
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); keyStick();
  });
  addEventListener('keyup', (e) => { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); keyStick(); });

  // ---------- screens ----------
  function avatar(cvs, o) {
    const g = cvs.getContext('2d');
    let t0 = performance.now();
    const draw = (now) => {
      if (!cvs.isConnected) return;
      g.clearRect(0, 0, cvs.width, cvs.height);
      g.save(); g.translate(cvs.width * 0.42, cvs.height * A.avatarY); g.scale(cvs.width / 170, cvs.width / 170);
      A.drawRider(g, Number(cvs.dataset.o), (now - t0) / 1000);
      g.restore();
      requestAnimationFrame(draw);
    };
    cvs.dataset.o = o;
    requestAnimationFrame(draw);
  }
  const fitOf = () => A.OUTFITS[(state.me.outfit || 0) % 8];
  const inkOf = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#111' : '#fff'; };
  const nameBar = () => { const f = fitOf(); return `<div class="namebar" style="--c:${f.coat};--t:${inkOf(f.coat)}"><span>${esc(state.me.name)}</span><small id="nbr">${esc(f.name)} ${w.rider}</small></div>`; };
  const setText = (id, t) => { const e = document.getElementById(id); if (e && e.textContent !== String(t)) e.textContent = t; };

  function render() {
    if (!state || !state.me) return renderJoin();
    const s = state;
    const m = s.phase === 'over' ? (s.result ? 'results' : 'ending') : s.phase;
    const k = theme + '|' + m + '|' + s.me.outfit + '|' + s.isVip + (m === 'results' ? JSON.stringify(s.result) : '');
    if (k !== mode) { mode = k; build(m); }
    update(m);
  }

  function renderJoin() {
    if (mode === theme + 'join') return;
    mode = theme + 'join';
    const typed = document.getElementById('name')?.value || ''; // kept if the theme changes meanwhile
    app.innerHTML = `<h1>${w.logo[0]}<span>${w.logo[1]}</span></h1>
      <p class="muted" style="font-size:19px;margin:0">${esc(w.phone.join)}</p>
      <form id="f" style="display:flex;flex-direction:column;gap:12px"><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" placeholder="${esc(w.phone.name)}" value="${esc(typed)}">
      <p class="err" id="err">${esc(error)}</p><button class="big">${esc(w.phone.joinButton)}</button></form>`;
    document.getElementById('f').onsubmit = async (e) => {
      e.preventDefault();
      wake();
      const r = await send('join', { name: document.getElementById('name').value });
      if (r && r.id) { myId = r.id; try { localStorage.setItem(KEY, r.id); } catch { /* fine */ } }
    };
  }

  const PAD = (hint) => `<div class="pad" id="pad" style="--c:${fitOf().coat}"><div class="hint">${hint}</div><div class="base"></div><div class="knob"></div></div>`;

  function build(m) {
    const s = state;
    if (m === 'lobby') {
      app.innerHTML = `${nameBar()}
        <canvas class="avatar${s.isVip ? ' small' : ''}" id="av" width="480" height="380"></canvas>
        <button class="ghost" id="outfit">Change outfit</button>
        ${PAD('Practice here: drag to fly.<br>Find yourself on the TV!')}
        ${s.isVip ? `<div class="row seg" id="diff">${Object.entries(w.difficulties).map(([d, label]) => `<button data-d="${d}">${esc(label)}</button>`).join('')}</div>
          <button class="themeswitch" id="theme" role="switch" aria-checked="${theme === 'christmas'}">Christmas mode<i class="sw"></i></button>
          <button class="big" id="start">Everyone's in: take off!</button>` : '<p class="tiny">The ★ VIP takes off when everyone\'s in.</p>'}
        <p class="err" id="err"></p>`;
      avatar(document.getElementById('av'), s.me.outfit);
      document.getElementById('outfit').onclick = () => send('outfit');
      const st = document.getElementById('start'); if (st) st.onclick = () => send('start');
      const th = document.getElementById('theme'); if (th) th.onclick = () => send('theme', { theme: theme === 'christmas' ? 'classic' : 'christmas' });
      for (const b of app.querySelectorAll('#diff button')) b.onclick = () => send('difficulty', { level: b.dataset.d });
      bindPad(document.getElementById('pad'));
    } else if (m === 'play') {
      app.innerHTML = `${nameBar()}
        <div class="hpline"><span>${w.hero}</span><div class="bar"><i id="hp"></i></div><span id="hpn"></span></div>
        <div class="powers" id="pw"></div>
        ${PAD(`Drag to fly.<br>Your ${w.weapon} fires by itself.`)}
        <div id="bombs"></div>
        ${s.isVip ? '<button class="ghost" id="quit" style="padding:10px;font-size:14px">End flight (VIP)</button>' : ''}
        <p class="err" id="err"></p>`;
      bindPad(document.getElementById('pad'));
      const q = document.getElementById('quit');
      if (q) { let armed = false; q.onclick = () => { if (armed) send('lobby'); else { armed = true; q.textContent = 'Tap again to end the flight'; setTimeout(() => { armed = false; q.textContent = 'End flight (VIP)'; }, 3000); } }; }
    } else if (m === 'ending') {
      app.innerHTML = `${nameBar()}<div style="flex:1;display:grid;place-items:center;text-align:center"><div>
        <div style="font-size:80px" id="endic"></div><h2 id="endt"></h2><p class="muted">Look at the TV.</p></div></div>`;
    } else if (m === 'results') {
      const r = s.result;
      const i = r.players.findIndex((p) => p.name === s.me.name);
      const me = r.players[i] || { score: 0, kills: 0, blocked: 0, presents: 0, knocked: 0 };
      app.innerHTML = `${nameBar()}
        <h2>${esc(r.outcome === 'won' ? w.results.won : w.results.lost)}</h2>
        ${i < 0 ? '<p class="muted">You joined after take-off. You\'re in for the next flight!</p>' : ''}
        <div class="res ${i < 0 ? 'hidden' : ''}"><div class="muted">You came #${i + 1} of ${r.players.length}</div><div class="pts">${me.score}</div>
        <ul><li>${me.kills} ${me.kills === 1 ? "baddie" : "baddies"} blasted</li><li>${me.blocked} ${me.blocked === 1 ? "bullet" : "bullets"} ${w.results.blocked}</li><li>${me.presents} ${w.results.pickup[me.presents === 1 ? 0 : 1]} grabbed</li><li>${me.knocked} knock-outs</li></ul></div>
        ${s.isVip ? '<div class="row"><button class="big" id="again">Fly again</button><button class="big ghost" id="lob">Lobby</button></div>' : '<p class="tiny">The VIP decides what\'s next.</p>'}
        ${PARTY.backButton()}
        <p class="err" id="err"></p>`;
      const a = document.getElementById('again'); if (a) a.onclick = () => send('start');
      const l = document.getElementById('lob'); if (l) l.onclick = () => send('lobby');
    }
  }

  function update(m) {
    const s = state;
    if (m === 'lobby') {
      for (const b of app.querySelectorAll('#diff button')) b.classList.toggle('on', b.dataset.d === s.difficulty);
    } else if (m === 'play') {
      const hp = document.getElementById('hp');
      if (hp) { hp.style.width = s.santa + '%'; hp.classList.toggle('low', s.santa <= 30); }
      setText('hpn', s.santa + '%');
      setText('nbr', `${s.me.score} pts`);
      const pw = [];
      if (s.me.spread) pw.push(`${w.powers[0]} ${s.me.spread}s`);
      if (s.me.shield) pw.push(`${w.powers[1]} ${s.me.shield}s`);
      const pwEl = document.getElementById('pw');
      const pwHtml = pw.map((x) => `<span>${x}</span>`).join('') || (s.stage ? `<span>${esc(s.stage)}</span>` : '');
      if (pwEl && pwEl.innerHTML !== pwHtml) pwEl.innerHTML = pwHtml;
      const pad = document.getElementById('pad');
      if (pad) {
        pad.classList.toggle('down', s.me.down);
        let dm = pad.querySelector('.downmsg');
        if (s.me.down) { if (!dm) { dm = document.createElement('div'); dm.className = 'downmsg'; pad.appendChild(dm); } dm.textContent = `Knocked off! Back in ${s.me.respawn}…`; }
        else if (dm) dm.remove();
      }
      if (s.me.down && !wasDown && navigator.vibrate) navigator.vibrate([120, 60, 120]);
      wasDown = s.me.down;
      const bombs = document.getElementById('bombs');
      const bh = s.me.bombs ? `<button class="bombbtn" id="bomb">${w.bomb.button}${s.me.bombs > 1 ? ' ×' + s.me.bombs : ''}</button>` : `<div class="nobomb">${esc(w.bomb.hint)}</div>`;
      if (bombs && bombs.dataset.k !== String(s.me.bombs)) {
        bombs.dataset.k = String(s.me.bombs); bombs.innerHTML = bh;
        const b = document.getElementById('bomb');
        if (b) b.addEventListener('pointerdown', (e) => { e.preventDefault(); send('bomb'); if (navigator.vibrate) navigator.vibrate(60); });
      }
    } else if (m === 'ending') {
      const won = s.outcome === 'won';
      setText('endic', won ? '🎉' : w.phone.lostIcon);
      setText('endt', won ? 'You did it!' : w.phone.lost);
    }
  }
  render();
})();
