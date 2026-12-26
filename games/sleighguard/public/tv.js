// Sliceguard: the TV. The server runs the flight and streams a snapshot 30 times a second ('f');
// this page only draws it: it smooths movement between snapshots, adds particles, music and the
// endings. Room and lobby info arrives separately as 'state'. Everything that belongs to a theme comes
// from words.js (w), art-<theme>.js (A) and scene-<theme>.js (scene); applyTheme() swaps all three.
(() => {
  const { WORDS, fill } = window.SG_WORDS;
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
    if (!s.players) return; // what a socket gets before it says it's a TV
    const was = S;
    S = s;
    applyTheme(s.theme);
    if (s.phase === 'over' && (!was || was.phase !== 'over')) startEnding(s.result ? s.result.outcome : 'lost');
    if (s.phase !== 'over') ending = null;
    renderOverlay();
  });
  socket.on('f', (f) => {
    prev = curr && curr.ph === f.ph ? curr : f;
    curr = f;
    currAt = performance.now();
    if (scene) for (const e of f.fx) onFx(e, f);
  });

  // ---------- sound unlock and keys ----------
  const unlock = () => { AU.unlock(); setTimeout(() => { if (AU.ready) soundEl.classList.add('hidden'); }, 200); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
    if (e.key === 'm' || e.key === 'M') AU.toggleMute();
    if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleTheme();
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!S) return;
      if (S.phase === 'lobby') socket.emit('start', {}, () => {});
      else if (S.phase === 'over' && S.showResults) socket.emit(e.key === 'Enter' ? 'start' : 'lobby', {}, () => {});
    }
  });

  // ---------- the theme ----------
  const toggleTheme = () => { if (S && S.phase === 'lobby') socket.emit('theme', { theme: S.theme === 'christmas' ? 'classic' : 'christmas' }, () => {}); };
  overlay.addEventListener('click', (e) => { if (e.target.closest('#theme')) { toggleTheme(); document.activeElement?.blur(); } });
  let theme = null, w = null, A = null, scene = null;
  const scenes = {}; // each theme's scenery is painted the first time it's needed
  function applyTheme(name) {
    if (name === theme) return;
    theme = name;
    w = WORDS[name];
    A = { ...window.SG_ART, ...window.SG_ART.themes[name] };
    scene = scenes[name] ??= window.SG_SCENES[name]({ c, W, H, flakes, stars, seeded, layer, wave, scrollLayer, sprite, glow, drawSky });
    AU.setTheme(name);
    parts.length = texts.length = 0;
    document.documentElement.dataset.theme = name;
    document.title = `${w.title}: TV`;
    document.getElementById('heroLbl').textContent = w.hero;
    document.getElementById('bossLbl').textContent = w.boss;
    overlayKey = hudKey = briefing = '';
  }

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
        scene.debris(p.col); c.restore(); c.globalAlpha = 1;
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
      case 'defuse': burst(e.x, e.y, 22, { cols: scene.defuseCols, kind: 'star', size: 9, g: 60 }); AU.sfx('defuse'); break;
      case 'burst': ring(e.x, e.y, scene.burstCol, 140, 0.5, 10); AU.sfx('burst'); break;
      case 'ko': burst(e.x, e.y - 30, 10, { cols: ['#FFFFFF', coat(e.o)], kind: 'star', size: 10, g: 100 }); floatText(e.x, e.y - 70, w.ko, coat(e.o), 38); AU.sfx('ko'); break;
      case 'back': AU.sfx('back'); break;
      case 'santa': shake = Math.max(shake, 6); redFlash = 0.35; AU.sfx('santa'); break;
      case 'gift':
        floatText(e.x, e.y - 40, w.pickups[['spread', 'shield', 'bomb', 'cookies'].indexOf(e.kind)] + '!', coat(e.o), 32);
        burst(e.x, e.y, 16, { cols: ['#FFD84A', '#FFFFFF', coat(e.o)], kind: 'star', size: 8, g: 0, speed: 200 });
        AU.sfx(e.kind === 'cookies' ? 'heal' : 'gift'); break;
      case 'heal': if (curr) { floatText(curr.s[0], curr.s[1] - 110, w.heal, '#7CFF9B', 34); burst(curr.s[0], curr.s[1], 24, { cols: ['#7CFF9B', '#FFFFFF'], kind: 'star', size: 8, g: -40 }); } break;
      case 'bomb': ring(e.x, e.y, coat(e.o), 1500, 0.9, 30); ring(e.x, e.y, '#FFFFFF', 1100, 0.7, 16); flash = 0.7; shake = 14; AU.sfx('bomb'); floatText(e.x, e.y - 60, w.bomb.shout, '#FFD84A', 44); break;
      case 'block': ring(e.x, e.y, scene.blockCol, 26, 0.25, 4); AU.sfx('block'); break;
      case 'stage': showBanner(`LEG ${e.n + 1} OF 4`, w.stages[e.n], e.n === 3); AU.sfx('stage'); stageSince = performance.now(); break;
      case 'warn': AU.sfx('warn'); break;
      case 'roar': bossIn = true; shake = 18; AU.sfx('roar'); break;
      case 'rage': shake = 16; AU.sfx('roar'); showBanner(...w.rage[e.p - 2], true); break;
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

  // ---------- backgrounds: the tools; the skies themselves are in scene-<theme>.js ----------
  function seeded(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  const stars = Array.from({ length: 170 }, (_, i) => { const r = seeded(i * 7 + 3); return { x: r() * W, y: r() * 560, s: r() * 1.8 + 0.4, p: r() * 6 }; });
  const flakes = Array.from({ length: 320 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 2.6 + 0.8, v: Math.random() * 0.6 + 0.4, p: Math.random() * 6 }));
  function layer(draw) { const cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H; draw(cvs.getContext('2d'), seeded(42)); return cvs; }
  const wave = (x, sines) => sines.reduce((s, [a, k, ph]) => s + a * Math.sin((x / W) * Math.PI * 2 * k + ph), 0);
  function scrollLayer(img, speed, t, y = 0, alpha = 1) {
    const off = (t * speed) % W;
    c.globalAlpha = alpha;
    c.drawImage(img, -off, y); c.drawImage(img, W - off, y);
    c.globalAlpha = 1;
  }
  function drawSky(sky, mix = 1) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]);
    c.globalAlpha = mix; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  }

  // for bullet sprites, drawn once
  function sprite(r, draw) { const s = document.createElement('canvas'); s.width = s.height = r * 4; const g = s.getContext('2d'); g.translate(r * 2, r * 2); draw(g, r); return s; }
  const glow = (g, r, col) => { const gr = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * 2, 0, Math.PI * 2); g.fill(); };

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
      c.lineWidth = 3; c.strokeStyle = fitc.ring || fitc.coat; A.circ(c, x, y, 13); c.stroke();
      c.fillStyle = '#FFFFFF'; A.circ(c, x, y, 4); c.fill();
    } else {
      for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; c.fillStyle = '#FFD84A'; A.circ(c, x + Math.cos(a) * 26, y - 70 + Math.sin(a) * 8, 4); c.fill(); }
    }
    if (fl & 2) scene.shield(x, y, t);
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
    // the one they're protecting
    const sx = lerp(pv.s[0], f.s[0], alpha), sy = lerp(pv.s[1], f.s[1], alpha);
    const hpFrac = f.s[2] / f.s[3];
    if (!opts.noHero) {
      if (hpFrac < 0.5 && Math.random() < (hpFrac < 0.25 ? 0.6 : 0.25)) smoke(sx - 40, sy - 10, 1, 'rgba(70,70,80,', 14);
      if (hpFrac < 0.25 && Math.random() < 0.5) burst(sx - 30 + Math.random() * 60, sy - 10, 1, { cols: ['#FF8A1A', '#FFD84A'], size: 5, speed: 60, g: -120, life: 0.5 });
      c.save(); c.translate(sx, sy);
      A.drawHero(c, t, { hp: hpFrac, hurt: f.s[4], wince: f.s[4] });
      c.restore();
      if (S && S.phase === 'lobby') drawNameTag(sx, sy - 150, w.hero, 0);
    }
    // presents
    const gp = byId(pv.g);
    for (const g of f.g) {
      const o = gp.get(g[0]) || g;
      c.save(); c.translate(lerp(o[2], g[2], alpha), lerp(o[3], g[3], alpha)); A.drawPickup(c, g[1], t + g[0]); c.restore();
    }
    // enemies
    const ep = byId(pv.e);
    for (const e of f.e) {
      const o = ep.get(e[0]) || e;
      const x = lerp(o[2], e[2], alpha), y = lerp(o[3], e[3], alpha);
      c.save(); c.translate(x, y);
      const et = t + e[0] * 0.13;
      if (e[1] === 1) A.drawImp(c, et, e[4]);
      else if (e[1] === 2) { if (e[5] === 2) c.rotate(Math.sin(et * 20) * 0.3); A.drawDiver(c, et, e[5], e[4]); }
      else if (e[1] === 3) A.drawGunner(c, et, e[4], false);
      else if (e[1] === 4) A.drawMine(c, et, e[5], e[4]);
      else if (e[1] === 5) { if (e[5] === 3) c.translate(Math.sin(t * 50) * 2, 0); A.drawBoss(c, t, e[5], e[4]); if (Math.random() < 0.4) smoke(x - 40 + Math.random() * 70, y - 125, 1, scene.stackSmoke, 20); }
      c.restore();
      if (e[1] === 2 && e[5] === 2 && Math.random() < 0.5) parts.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.3, size: 8, col: scene.diveCol, kind: 'spark', g: 0 });
    }
    // the riders' shots
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < f.pb.length; i += 5) {
      const x = f.pb[i] + f.pb[i + 2] * back, y = f.pb[i + 1] + f.pb[i + 3] * back;
      const fitc = A.OUTFITS[f.pb[i + 4] % 8];
      scene.shot(x, y, f.pb[i + 3], fitc.shot || fitc.coat);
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
      const img = scene.bullets[f.b[i + 4]];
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
      scene.world(Math.min(f.st, 3), t * (et < 1.6 ? 0.15 : 0.5), { speed: et < 1.6 ? 0.1 : 0.6 });
      // the riders hang in the air, stunned
      for (const p of f.p) drawRiderAt([p[0], p[1], p[2] + Math.sin(t * 2 + p[1]) * 4, 0, 0, p[5]], et < 1.6 ? 0 : t * 0.2, 1);
      // down they go
      const fall = Math.max(0, et - 1.6);
      const x = sx0 + fall * 70, y = sy0 + fall * fall * 55;
      const extra = scene.falling(t, fall, x, y);
      c.save(); c.translate(x, y); c.rotate(Math.min(1.1, fall * 0.35) + Math.sin(fall * 6) * 0.05);
      A.drawHero(c, t, { hp: 0, dead: fall > 0.6, wince: true, noFlame: fall > 0.4, ...extra });
      c.restore();
      if (fall > 0 && y < H + 200) {
        smoke(x - 40, y - 20, 2, 'rgba(40,40,46,', 20);
        if (Math.random() < 0.6) burst(x - 20 + Math.random() * 40, y - 10, 1, { cols: ['#FF7A1A', '#FFD84A'], size: 7, speed: 80, g: -100, life: 0.6 });
        if (Math.random() < 0.08) parts.push({ x: x - 50, y: y - 50, vx: -60 + Math.random() * 120, vy: -200, life: 0, max: 2.5, size: 1, col: scene.debrisCols[Math.floor(Math.random() * 4)], kind: 'gift', g: 420, rot: Math.random() * 6 });
      }
      if (et < 1.6) {
        // speech bubble
        c.save(); c.translate(sx0 + 40, sy0 - 150);
        A.roundRect(c, -20, -44, scene.lastWords.w, 64, 26); c.fillStyle = '#FFFFFF'; c.fill();
        c.beginPath(); c.moveTo(10, 18); c.lineTo(-8, 44); c.lineTo(40, 18); c.fill();
        c.fillStyle = '#222'; c.font = scene.lastWords.font; c.textAlign = 'left'; c.fillText(w.lastWords, 4, -2);
        c.restore();
      }
      drawParts();
      // colour drains out of the night
      c.fillStyle = `rgba(10,12,30,${Math.min(0.5, et * 0.3)})`; c.fillRect(0, 0, W, H);
      if (et > 5.2) once('thud', () => { AU.sfx('thud'); shake = 22; });
      if (et > 5.4) { c.fillStyle = `rgba(0,0,0,${Math.min(1, (et - 5.4) / 1.1)})`; c.fillRect(0, 0, W, H); }
      return;
    }
    // the memorial
    once('march', () => { AU.music('lost'); parts.length = 0; renderOverlay(); });
    scene.memorial(t, et, f);
  }

  function drawWon(t, et) {
    const f = ending.snap || curr;
    if (!f) return;
    const dawn = clamp((et - 1.5) / 4, 0, 1);
    scene.world(dawn > 0.5 ? 0 : 3, t, { dawn });
    // the Baron's ship goes down in flames
    if (bossDeath && et < 4) {
      const k = et;
      c.save(); c.translate(bossDeath.x + k * 30, bossDeath.y + k * k * 60); c.rotate(k * 0.25); c.globalAlpha = Math.max(0, 1 - k / 4);
      A.drawBoss(c, t, 3, Math.floor(t * 20) % 2); c.restore(); c.globalAlpha = 1;
      if (Math.random() < 0.5) burst(bossDeath.x + k * 30 + (Math.random() - 0.5) * 260, bossDeath.y + k * k * 60 + (Math.random() - 0.5) * 120, 14, { cols: ['#FFB01F', '#FF6A1A', '#FFE14A'], size: 9, speed: 320 });
    }
    once('music', () => {});
    if (et > 2.4) once('won', () => { AU.music('won'); renderOverlay(); });
    if (et > 3) once('cheer', () => AU.sfx(scene.cheer.sfx));
    scene.finale(t, et);
    // a victory lap, with the escort falling in behind
    const sx = lerp(f.s[0], 700, clamp(et / 4, 0, 1)) + Math.sin(et * 1.2) * 40, sy = lerp(f.s[1], 470, clamp(et / 4, 0, 1)) + Math.sin(et * 2) * 30;
    (f.p || []).forEach((p, i) => {
      const k = clamp((et - 0.5) / 3, 0, 1);
      const tx = sx - 260 - (i % 4) * 120, ty = sy - 170 + Math.floor(i / 4) * 340 + (i % 4) * 40 - (Math.floor(i / 4) ? 0 : 0);
      drawRiderAt([p[0], lerp(p[1], tx, k), lerp(p[2], ty, k), 0, 0, p[5]], t, 1);
    });
    c.save(); c.translate(sx, sy); A.drawHero(c, t, { hp: 1, wave: true }); c.restore();
    if (et > 3 && et < 7) {
      c.save(); c.translate(sx + 30, sy - 150);
      A.roundRect(c, -10, -46, scene.cheer.w, 66, 28); c.fillStyle = '#FFFFFF'; c.fill();
      c.beginPath(); c.moveTo(10, 18); c.lineTo(-6, 44); c.lineTo(40, 18); c.fill();
      c.fillStyle = scene.cheer.col; c.font = `900 36px ${FONT}`; c.textAlign = 'left'; c.fillText(w.cheer, 18, -2);
      c.restore();
    }
    if (et > 2.5 && Math.random() < 0.06) {
      const x = 300 + Math.random() * 1000, y = 120 + Math.random() * 300;
      burst(x, y, 40, { cols: scene.fireworkCols[Math.floor(Math.random() * 3)], speed: 300, g: 120, size: 4, life: 1.2 });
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
    let key = theme + S.phase;
    if (S.phase === 'lobby') {
      key += JSON.stringify([S.players, S.vipId, S.difficulty]);
      const chips = S.players.map((p) => { const fc = A.OUTFITS[p.outfit % 8]; return `<div class="chip ${p.connected ? '' : 'off'}" style="--c:${fc.coat}"><i style="color:${ink(fc.coat)}">${p.id === S.vipId ? '★' : ''}</i>${esc(p.name)}</div>`; }).join('');
      html = `<div class="lobby">
        <h1 class="title">${w.logo[0]}<span>${w.logo[1]}</span></h1>
        <div class="subtitle">${esc(w.subtitle)}</div>
        <div class="how"><h3>HOW TO PLAY</h3><ol>
          ${w.how.map((x) => `<li>${x}</li>`).join('')}</ol></div>
        <button class="themeswitch" id="theme" type="button" tabindex="-1" role="switch" aria-checked="${theme === 'christmas'}"><i class="sw"></i>Christmas mode<kbd>C</kbd></button>
        <div class="join"><div class="qr"><img src="qr.png" alt="Scan to join"></div>
          <div class="code">ROOM<b>${esc(S.room)}</b></div><div class="url">${esc(S.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        <div class="squad"><h3><span>${w.squad} (${S.players.length}/8)</span><span>Difficulty: <b>${esc(w.difficulties[S.difficulty])}</b></span></h3>
          <div class="chips">${chips || '<span class="muted" style="font-size:26px">${esc(w.noSquad)}</span>'}</div>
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
        const m = w.memorial;
        html = `<div class="memorial"><div class="k" style="animation-delay:.6s">${esc(m.k)}</div><h2 style="animation-delay:1.6s">${esc(m.title)}</h2>
          <p style="animation-delay:3.2s">${esc(m.text)}</p>
          <p style="animation-delay:4.6s">${fill(esc(m.escort), { names: names || 'nobody' })}</p>
          <p class="end" style="animation-delay:6.4s">${esc(m.end)}</p></div>`;
      } else if (ending.outcome === 'won' && ending.did.won) {
        key += 'saved';
        html = `<div class="saved"><h2>${esc(w.saved.title)}</h2><p>${esc(w.saved.text)}</p></div>`;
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
    give(best('presents'), w.results.collector);
    give(best('knocked'), 'Most Faceplants');
    const won = r.outcome === 'won';
    const mins = Math.floor(r.time / 60), secs = String(r.time % 60).padStart(2, '0');
    const cards = ps.map((p, i) => { const fc = A.OUTFITS[p.outfit % 8]; return `<div class="pcard" style="--c:${fc.coat}"><span class="place">#${i + 1}</span>
      <canvas width="240" height="192" data-o="${p.outfit}"></canvas><div class="nm">${esc(p.name)}</div><div class="pts">${p.score}</div>
      <div class="st">${p.kills} ${p.kills === 1 ? "baddie" : "baddies"} blasted<br>${p.blocked} ${p.blocked === 1 ? "bullet" : "bullets"} ${w.results.blocked}<br>${p.presents} ${w.results.pickup[p.presents === 1 ? 0 : 1]} grabbed<br>${p.knocked} knock-outs</div>
      ${(aw.get(p) || []).map((a) => `<span class="aw">${esc(a)}</span>`).join('')}</div>`; }).join('');
    return `<div class="results"><h2 class="${won ? 'won' : 'lost'}">${esc(won ? w.results.won : w.results.lost)}</h2>
      <div class="sum">${esc(won ? fill(w.results.wonSum, { hp: r.santaHp }) : fill(w.results.lostSum, { stage: r.stageName }))} · ${mins}:${secs} in the air · ${esc(w.difficulties[r.difficulty].toLowerCase())} difficulty</div>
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
    const legs = w.legs.map((l, i) => `<span class="${i < f.st ? 'done' : i === f.st && f.ph === 'stage' ? 'now' : ''}">${i < f.st ? '✓ ' : ''}${l}</span>`).join('');
    bossbar.classList.toggle('hidden', !f.boss);
    if (f.boss) bossFill.style.width = Math.round((f.boss[0] / f.boss[1]) * 100) + '%';
    const roster = (S ? S.players : []).map((p) => {
      const fp = f.p.find((x) => x[0] === p.id);
      const fc = A.OUTFITS[p.outfit % 8];
      return `<div class="chip ${!fp || fp[3] === 1 ? 'down' : ''}" style="--c:${fc.coat}"><i></i>${esc(p.name)}${fp && fp[6] ? ` <em>${w.bomb.icon.repeat(fp[6])}</em>` : ''}</div>`;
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
    if (!scene) return; // nothing to draw until the room says which theme it's in
    c.save();
    if (shake > 0) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 40); }
    if (S && S.phase === 'over' && ending) {
      const et = (now - ending.at) / 1000;
      if (ending.outcome === 'lost') drawLost(t, et); else drawWon(t, et);
      if (ending.outcome === 'lost' && et > 6.5 && !ending.did.overlay) { ending.did.overlay = true; renderOverlay(); }
    } else {
      const f = curr;
      const kind = !S || S.phase === 'lobby' || !f ? 0 : Math.min(f.st, 3);
      scene.world(kind, t);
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
      if (b.startsWith('intro')) overlay.innerHTML = `<div class="card"><div class="k">${esc(w.intro.k)}</div><h2>${esc(w.intro.title)}</h2>
        <p>${esc(w.intro.text)}</p>
        <div class="tips">${w.intro.tips.map(([ic, x]) => `<div class="tip"><span class="ic">${ic}</span>${esc(x)}</div>`).join('')}</div>
        <div class="count">Take-off in ${b.slice(5)}…</div></div>`;
      else if (b === 'paused') overlay.innerHTML = `<div class="paused">${esc(w.paused)}</div>`;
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
