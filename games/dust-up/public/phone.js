// Dust-Up: the phone. A stick, a jump button and three gadgets in a fight; cards to tap in the junk pile,
// and the same stick to move your piece on the TV.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const { GADGETS: G } = window.DU_GADGETS, P = window.DU_PIECES, LEVELS = window.DU_LEVELS, SPR = window.DU_SPRITES, { SKILLS } = window.DU_BOTS, ART = window.DU_ART;
  const KEY = 'dust-up-player';
  const socket = PARTY.socket();
  let myId = null, state = null, key = '', error = '';
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  const store = (id) => { myId = id; try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* fine */ } };
  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => { error = r?.error || ''; const e = document.getElementById('err'); if (e) e.textContent = error; res(r); }));

  socket.on('connect', () => { if (myId) socket.emit('join', { id: myId }, (r) => { if (r?.error) { store(null); render(); } }); });
  socket.on('state', (s) => { const was = state; state = s; if (s.me?.out && was && !was.me?.out && s.phase === 'fight') navigator.vibrate?.([80, 40, 160]); render(); });
  let lock = null;
  const wake = async () => { try { if (!lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed */ } };
  addEventListener('pointerdown', wake);

  // ---------- input: sent on change, and now and then in case one got lost ----------
  const inp = { x: 0, y: 0, jump: false, g: [false, false, false] };
  let lastSent = '', lastAt = 0;
  function push() {
    if (!(state?.phase === 'fight' && state.fighting) && !(state?.phase === 'place' && !state.me?.done)) return;
    const k = JSON.stringify([inp.x.toFixed(2), inp.y.toFixed(2), inp.jump, inp.g]), now = Date.now();
    if (k === lastSent && now - lastAt < 250) return;
    lastSent = k; lastAt = now; socket.emit('in', inp);
  }
  setInterval(push, 25);
  function bindPad() {
    const pad = app.querySelector('.stick'), knob = pad.querySelector('i');
    let id = null, ox = 0, oy = 0;
    const set = (e) => {
      const r = pad.getBoundingClientRect(), R = 52;
      let dx = e.clientX - ox, dy = e.clientY - oy; const m = Math.hypot(dx, dy);
      if (m > R) { ox += (dx / m) * (m - R); oy += (dy / m) * (m - R); dx *= R / m; dy *= R / m; }
      const live = Math.hypot(dx, dy) > 8;
      inp.x = live ? dx / R : 0; inp.y = live ? dy / R : 0;
      knob.hidden = false; knob.style.left = ox - r.left + dx + 'px'; knob.style.top = oy - r.top + dy + 'px';
      push();
    };
    pad.onpointerdown = (e) => { if (id !== null) return; id = e.pointerId; pad.setPointerCapture(id); ox = e.clientX; oy = e.clientY; set(e); };
    pad.onpointermove = (e) => { if (e.pointerId === id) set(e); };
    pad.onpointerup = pad.onpointercancel = (e) => { if (e.pointerId !== id) return; id = null; inp.x = inp.y = 0; knob.hidden = true; push(); };
    for (const b of app.querySelectorAll('.btns div')) {
      const hold = (on) => { b.classList.toggle('down', on); if (b.dataset.b === 'jump') inp.jump = on; else inp.g[+b.dataset.b] = on; push(); };
      b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); hold(true); };
      b.onpointerup = b.onpointercancel = () => hold(false);
    }
  }
  addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- screens ----------
  const bunny = (mood) => { const c = app.querySelector('canvas'); if (c) ART.bunny(c.getContext('2d'), 200, 240, 76, { look: state.me.look, t: 1, aim: { x: 0.3, y: 0 }, mood }); };
  const gadgets = (s) => s.gadgets.map((id) => `<div class="row"><img src="${SPR[id]}" width="56" alt=""><div><b>${esc(G[id].name)}</b><br>${esc(G[id].blurb)}</div></div>`).join('');
  const gained = (n) => (n && n.win + n.kos + n.traps ? `<p>+${n.win + n.kos + n.traps} this round</p>` : '');
  function render() {
    const s = state, me = s?.me;
    const k = !me ? 'join' : s.phase === 'fight' ? `fight${s.round}${s.fighting}${me.out}` : s.phase === 'place' ? `place${s.round}${me.done}` : JSON.stringify(s);
    if (k === key) return;
    key = k;
    Object.assign(inp, { x: 0, y: 0, jump: false, g: [false, false, false] });
    const err = `<p class="err" id="err">${esc(error)}</p>`;
    if (!me) {
      app.innerHTML = `<h1>Dust-Up</h1><p>Type your name to join the brawl.</p><form id="f"><input id="name" maxlength="12" autocomplete="off" placeholder="Your name"><br><br><button class="main" style="width:100%">Join</button></form>${err}`;
      document.getElementById('f').onsubmit = async (e) => { e.preventDefault(); const r = await send('join', { name: document.getElementById('name').value }); if (r?.id) store(r.id); };
      return;
    }
    document.body.style.setProperty('--c', ART.LOOKS[me.look % 8].fur);
    const on = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
    if (s.phase === 'lobby') {
      app.innerHTML = `<div class="me"><canvas width="400" height="370"></canvas></div><h2 style="text-align:center">${esc(me.name)}</h2><button id="look">Change fur</button>
        ${s.isVip ? `<div class="row"><span>First to</span>${[5, 10, 15].map((n) => `<button data-t="${n}" class="${n === s.target ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="row"><span>Bots: ${s.bots}</span><button id="less">−</button><button id="more">+</button>${s.bots ? `<button id="skill">${esc(SKILLS[s.skill].name)}</button>` : ''}</div>
        <div class="row"><button id="level">Level: ${s.choice === 'random' ? 'Surprise me' : esc(LEVELS[s.choice].name)}</button><button id="fluff" class="${s.fluff ? 'on' : ''}">Extra Fluff: ${s.fluff ? 'On' : 'Off'}</button></div><button class="main" id="go">Everyone's in, start</button>` : '<p>The ★ VIP starts the game. Look at the TV.</p>'}${err}`;
      bunny();
      const L = ['random', ...Object.keys(LEVELS)];
      on('level', () => send('settings', { level: L[(L.indexOf(s.choice) + 1) % L.length] })); on('fluff', () => send('settings', { fluff: !s.fluff }));
      const K = Object.keys(SKILLS); on('skill', () => send('settings', { skill: K[(K.indexOf(s.skill) + 1) % K.length] }));
      on('look', () => send('look')); on('go', () => send('start')); on('less', () => send('settings', { bots: Math.max(0, s.bots - 1) })); on('more', () => send('settings', { bots: s.bots + 1 }));
      for (const b of app.querySelectorAll('[data-t]')) b.onclick = () => send('settings', { target: +b.dataset.t });
    } else if (s.phase === 'grab') {
      if (me.done) app.innerHTML = me.holding ? `<h2>You grabbed a ${esc(P.ALL[me.holding].name)}</h2><canvas width="600" height="340" data-piece="${me.holding}" style="width:100%"></canvas><p>${esc(P.ALL[me.holding].blurb)} Next, place it on the TV.</p>${gadgets(s)}` : '<h2>You’re in for the next fight</h2><p>Look at the TV.</p>';
      else {
        app.innerHTML = `<h2>Grab some junk</h2><div class="cards junks">${s.pile.map((it, i) => `<button class="card" data-i="${i}" ${it.by ? 'disabled' : ''}><canvas width="180" height="120" data-piece="${it.kind}"></canvas><div><b>${esc(P.ALL[it.kind].name)}</b><span>${esc(P.ALL[it.kind].blurb)}</span></div></button>`).join('')}</div>${err}`;
        for (const b of app.querySelectorAll('[data-i]')) b.onclick = () => send('grab', { i: +b.dataset.i });
      }
      app.querySelectorAll('[data-piece]').forEach((c) => ART.icon(c, c.dataset.piece));
    } else if (s.phase === 'place') {
      if (me.done) { app.innerHTML = `<h2 style="margin-top:auto">Ready!</h2><p>Here’s what everyone gets this round:</p>${gadgets(s)}<div style="margin-bottom:auto"></div>`; return; }
      app.innerHTML = `<h2>Place your ${esc(P.ALL[me.holding].name)}</h2><div class="pad"><div class="stick">Drag to move it<br>on the TV<i hidden></i></div><div class="btns two">${P.ALL[me.holding].turns > 1 ? '<div data-b="0">Turn</div>' : '<div class="none" data-b="0"></div>'}<div class="jump" data-b="jump">Drop</div></div></div>`;
      bindPad();
    } else if (s.phase === 'fight') {
      if (!s.fighting || me.out) { app.innerHTML = `<div style="margin:auto;text-align:center"><h1>${s.fighting ? 'You’re dust!' : 'Hang tight'}</h1><p>${s.fighting ? 'Back next round.' : 'You’re in from the next round.'}</p></div>`; return; }
      app.innerHTML = `<div class="pad"><div class="stick">Drag to move<br>and aim<i hidden></i></div><div class="btns">${s.gadgets.map((id, i) => `<div data-b="${i}"><img src="${SPR[id]}" alt="${esc(G[id].name)}"></div>`).join('')}<div class="jump" data-b="jump">Jump</div></div></div>`;
      bindPad();
    } else if (s.phase === 'tally') {
      app.innerHTML = `<div style="margin:auto;text-align:center"><h1>${s.last?.winner === me.id ? 'You survived!' : s.last?.name ? esc(s.last.name) + ' survived' : 'Nobody survived'}</h1><h2>${me.points} of ${s.target} points</h2>${gained(s.last?.gain)}${s.last?.own ? '<p>Your own trap got you. Embarrassing.</p>' : ''}</div>`;
    } else {
      app.innerHTML = `<div class="me" style="margin:auto"><canvas width="400" height="370"></canvas><h1 style="text-align:center">${s.champ ? 'You win!' : esc(s.champion || 'Nobody') + ' wins'}</h1>${s.award ? `<div class="prize"><b>${esc(s.award.title)}</b>${esc(s.award.why)}</div>` : ''}</div>${s.isVip ? '<button class="main" id="go">Play again</button><button id="lob">Back to lobby</button>' : ''}${PARTY.backButton()}${err}`;
      bunny(s.champ ? 'happy' : ''); on('go', () => send('start')); on('lob', () => send('lobby'));
    }
  }
  render();
})();
