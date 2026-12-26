// Sandcastle Siege: phone controller. A turned-sideways mini-map of the TV's field (the sea at the top,
// the castle at the bottom) to throw things and pick pads, plus the build and castle menus.
// Words come from words.js and the map's art from art-<theme>.js; setTheme() swaps all of it at once.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const KEY = 'frostbite-player-' + PARTY.room; // per room, so an old room's id is never sent
  const socket = PARTY.socket();
  let myId = null;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode: rejoin by name instead */ }
  let theme = null, W = null, A = null; // the theme's name, words and art
  let C = null, S = null, error = '', errorTimer = null;
  let mode = 'build', sel = null, built = null; // built: which layout is on screen
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => {
    if (r && r.error) flashError(r.error);
    res(r || {});
  }));
  function flashError(msg) {
    error = msg;
    const el = document.getElementById('err');
    if (el) { el.textContent = msg; el.classList.add('show'); }
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => { error = ''; const e2 = document.getElementById('err'); if (e2) e2.classList.remove('show'); }, 2200);
  }

  function setTheme(name) {
    if (name === theme || !WORDS[name]) return;
    theme = name;
    W = WORDS[name];
    A = ART[name];
    document.documentElement.dataset.theme = name;
    document.title = W.title;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bar').trim();
    const typed = document.getElementById('name')?.value;
    built = sheetKey = mapBg = null; // redraw everything
    render();
    if (typed) document.getElementById('name').value = typed;
  }

  socket.on('connect', () => {
    if (!myId) return;
    socket.emit('join', { id: myId }, (r) => {
      if (r && r.id) return;
      myId = null;
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      S = null;
      built = null;
      render();
    });
  });
  socket.on('config', (cfg) => { C = cfg; render(); });
  socket.on('theme', (d) => setTheme(d.theme));
  let lastPhase = null;
  socket.on('state', (s) => {
    const prev = S;
    S = s;
    setTheme(s.theme);
    if (s.phase !== lastPhase) {
      if (s.phase === 'wave') { mode = 'throw'; sel = null; buzz([30, 40, 30]); }
      if (s.phase === 'break' && lastPhase === 'wave') { mode = 'build'; sel = null; }
      if (s.phase === 'break' && lastPhase !== 'wave') { mode = 'build'; sel = null; }
      lastPhase = s.phase;
    }
    if (prev && prev.aval && !prev.aval.ready && s.aval.ready && s.phase === 'wave') buzz([60, 60, 60]);
    render();
  });

  // ---------- screens ----------
  function render() {
    if (!C || !W) return;
    if (!S || !S.me) return renderJoin();
    if (S.phase === 'lobby') return renderLobby();
    if (S.phase === 'over') return renderOver();
    renderPlay();
  }

  function renderJoin() {
    if (built === 'join') return;
    built = 'join';
    app.innerHTML = `<div class="form">
      <h1 class="title small">${esc(W.titleParts[0])} <em>${esc(W.titleParts[1])}</em></h1>
      <p class="muted">${esc(W.phone.joinSub)}</p>
      <form id="f"><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" placeholder="Your name">
      <button class="big">${esc(W.phone.join)}</button></form>
      <p id="err" class="err ${error ? 'show' : ''}">${esc(error)}</p></div>`;
    document.getElementById('f').onsubmit = async (e) => {
      e.preventDefault();
      const r = await send('join', { name: document.getElementById('name').value });
      if (r.id) { myId = r.id; try { localStorage.setItem(KEY, r.id); } catch { /* ignore */ } }
    };
  }

  function renderLobby() {
    const key = 'lobby' + JSON.stringify([S.isVip, S.count, S.difficulty, S.me.color]);
    if (built === key) return;
    built = key;
    const diff = C.difficulty.map((k) => `<button class="seg ${S.difficulty === k ? 'on' : ''}" data-d="${k}">${esc(W.difficulty[k])}</button>`).join('');
    app.innerHTML = `<div class="form">
      <div class="me" style="--c:${S.me.color}"><i></i>${esc(S.me.name)}</div>
      <h2>You're in!</h2>
      <p class="muted">${S.count} defender${S.count === 1 ? '' : 's'} so far. Look at the TV.</p>
      <ul class="tips">${W.phone.tips.map(([a, b, c]) => `<li>${a}<b>${b}</b>${c}</li>`).join('')}</ul>
      ${S.isVip ? `<p class="muted">You're the 👑 VIP. Pick the difficulty and start when everyone's in.</p><div class="segs">${diff}</div>
        <button class="tswitch ${theme === 'christmas' ? 'on' : ''}" id="theme" role="switch" aria-checked="${theme === 'christmas'}">Christmas mode <b>${theme === 'christmas' ? 'On' : 'Off'}</b><i></i></button>
        <button class="big" id="start">Start the siege</button>`
        : `<p class="muted">Difficulty: ${esc(W.difficulty[S.difficulty])}. The 👑 VIP starts the game.</p>`}
      <p id="err" class="err"></p></div>`;
    app.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => send('difficulty', { level: b.dataset.d }); });
    const th = document.getElementById('theme');
    if (th) th.onclick = () => send('theme', { theme: theme === 'christmas' ? 'classic' : 'christmas' });
    const st = document.getElementById('start');
    if (st) st.onclick = () => send('start');
  }

  function renderOver() {
    const r = S.result;
    const key = 'over' + S.isVip + (r && r.won);
    if (built === key) return;
    built = key;
    const mine = r && r.awards.find((a) => a.id === S.me.id);
    app.innerHTML = `<div class="form center">
      <h1 class="title small">${esc(r && r.won ? W.phone.won : W.phone.lost)}</h1>
      ${r && r.won ? `<div class="stars">${'★'.repeat(r.stars)}<span class="dim">${'★'.repeat(3 - r.stars)}</span></div>` : `<p class="muted">They got in on wave ${r ? r.wave : '?'}.</p>`}
      ${mine ? `<div class="award me" style="--c:${mine.color}"><span>You are the</span><b>${esc(mine.title)}</b><span>${esc(mine.why)}${mine.value ? ` · ${mine.value}` : ''}</span></div>` : ''}
      ${S.isVip ? '<button class="big" id="again">Play again</button>' : '<p class="muted">The VIP can start another game.</p>'}
      ${PARTY.backButton()}
      <p id="err" class="err"></p></div>`;
    const b = document.getElementById('again');
    if (b) b.onclick = () => send('lobby');
  }

  // ---------- playing ----------
  let cv = null, ctx = null, view = null, mapBg = null;
  function renderPlay() {
    if (built !== 'play') {
      built = 'play';
      app.innerHTML = `<div class="play">
        <header id="hdr"></header>
        <div id="readyrow"></div>
        <div id="wrap"><canvas id="mini"></canvas><div id="hint"></div><p id="err" class="err float"></p></div>
        <div id="avalrow"></div>
        <div id="sheet"></div>
        <nav id="tabs"><button data-m="throw">${W.phone.throwIcon}<span>Throw</span></button><button data-m="build">🏗️<span>Build</span></button><button data-m="fort">${W.base.icon}<span>${esc(W.phone.fort)}</span></button></nav>
      </div>`;
      cv = document.getElementById('mini');
      ctx = cv.getContext('2d');
      cv.addEventListener('pointerdown', onTap);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(document.getElementById('wrap'));
      app.querySelectorAll('#tabs [data-m]').forEach((b) => { b.onclick = () => { mode = b.dataset.m; sel = null; sheetKey = null; renderPlay(); }; });
      resize();
      keys.hdr = keys.ready = keys.aval = null;
      sheetKey = null;
    }
    const s = S, me = s.me;
    setHtml('hdr', `<div class="fish">${W.coin} <b>${me.fish}</b></div><div class="wv">Wave <b>${Math.min(s.wave + 1, s.waves)}</b>/${s.waves}${s.paused ? ' · <span class="warn">TV paused</span>' : ''}</div><div class="hp">${W.base.icon} <b>${Math.max(0, s.igloo.hp)}</b></div>`);
    setHtml('ready', s.phase === 'break'
      ? `<button id="rdy" class="${me.ready ? 'on' : ''}">${me.ready ? '✓ Ready' : 'Tap when ready'} · wave ${s.wave + 1} in ${Math.ceil(s.breakLeft)}s</button>`
      : '', () => { const b = document.getElementById('rdy'); if (b) b.onclick = () => send('ready', { ready: !S.me.ready }); }, 'readyrow');
    const a = s.aval;
    setHtml('aval', s.phase === 'wave' && a.ready ? `<button id="holdbtn">${esc(W.phone.hold)}<span>${a.holders}/${a.holdNeed} holding</span><i style="width:${Math.min(100, (a.holdT / C.avalanche.hold) * 100)}%"></i></button>` : '', wireHold, 'avalrow');
    app.querySelectorAll('#tabs [data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
    renderSheet();
    const hint = document.getElementById('hint');
    hint.textContent = mode === 'throw' ? (s.phase === 'wave' ? W.phone.throwNow : W.phone.throwSoon) : mode === 'build' && sel === null ? 'Tap a numbered pad' : '';
  }
  const keys = {};
  function setHtml(k, html, wire, elId) {
    if (keys[k] === html) return;
    // The avalanche button keeps its own element while held, so a refresh doesn't drop the press
    if (k === 'aval' && holding && html) {
      const b = document.getElementById('holdbtn');
      if (b) { const a = S.aval; b.querySelector('span').textContent = `${a.holders}/${a.holdNeed} holding`; b.querySelector('i').style.width = `${Math.min(100, (a.holdT / C.avalanche.hold) * 100)}%`; return; }
    }
    keys[k] = html;
    document.getElementById(elId || k).innerHTML = html;
    if (wire) wire();
  }

  // ---------- the avalanche button ----------
  let holding = false, holdTimer = null;
  function wireHold() {
    const b = document.getElementById('holdbtn');
    if (!b) { if (holding) release(); return; }
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function press() {
    if (holding) return;
    holding = true;
    buzz(40);
    document.getElementById('holdbtn')?.classList.add('down');
    send('hold', { on: true });
    holdTimer = setInterval(() => send('hold', { on: true }), 400);
  }
  function release() {
    if (!holding) return;
    holding = false;
    clearInterval(holdTimer);
    document.getElementById('holdbtn')?.classList.remove('down');
    send('hold', { on: false });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  // ---------- the menu under the map ----------
  let sheetKey = null;
  function renderSheet() {
    const s = S, me = s.me, el = document.getElementById('sheet');
    let html = '';
    if (mode === 'throw') {
      const lv = C.throw.levels[me.arm];
      html = `<div class="row note"><span>${esc(W.phone.ammo)}: <b>${lv.dmg}</b> damage</span><span>Arm level ${me.arm + 1}/3 (${esc(W.phone.armNote)})</span></div>`;
    } else if (mode === 'fort') {
      const next = C.throw.levels[me.arm + 1];
      const full = s.igloo.hp >= s.igloo.max;
      html = `<div class="opts">
        <button class="opt" data-act="repair" ${full || me.fish < C.repair.cost ? 'disabled' : ''}><b>${esc(W.phone.repair[0])}</b><span>${esc(W.phone.repair[1](C.repair.hp))}${full ? ' (it is fine)' : ''}</span><em>${W.coin}${C.repair.cost}</em></button>
        <button class="opt" data-act="arm" ${!next || me.fish < next.cost ? 'disabled' : ''}><b>💪 Stronger arm</b><span>${next ? esc(W.phone.arm(C.throw.levels[me.arm].dmg, next.dmg)) : 'Your arm is maxed out'}</span><em>${next ? W.coin + next.cost : '★'}</em></button>
        <button class="opt" data-act="cocoa" ${s.phase !== 'wave' || me.fish < C.cocoa.cost || s.cocoaLeft + C.cocoa.secs > C.cocoa.max ? 'disabled' : ''}><b>${esc(W.phone.cocoa)}</b><span>${s.cocoaLeft > 0 ? `Towers buzzing for ${Math.ceil(s.cocoaLeft)}s more. ${esc(W.phone.cocoaMore)}` : `Every tower works ${Math.round((C.cocoa.boost - 1) * 100)}% faster for ${C.cocoa.secs}s. Waves only.`}</span><em>${W.coin}${C.cocoa.cost}</em></button>
        ${s.isVip && s.phase === 'break' ? '<button class="opt vip" data-act="skip"><b>👑 Send the next wave now</b><span>Skip the rest of the break</span></button>' : ''}
      </div>`;
    } else if (sel === null) {
      const mineCount = s.towers.filter((t) => t && t.ownerId === me.id).length;
      html = `<div class="row note"><span>Tap a pad on the map to build or upgrade.</span><span>You've built ${mineCount}. Anyone can upgrade anyone's tower.</span></div>`;
    } else {
      const t = s.towers[sel];
      if (!t) {
        html = `<div class="sh"><b>Pad ${sel + 1}</b><button class="x" data-act="close">✕</button></div><div class="opts grid">` +
          Object.entries(C.towers).map(([k, d]) => `<button class="opt" data-build="${k}" ${me.fish < d.levels[0].cost ? 'disabled' : ''}><b>${W.towers[k].icon} ${esc(W.towers[k].name)}</b><span>${esc(W.towers[k].blurb)}</span><em>${W.coin}${d.levels[0].cost}</em></button>`).join('') + '</div>';
      } else {
        const d = C.towers[t.type], next = d.levels[t.level + 1];
        const mine = t.ownerId === me.id;
        html = `<div class="sh"><b>${W.towers[t.type].icon} ${esc(W.towers[t.type].name)} ${'★'.repeat(t.level + 1)}</b><button class="x" data-act="close">✕</button></div>
          <p class="who" style="--c:${t.color}"><i></i>Built by ${mine ? 'you' : esc(t.owner)} · ${statLine(t.type, d.levels[t.level])}</p>
          <div class="opts">
          ${next ? `<button class="opt" data-act="upgrade" ${me.fish < next.cost ? 'disabled' : ''}><b>⬆️ Upgrade to ★${t.level + 2}</b><span>${statLine(t.type, next)}</span><em>${W.coin}${next.cost}</em></button>` : '<div class="opt done"><b>★★★ Fully upgraded</b></div>'}
          ${mine ? `<button class="opt sell" data-act="sell"><b>♻️ Scrap it</b><span>${esc(W.phone.refund(Math.floor(t.invested * C.sellBack)))}</span></button>` : ''}
          </div>`;
      }
    }
    if (html === sheetKey) return;
    sheetKey = html;
    el.innerHTML = html;
    el.querySelectorAll('[data-build]').forEach((b) => { b.onclick = async () => { const r = await send('build', { slot: sel, type: b.dataset.build }); if (r.ok) { buzz(25); } }; });
    el.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'close') { sel = null; renderPlay(); return; }
        if (act === 'upgrade') { const r = await send('upgrade', { slot: sel }); if (r.ok) buzz(25); }
        if (act === 'sell') { const r = await send('sell', { slot: sel }); if (r.ok) { sel = null; buzz(25); } }
        if (act === 'repair') send('repair');
        if (act === 'arm') send('arm');
        if (act === 'cocoa') { const r = await send('cocoa'); if (r.ok) buzz([20, 30, 20]); }
        if (act === 'skip') send('skip');
      };
    });
  }
  function statLine(type, lv) {
    if (type === 'snowballer') return `${lv.dmg} dmg every ${lv.every}s`;
    if (type === 'frost') return `slows ${Math.round(lv.slow * 100)}%, ${lv.dmg} dmg pulses`;
    if (type === 'mortar') return `${lv.dmg} splash dmg every ${lv.every}s`;
    return `${lv.dps} dmg per second`;
  }

  // ---------- mini-map ----------
  // TV (x, y) → phone: x runs top to bottom, y runs right to left. Sea at the top, castle at the bottom.
  function resize() {
    if (!cv) return;
    const wrap = document.getElementById('wrap');
    if (!wrap) return; // the map just left the screen
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = wrap.clientWidth, h = wrap.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const sc = Math.min(w / 900, h / 1640);
    view = { dpr, sc, ox: (w - 900 * sc) / 2, oy: (h - 1600 * sc) / 2 + 10 * sc, w, h };
    mapBg = null;
  }
  addEventListener('resize', () => { resize(); });
  const toScreen = (x, y) => [view.ox + view.sc * (900 - y), view.oy + view.sc * x];
  const toStage = (sx, sy) => [(sy - view.oy) / view.sc, 900 - (sx - view.ox) / view.sc];
  function tvTransform(k) { k.setTransform(view.dpr * view.sc, 0, 0, view.dpr * view.sc, view.dpr * view.ox, view.dpr * view.oy); k.transform(0, 1, -1, 0, 900, 0); }

  function drawBg() {
    const b = document.createElement('canvas');
    b.width = cv.width; b.height = cv.height;
    const k = b.getContext('2d');
    k.fillStyle = A.mini.back; k.fillRect(0, 0, b.width, b.height);
    tvTransform(k);
    A.mini.background(k, C);
    mapBg = b;
  }

  function onTap(e) {
    if (!view || !S) return;
    const r = cv.getBoundingClientRect();
    const [x, y] = toStage(e.clientX - r.left, e.clientY - r.top);
    if (mode === 'throw') {
      if (S.phase !== 'wave') return flashError(W.phone.throwEarly);
      if (S.me.reload > 0.05 && performance.now() < reloadUntil) return flashError('Reloading…');
      send('throw', { x, y }).then((res) => { if (res.ok) { reloadUntil = performance.now() + C.throw.cooldown * 1000; } });
      splats.push({ x, y, t: performance.now(), mine: true });
      buzz(12);
      return;
    }
    // pick the nearest pad (generous, so a fingertip is enough)
    let best = null, bd = 110;
    C.slots.forEach(([sx, sy], i) => { const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = i; } });
    if (best !== null) { mode = 'build'; sel = best; buzz(10); renderPlay(); }
  }
  let reloadUntil = 0;
  const splats = [];

  // enemies, eased between the five-a-second updates
  let dots = [], prevDots = [], dotsAt = 0;
  socket.on('snap', (snap) => {
    if (!snap.e) return;
    prevDots = dots; dots = snap.e; dotsAt = performance.now();
    for (const f of snap.fx || []) if (f.k === 'throw' && f.c !== S?.me?.color) splats.push({ x: f.x, y: f.y, t: performance.now() + f.t * 1000, color: f.c });
  });

  function frame() {
    requestAnimationFrame(frame);
    if (built !== 'play' || !cv || !view || !C || !A) return;
    const M = A.mini;
    if (!mapBg) drawBg();
    const k = ctx;
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.drawImage(mapBg, 0, 0);
    tvTransform(k);
    const now = performance.now();
    // range of the selected tower
    if (sel !== null && S) {
      const t = S.towers[sel];
      if (t) { const lv = C.towers[t.type].levels[t.level]; k.beginPath(); k.arc(C.slots[sel][0], C.slots[sel][1], lv.range, 0, 6.28); k.fillStyle = `rgba(${M.range},.12)`; k.fill(); k.strokeStyle = `rgba(${M.range},.6)`; k.lineWidth = 4; k.stroke(); }
    }
    // pads and towers
    C.slots.forEach(([x, y], i) => {
      const t = S && S.towers[i];
      k.beginPath(); k.arc(x, y, 44, 0, 6.28);
      k.fillStyle = t ? t.color : 'rgba(255,255,255,.85)'; k.fill();
      k.lineWidth = sel === i ? 10 : 4; k.strokeStyle = sel === i ? '#FFB300' : t ? M.towerLine : M.padLine; k.stroke();
    });
    // zombies
    const a = Math.min(1, (now - dotsAt) / 200);
    dots.forEach(([x, y, ty], i) => {
      const p = prevDots[i];
      const px = p && p[2] === ty && Math.hypot(p[0] - x, p[1] - y) < 80 ? p[0] + (x - p[0]) * a : x;
      const py = p && p[2] === ty && Math.hypot(p[0] - x, p[1] - y) < 80 ? p[1] + (y - p[1]) * a : y;
      M.enemy(k, ty, px, py);
    });
    // splats (mine show at once; others' when they land)
    for (let i = splats.length - 1; i >= 0; i--) {
      const sp = splats[i];
      const age = (now - sp.t) / 600;
      if (age > 1) { splats.splice(i, 1); continue; }
      if (age < 0) continue;
      k.beginPath(); k.arc(sp.x, sp.y, (sp.mine ? 40 : 30) + age * 40, 0, 6.28);
      k.globalAlpha = 1 - age; k.fillStyle = sp.mine ? M.splat : sp.color; k.fill();
      k.lineWidth = 6; k.strokeStyle = sp.mine ? S.me.color : '#FFFFFF'; k.stroke(); k.globalAlpha = 1;
    }
    // labels in screen space so they stay upright
    k.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    k.textAlign = 'center'; k.textBaseline = 'middle';
    C.slots.forEach(([x, y], i) => {
      const [sx, sy] = toScreen(x, y);
      const t = S && S.towers[i];
      k.font = `${Math.max(12, 40 * view.sc)}px system-ui`;
      if (t) { k.fillText(W.towers[t.type].icon, sx, sy); k.font = `bold ${Math.max(9, 24 * view.sc)}px system-ui`; k.fillStyle = '#FFD54A'; k.fillText('★'.repeat(t.level + 1), sx, sy + 34 * view.sc); }
      else { k.font = `bold ${Math.max(11, 34 * view.sc)}px system-ui`; k.fillStyle = M.number; k.fillText(i + 1, sx, sy + 1); }
    });
    // reload bar in throw mode
    if (mode === 'throw' && S && S.phase === 'wave') {
      const left = Math.max(0, reloadUntil - now) / (C.throw.cooldown * 1000);
      k.fillStyle = M.reload; k.fillRect(12, view.h - 18, view.w - 24, 8);
      k.fillStyle = left > 0 ? '#FFC93C' : '#5ED17A'; k.fillRect(12, view.h - 18, (view.w - 24) * (1 - left), 8);
    }
  }
  requestAnimationFrame(frame);
  render();
})();
