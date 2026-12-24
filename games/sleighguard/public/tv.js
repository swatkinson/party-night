// Sleighguard: the TV. The server runs the flight and streams a snapshot 30 times a second ('f');
// this page only draws it: it smooths movement between snapshots, adds particles, music and the
// endings. Room and lobby info arrives separately as 'state'.
(() => {
  const A = window.SG_ART;
  const AU = window.SG_AUDIO;
  const stage = document.getElementById('stage');
  const cv = document.getElementById('sky');
  const c = cv.getContext('2d');
  const overlay = document.getElementById('overlay');
  const hud = document.getElementById('hud');
  const bannerEl = document.getElementById('banner');
  const soundEl = document.getElementById('sound');
  const W = 1600, H = 900, TICK = 1 / 30;
  const FONT = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  const LEGS = ['North Pole', 'Blizzard', 'Chimney Town', 'Coal Baron'];
  const STAGE_NAMES = ['Over the North Pole', 'Into the Blizzard', 'Chimney Town', 'The Coal Baron'];
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ink = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#111' : '#fff'; };

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  // ---------- connection ----------
  const socket = PARTY.socket();
  let S = null; // room state
  let prev = null, curr = null, currAt = 0;
  let overAt = 0; // when this TV saw the flight end
  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('state', (s) => {
    const was = S;
    S = s;
    if (s.phase === 'over' && (!was || was.phase !== 'over')) startEnding(s.result ? s.result.outcome : 'lost');
    if (s.phase !== 'over') ending = null;
    renderOverlay();
  });
  socket.on('f', (f) => {
    prev = curr && curr.ph === f.ph ? curr : f;
    curr = f;
    currAt = performance.now();
    for (const e of f.fx) onFx(e, f);
  });

  // ---------- sound unlock and keys ----------
  const unlock = () => { AU.unlock(); setTimeout(() => { if (AU.ready) soundEl.classList.add('hidden'); }, 200); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
    if (e.key === 'm' || e.key === 'M') AU.toggleMute();
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!S) return;
      if (S.phase === 'lobby') socket.emit('start', {}, () => {});
      else if (S.phase === 'over' && S.showResults) socket.emit(e.key === 'Enter' ? 'start' : 'lobby', {}, () => {});
    }
  });

  // ---------- particles ----------
  const parts = [];
  const texts = [];
  let shake = 0, flash = 0, redFlash = 0;
  function burst(x, y, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (opts.speed || 260) * (0.3 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * sp + (opts.vx || 0), vy: Math.sin(a) * sp + (opts.vy || 0), life: 0, max: (opts.life || 0.6) * (0.6 + Math.random() * 0.6),
        size: (opts.size || 5) * (0.6 + Math.random() * 0.8), col: opts.cols ? opts.cols[i % opts.cols.length] : '#FFB01F', kind: opts.kind || 'spark', g: opts.g ?? 200, rot: Math.random() * 6 });
    }
  }
  function smoke(x, y, n = 1, col = 'rgba(60,60,70,', size = 16) {
    for (let i = 0; i < n; i++) parts.push({ x: x + Math.random() * 10 - 5, y: y + Math.random() * 10 - 5, vx: -120 - Math.random() * 60, vy: -30 - Math.random() * 30, life: 0, max: 1.2 + Math.random() * 0.6, size, col, kind: 'smoke', g: 0 });
  }
  function ring(x, y, col, max = 300, life = 0.6, w = 8) { parts.push({ x, y, vx: 0, vy: 0, life: 0, max: life, size: max, col, kind: 'ring', g: 0, w }); }
  function floatText(x, y, txt, col, size = 34) { texts.push({ x, y, txt, col, size, life: 0, max: 1.4 }); }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'spark') { p.vx *= 0.98; p.vy *= 0.98; }
    }
    for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life += dt; t.y -= 50 * dt; if (t.life > t.max) texts.splice(i, 1); }
    if (parts.length > 1400) parts.splice(0, parts.length - 1400);
  }
  function drawParts() {
    for (const p of parts) {
      const k = 1 - p.life / p.max;
      if (p.kind === 'smoke') {
        c.fillStyle = p.col + (0.45 * k).toFixed(3) + ')';
        A.circ(c, p.x, p.y, p.size * (1.6 - k * 0.8)); c.fill();
      } else if (p.kind === 'ring') {
        c.globalAlpha = k; c.lineWidth = p.w * k + 1; c.strokeStyle = p.col;
        A.circ(c, p.x, p.y, p.size * (1 - k * k)); c.stroke(); c.globalAlpha = 1;
      } else if (p.kind === 'gift') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.life * 4); c.globalAlpha = Math.min(1, k * 2);
        c.fillStyle = p.col; c.fillRect(-9, -9, 18, 18); c.fillStyle = '#FFD84A'; c.fillRect(-2, -9, 4, 18); c.restore(); c.globalAlpha = 1;
      } else if (p.kind === 'star') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.life * 5); c.globalAlpha = k; c.fillStyle = p.col;
        c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? p.size * 0.45 : p.size; c.lineTo(Math.cos(i * Math.PI / 5) * r, Math.sin(i * Math.PI / 5) * r); } c.fill(); c.restore(); c.globalAlpha = 1;
      } else {
        c.globalAlpha = k; c.fillStyle = p.col; A.circ(c, p.x, p.y, p.size * k + 0.5); c.fill(); c.globalAlpha = 1;
      }
    }
    for (const t of texts) {
      const k = 1 - t.life / t.max;
      c.globalAlpha = Math.min(1, k * 2.5);
      c.font = `900 ${t.size}px ${FONT}`;
      c.textAlign = 'center'; c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t.txt, t.x, t.y);
      c.fillStyle = t.col; c.fillText(t.txt, t.x, t.y);
      c.globalAlpha = 1;
    }
  }

  // ---------- reacting to what happened ----------
  const coat = (o) => (o >= 0 ? A.OUTFITS[o % 8].coat : '#FFFFFF');
  function onFx(e, f) {
    switch (e.k) {
      case 'boom':
        burst(e.x, e.y, e.s > 30 ? 34 : 18, { cols: ['#FFB01F', '#FF6A1A', '#FFE14A', '#555'], size: e.s > 30 ? 8 : 6, speed: e.s > 30 ? 360 : 260 });
        smoke(e.x, e.y, 3, 'rgba(50,46,56,', e.s > 30 ? 22 : 14);
        AU.sfx('boom', e.s); break;
      case 'defuse': burst(e.x, e.y, 22, { cols: ['#FF9DE2', '#FFFFFF', '#FFD84A'], kind: 'star', size: 9, g: 60 }); AU.sfx('defuse'); break;
      case 'burst': ring(e.x, e.y, '#FF5AB4', 140, 0.5, 10); AU.sfx('burst'); break;
      case 'ko': burst(e.x, e.y - 30, 10, { cols: ['#FFFFFF', coat(e.o)], kind: 'star', size: 10, g: 100 }); floatText(e.x, e.y - 70, 'OOF!', coat(e.o), 38); AU.sfx('ko'); break;
      case 'back': AU.sfx('back'); break;
      case 'santa': shake = Math.max(shake, 6); redFlash = 0.35; AU.sfx('santa'); break;
      case 'gift':
        floatText(e.x, e.y - 40, A.PRESENT_NAMES[['spread', 'shield', 'bomb', 'cookies'].indexOf(e.kind)] + '!', coat(e.o), 32);
        burst(e.x, e.y, 16, { cols: ['#FFD84A', '#FFFFFF', coat(e.o)], kind: 'star', size: 8, g: 0, speed: 200 });
        AU.sfx(e.kind === 'cookies' ? 'heal' : 'gift'); break;
      case 'heal': if (curr) { floatText(curr.s[0], curr.s[1] - 110, '+ Santa', '#7CFF9B', 34); burst(curr.s[0], curr.s[1], 24, { cols: ['#7CFF9B', '#FFFFFF'], kind: 'star', size: 8, g: -40 }); } break;
      case 'bomb': ring(e.x, e.y, coat(e.o), 1500, 0.9, 30); ring(e.x, e.y, '#FFFFFF', 1100, 0.7, 16); flash = 0.7; shake = 14; AU.sfx('bomb'); floatText(e.x, e.y - 60, 'JINGLE BOMB!', '#FFD84A', 44); break;
      case 'block': ring(e.x, e.y, 'rgba(190,240,255,1)', 26, 0.25, 4); AU.sfx('block'); break;
      case 'stage': showBanner(`LEG ${e.n + 1} OF 4`, STAGE_NAMES[e.n], e.n === 3); AU.sfx('stage'); stageSince = performance.now(); break;
      case 'warn': AU.sfx('warn'); break;
      case 'roar': bossIn = true; shake = 18; AU.sfx('roar'); break;
      case 'rage': shake = 16; AU.sfx('roar'); showBanner(e.p === 3 ? 'FINAL FORM' : 'HE\'S ANGRY', e.p === 3 ? 'The Baron is furious!' : 'Here comes the heat!', true); break;
      case 'dash': AU.sfx('dash'); break;
      case 'join': AU.sfx('join'); break;
      case 'bossdie': bossDeath = { x: e.x, y: e.y, at: performance.now() }; AU.stopMusic(0.2); AU.sfx('bossdie'); flash = 1; shake = 30; break;
      case 'lost': AU.stopMusic(0.05); AU.sfx('scratch'); break;
      default: break;
    }
  }
  let bannerTimer = 0;
  function showBanner(k, n, warn) {
    bannerEl.className = 'banner';
    bannerEl.innerHTML = `<div class="k">${esc(k)}</div><div class="n">${esc(n)}</div>`;
    void bannerEl.offsetWidth;
    bannerEl.className = 'banner show' + (warn ? ' warn' : '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerEl.className = 'banner'; }, 3300);
  }

  // ---------- backgrounds ----------
  function seeded(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  const stars = Array.from({ length: 170 }, (_, i) => { const r = seeded(i * 7 + 3); return { x: r() * W, y: r() * 560, s: r() * 1.8 + 0.4, p: r() * 6 }; });
  const flakes = Array.from({ length: 320 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2.6 + 0.8, v: Math.random() * 0.6 + 0.4, p: Math.random() * 6 }));
  function layer(draw) { const cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H; draw(cvs.getContext('2d'), seeded(42)); return cvs; }
  const wave = (x, parts) => parts.reduce((s, [a, k, ph]) => s + a * Math.sin((x / W) * Math.PI * 2 * k + ph), 0);
  const LAYERS = {
    mountains: layer((g) => {
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) g.lineTo(x, 560 - Math.abs(wave(x, [[90, 3, 0], [50, 7, 1], [25, 13, 2]])) - 40);
      g.lineTo(W, H); g.closePath(); const mg = g.createLinearGradient(0, 380, 0, 700); mg.addColorStop(0, '#5468A8'); mg.addColorStop(1, '#1E2A5A'); g.fillStyle = mg; g.fill();
      g.save(); g.clip();
      g.beginPath();
      for (let x = 0; x <= W; x += 8) g.lineTo(x, 560 - Math.abs(wave(x, [[90, 3, 0], [50, 7, 1], [25, 13, 2]])) - 40);
      g.lineWidth = 34; g.strokeStyle = 'rgba(225,238,255,.8)'; g.stroke(); g.restore();
    }),
    hills: layer((g, r) => {
      const y = (x) => 770 + wave(x, [[30, 2, 0.5], [16, 5, 2]]);
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y(x)); g.lineTo(W, H); g.closePath(); g.fillStyle = '#DCE8FA'; g.fill();
      for (let i = 0; i < 26; i++) {
        const x = (i / 26) * W + r() * 40, b = y(x) + 6, h = 50 + r() * 60;
        g.fillStyle = '#123A2E';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x - (h * 0.42 - k * 6), b - k * h * 0.28); g.lineTo(x, b - h - k * 4); g.lineTo(x + (h * 0.42 - k * 6), b - k * h * 0.28); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(x - 8, b - h * 0.75); g.lineTo(x, b - h - 2); g.lineTo(x + 8, b - h * 0.75); g.fill();
      }
    }),
    clouds: layer((g, r) => {
      for (let i = 0; i < 40; i++) { const x = r() * W, y = 120 + r() * 640, s = 50 + r() * 90; g.fillStyle = `rgba(${90 + r() * 40},${100 + r() * 40},${130 + r() * 30},.2)`; A.ell(g, x, y, s * 2, s * 0.6); g.fill(); A.ell(g, x - W, y, s * 2, s * 0.6); g.fill(); A.ell(g, x + W, y, s * 2, s * 0.6); g.fill(); }
    }),
    town: layer((g, r) => {
      let x = 0;
      while (x < W) {
        const w = 90 + r() * 80, h = 90 + r() * 110, top = H - h;
        g.fillStyle = '#17142E'; g.fillRect(x, top, w, h);
        g.beginPath(); g.moveTo(x - 8, top); g.lineTo(x + w / 2, top - 46 - r() * 20); g.lineTo(x + w + 8, top); g.fill();
        g.fillStyle = '#EAF2FF'; g.beginPath(); g.moveTo(x - 8, top); g.lineTo(x + w / 2, top - 50); g.lineTo(x + w + 8, top); g.lineTo(x + w / 2, top - 38); g.fill();
        g.fillStyle = '#231E3E'; g.fillRect(x + w * 0.7, top - 64, 16, 40);
        for (let wy = top + 18; wy < H - 30; wy += 36) for (let wx = x + 14; wx < x + w - 20; wx += 30) if (r() < 0.6) { g.fillStyle = r() < 0.5 ? '#FFD27A' : '#FFB04A'; g.fillRect(wx, wy, 14, 18); }
        // string of lights along the roofline
        for (let k = 0; k <= 6; k++) { g.fillStyle = ['#FF4A4A', '#4AFF7A', '#FFD84A', '#4AB4FF'][k % 4]; A.circ(g, x + (w * k) / 6, top + 3 + Math.sin(k) * 2, 3.5); g.fill(); }
        x += w + 10 + r() * 30;
      }
    }),
    works: layer((g, r) => {
      let x = 0;
      while (x < W) {
        const w = 120 + r() * 120, h = 110 + r() * 120, top = H - h;
        g.fillStyle = '#1A0B0B'; g.fillRect(x, top, w, h);
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + (w * k) / 3, top); g.lineTo(x + (w * (k + 1)) / 3, top - 30); g.lineTo(x + (w * (k + 1)) / 3, top); g.fill(); }
        g.fillRect(x + w * 0.2, top - 140 - r() * 60, 18, 160);
        for (let wy = top + 20; wy < H - 20; wy += 30) for (let wx = x + 12; wx < x + w - 16; wx += 26) if (r() < 0.45) { g.fillStyle = '#FF5A1A'; g.fillRect(wx, wy, 12, 10); }
        x += w + 20 + r() * 40;
      }
    }),
  };
  function scrollLayer(img, speed, t, y = 0, alpha = 1) {
    const off = (t * speed) % W;
    c.globalAlpha = alpha;
    c.drawImage(img, -off, y); c.drawImage(img, W - off, y);
    c.globalAlpha = 1;
  }
  const SKIES = [
    ['#070B2C', '#1B2A66', '#3A4E8E'],
    ['#151B2B', '#2E3850', '#56627E'],
    ['#0A0A24', '#2A2050', '#5A3A66'],
    ['#14030A', '#3D0E14', '#7A2412'],
    ['#2A3F7E', '#E58A86', '#FFD49A'],
  ];
  function drawSky(kind, t, mix = 1) {
    const sky = SKIES[kind];
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]);
    c.globalAlpha = mix; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  }
  function drawWorld(kind, t, opts = {}) {
    drawSky(kind, t);
    if (opts.dawn) drawSky(4, t, opts.dawn);
    // stars
    const starA = kind === 1 ? 0.25 : kind === 3 ? 0.3 : 1;
    for (const s of stars) { c.globalAlpha = starA * (0.5 + 0.5 * Math.sin(t * 2 + s.p)) * (1 - (opts.dawn || 0)); c.fillStyle = kind === 3 ? '#FFB0A0' : '#FFFFFF'; c.fillRect(s.x, s.y, s.s, s.s); }
    c.globalAlpha = 1;
    if (opts.dawn) { const sy = 760 - opts.dawn * 300; const sg = c.createRadialGradient(1250, sy, 10, 1250, sy, 260); sg.addColorStop(0, 'rgba(255,240,190,1)'); sg.addColorStop(0.25, 'rgba(255,200,120,.8)'); sg.addColorStop(1, 'rgba(255,160,100,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H); }
    else if (kind !== 1) { // moon
      c.fillStyle = kind === 3 ? '#E07050' : '#FFF6DA'; A.circ(c, 1280, 150, 64); c.fill();
      c.fillStyle = kind === 3 ? 'rgba(120,30,20,.5)' : 'rgba(200,190,160,.5)'; A.circ(c, 1300, 140, 12); c.fill(); A.circ(c, 1262, 170, 8); c.fill();
    }
    if (kind === 0) { // aurora
      for (let b = 0; b < 3; b++) {
        c.beginPath();
        for (let x = 0; x <= W; x += 20) c.lineTo(x, 150 + b * 50 + Math.sin(x / 210 + t * 0.4 + b) * 40 + Math.sin(x / 90 + t * 0.7) * 12);
        c.lineWidth = 50 - b * 10; c.strokeStyle = ['rgba(60,255,170,.12)', 'rgba(90,200,255,.10)', 'rgba(180,120,255,.08)'][b]; c.stroke();
      }
    }
    const spd = opts.speed ?? 1;
    if (kind === 0 || kind === 4) { scrollLayer(LAYERS.mountains, 30 * spd, t); scrollLayer(LAYERS.hills, 90 * spd, t); }
    if (kind === 1) { scrollLayer(LAYERS.mountains, 30 * spd, t, 40, 0.5); scrollLayer(LAYERS.clouds, 260 * spd, t); }
    if (kind === 2) { scrollLayer(LAYERS.mountains, 25 * spd, t, 80, 0.6); scrollLayer(LAYERS.town, 110 * spd, t); }
    if (kind === 3) { scrollLayer(LAYERS.works, 70 * spd, t, 30, 0.6); scrollLayer(LAYERS.works, 140 * spd, t + 3.3); const fg = c.createLinearGradient(0, 500, 0, H); fg.addColorStop(0, 'rgba(255,80,20,0)'); fg.addColorStop(1, 'rgba(255,80,20,.25)'); c.fillStyle = fg; c.fillRect(0, 500, W, 400); }
    // snow
    const heavy = kind === 1;
    const n = heavy ? flakes.length : kind === 3 ? 60 : 140;
    const wind = heavy ? 520 : 120;
    c.fillStyle = kind === 3 ? 'rgba(255,150,80,.7)' : 'rgba(255,255,255,.85)';
    for (let i = 0; i < n; i++) {
      const f = flakes[i];
      const x = ((f.x - t * wind * f.v) % W + W) % W;
      const y = ((f.y + t * (kind === 3 ? -40 : 60) * f.v + Math.sin(t + f.p) * 10) % H + H) % H;
      if (heavy) { c.fillRect(x, y, f.s * 5, f.s * 0.8); } else { c.fillRect(x, y, f.s, f.s); }
    }
  }

  // bullet sprites, drawn once
  function sprite(r, draw) { const s = document.createElement('canvas'); s.width = s.height = r * 4; const g = s.getContext('2d'); g.translate(r * 2, r * 2); draw(g, r); return s; }
  const glow = (g, r, col) => { const gr = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; A.circ(g, 0, 0, r * 2); g.fill(); };
  const BULLETS = {
    1: sprite(10, (g, r) => { glow(g, r, 'rgba(255,120,30,.9)'); A.circ(g, 0, 0, r); g.fillStyle = '#2A2228'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#FF8A2A'; g.stroke(); A.circ(g, -3, -3, 3); g.fillStyle = '#FFB060'; g.fill(); }),
    2: sprite(13, (g, r) => { glow(g, r, 'rgba(140,200,255,.8)'); A.circ(g, 0, 0, r); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#5AA8FF'; g.stroke(); }),
    3: sprite(8, (g, r) => { glow(g, r, 'rgba(255,90,20,1)'); A.circ(g, 0, 0, r); g.fillStyle = '#FFE14A'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#FF4A1A'; g.stroke(); }),
    4: sprite(9, (g, r) => { glow(g, r, 'rgba(255,60,180,1)'); g.beginPath(); g.moveTo(0, -r * 1.2); g.lineTo(r, 0); g.lineTo(0, r * 1.2); g.lineTo(-r, 0); g.closePath(); g.fillStyle = '#FFC2EC'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#FF2AA0'; g.stroke(); }),
  };

  // ---------- drawing the flight ----------
  let stageSince = 0, bossIn = false, bossDeath = null;
  const byId = (arr) => { const m = new Map(); if (arr) for (const x of arr) m.set(x[0], x); return m; };
  function drawRiderAt(p, t, alphaFlag) {
    const [, x, y, st, fl, o] = p;
    const fitc = A.OUTFITS[o % 8];
    c.save(); c.translate(x, y);
    if (st === 2 && Math.floor(t * 10) % 2) c.globalAlpha = 0.4;
    if (st === 1) { c.rotate(t * 7); c.globalAlpha = 0.75; }
    c.scale(0.95, 0.95);
    A.drawRider(c, o, t + o * 0.37);
    c.restore();
    if (st !== 1) {
      // the heart: only this spot can be hit
      c.lineWidth = 3; c.strokeStyle = fitc.coat === '#F4F4F4' ? '#E0303A' : fitc.coat; A.circ(c, x, y, 13); c.stroke();
      c.fillStyle = '#FFFFFF'; A.circ(c, x, y, 4); c.fill();
    } else {
      for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; c.fillStyle = '#FFD84A'; A.circ(c, x + Math.cos(a) * 26, y - 70 + Math.sin(a) * 8, 4); c.fill(); }
    }
    if (fl & 2) { // snow globe shield
      const g = c.createRadialGradient(x - 20, y - 24, 8, x, y, 64);
      g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.7, 'rgba(150,220,255,.14)'); g.addColorStop(1, 'rgba(150,220,255,.5)');
      A.circ(c, x, y - 4, 62); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(220,245,255,.85)'; c.stroke();
      for (let i = 0; i < 6; i++) { const a = t * 1.5 + i; c.fillStyle = '#fff'; c.fillRect(x + Math.cos(a) * 40, y - 4 + Math.sin(a * 1.3) * 40, 3, 3); }
    }
    if (fl & 1) { c.fillStyle = 'rgba(255,216,74,.8)'; for (let i = 0; i < 4; i++) { const a = t * 4 + i * 1.57; c.fillRect(x + Math.cos(a) * 52, y - 10 + Math.sin(a) * 30, 4, 4); } }
  }
  function drawNameTag(x, y, name, o) {
    const fitc = A.OUTFITS[o % 8];
    c.font = `900 22px ${FONT}`;
    const w = c.measureText(name).width + 22;
    A.roundRect(c, x - w / 2, y, w, 32, 16); c.fillStyle = fitc.coat; c.fill();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
    c.fillStyle = ink(fitc.coat); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, x, y + 17);
    c.textBaseline = 'alphabetic';
  }

  function drawFlight(t, alpha, opts = {}) {
    const f = curr; if (!f) return;
    const pv = prev || f;
    const back = (alpha - 1) * TICK;
    // Santa
    const sx = lerp(pv.s[0], f.s[0], alpha), sy = lerp(pv.s[1], f.s[1], alpha);
    const hpFrac = f.s[2] / f.s[3];
    if (!opts.noSanta) {
      if (hpFrac < 0.5 && Math.random() < (hpFrac < 0.25 ? 0.6 : 0.25)) smoke(sx - 40, sy - 10, 1, 'rgba(70,70,80,', 14);
      if (hpFrac < 0.25 && Math.random() < 0.5) burst(sx - 30 + Math.random() * 60, sy - 10, 1, { cols: ['#FF8A1A', '#FFD84A'], size: 5, speed: 60, g: -120, life: 0.5 });
      c.save(); c.translate(sx, sy);
      A.drawSleigh(c, t, { hp: hpFrac, hurt: f.s[4], wince: f.s[4] });
      c.restore();
      if (S && S.phase === 'lobby') drawNameTag(sx, sy - 150, 'SANTA', 0);
    }
    // presents
    const gp = byId(pv.g);
    for (const g of f.g) {
      const o = gp.get(g[0]) || g;
      c.save(); c.translate(lerp(o[2], g[2], alpha), lerp(o[3], g[3], alpha)); A.drawPresent(c, g[1], t + g[0]); c.restore();
    }
    // enemies
    const ep = byId(pv.e);
    for (const e of f.e) {
      const o = ep.get(e[0]) || e;
      const x = lerp(o[2], e[2], alpha), y = lerp(o[3], e[3], alpha);
      c.save(); c.translate(x, y);
      const et = t + e[0] * 0.13;
      if (e[1] === 1) A.drawImp(c, et, e[4]);
      else if (e[1] === 2) { if (e[5] === 2) c.rotate(Math.sin(et * 20) * 0.3); A.drawGinger(c, et, e[5], e[4]); }
      else if (e[1] === 3) A.drawSnowman(c, et, e[4], false);
      else if (e[1] === 4) A.drawBauble(c, et, e[5], e[4]);
      else if (e[1] === 5) { if (e[5] === 3) c.translate(Math.sin(t * 50) * 2, 0); A.drawBoss(c, t, e[5], e[4]); if (Math.random() < 0.4) smoke(x - 40 + Math.random() * 70, y - 125, 1, 'rgba(30,26,30,', 20); }
      c.restore();
      if (e[1] === 2 && e[5] === 2 && Math.random() < 0.5) parts.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.3, size: 8, col: '#B96A2E', kind: 'spark', g: 0 });
    }
    // elf shots
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < f.pb.length; i += 5) {
      const x = f.pb[i] + f.pb[i + 2] * back, y = f.pb[i + 1] + f.pb[i + 3] * back;
      const col = A.OUTFITS[f.pb[i + 4] % 8].coat;
      A.line(c, [x - 26, y - f.pb[i + 3] * 0.025, x, y], 7, col === '#F4F4F4' || col === '#2B3A4F' ? '#9FE8FF' : col);
      A.line(c, [x - 18, y - f.pb[i + 3] * 0.017, x, y], 3, '#FFFFFF');
    }
    c.globalCompositeOperation = 'source-over';
    // riders
    const pp = byId(pv.p);
    for (const p of f.p) {
      const o = pp.get(p[0]) || p;
      const q = [p[0], lerp(o[1], p[1], alpha), lerp(o[2], p[2], alpha), p[3], p[4], p[5]];
      drawRiderAt(q, t, alpha);
      const pl = S && S.players.find((x) => x.id === p[0]);
      if (pl && p[3] !== 1) drawNameTag(q[1] - 4, q[2] - 128, pl.name, p[5]);
    }
    // enemy bullets on top of everything, so they're never hidden
    for (let i = 0; i < f.b.length; i += 5) {
      const img = BULLETS[f.b[i + 4]];
      c.drawImage(img, f.b[i] + f.b[i + 2] * back - img.width / 2, f.b[i + 1] + f.b[i + 3] * back - img.height / 2);
    }
  }

  // ---------- endings ----------
  let ending = null; // { outcome, at }
  function startEnding(outcome) {
    ending = { outcome, at: performance.now(), snap: curr, did: {} };
    if (outcome === 'lost') { AU.stopMusic(0.05); }
  }
  function once(key, fn) { if (ending && !ending.did[key]) { ending.did[key] = true; fn(); } }

  function drawLost(t, et) {
    const f = ending.snap || curr;
    if (!f) return;
    const sx0 = f.s[0], sy0 = f.s[1];
    if (et < 6.5) {
      drawWorld(Math.min(f.st, 3), t * (et < 1.6 ? 0.15 : 0.5), { speed: et < 1.6 ? 0.1 : 0.6 });
      // the elves hang in the air, stunned
      for (const p of f.p) drawRiderAt([p[0], p[1], p[2] + Math.sin(t * 2 + p[1]) * 4, 0, 0, p[5]], et < 1.6 ? 0 : t * 0.2, 1);
      // the sleigh goes down
      const fall = Math.max(0, et - 1.6);
      const x = sx0 + fall * 70, y = sy0 + fall * fall * 55;
      c.save(); c.translate(x, y); c.rotate(Math.min(1.1, fall * 0.35) + Math.sin(fall * 6) * 0.05);
      A.drawSleigh(c, t, { hp: 0, dead: fall > 0.6, wince: true, noFlame: fall > 0.4 });
      c.restore();
      if (fall > 0 && y < H + 200) {
        smoke(x - 40, y - 20, 2, 'rgba(40,40,46,', 20);
        if (Math.random() < 0.6) burst(x - 20 + Math.random() * 40, y - 10, 1, { cols: ['#FF7A1A', '#FFD84A'], size: 7, speed: 80, g: -100, life: 0.6 });
        if (Math.random() < 0.08) parts.push({ x: x - 50, y: y - 50, vx: -60 + Math.random() * 120, vy: -200, life: 0, max: 2.5, size: 1, col: ['#2D8CFF', '#1FA35A', '#9B4DDB', '#E0303A'][Math.floor(Math.random() * 4)], kind: 'gift', g: 420, rot: Math.random() * 6 });
      }
      if (et < 1.6) {
        // speech bubble
        c.save(); c.translate(sx0 + 40, sy0 - 150);
        A.roundRect(c, -20, -44, 250, 64, 26); c.fillStyle = '#FFFFFF'; c.fill();
        c.beginPath(); c.moveTo(10, 18); c.lineTo(-8, 44); c.lineTo(40, 18); c.fill();
        c.fillStyle = '#222'; c.font = 'italic 900 30px Georgia, serif'; c.textAlign = 'left'; c.fillText('Oh… ho… no.', 4, -2);
        c.restore();
      }
      drawParts();
      // colour drains out of the night
      c.fillStyle = `rgba(10,12,30,${Math.min(0.5, et * 0.3)})`; c.fillRect(0, 0, W, H);
      if (et > 5.2) once('thud', () => { AU.sfx('thud'); shake = 22; });
      if (et > 5.4) { c.fillStyle = `rgba(0,0,0,${Math.min(1, (et - 5.4) / 1.1)})`; c.fillRect(0, 0, W, H); }
      return;
    }
    // the memorial: a grey dawn, a snow mound, and Santa's hat
    once('march', () => { AU.music('lost'); parts.length = 0; renderOverlay(); });
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8D93A8'); g.addColorStop(0.65, '#C9CAD6'); g.addColorStop(1, '#E9E6EC');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    scrollLayer(LAYERS.mountains, 0, 0, 120, 0.25);
    c.fillStyle = '#F6F7FB';
    c.beginPath(); c.moveTo(0, 720); c.quadraticCurveTo(400, 650, 800, 680); c.quadraticCurveTo(1200, 710, 1600, 660); c.lineTo(1600, 900); c.lineTo(0, 900); c.fill();
    // the mound, a candy-cane marker, the hat, one last present
    c.fillStyle = '#FFFFFF'; A.ell(c, 800, 712, 170, 54); c.fill();
    c.fillStyle = 'rgba(160,170,200,.35)'; A.ell(c, 800, 730, 170, 30); c.fill();
    c.save(); c.translate(700, 620); A.line(c, [0, 80, 0, -10], 12, '#FFFFFF'); c.beginPath(); c.arc(16, -10, 16, Math.PI, 0); c.lineWidth = 12; c.strokeStyle = '#FFFFFF'; c.stroke();
    for (let i = 0; i < 5; i++) A.line(c, [-6, 70 - i * 18, 6, 62 - i * 18], 5, '#E0303A');
    c.restore();
    c.save(); c.translate(820, 660); c.rotate(-0.15);
    c.beginPath(); c.moveTo(-50, 10); c.quadraticCurveTo(-30, -60, 40, -40); c.quadraticCurveTo(60, -30, 70, 8); c.closePath(); c.fillStyle = '#D62839'; c.fill();
    A.line(c, [-56, 10, 74, 10], 18, '#FFFFFF'); A.circ(c, 44, -44, 14); c.fillStyle = '#FFFFFF'; c.fill();
    c.restore();
    c.save(); c.translate(920, 690); c.rotate(0.2); c.fillStyle = '#2D8CFF'; c.fillRect(-18, -18, 36, 32); c.fillStyle = '#FFD84A'; c.fillRect(-3, -18, 6, 32); c.restore();
    // the escort, standing in the snow; a tear for each
    const ps = (f.p || []).slice(0, 8);
    ps.forEach((p, i) => {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const x = 800 + side * (290 + k * 120), y = 700 + k * 22;
      c.save(); c.translate(x, y); c.scale(side, 1); c.scale(0.9, 0.9); A.drawRider(c, p[5], 0, { still: true }); c.restore();
      const ty = ((et * 60 + i * 40) % 60);
      c.fillStyle = 'rgba(90,170,255,.9)'; A.circ(c, x + side * -2, y - 38 + ty * 0.6, 3.5); c.fill();
    });
    // gentle snow
    c.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 120; i++) { const fl = flakes[i]; c.fillRect(((fl.x + Math.sin(t + fl.p) * 30) % W + W) % W, (fl.y + t * 40 * fl.v) % H, fl.s + 1, fl.s + 1); }
  }

  function drawWon(t, et) {
    const f = ending.snap || curr;
    if (!f) return;
    const dawn = clamp((et - 1.5) / 4, 0, 1);
    drawWorld(dawn > 0.5 ? 0 : 3, t, { dawn });
    // the Baron's ship goes down in flames
    if (bossDeath && et < 4) {
      const k = et;
      c.save(); c.translate(bossDeath.x + k * 30, bossDeath.y + k * k * 60); c.rotate(k * 0.25); c.globalAlpha = Math.max(0, 1 - k / 4);
      A.drawBoss(c, t, 3, Math.floor(t * 20) % 2); c.restore(); c.globalAlpha = 1;
      if (Math.random() < 0.5) burst(bossDeath.x + k * 30 + (Math.random() - 0.5) * 260, bossDeath.y + k * k * 60 + (Math.random() - 0.5) * 120, 14, { cols: ['#FFB01F', '#FF6A1A', '#FFE14A'], size: 9, speed: 320 });
    }
    once('music', () => {});
    if (et > 2.4) once('won', () => { AU.music('won'); renderOverlay(); });
    if (et > 3) once('ho', () => AU.sfx('ho'));
    // Santa takes a victory lap, the elves fall in behind him
    const sx = lerp(f.s[0], 700, clamp(et / 4, 0, 1)) + Math.sin(et * 1.2) * 40, sy = lerp(f.s[1], 470, clamp(et / 4, 0, 1)) + Math.sin(et * 2) * 30;
    (f.p || []).forEach((p, i) => {
      const k = clamp((et - 0.5) / 3, 0, 1);
      const tx = sx - 260 - (i % 4) * 120, ty = sy - 170 + Math.floor(i / 4) * 340 + (i % 4) * 40 - (Math.floor(i / 4) ? 0 : 0);
      drawRiderAt([p[0], lerp(p[1], tx, k), lerp(p[2], ty, k), 0, 0, p[5]], t, 1);
    });
    c.save(); c.translate(sx, sy); A.drawSleigh(c, t, { hp: 1, wave: true }); c.restore();
    if (et > 3 && et < 7) {
      c.save(); c.translate(sx + 30, sy - 150);
      A.roundRect(c, -10, -46, 290, 66, 28); c.fillStyle = '#FFFFFF'; c.fill();
      c.beginPath(); c.moveTo(10, 18); c.lineTo(-6, 44); c.lineTo(40, 18); c.fill();
      c.fillStyle = '#B3162A'; c.font = `900 36px ${FONT}`; c.textAlign = 'left'; c.fillText('HO HO HO!', 18, -2);
      c.restore();
    }
    if (et > 2.5 && Math.random() < 0.06) {
      const x = 300 + Math.random() * 1000, y = 120 + Math.random() * 300;
      burst(x, y, 40, { cols: [['#FF4A4A', '#FFD84A'], ['#4AFF7A', '#FFFFFF'], ['#4AB4FF', '#FF9DE2']][Math.floor(Math.random() * 3)], speed: 300, g: 120, size: 4, life: 1.2 });
      AU.sfx('firework');
    }
    drawParts();
  }

  // ---------- overlay (lobby, briefing, results) ----------
  let overlayKey = '';
  function renderOverlay() {
    if (!S) return;
    const playing = S.phase === 'play';
    hud.classList.toggle('hidden', !playing);
    let html = '';
    let key = S.phase;
    if (S.phase === 'lobby') {
      key += JSON.stringify([S.players, S.vipId, S.difficulty]);
      const chips = S.players.map((p) => { const fc = A.OUTFITS[p.outfit % 8]; return `<div class="chip ${p.connected ? '' : 'off'}" style="--c:${fc.coat}"><i style="color:${ink(fc.coat)}">${p.id === S.vipId ? '★' : ''}</i>${esc(p.name)}</div>`; }).join('');
      html = `<div class="lobby">
        <h1 class="title">SLEIGH<span>GUARD</span></h1>
        <div class="subtitle">Santa's reindeer are out on escort duty. That's you.</div>
        <div class="how"><h3>HOW TO PLAY</h3><ol>
          <li><b>Drag</b> on your phone to fly your reindeer.</li>
          <li>Your candy-cane blaster <b>fires by itself</b>.</li>
          <li>Keep the sleigh in one piece. <b>Bullets that hit you can't hit Santa.</b></li>
          <li>Grab the <b>presents</b>. Some are bombs, some are cookies.</li></ol></div>
        <div class="join"><div class="qr"><img src="qr.png" alt="Scan to join"></div>
          <div class="code">ROOM<b>${esc(S.room)}</b></div><div class="url">${esc(S.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        <div class="squad"><h3><span>THE SQUADRON (${S.players.length}/8)</span><span>Difficulty: <b>${esc(S.difficulty[0].toUpperCase() + S.difficulty.slice(1))}</b></span></h3>
          <div class="chips">${chips || '<span class="muted" style="font-size:26px">Scan the code to join. Up to 8 elves.</span>'}</div>
          <div class="wait">${S.players.length ? 'Try flying around now! The ★ VIP takes off from their phone (or press Space).' : ''}</div></div>
      </div>`;
    } else if (S.phase === 'over' && S.showResults && S.result) {
      key += 'results' + JSON.stringify(S.result);
      html = resultsHtml(S.result);
    } else if (S.phase === 'over' && ending) {
      const r = S.result || {};
      const names = (r.players || []).map((p) => esc(p.name)).join(', ');
      if (ending.outcome === 'lost' && ending.did.march) {
        key += 'memorial';
        html = `<div class="memorial"><div class="k" style="animation-delay:.6s">IN LOVING MEMORY OF</div><h2 style="animation-delay:1.6s">Santa Claus</h2>
          <p style="animation-delay:3.2s">He saw you when you were sleeping. He trusted you to stay awake.</p>
          <p style="animation-delay:4.6s">Escorted, briefly, by ${names || 'nobody'}.</p>
          <p class="end" style="animation-delay:6.4s">Christmas is cancelled.</p></div>`;
      } else if (ending.outcome === 'won' && ending.did.won) {
        key += 'saved';
        html = `<div class="saved"><h2>CHRISTMAS IS SAVED!</h2><p>The Coal Baron is out of business. Every stocking gets a present.</p></div>`;
      } else key += 'blank';
    }
    if (key !== overlayKey) {
      overlayKey = key;
      overlay.innerHTML = html;
      if (S.phase === 'over' && S.showResults) drawAvatars();
    }
  }

  function resultsHtml(r) {
    const ps = r.players || [];
    const best = (k) => { const m = Math.max(0, ...ps.map((p) => p[k])); return m > 0 ? ps.find((p) => p[k] === m) : null; };
    const aw = new Map();
    const give = (p, label) => { if (p) aw.set(p, [...(aw.get(p) || []), label]); };
    give(ps[0] && ps[0].score > 0 ? ps[0] : null, 'MVP');
    give(best('blocked'), 'Bodyguard');
    give(best('presents'), 'Gift Grabber');
    give(best('knocked'), 'Most Faceplants');
    const won = r.outcome === 'won';
    const mins = Math.floor(r.time / 60), secs = String(r.time % 60).padStart(2, '0');
    const cards = ps.map((p, i) => { const fc = A.OUTFITS[p.outfit % 8]; return `<div class="pcard" style="--c:${fc.coat}"><span class="place">#${i + 1}</span>
      <canvas width="240" height="192" data-o="${p.outfit}"></canvas><div class="nm">${esc(p.name)}</div><div class="pts">${p.score}</div>
      <div class="st">${p.kills} ${p.kills === 1 ? "baddie" : "baddies"} blasted<br>${p.blocked} ${p.blocked === 1 ? "bullet" : "bullets"} taken for Santa<br>${p.presents} ${p.presents === 1 ? "present" : "presents"} grabbed<br>${p.knocked} knock-outs</div>
      ${(aw.get(p) || []).map((a) => `<span class="aw">${esc(a)}</span>`).join('')}</div>`; }).join('');
    return `<div class="results"><h2 class="${won ? 'won' : 'lost'}">${won ? 'Christmas is saved!' : 'Christmas is cancelled.'}</h2>
      <div class="sum">${won ? `Santa landed with ${r.santaHp}% of his sleigh left` : `Santa went down over ${esc(r.stageName)}`} · ${mins}:${secs} in the air · ${esc(r.difficulty)} difficulty</div>
      <div class="board">${cards}</div>
      <div class="foot">The VIP picks "Fly again" or "Lobby" on their phone · Enter: fly again · Space: lobby</div></div>`;
  }
  function drawAvatars() {
    for (const cvs of overlay.querySelectorAll('canvas[data-o]')) {
      const g = cvs.getContext('2d');
      g.clearRect(0, 0, cvs.width, cvs.height); g.save(); g.translate(110, 130); g.scale(1.3, 1.3);
      A.drawRider(g, Number(cvs.dataset.o), 0.3, { still: true }); g.restore();
    }
  }

  // ---------- HUD ----------
  const santaFill = document.getElementById('santaFill');
  const santaNum = document.getElementById('santaNum');
  const legsEl = document.getElementById('legs');
  const bossbar = document.getElementById('bossbar');
  const bossFill = document.getElementById('bossFill');
  const rosterEl = document.getElementById('roster');
  let hudKey = '';
  function updateHud(f) {
    const pct = Math.round((f.s[2] / f.s[3]) * 100);
    santaFill.style.width = pct + '%';
    santaFill.classList.toggle('low', pct <= 30);
    santaNum.textContent = pct + '%';
    const legs = LEGS.map((l, i) => `<span class="${i < f.st ? 'done' : i === f.st && f.ph === 'stage' ? 'now' : ''}">${i < f.st ? '✓ ' : ''}${l}</span>`).join('');
    bossbar.classList.toggle('hidden', !f.boss);
    if (f.boss) bossFill.style.width = Math.round((f.boss[0] / f.boss[1]) * 100) + '%';
    const roster = (S ? S.players : []).map((p) => {
      const fp = f.p.find((x) => x[0] === p.id);
      const fc = A.OUTFITS[p.outfit % 8];
      return `<div class="chip ${!fp || fp[3] === 1 ? 'down' : ''}" style="--c:${fc.coat}"><i></i>${esc(p.name)}${fp && fp[6] ? ` <em>${'🔔'.repeat(fp[6])}</em>` : ''}</div>`;
    }).join('');
    const key = legs + roster;
    if (key !== hudKey) { hudKey = key; legsEl.innerHTML = legs; rosterEl.innerHTML = roster; }
  }

  // ---------- the loop ----------
  let last = performance.now();
  let briefing = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    stepParts(dt);
    const alpha = clamp((now - currAt) / (TICK * 1000), 0, 1);
    c.save();
    if (shake > 0) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 40); }
    if (S && S.phase === 'over' && ending) {
      const et = (now - ending.at) / 1000;
      if (ending.outcome === 'lost') drawLost(t, et); else drawWon(t, et);
      if (ending.outcome === 'lost' && et > 6.5 && !ending.did.overlay) { ending.did.overlay = true; renderOverlay(); }
    } else {
      const f = curr;
      const kind = !S || S.phase === 'lobby' || !f ? 0 : Math.min(f.st, 3);
      drawWorld(kind, t);
      if (f) drawFlight(t, alpha);
      drawParts();
      if (f && S && S.phase === 'play') updateHud(f);
    }
    if (redFlash > 0) {
      const g = c.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 900);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,30,30,${redFlash})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H); redFlash = Math.max(0, redFlash - dt * 1.5);
    }
    if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash})`; c.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 2); }
    c.restore();

    // briefing card and pause notice live in the overlay, keyed so they only rebuild on change
    const f = curr;
    let b = '';
    if (S && S.phase === 'play' && f) {
      if (f.ph === 'intro') b = 'intro' + Math.max(1, Math.ceil(7 - f.T));
      if (f.pz) b = 'paused';
    }
    if (b !== briefing) {
      briefing = b;
      if (b.startsWith('intro')) overlay.innerHTML = `<div class="card"><div class="k">CHRISTMAS EVE · 23:59</div><h2>The Coal Baron wants every stocking full of coal.</h2>
        <p>Only Santa's elf commandos stand in his way. Fly escort all the way home.</p>
        <div class="tips"><div class="tip"><span class="ic">👆</span>Drag on your phone to fly</div><div class="tip"><span class="ic">🍬</span>Your blaster fires by itself</div>
        <div class="tip"><span class="ic">🛡️</span>Get in the way! A hit knocks you out for 3 seconds, not Santa</div><div class="tip"><span class="ic">🎁</span>Grab presents for power-ups</div></div>
        <div class="count">Take-off in ${b.slice(5)}…</div></div>`;
      else if (b === 'paused') overlay.innerHTML = '<div class="paused">Waiting for an elf to come back…</div>';
      else { overlayKey = ''; overlay.innerHTML = ''; renderOverlay(); }
    }

    // music follows the action
    let song = null;
    if (S) {
      if (S.phase === 'lobby') song = 'lobby';
      else if (S.phase === 'play' && f) {
        if (f.ph === 'intro') song = 'stage0';
        else if (f.ph === 'stage') song = f.st < 3 ? 'stage' + f.st : (bossIn || (f.boss && f.sT > 7.5)) ? 'boss' : null;
      }
    }
    if (S && S.phase !== 'over') { if (song) AU.music(song); else AU.stopMusic(0.8); }
    if (S && (S.phase === 'lobby' || (f && f.ph === 'intro'))) { bossIn = false; bossDeath = null; }
  }
  requestAnimationFrame(frame);
})();
