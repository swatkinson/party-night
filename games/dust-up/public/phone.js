// Dust-Up: the phone. A stick, a jump button and three gadgets in a fight; cards to tap in the draft.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const G = window.DU_GADGETS, SPR = window.DU_SPRITES, ART = window.DU_ART;
  const KEY = 'dust-up-player';
  const socket = PARTY.socket();
  let myId = null, state = null, key = '', error = '', swapFor = null;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  const store = (id) => { myId = id; try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* fine */ } };
  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => { error = r?.error && !r.needSlot ? r.error : ''; const e = document.getElementById('err'); if (e) e.textContent = error; res(r); }));

  socket.on('connect', () => { if (myId) socket.emit('join', { id: myId }, (r) => { if (r?.error) { store(null); render(); } }); });
  socket.on('state', (s) => { const was = state; state = s; if (s.me?.out && was && !was.me?.out && s.phase === 'fight') navigator.vibrate?.([80, 40, 160]); render(); });
  let lock = null;
  const wake = async () => { try { if (!lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed */ } };
  addEventListener('pointerdown', wake);

  // ---------- input: sent on change, and now and then in case one got lost ----------
  const inp = { x: 0, y: 0, jump: false, g: [false, false, false] };
  let lastSent = '', lastAt = 0;
  function push() {
    if (state?.phase !== 'fight' || !state.fighting) return;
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
  const bunny = () => { const c = app.querySelector('canvas'); if (c) ART.bunny(c.getContext('2d'), 200, 240, 76, { look: state.me.look, t: 1, aim: { x: 0.3, y: 0 } }); };
  function render() {
    const s = state, me = s?.me;
    const k = !me ? 'join' : s.phase === 'fight' ? `fight${s.round}${s.fighting}${me.out}` : JSON.stringify([s, swapFor]);
    if (k === key) return;
    key = k;
    if (s?.phase !== 'fight' || me?.out) Object.assign(inp, { x: 0, y: 0, jump: false, g: [false, false, false] });
    if (s?.phase !== 'draft') swapFor = null;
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
        ${s.isVip ? `<div class="row"><span>First to</span>${[3, 5, 7].map((n) => `<button data-t="${n}" class="${n === s.target ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="row"><span>Bots: ${s.bots}</span><button id="less">−</button><button id="more">+</button></div><button class="main" id="go">Everyone's in, start</button>` : '<p>The ★ VIP starts the game. Look at the TV.</p>'}${err}`;
      bunny();
      on('look', () => send('look')); on('go', () => send('start')); on('less', () => send('settings', { bots: Math.max(0, s.bots - 1) })); on('more', () => send('settings', { bots: s.bots + 1 }));
      for (const b of app.querySelectorAll('[data-t]')) b.onclick = () => send('settings', { target: +b.dataset.t });
    } else if (s.phase === 'draft') {
      if (me.picked || !me.offer) app.innerHTML = `<h2>${me.offer ? 'Ready!' : 'You’re in from the next round'}</h2><div class="row">${me.gadgets.map((q) => `<img src="${SPR[q.id]}" width="80" alt="${esc(G[q.id].name)}">`).join('')}</div><p>Waiting for the others.</p>`;
      else if (swapFor) {
        app.innerHTML = `<h2>Swap which one for ${esc(G[swapFor].name)}?</h2><div class="cards">${me.gadgets.map((q, i) => `<button class="card" data-i="${i}" style="background:var(--cream)"><img src="${SPR[q.id]}" alt=""><div><b>${esc(G[q.id].name)}</b><span>Level ${q.level}</span></div></button>`).join('')}</div><button id="back">Back</button>${err}`;
        for (const b of app.querySelectorAll('[data-i]')) b.onclick = () => send('pick', { id: swapFor, slot: +b.dataset.i });
        on('back', () => { swapFor = null; render(); });
      } else {
        app.innerHTML = `<h2>Grab a gadget</h2><div class="cards">${me.offer.map((id) => { const own = me.gadgets.find((q) => q.id === id); return `<button class="card" data-id="${id}" style="background:var(--cream)"><img src="${SPR[id]}" alt=""><div><b>${esc(G[id].name)}</b><span>${esc(own ? G[id].up : G[id].blurb)}</span></div>${own ? `<em>Level ${own.level + 1}</em>` : ''}</button>`; }).join('')}</div>${err}`;
        for (const b of app.querySelectorAll('[data-id]')) b.onclick = async () => { const r = await send('pick', { id: b.dataset.id }); if (r?.needSlot) { swapFor = b.dataset.id; render(); } };
      }
    } else if (s.phase === 'fight') {
      if (!s.fighting || me.out) { app.innerHTML = `<div style="margin:auto;text-align:center"><h1>${s.fighting ? 'You’re dust!' : 'Hang tight'}</h1><p>${s.fighting ? 'Back next round.' : 'You’re in from the next round.'}</p></div>`; return; }
      app.innerHTML = `<div class="pad"><div class="stick">Drag to move<br>and aim<i hidden></i></div><div class="btns">${[0, 1, 2].map((i) => me.gadgets[i] ? `<div data-b="${i}"><img src="${SPR[me.gadgets[i].id]}" alt="${esc(G[me.gadgets[i].id].name)}"></div>` : `<div class="none" data-b="${i}"></div>`).join('')}<div class="jump" data-b="jump">Jump</div></div></div>`;
      bindPad();
    } else if (s.phase === 'tally') {
      app.innerHTML = `<div style="margin:auto;text-align:center"><h1>${s.last?.winner === me.id ? 'You survived!' : s.last?.name ? esc(s.last.name) + ' survived' : 'Nobody survived'}</h1><h2>${me.wins} of ${s.target}</h2></div>`;
    } else {
      app.innerHTML = `<div class="me" style="margin:auto"><canvas width="400" height="370"></canvas><h1 style="text-align:center">${s.last?.winner === me.id ? 'You win!' : esc(s.last?.name || '') + ' wins'}</h1></div>${s.isVip ? '<button class="main" id="go">Play again</button><button id="lob">Back to lobby</button>' : ''}${PARTY.backButton()}${err}`;
      bunny(); on('go', () => send('start')); on('lob', () => send('lobby'));
    }
  }
  render();
})();
