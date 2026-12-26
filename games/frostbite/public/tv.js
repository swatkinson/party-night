// Sandcastle Siege: TV. Draws the server's simulation and never decides anything itself.
// Words come from words.js and art from art-<theme>.js; setTheme() swaps all of it at once.
(() => {
  const stage = document.getElementById('stage');
  const cv = document.getElementById('map');
  const c = cv.getContext('2d');
  const hud = document.getElementById('hud');
  const banner = document.getElementById('banner');
  const screen = document.getElementById('screen');
  const soundTip = document.getElementById('sound');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const socket = PARTY.socket();

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  let C = null, S = null, bg = null;
  let theme = null, W = null, A = null; // the theme's name, words and art
  const enemies = new Map(); // id → what we draw, eased between snapshots
  let beams = [];
  const fxs = []; // timed effects
  const parts = []; // particles
  const floats = []; // floating text
  const kick = {}; // tower slot → recoil time
  const aim = {}; // tower slot → angle
  let shake = 0, iglooShake = 0, flash = 0, avalancheAt = -10;
  const now = () => performance.now() / 1000;

  // ---------- theme ----------
  function setTheme(name) {
    if (name === theme || !WORDS[name]) return;
    theme = name;
    W = WORDS[name];
    A = ART[name];
    document.documentElement.dataset.theme = name;
    document.title = W.title + ': TV';
    SFX.setTheme(name);
    if (C) bg = A.background(C);
    fxs.length = parts.length = floats.length = 0;
    banner.className = '';
    renderHud();
    renderScreen();
  }
  function toggleTheme() {
    if (S && S.phase === 'lobby') socket.emit('theme', { theme: theme === 'christmas' ? 'classic' : 'christmas' }, () => {});
  }
  screen.addEventListener('click', (e) => { if (e.target.closest('[data-theme-switch]')) toggleTheme(); });

  // ---------- sound unlock ----------
  function unlock() {
    if (!SFX.init()) return;
    soundTip.style.display = 'none';
    if (!SFX.musicOn) SFX.music(true);
  }
  addEventListener('pointerdown', unlock);

  addEventListener('keydown', (e) => {
    unlock();
    if (e.key === 'f' || e.key === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
    if (e.key === 'm' || e.key === 'M') SFX.music(!SFX.musicOn);
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.repeat) toggleTheme();
    if (!S) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (S.phase === 'lobby') socket.emit('start', {}, () => {});
      else if (S.phase === 'break') socket.emit('skip', {}, () => {});
      else if (S.phase === 'over') socket.emit('lobby', {}, () => {});
    }
    if (S.phase === 'lobby' && ['1', '2', '3'].includes(e.key)) socket.emit('difficulty', { level: ['cozy', 'normal', 'blizzard'][e.key - 1] }, () => {});
  });

  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('config', (cfg) => { C = cfg; if (A) bg = A.background(cfg); });
  socket.on('theme', (d) => setTheme(d.theme));

  // ---------- state: HUD and screens ----------
  let lastPhase = null, lastBreakSec = -1;
  socket.on('state', (s) => {
    const prev = S;
    S = s;
    setTheme(s.theme);
    if (s.phase !== lastPhase) {
      if (s.phase === 'lobby') { enemies.clear(); fxs.length = 0; }
      if (s.phase === 'break' && lastPhase === 'lobby') showBanner(W.tv.buildBanner, 'Grab your phones, tap a pad, buy a tower', 3500);
      lastPhase = s.phase;
    }
    if (s.phase === 'break') {
      const sec = Math.ceil(s.breakLeft);
      if (sec !== lastBreakSec && sec <= 5 && sec > 0) SFX.play('tick');
      lastBreakSec = sec;
    }
    if (prev && prev.phase === 'break' && s.phase === 'break') {
      const r = s.players.filter((p) => p.ready).length, pr = prev.players.filter((p) => p.ready).length;
      if (r > pr) SFX.play('ready');
    }
    renderHud();
    renderScreen();
  });

  function renderHud() {
    const s = S;
    if (!s || !C || s.phase === 'lobby') { hud.innerHTML = ''; return; }
    const wave = Math.min(s.wave + 1, s.waves);
    const left = s.phase === 'break'
      ? `<div class="pill"><b>Wave ${wave}</b><span>/ ${s.waves}</span> in <b class="count">${Math.ceil(s.breakLeft)}</b></div>`
      : `<div class="pill"><b>Wave ${wave}</b><span>/ ${s.waves}</span> <i>${esc(s.waveName)}</i></div>`;
    const hpF = Math.max(0, s.igloo.hp / s.igloo.max);
    const right = `<div class="pill right"><span>${esc(W.base.label)}</span><div class="bar"><div style="width:${hpF * 100}%;background:${hpF > 0.5 ? '#5ED17A' : hpF > 0.25 ? '#FFC93C' : '#FF5A5F'}"></div></div><b>${Math.max(0, s.igloo.hp)}</b></div>`;
    let mid = '';
    if (s.phase === 'break') {
      const fresh = s.fresh.map((t) => `<div class="fresh"><canvas data-type="${t}" width="90" height="90"></canvas><div><b>New: ${esc(W.enemies[t].name)}</b><span>${esc(W.enemies[t].blurb)}</span></div></div>`).join('');
      const ready = s.players.filter((p) => p.on && p.ready).length, on = s.players.filter((p) => p.on).length;
      mid = `<div class="next"><div class="nt">Next: <b>${esc(s.waveName)}</b></div>${fresh}<div class="nr">${ready}/${on} ready · tap Ready on your phone to start sooner</div></div>`;
    } else if (s.phase === 'wave') {
      const a = s.aval;
      mid = a.ready
        ? `<div class="aval ready"><b>${esc(W.tv.avalancheReady)}</b><span>Everyone hold the big button on your phone · ${a.holders}/${a.holdNeed}</span><div class="bar"><div style="width:${Math.min(100, (a.holdT / C.avalanche.hold) * 100)}%"></div></div></div>`
        : `<div class="aval"><span>${esc(W.tv.avalanche)}</span><div class="bar"><div style="width:${(a.meter / a.need) * 100}%"></div></div></div>`;
    }
    const players = s.players.map((p) => `<div class="chip ${p.on ? '' : 'off'} ${s.phase === 'break' && p.ready ? 'rdy' : ''}"><i style="background:${p.color}"></i><span>${esc(p.name)}</span><b>${W.coin}${p.fish}</b></div>`).join('');
    const cocoa = s.phase === 'wave' && s.cocoaLeft > 0 ? `<div class="cocoa">${W.tv.cocoa} <b>${Math.ceil(s.cocoaLeft)}</b></div>` : '';
    hud.innerHTML = `<div class="top">${left}${mid}${right}</div>${cocoa}<div class="chips ${s.players.length > 7 ? 'many' : ''}">${players}</div>${s.paused ? '<div class="paused">Paused</div>' : ''}`;
    for (const el of hud.querySelectorAll('canvas[data-type]')) {
      const k = el.getContext('2d');
      const r = C.enemies[el.dataset.type].r;
      const sc = Math.min(1, 26 / r);
      k.save(); k.translate(45, 50); k.scale(sc, sc); A.enemy(k, el.dataset.type, 0, 0, r, now(), 0); k.restore();
    }
  }

  function renderScreen() {
    const s = S;
    if (!s || !C) return;
    if (s.phase === 'lobby') {
      const diff = C.difficulty.map((k, i) => `<span class="${s.difficulty === k ? 'on' : ''}">${i + 1} ${esc(W.difficulty[k])}</span>`).join('');
      screen.className = 'lobby' + (s.players.length > 3 ? ' crowd' : '');
      screen.innerHTML = `
        <div class="panel">
          <h1 class="title">${esc(W.titleParts[0])} <em>${esc(W.titleParts[1])}</em></h1>
          <p class="sub">${esc(W.tv.lobbySub)}</p>
          <ol class="how">
            ${W.tv.how.map(([b, text]) => `<li><b>${esc(b)}</b>: ${esc(text)}</li>`).join('')}
          </ol>
          <p class="sub small">${esc(W.tv.lobbySmall)}</p>
        </div>
        <div class="panel join">
          <div class="qr"><img src="qr.png" alt="Scan to join"></div>
          <div class="code">${esc(s.room)}</div>
          <div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div>
          <button class="tswitch ${theme === 'christmas' ? 'on' : ''}" data-theme-switch role="switch" aria-checked="${theme === 'christmas'}" tabindex="-1"><kbd>C</kbd> Christmas mode <i></i></button>
        </div>
        <div class="lobbyfoot">
          <div class="players">${s.players.length ? s.players.map((p) => `<div class="chip big"><i style="background:${p.color}"></i>${p.id === s.vip ? '👑 ' : ''}<span>${esc(p.name)}</span></div>`).join('') : '<div class="muted">Scan the code to join</div>'}</div>
          <div class="diff">${diff}</div>
          <div class="muted">${s.players.length ? 'The 👑 VIP starts from their phone (or press Space)' : ''}</div>
        </div>`;
    } else if (s.phase === 'over' && s.result) {
      const r = s.result;
      const stars = r.won ? '★'.repeat(r.stars) + '<span class="dim">' + '★'.repeat(3 - r.stars) + '</span>' : '';
      screen.className = 'over ' + (r.won ? 'won' : 'lost');
      screen.innerHTML = `
        <div class="panel wide">
          <h1 class="title">${esc(r.won ? W.tv.won : W.tv.lost)}</h1>
          <p class="sub">${esc(r.won ? W.tv.wonSub(s.waves, r.hp) : W.tv.lostSub(r.wave, s.waves))}</p>
          ${stars ? `<div class="stars">${stars}</div>` : ''}
          <div class="awards">${r.awards.map((a) => `<div class="award"><i style="background:${a.color}"></i><div><b>${esc(a.name)}</b><span class="t">${esc(a.title)}</span><span>${esc(a.why)}${a.value ? ` · ${a.value}` : ''}</span></div></div>`).join('')}</div>
          <p class="muted">The VIP can play again from their phone (or press Space)</p>
        </div>`;
    } else {
      screen.className = '';
      screen.innerHTML = '';
    }
  }

  let bannerTimer = null;
  function showBanner(big, small, ms = 2600, cls = '') {
    banner.className = 'show ' + cls;
    banner.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { banner.className = ''; }, ms);
  }

  // ---------- snapshots ----------
  socket.on('snap', (snap) => {
    if (!C || !A) return;
    const t = now();
    const seen = new Set();
    for (const [id, ti, x, y, hp, flags] of snap.e) {
      seen.add(id);
      let e = enemies.get(id);
      if (!e) { e = { id, type: C.types[ti], x, y, px: x, py: y, seed: (id * 1.7) % 6.28, flip: false, born: t }; enemies.set(id, e); }
      const cur = pos(e, t);
      e.px = cur.x; e.py = cur.y; e.x = x; e.y = y; e.at = t;
      if (Math.abs(x - e.px) > 0.5) e.flip = x < e.px;
      e.hp = hp; e.flags = flags;
    }
    for (const [id, e] of enemies) if (!seen.has(id)) enemies.delete(id);
    beams = snap.beams;
    for (const f of snap.fx) onFx(f, t);
  });
  function pos(e, t) {
    const a = Math.min(1, (t - (e.at || t)) / 0.1);
    return { x: e.px + (e.x - e.px) * a, y: e.py + (e.y - e.py) * a };
  }

  function burst(x, y, n, color, speed = 200, size = 5, life = 0.7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, born: now(), life: life * (0.6 + Math.random() * 0.6), size: size * (0.5 + Math.random()), color });
    }
  }
  function float(x, y, text, color = '#fff', size = 26) { floats.push({ x, y, text, color, size, born: now() }); }

  function onFx(f, t) {
    const S0 = C.slots;
    switch (f.k) {
      case 'shot': {
        const [sx, sy] = S0[f.s];
        const e = enemies.get(f.e);
        if (e) aim[f.s] = Math.atan2(e.y - sy, e.x - sx);
        kick[f.s] = t;
        fxs.push({ k: 'ball', from: [sx, sy], target: f.e, last: e ? [e.x, e.y] : [sx, sy], start: t, dur: Math.max(0.08, f.t), seed: f.s + f.e });
        SFX.play('shot');
        break;
      }
      case 'mortar': {
        kick[f.s] = t;
        fxs.push({ k: 'shell', from: S0[f.s], to: [f.x, f.y], start: t, dur: f.t, r: f.r });
        SFX.play('mortar');
        break;
      }
      case 'boom':
        fxs.push({ k: 'ring', x: f.x, y: f.y, r: f.r, start: t, dur: 0.45, color: A.colors.boomRing });
        burst(f.x, f.y, 18, A.colors.boom, 260, 7);
        shake = Math.max(shake, 4);
        SFX.play('boom');
        break;
      case 'frost':
        fxs.push({ k: 'ring', x: S0[f.s][0], y: S0[f.s][1], r: C.towers.frost.levels[S?.towers[f.s]?.level || 0].range, start: t, dur: 0.5, color: A.colors.frostRing });
        SFX.play('frost');
        break;
      case 'throw': {
        // thrown from the bottom of the screen, under the player's colour
        const fromX = Math.max(80, Math.min(1520, f.x + (Math.random() - 0.5) * 300));
        fxs.push({ k: 'lob', from: [fromX, 940], to: [f.x, f.y], start: t, dur: f.t, color: f.c });
        SFX.play('throw');
        setTimeout(() => SFX.play('splat'), f.t * 1000);
        break;
      }
      case 'kill': {
        const type = C.types[f.e];
        const big = type === 'brute' || type === 'king';
        burst(f.x, f.y, big ? 40 : 14, big ? A.colors.bigKill : A.colors.kill, big ? 320 : 200, big ? 9 : 6);
        burst(f.x, f.y, big ? 12 : 4, A.colors.guts, 150, 4);
        float(f.x, f.y - 20, `+${f.f}${W.coin}`, A.colors.coin, big ? 40 : 24);
        SFX.play(big ? 'bigkill' : 'kill');
        SFX.play('coin');
        if (type === 'king') { shake = 22; showBanner(W.tv.kingDown, 'Finish the rest!', 2600, 'gold'); }
        break;
      }
      case 'bite':
        iglooShake = 0.5; flash = 0.35;
        float(C.igloo.x, C.igloo.y - 130, `-${f.n}`, '#FF5A5F', 44);
        burst(C.igloo.x - 40, C.igloo.y, 14, A.colors.bite, 220, 7);
        SFX.play('bite');
        break;
      case 'build':
      case 'upgrade':
        burst(S0[f.s][0], S0[f.s][1], f.k === 'upgrade' ? 26 : 18, f.c, 220, 6);
        fxs.push({ k: 'ring', x: S0[f.s][0], y: S0[f.s][1], r: 70, start: t, dur: 0.5, color: '255,213,74' });
        SFX.play(f.k);
        break;
      case 'sell':
        burst(S0[f.s][0], S0[f.s][1], 14, A.colors.scrap, 160, 6);
        SFX.play('sell');
        break;
      case 'repair':
        burst(C.igloo.x, C.igloo.y - 30, 20, '#5ED17A', 200, 6);
        float(C.igloo.x, C.igloo.y - 130, `+${C.repair.hp}`, '#5ED17A', 40);
        SFX.play('repair');
        break;
      case 'wave': {
        const n = f.wave + 1;
        showBanner(n === C.waves ? 'Final wave!' : `Wave ${n}`, S ? S.waveName : '', 2800, n === C.waves ? 'red' : '');
        SFX.play('wave');
        setTimeout(() => SFX.play('groan'), 600);
        break;
      }
      case 'cleared':
        showBanner('Wave cleared!', `+${f.bonus}${W.coin} for everyone`, 2600, 'green');
        SFX.play('cleared');
        break;
      case 'avalanche':
        avalancheAt = t; shake = 30;
        showBanner(W.tv.avalancheBanner, '', 2000, 'white');
        SFX.play('avalanche');
        break;
      case 'cocoa':
        showBanner(W.tv.cocoaBanner, W.tv.cocoaBought(f.name), 2200, 'gold');
        SFX.play('upgrade');
        break;
      case 'win': SFX.play('win'); break;
      case 'lose': SFX.play('lose'); break;
    }
  }

  // ---------- drawing ----------
  const { circ, ell } = ART.tools;
  let lastT = now();

  function frame() {
    requestAnimationFrame(frame);
    const t = now();
    const dt = Math.min(0.05, t - lastT);
    lastT = t;
    if (!C || !A || !bg) return;
    c.save();
    if (shake > 0.3) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.9; } else shake = 0;
    c.drawImage(bg, 0, 0);
    A.ground(c, t);

    const playing = S && (S.phase === 'break' || S.phase === 'wave');
    // pads and towers, back to front
    C.slots.forEach(([x, y], i) => {
      const tw = S && S.towers[i];
      if (tw) {
        const k = kick[i] ? Math.max(0, 1 - (t - kick[i]) / 0.15) : 0;
        if (tw.type === 'aurora') { const b = beams.find((bm) => bm[0] === i); const e = b && enemies.get(b[1]); if (e) aim[i] = Math.atan2(e.y - y, e.x - x); }
        A.tower(c, tw.type, tw.level, x, y, tw.color, aim[i] ?? -Math.PI / 2, t, k);
        if (S.cocoaLeft > 0 && S.phase === 'wave' && Math.random() < 0.08) parts.push({ x: x + (Math.random() - 0.5) * 30, y: y - 20, vx: 0, vy: -60, born: t, life: 0.9, size: 7, color: A.colors.steam, float: true });
      } else A.pad(c, x, y, i + 1, playing && S.phase === 'break');
    });

    // the lamps' beams
    for (const [s, id] of beams) {
      const e = enemies.get(id);
      if (!e) continue;
      const p = pos(e, t), [x, y] = C.slots[s];
      const lv = S?.towers[s]?.level || 0;
      A.beam(c, x, y, p.x, p.y, lv, t);
      if (Math.random() < 0.3) burst(p.x, p.y, 1, A.colors.beam, 80, 3, 0.4);
    }

    // zombies, sorted so the lower ones draw in front
    const list = [...enemies.values()].map((e) => ({ e, p: pos(e, t) })).sort((a, b) => a.p.y - b.p.y);
    for (const { e, p } of list) {
      const r = C.enemies[e.type].r * 1.35; // drawn a bit bigger than they hit, so they read from the couch
      const emerge = Math.max(0, Math.min(1, (p.x - 20) / 50)); // climbing out of the sea
      c.globalAlpha = emerge;
      A.enemy(c, e.type, p.x, p.y - r * 0.3, r * (0.6 + 0.4 * emerge), t, e.seed, e.flags, e.flip);
      c.globalAlpha = 1;
      if (e.hp < 100) {
        const w = Math.max(30, r * 2);
        c.fillStyle = A.colors.hpBack; c.fillRect(p.x - w / 2 - 2, p.y - r * 1.75 - 2, w + 4, 8);
        c.fillStyle = e.type === 'king' ? '#B388FF' : e.hp > 50 ? '#7CD36B' : e.hp > 25 ? '#FFC93C' : '#FF5A5F';
        c.fillRect(p.x - w / 2, p.y - r * 1.75, (w * e.hp) / 100, 4);
      }
    }

    // the base on top of the trail's end
    A.base(c, C.igloo, S ? S.igloo.hp : 30, S ? S.igloo.max : 30, t, iglooShake > 0 ? 10 : 0);
    iglooShake = Math.max(0, iglooShake - dt);

    // timed effects
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      const a = (t - f.start) / f.dur;
      if (a >= 1) {
        if (f.k === 'lob') { fxs.push({ k: 'splat', x: f.to[0], y: f.to[1], start: t, dur: 0.6, color: f.color }); burst(f.to[0], f.to[1], 12, A.colors.lob, 200, 6); }
        if (f.k === 'ball') burst(f.last[0], f.last[1], 5, A.colors.ball, 120, 4, 0.4);
        fxs.splice(i, 1);
        continue;
      }
      if (f.k === 'ball') {
        const e = enemies.get(f.target);
        if (e) { const p = pos(e, t); f.last = [p.x, p.y - 8]; }
        const x = f.from[0] + (f.last[0] - f.from[0]) * a, y = f.from[1] + (f.last[1] - f.from[1]) * a;
        A.ball(c, x, y, a, f.seed);
      } else if (f.k === 'shell' || f.k === 'lob') {
        const [ax, ay] = f.from, [bx, by] = f.to;
        const x = ax + (bx - ax) * a, y = ay + (by - ay) * a;
        const h = Math.sin(a * Math.PI) * (f.k === 'shell' ? 220 : 160);
        ell(c, x, y, 10, 4, A.colors.shadow);
        A[f.k](c, x, y - h, a, f.color);
        if (f.k === 'shell') { c.globalAlpha = 0.25; circ(c, bx, by, f.r * (0.4 + a * 0.6), '#FF5A5F'); c.globalAlpha = 1; }
      } else if (f.k === 'ring') {
        c.strokeStyle = `rgba(${f.color},${1 - a})`; c.lineWidth = 6 * (1 - a) + 1;
        c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + 0.7 * a), 0, 6.28); c.stroke();
      } else if (f.k === 'splat') {
        A.splat(c, f.x, f.y, a, f.color);
      }
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const age = t - p.born;
      if (age > p.life) { parts.splice(i, 1); continue; }
      if (!p.float) p.vy += 500 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      c.globalAlpha = 1 - age / p.life;
      circ(c, p.x, p.y, p.size, p.color);
    }
    c.globalAlpha = 1;
    // floating text
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      const age = t - f.born;
      if (age > 1.2) { floats.splice(i, 1); continue; }
      c.globalAlpha = 1 - age / 1.2;
      c.font = `${f.size}px Frost, system-ui`;
      c.lineWidth = 5; c.strokeStyle = A.colors.textEdge; c.strokeText(f.text, f.x, f.y - age * 60);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - age * 60);
    }
    c.globalAlpha = 1;

    // avalanche: a wall of snow, or of surf, sweeping across
    const av = t - avalancheAt;
    if (av < 1.6) {
      const x = -400 + av * 1400;
      A.sweep(c, x, av);
      if (Math.random() < 0.8) burst(x + 40, Math.random() * 900, 3, A.colors.sweep, 300, 9);
    }

    A.weather(c, t, dt);
    if (flash > 0) { c.fillStyle = `rgba(255,60,60,${flash * 0.5})`; c.fillRect(0, 0, 1600, 900); flash -= dt; }
    c.restore();
  }
  requestAnimationFrame(frame);
})();
