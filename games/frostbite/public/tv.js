// Frostbite Fort: TV. Draws the server's simulation and never decides anything itself.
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
  const { penguin, tower, pad, igloo, background } = ART;

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  let C = null, S = null, bg = null;
  const enemies = new Map(); // id → what we draw, eased between snapshots
  let beams = [];
  const fxs = []; // timed effects
  const parts = []; // particles
  const floats = []; // floating text
  const kick = {}; // tower slot → recoil time
  const aim = {}; // tower slot → angle
  let shake = 0, iglooShake = 0, flash = 0, avalancheAt = -10;
  const now = () => performance.now() / 1000;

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
  socket.on('config', (cfg) => { C = cfg; bg = background(cfg); });

  // ---------- state: HUD and screens ----------
  let lastPhase = null, lastBreakSec = -1;
  socket.on('state', (s) => {
    const prev = S;
    S = s;
    if (s.phase !== lastPhase) {
      if (s.phase === 'lobby') { enemies.clear(); fxs.length = 0; }
      if (s.phase === 'break' && lastPhase === 'lobby') showBanner('Build your fort!', 'Grab your phones, tap a pad, buy a tower', 3500);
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
    if (!s || s.phase === 'lobby') { hud.innerHTML = ''; return; }
    const wave = Math.min(s.wave + 1, s.waves);
    const left = s.phase === 'break'
      ? `<div class="pill"><b>Wave ${wave}</b><span>/ ${s.waves}</span> in <b class="count">${Math.ceil(s.breakLeft)}</b></div>`
      : `<div class="pill"><b>Wave ${wave}</b><span>/ ${s.waves}</span> <i>${esc(s.waveName)}</i></div>`;
    const hpF = Math.max(0, s.igloo.hp / s.igloo.max);
    const right = `<div class="pill right"><span>Igloo</span><div class="bar"><div style="width:${hpF * 100}%;background:${hpF > 0.5 ? '#5ED17A' : hpF > 0.25 ? '#FFC93C' : '#FF5A5F'}"></div></div><b>${Math.max(0, s.igloo.hp)}</b></div>`;
    let mid = '';
    if (s.phase === 'break') {
      const fresh = s.fresh.map((t) => `<div class="fresh"><canvas data-type="${t}" width="90" height="90"></canvas><div><b>New: ${esc(C.enemies[t].name)}</b><span>${esc(C.enemies[t].blurb)}</span></div></div>`).join('');
      const ready = s.players.filter((p) => p.on && p.ready).length, on = s.players.filter((p) => p.on).length;
      mid = `<div class="next"><div class="nt">Next: <b>${esc(s.waveName)}</b></div>${fresh}<div class="nr">${ready}/${on} ready · tap Ready on your phone to start sooner</div></div>`;
    } else if (s.phase === 'wave') {
      const a = s.aval;
      mid = a.ready
        ? `<div class="aval ready"><b>AVALANCHE READY!</b><span>Everyone hold the big button on your phone · ${a.holders}/${a.holdNeed}</span><div class="bar"><div style="width:${Math.min(100, (a.holdT / C.avalanche.hold) * 100)}%"></div></div></div>`
        : `<div class="aval"><span>Avalanche</span><div class="bar"><div style="width:${(a.meter / a.need) * 100}%"></div></div></div>`;
    }
    const players = s.players.map((p) => `<div class="chip ${p.on ? '' : 'off'} ${s.phase === 'break' && p.ready ? 'rdy' : ''}"><i style="background:${p.color}"></i>${esc(p.name)}<b>🐟${p.fish}</b></div>`).join('');
    const cocoa = s.phase === 'wave' && s.cocoaLeft > 0 ? `<div class="cocoa">☕ Cocoa rush <b>${Math.ceil(s.cocoaLeft)}</b></div>` : '';
    hud.innerHTML = `<div class="top">${left}${mid}${right}</div>${cocoa}<div class="chips">${players}</div>${s.paused ? '<div class="paused">Paused</div>' : ''}`;
    for (const el of hud.querySelectorAll('canvas[data-type]')) {
      const k = el.getContext('2d');
      const r = C.enemies[el.dataset.type].r;
      const sc = Math.min(1, 26 / r);
      k.save(); k.translate(45, 50); k.scale(sc, sc); penguin(k, el.dataset.type, 0, 0, r, now(), 0); k.restore();
    }
  }

  function renderScreen() {
    const s = S;
    if (!s || !C) return;
    if (s.phase === 'lobby') {
      const diff = Object.entries(C.difficulty).map(([k, d], i) => `<span class="${s.difficulty === k ? 'on' : ''}">${i + 1} ${esc(d.label)}</span>`).join('');
      screen.className = 'lobby';
      screen.innerHTML = `
        <div class="panel">
          <h1 class="title">Frostbite <em>Fort</em></h1>
          <p class="sub">The penguins are back from the dead, and they want your igloo.</p>
          <ol class="how">
            <li><b>Build</b>: tap a numbered pad on your phone and buy a tower. Anyone can upgrade any tower.</li>
            <li><b>Throw</b>: tap the trail on your phone to lob snowballs at the horde yourself.</li>
            <li><b>Avalanche</b>: splat enough penguins, then everyone holds the big button together.</li>
          </ol>
          <p class="sub small">10 waves. One igloo. Survive the Thawed King.</p>
        </div>
        <div class="panel join">
          <div class="qr"><img src="qr.png" alt="Scan to join"></div>
          <div class="code">${esc(s.room)}</div>
          <div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div>
        </div>
        <div class="lobbyfoot">
          <div class="players">${s.players.length ? s.players.map((p) => `<div class="chip big"><i style="background:${p.color}"></i>${p.id === s.vip ? '👑 ' : ''}${esc(p.name)}</div>`).join('') : '<div class="muted">Scan the code to join</div>'}</div>
          <div class="diff">${diff}</div>
          <div class="muted">${s.players.length ? 'The 👑 VIP starts from their phone (or press Space)' : ''}</div>
        </div>`;
    } else if (s.phase === 'over' && s.result) {
      const r = s.result;
      const stars = r.won ? '★'.repeat(r.stars) + '<span class="dim">' + '★'.repeat(3 - r.stars) + '</span>' : '';
      screen.className = 'over ' + (r.won ? 'won' : 'lost');
      screen.innerHTML = `
        <div class="panel wide">
          <h1 class="title">${r.won ? 'The fort holds!' : 'The igloo has fallen'}</h1>
          <p class="sub">${r.won ? `All ${s.waves} waves beaten with ${r.hp} igloo left. Merry Christmas!` : `The penguins got in on wave ${r.wave} of ${s.waves}.`}</p>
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
    if (!C) return;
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
        fxs.push({ k: 'ball', from: [sx, sy], target: f.e, last: e ? [e.x, e.y] : [sx, sy], start: t, dur: Math.max(0.08, f.t) });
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
        fxs.push({ k: 'ring', x: f.x, y: f.y, r: f.r, start: t, dur: 0.45, color: '255,255,255' });
        burst(f.x, f.y, 18, '#FFFFFF', 260, 7);
        shake = Math.max(shake, 4);
        SFX.play('boom');
        break;
      case 'frost':
        fxs.push({ k: 'ring', x: S0[f.s][0], y: S0[f.s][1], r: C.towers.frost.levels[S?.towers[f.s]?.level || 0].range, start: t, dur: 0.5, color: '143,211,255' });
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
        burst(f.x, f.y, big ? 40 : 14, big ? '#C8D2B4' : '#EEF6FC', big ? 320 : 200, big ? 9 : 6);
        burst(f.x, f.y, big ? 12 : 4, '#6F8F4E', 150, 4);
        float(f.x, f.y - 20, `+${f.f}🐟`, '#FFD54A', big ? 40 : 24);
        SFX.play(big ? 'bigkill' : 'kill');
        SFX.play('coin');
        if (type === 'king') { shake = 22; showBanner('The King is down!', 'Finish the rest!', 2600, 'gold'); }
        break;
      }
      case 'bite':
        iglooShake = 0.5; flash = 0.35;
        float(C.igloo.x, C.igloo.y - 130, `-${f.n}`, '#FF5A5F', 44);
        burst(C.igloo.x - 40, C.igloo.y, 14, '#D6E8F5', 220, 7);
        SFX.play('bite');
        break;
      case 'build':
      case 'upgrade':
        burst(S0[f.s][0], S0[f.s][1], f.k === 'upgrade' ? 26 : 18, f.c, 220, 6);
        fxs.push({ k: 'ring', x: S0[f.s][0], y: S0[f.s][1], r: 70, start: t, dur: 0.5, color: '255,213,74' });
        SFX.play(f.k);
        break;
      case 'sell':
        burst(S0[f.s][0], S0[f.s][1], 14, '#FFFFFF', 160, 6);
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
        showBanner('Wave cleared!', `+${f.bonus}🐟 for everyone`, 2600, 'green');
        SFX.play('cleared');
        break;
      case 'avalanche':
        avalancheAt = t; shake = 30;
        showBanner('AVALANCHE!', '', 2000, 'white');
        SFX.play('avalanche');
        break;
      case 'cocoa':
        showBanner('Cocoa rush!', `${f.name} bought the whole fort a hot cocoa`, 2200, 'gold');
        SFX.play('upgrade');
        break;
      case 'win': SFX.play('win'); break;
      case 'lose': SFX.play('lose'); break;
    }
  }

  // ---------- drawing ----------
  const snow = Array.from({ length: 140 }, () => ({ x: Math.random() * 1600, y: Math.random() * 900, r: 1 + Math.random() * 3, v: 20 + Math.random() * 50, w: Math.random() * 6 }));
  let lastT = now();

  function frame() {
    requestAnimationFrame(frame);
    const t = now();
    const dt = Math.min(0.05, t - lastT);
    lastT = t;
    if (!C || !bg) return;
    c.save();
    if (shake > 0.3) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.9; } else shake = 0;
    c.drawImage(bg, 0, 0);

    const playing = S && (S.phase === 'break' || S.phase === 'wave');
    // pads and towers, back to front
    C.slots.forEach(([x, y], i) => {
      const tw = S && S.towers[i];
      if (tw) {
        const k = kick[i] ? Math.max(0, 1 - (t - kick[i]) / 0.15) : 0;
        if (tw.type === 'aurora') { const b = beams.find((bm) => bm[0] === i); const e = b && enemies.get(b[1]); if (e) aim[i] = Math.atan2(e.y - y, e.x - x); }
        tower(c, tw.type, tw.level, x, y, tw.color, aim[i] ?? -Math.PI / 2, t, k);
        if (S.cocoaLeft > 0 && S.phase === 'wave' && Math.random() < 0.08) parts.push({ x: x + (Math.random() - 0.5) * 30, y: y - 20, vx: 0, vy: -60, born: t, life: 0.9, size: 7, color: 'rgba(160,110,70,.55)', float: true });
      } else pad(c, x, y, i + 1, playing && S.phase === 'break');
    });

    // aurora beams
    for (const [s, id] of beams) {
      const e = enemies.get(id);
      if (!e) continue;
      const p = pos(e, t), [x, y] = C.slots[s];
      const lv = S?.towers[s]?.level || 0;
      const gr = c.createLinearGradient(x, y, p.x, p.y);
      gr.addColorStop(0, 'rgba(110,255,190,.95)'); gr.addColorStop(0.5, 'rgba(90,200,255,.9)'); gr.addColorStop(1, 'rgba(200,120,255,.95)');
      c.save(); c.shadowColor = '#7CFFD9'; c.shadowBlur = 18; c.strokeStyle = gr; c.lineCap = 'round';
      c.lineWidth = 6 + lv * 3 + Math.sin(t * 30) * 2;
      c.beginPath(); c.moveTo(x, y - 14);
      const mx = (x + p.x) / 2 + Math.sin(t * 9) * 12, my = (y + p.y) / 2 + Math.cos(t * 7) * 12;
      c.quadraticCurveTo(mx, my, p.x, p.y); c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
      c.restore();
      if (Math.random() < 0.3) burst(p.x, p.y, 1, '#B8FFE6', 80, 3, 0.4);
    }

    // penguins, sorted so the lower ones draw in front
    const list = [...enemies.values()].map((e) => ({ e, p: pos(e, t) })).sort((a, b) => a.p.y - b.p.y);
    for (const { e, p } of list) {
      const r = C.enemies[e.type].r * 1.35; // drawn a bit bigger than they hit, so they read from the couch
      const emerge = Math.max(0, Math.min(1, (p.x - 20) / 50)); // climbing out of the ice hole
      c.globalAlpha = emerge;
      penguin(c, e.type, p.x, p.y - r * 0.3, r * (0.6 + 0.4 * emerge), t, e.seed, e.flags, e.flip);
      c.globalAlpha = 1;
      if (e.hp < 100) {
        const w = Math.max(30, r * 2);
        c.fillStyle = 'rgba(14,42,71,.7)'; c.fillRect(p.x - w / 2 - 2, p.y - r * 1.75 - 2, w + 4, 8);
        c.fillStyle = e.type === 'king' ? '#B388FF' : e.hp > 50 ? '#7CD36B' : e.hp > 25 ? '#FFC93C' : '#FF5A5F';
        c.fillRect(p.x - w / 2, p.y - r * 1.75, (w * e.hp) / 100, 4);
      }
    }

    // igloo on top of the trail's end
    igloo(c, C.igloo, S ? S.igloo.hp : 30, S ? S.igloo.max : 30, t, iglooShake > 0 ? 10 : 0);
    iglooShake = Math.max(0, iglooShake - dt);

    // timed effects
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i];
      const a = (t - f.start) / f.dur;
      if (a >= 1) {
        if (f.k === 'lob') { fxs.push({ k: 'splat', x: f.to[0], y: f.to[1], start: t, dur: 0.6, color: f.color }); burst(f.to[0], f.to[1], 12, '#FFFFFF', 200, 6); }
        if (f.k === 'ball') burst(f.last[0], f.last[1], 5, '#FFFFFF', 120, 4, 0.4);
        fxs.splice(i, 1);
        continue;
      }
      if (f.k === 'ball') {
        const e = enemies.get(f.target);
        if (e) { const p = pos(e, t); f.last = [p.x, p.y - 8]; }
        const x = f.from[0] + (f.last[0] - f.from[0]) * a, y = f.from[1] + (f.last[1] - f.from[1]) * a;
        ART.circ(c, x, y, 7, '#FFFFFF'); c.strokeStyle = '#9DB8CF'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7, 0, 6.28); c.stroke();
      } else if (f.k === 'shell' || f.k === 'lob') {
        const [ax, ay] = f.from, [bx, by] = f.to;
        const x = ax + (bx - ax) * a, y = ay + (by - ay) * a;
        const h = Math.sin(a * Math.PI) * (f.k === 'shell' ? 220 : 160);
        ART.ell(c, x, y, 10, 4, 'rgba(30,50,80,.25)');
        const size = f.k === 'shell' ? 14 : 11;
        ART.circ(c, x, y - h, size, '#FFFFFF');
        c.lineWidth = 3; c.strokeStyle = f.k === 'lob' ? f.color : '#4A5868'; c.beginPath(); c.arc(x, y - h, size, 0, 6.28); c.stroke();
        if (f.k === 'shell') { c.globalAlpha = 0.25; ART.circ(c, bx, by, f.r * (0.4 + a * 0.6), '#FF5A5F'); c.globalAlpha = 1; }
      } else if (f.k === 'ring') {
        c.strokeStyle = `rgba(${f.color},${1 - a})`; c.lineWidth = 6 * (1 - a) + 1;
        c.beginPath(); c.arc(f.x, f.y, f.r * (0.3 + 0.7 * a), 0, 6.28); c.stroke();
      } else if (f.k === 'splat') {
        c.globalAlpha = 1 - a;
        ART.circ(c, f.x, f.y, 26 + a * 26, '#FFFFFF');
        c.lineWidth = 4; c.strokeStyle = f.color; c.beginPath(); c.arc(f.x, f.y, 26 + a * 30, 0, 6.28); c.stroke();
        c.globalAlpha = 1;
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
      ART.circ(c, p.x, p.y, p.size, p.color);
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
      c.lineWidth = 5; c.strokeStyle = 'rgba(14,42,71,.85)'; c.strokeText(f.text, f.x, f.y - age * 60);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - age * 60);
    }
    c.globalAlpha = 1;

    // avalanche: a wall of snow sweeping across
    const av = t - avalancheAt;
    if (av < 1.6) {
      const x = -400 + av * 1400;
      const gr = c.createLinearGradient(x - 500, 0, x + 120, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(x - 500, 0); c.lineTo(x + 40, 0);
      for (let y = 0; y <= 900; y += 45) c.lineTo(x + 60 + Math.sin(y * 0.04 + av * 10) * 50, y);
      c.lineTo(x - 500, 900); c.closePath(); c.fill();
      if (Math.random() < 0.8) burst(x + 40, Math.random() * 900, 3, '#FFFFFF', 300, 9);
    }

    // snowfall
    for (const f of snow) {
      f.y += f.v * dt; f.x += Math.sin(t + f.w) * 12 * dt;
      if (f.y > 905) { f.y = -5; f.x = Math.random() * 1600; }
      c.globalAlpha = 0.8; ART.circ(c, f.x, f.y, f.r, '#FFFFFF');
    }
    c.globalAlpha = 1;
    if (flash > 0) { c.fillStyle = `rgba(255,60,60,${flash * 0.5})`; c.fillRect(0, 0, 1600, 900); flash -= dt; }
    c.restore();
  }
  requestAnimationFrame(frame);
})();
