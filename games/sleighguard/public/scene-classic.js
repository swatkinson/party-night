// The regular theme's scenery for the TV: the skies of the four legs, the bullets, and the endings' sets.
// tv.js runs the show and calls these; scene-christmas.js is its twin, with the same parts.
(window.SG_SCENES ??= {}).classic = (kit) => {
  const { c, W, H, flakes, stars, layer, wave, scrollLayer, sprite, glow, drawSky: paintSky } = kit;
  const A = { ...window.SG_ART, ...window.SG_ART.themes.classic };
  const TAU = Math.PI * 2;
  const windows = (g, r, x, top, w, bottom, cols, chance, dx = 24, dy = 32, ww = 11, wh = 16) => {
    for (let wy = top + 16; wy < bottom - 20; wy += dy) for (let wx = x + 12; wx < x + w - 16; wx += dx) if (r() < chance) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(wx, wy, ww, wh); }
  };
  const poly = (g, pts, col) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = col; g.fill(); };
  // drawn wide of both edges so a scrolling layer joins up with itself
  const wrap = (x, half, draw) => { draw(x); if (x < half) draw(x + W); if (x > W - half) draw(x - W); };

  const LAYERS = {
    skyline: layer((g, r) => { // hazy towers, far away
      let x = 0;
      while (x < W) {
        const w = Math.min(W - x, 46 + r() * 70), h = 190 + r() * 250, top = H - 110 - h;
        const mg = g.createLinearGradient(0, top, 0, H); mg.addColorStop(0, '#6E3F7E'); mg.addColorStop(1, '#B4607F');
        g.fillStyle = mg; g.fillRect(x, top, w, H - top);
        const kind = r();
        if (kind < 0.25) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + w / 2, top - 44); g.lineTo(x + w, top); g.fill(); g.fillRect(x + w / 2 - 1.5, top - 84, 3, 50); }
        else if (kind < 0.45) { g.beginPath(); g.arc(x + w / 2, top, w / 2, Math.PI, 0); g.fill(); }
        else if (kind < 0.7) g.fillRect(x + w * 0.2, top - 22, w * 0.6, 24);
        windows(g, r, x, top, w, H, ['rgba(255,214,140,.55)', 'rgba(255,180,120,.4)'], 0.35, 15, 22, 6, 9);
        x += w;
      }
    }),
    city: layer((g, r) => { // the streets below
      const signs = [['PIZZA', '#FFB938'], ['COO!', '#5FD3D8'], ['24 HR', '#FF7A9A'], ['SLICES', '#FFB938']];
      let x = 0, n = 0;
      while (x < W) {
        const w = Math.min(W - x, 110 + r() * 90), h = 90 + r() * 150, top = H - h;
        g.fillStyle = ['#35204F', '#2E1B49', '#412557'][n % 3]; g.fillRect(x, top, w, h);
        g.fillStyle = '#573468'; g.fillRect(x - 3, top - 5, w + 6, 9);
        if (n % 4 === 1) { // water tower
          const q = x + w * 0.5; g.fillStyle = '#241338'; g.fillRect(q - 20, top - 32, 4, 30); g.fillRect(q + 16, top - 32, 4, 30); g.fillStyle = '#6B4058'; g.fillRect(q - 24, top - 74, 48, 44); poly(g, [q - 28, top - 74, q, top - 96, q + 28, top - 74], '#241338');
        } else if (n % 2 === 0 && w > 130) { // a neon sign on stilts
          const [txt, col] = signs[(n / 2) % signs.length], q = x + w / 2;
          g.fillStyle = '#1E0F30'; g.fillRect(q - 42, top - 20, 4, 20); g.fillRect(q + 38, top - 20, 4, 20); A.roundRect(g, q - 58, top - 62, 116, 44, 8); g.fill();
          g.lineWidth = 3; g.strokeStyle = col; g.stroke(); g.font = '900 25px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = col; g.fillText(txt, q, top - 31);
        } else { g.fillStyle = '#241338'; g.fillRect(x + w * 0.7, top - 46, 3, 44); g.fillRect(x + w * 0.7 - 12, top - 40, 27, 3); g.fillRect(x + w * 0.2, top - 20, 26, 18); }
        windows(g, r, x, top, w, H, ['#C9925A', '#B8743F', '#A8625A', '#5F93A6'], 0.55);
        x += w + (r() < 0.3 ? 0 : 6); n += 1;
      }
    }),
    clouds: layer((g, r) => { for (let i = 0; i < 34; i++) { const s = 60 + r() * 90, y = 40 + r() * 330, col = `rgba(${20 + r() * 26},${40 + r() * 26},${56 + r() * 24},.34)`; wrap(r() * W, s * 2, (x) => { A.ell(g, x, y, s * 2, s * 0.55); g.fillStyle = col; g.fill(); }); } }),
    puffs: layer((g, r) => { for (let i = 0; i < 9; i++) { const y = 90 + r() * 330, s = 26 + r() * 26; wrap(r() * W, 160, (x) => { g.fillStyle = 'rgba(255,214,190,.3)'; for (const [dx, k] of [[-1.7, 0.6], [-0.7, 0.95], [0.5, 1], [1.6, 0.65]]) { A.ell(g, x + dx * s, y - k * s * 0.3, s * 1.1, s * k * 0.55); g.fill(); } }); } }),
    coast: layer((g, r) => { // the headland, its harbour town and the lighthouse
      const y = (x) => 610 + wave(x, [[34, 1, 1.2], [18, 3, 0.4], [7, 9, 2]]);
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y(x)); g.lineTo(W, H); g.closePath(); g.fillStyle = '#1B3644'; g.fill();
      for (let i = 0; i < 26; i++) { const x = 760 + i * 24 + r() * 10, b = y(x) + 4, h = 20 + r() * 26; g.fillStyle = '#13293A'; g.fillRect(x, b - h, 21, h + 20); poly(g, [x - 3, b - h, x + 10, b - h - 13, x + 24, b - h], '#0F2130'); if (r() < 0.7) { g.fillStyle = '#FFC867'; g.fillRect(x + 6, b - h + 7, 6, 8); } }
      const lx = 330, ly = y(330); poly(g, [lx - 17, ly + 10, lx - 11, ly - 118, lx + 11, ly - 118, lx + 17, ly + 10], '#D8CDB8'); poly(g, [lx - 15, ly - 28, lx - 13, ly - 62, lx + 13, ly - 62, lx + 15, ly - 28], '#C75A3A');
      g.fillStyle = '#0F2130'; g.fillRect(lx - 16, ly - 122, 32, 5); g.fillStyle = '#FFE7A0'; g.fillRect(lx - 8, ly - 142, 16, 20); poly(g, [lx - 13, ly - 142, lx, ly - 160, lx + 13, ly - 142], '#C75A3A');
    }),
    roofs: layer((g, r) => { // terracotta, washing lines, aerials and one cat
      let x = 0, n = 0; const tops = [];
      while (x < W) {
        const w = Math.min(W - x, 150 + r() * 90), h = 110 + r() * 90, top = H - h, wall = ['#6A3B52', '#58406E', '#7A4A4A', '#43476E'][n % 4];
        g.fillStyle = wall; g.fillRect(x, top, w, h);
        const peak = 48 + r() * 26;
        g.beginPath(); g.moveTo(x - 8, top + 4); g.lineTo(x + w * 0.22, top - peak); g.lineTo(x + w * 0.78, top - peak); g.lineTo(x + w + 8, top + 4); g.closePath();
        g.fillStyle = ['#C2573A', '#A94832', '#CE6A3E'][n % 3]; g.fill();
        g.save(); g.clip(); g.lineWidth = 2; g.strokeStyle = 'rgba(70,20,20,.4)'; for (let k = 0; k < 5; k++) for (let q = x - 10; q < x + w + 10; q += 15) { g.beginPath(); g.arc(q + (k % 2) * 7.5, top - peak + k * 16, 7.5, 0, Math.PI); g.stroke(); } g.restore();
        g.fillStyle = '#4A2A3A'; g.fillRect(x + w * 0.6, top - peak - 30, 22, 36); g.fillStyle = '#C2573A'; g.fillRect(x + w * 0.6 - 3, top - peak - 35, 28, 8);
        if (n % 3 === 0) { const q = x + w * 0.34, b = top - peak; g.lineWidth = 3; g.strokeStyle = '#20183A'; g.beginPath(); g.moveTo(q, b); g.lineTo(q, b - 56); g.moveTo(q - 20, b - 50); g.lineTo(q + 20, b - 50); g.moveTo(q - 14, b - 38); g.lineTo(q + 14, b - 38); g.stroke(); }
        if (n === 2) { const q = x + w * 0.42, b = top - peak; g.fillStyle = '#17122A'; A.ell(g, q, b - 12, 11, 14); g.fill(); A.circ(g, q + 6, b - 29, 9); g.fill(); poly(g, [q - 2, b - 32, q, b - 44, q + 6, b - 36], '#17122A'); poly(g, [q + 7, b - 37, q + 13, b - 44, q + 14, b - 32], '#17122A'); g.beginPath(); g.moveTo(q - 8, b - 4); g.quadraticCurveTo(q - 28, b - 8, q - 22, b - 28); g.lineWidth = 5; g.strokeStyle = '#17122A'; g.stroke(); g.fillStyle = '#FFE36A'; A.circ(g, q + 4, b - 30, 1.8); g.fill(); A.circ(g, q + 11, b - 30, 1.8); g.fill(); }
        windows(g, r, x, top + 8, w, H, ['#D9A35F', '#C4803F', '#2A2040'], 0.8, 36, 44, 17, 24);
        tops.push([x + w / 2, top - peak]); x += w + 4; n += 1;
      }
      for (let i = 0; i + 1 < tops.length; i += 2) { // washing
        const [x1, y1] = tops[i], [x2, y2] = tops[i + 1]; const at = (k) => [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k - 24 + Math.sin(k * Math.PI) * 22];
        g.lineWidth = 2; g.strokeStyle = '#D8CDE8'; g.beginPath(); for (let k = 0; k <= 1.001; k += 0.1) g.lineTo(...at(k)); g.stroke();
        [0.22, 0.4, 0.58, 0.76].forEach((k, j) => { const [q, b] = at(k); g.fillStyle = ['#F4EAD6', '#5FB7C4', '#F2A93C', '#E88BA0'][(i + j) % 4]; if (j % 2) g.fillRect(q - 9, b, 18, 26); else poly(g, [q - 16, b + 3, q - 8, b, q + 8, b, q + 16, b + 3, q + 13, b + 12, q + 8, b + 10, q + 8, b + 28, q - 8, b + 28, q - 8, b + 10, q - 13, b + 12], g.fillStyle); });
      }
    }),
    cannery: layer((g, r) => { // the Baron's juice works, with palms he had shipped in
      let x = 0, n = 0;
      while (x < W) {
        const w = Math.min(W - x, 130 + r() * 110), h = 100 + r() * 120, top = H - h; g.fillStyle = '#240C30';
        if (n % 3 === 1) { // storage tank with a gauge of juice
          A.roundRect(g, x + 8, top - 40, w - 16, h + 60, 26); g.fill(); A.roundRect(g, x + w * 0.36, top, w * 0.28, h * 0.6, 8); g.fillStyle = '#3E1748'; g.fill(); g.fillStyle = '#FFC22E'; g.fillRect(x + w * 0.36 + 5, top + h * 0.22, w * 0.28 - 10, h * 0.38 - 5);
        } else {
          g.fillRect(x, top, w, h); for (let k = 0; k < 3; k++) poly(g, [x + (w * k) / 3, top + 1, x + (w * k) / 3, top - 32, x + (w * (k + 1)) / 3, top + 1], '#240C30');
          g.fillRect(x + w * 0.7, top - 150 - r() * 50, 20, 170); g.fillRect(x + w * 0.7 - 5, top - 156, 30, 9);
          windows(g, r, x, top, w, H, ['#B87A2A', '#A8501F'], 0.5, 28, 32, 15, 11);
        }
        if (n % 2 === 0) { const q = x + w * 0.2, b = top - 74; g.lineWidth = 7; g.strokeStyle = '#180722'; g.beginPath(); g.moveTo(q - 8, H); g.quadraticCurveTo(q + 14, top, q, b); g.stroke(); for (let k = 0; k < 7; k++) { const a = -Math.PI * (0.02 + k * 0.16); g.beginPath(); g.moveTo(q, b); g.quadraticCurveTo(q + Math.cos(a) * 36, b + Math.sin(a) * 44 - 12, q + Math.cos(a) * 64, b + Math.sin(a) * 30 + 20); g.quadraticCurveTo(q + Math.cos(a) * 26, b + Math.sin(a) * 26, q, b); g.fillStyle = '#180722'; g.fill(); } }
        x += w + 4; n += 1;
      }
    }),
  };
  const SKIES = [
    ['#2C2A72', '#C2568A', '#FFB066'],
    ['#0E1C2A', '#24485A', '#5B8A8E'],
    ['#0D1236', '#332C6A', '#8A5478'],
    ['#1C0A30', '#7A2358', '#F59A32'],
    ['#4AA0D8', '#FFC9A0', '#FFF0C4'],
  ];
  const drawSky = (kind, mix) => paintSky(SKIES[kind], mix);

  // paper menus and gusts whipping past: this van is moving
  function gusts(t, n, wind, alpha) {
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const f = flakes[i]; const x = ((f.x - t * wind * (0.7 + f.v)) % (W + 300) + W + 300) % (W + 300) - 150; c.lineWidth = f.s * 0.7; c.strokeStyle = `rgba(255,240,225,${alpha * (0.4 + f.v * 0.6)})`; c.beginPath(); c.moveTo(x, f.y * 0.86); c.lineTo(x + 40 + f.s * 34, f.y * 0.86); c.stroke(); }
  }
  function sea(t, spd) {
    for (const [y, amp, len, sp, col, foam] of [[690, 14, 210, 90, '#1D4A5A', 'rgba(190,230,230,.25)'], [752, 20, 270, 170, '#17394A', 'rgba(200,236,236,.4)'], [826, 24, 330, 280, '#0F2A3A', 'rgba(220,244,244,.5)']]) {
      const at = (x) => { const p = ((x + t * sp * spd) / len) * Math.PI; return y - Math.abs(Math.sin(p)) * amp; };
      c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, at(x)); c.lineTo(W, H); c.closePath(); c.fillStyle = col; c.fill();
      c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, at(x)); c.lineWidth = 3.5; c.strokeStyle = foam; c.stroke();
    }
  }
  function drawWorld(kind, t, opts = {}) {
    const dawn = opts.dawn || 0, spd = opts.speed ?? 1;
    drawSky(kind);
    if (dawn) drawSky(4, dawn);
    if (kind === 2 || kind === 3) for (const s of stars) { c.globalAlpha = (kind === 3 ? 0.3 : 0.9) * (0.5 + 0.5 * Math.sin(t * 2 + s.p)) * (1 - dawn); c.fillStyle = kind === 3 ? '#FFD9A0' : '#FFFFFF'; c.fillRect(s.x, s.y, s.s, s.s); }
    c.globalAlpha = 1;
    if (dawn) { const sy = 760 - dawn * 300; const sg = c.createRadialGradient(1250, sy, 10, 1250, sy, 280); sg.addColorStop(0, 'rgba(255,250,215,1)'); sg.addColorStop(0.25, 'rgba(255,222,130,.8)'); sg.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H); }
    else if (kind === 0) { // a sun going down like a slow tomato
      const sg = c.createRadialGradient(1190, 430, 60, 1190, 430, 420); sg.addColorStop(0, 'rgba(255,220,130,.75)'); sg.addColorStop(1, 'rgba(255,150,100,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H);
      const dg = c.createLinearGradient(0, 320, 0, 540); dg.addColorStop(0, '#FFEFA8'); dg.addColorStop(1, '#FF8A4E'); A.circ(c, 1190, 430, 108); c.fillStyle = dg; c.fill();
    } else if (kind === 2) { c.fillStyle = '#FFE9BC'; A.circ(c, 1280, 150, 64); c.fill(); c.fillStyle = 'rgba(214,160,90,.55)'; for (const [x, y, r] of [[1302, 138, 12], [1262, 172, 9], [1268, 122, 7], [1306, 178, 6]]) { A.circ(c, x, y, r); c.fill(); } }
    else if (kind === 3) { // even the moon has been cored
      A.ell(c, 1290, 150, 58, 58); c.lineWidth = 36; c.strokeStyle = '#FFCB3E'; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(190,100,10,.5)'; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(1290 + Math.cos(a) * 46, 150 + Math.sin(a) * 46); c.lineTo(1290 + Math.cos(a) * 70, 150 + Math.sin(a) * 70); c.stroke(); }
    }
    if (kind === 0) {
      scrollLayer(LAYERS.puffs, 18 * spd, t, 0, 0.9); scrollLayer(LAYERS.skyline, 30 * spd, t, 40, dawn ? 0.7 : 1); scrollLayer(LAYERS.city, 90 * spd, t);
      if (dawn) { const hg = c.createLinearGradient(0, 480, 0, H); hg.addColorStop(0, 'rgba(255,214,170,0)'); hg.addColorStop(1, `rgba(255,190,140,${0.45 * dawn})`); c.fillStyle = hg; c.fillRect(0, 480, W, H - 480); }
      gusts(t, 34, 420 * spd, 0.32);
    } else if (kind === 1) {
      const cycle = t % 9; // a flash of lightning now and then, kept gentle
      if (cycle < 0.5) { const k = 1 - cycle / 0.5, bx = 300 + (Math.floor(t / 9) * 377) % 1000, r = kit.seeded(Math.floor(t / 9) + 5); c.fillStyle = `rgba(190,225,240,${0.16 * k})`; c.fillRect(0, 0, W, H); const pts = [bx, -10]; for (let i = 1; i < 8; i++) pts.push(bx + (r() - 0.5) * 120, i * 82); c.globalAlpha = k; A.line(c, pts, 9, 'rgba(170,220,255,.35)'); A.line(c, pts, 3.5, '#F2FBFF'); c.globalAlpha = 1; }
      scrollLayer(LAYERS.coast, 26 * spd, t, 30);
      const lx = ((330 - t * 26 * spd) % W + W) % W; c.save(); c.translate(lx, 30 + 470); c.rotate(Math.sin(t * 0.7) * 0.5 - 0.15); const bg = c.createLinearGradient(0, 0, 720, 0); bg.addColorStop(0, 'rgba(255,238,170,.5)'); bg.addColorStop(1, 'rgba(255,238,170,0)'); poly(c, [0, -5, 720, -80, 720, 80, 0, 5], bg); c.restore();
      sea(t, spd); scrollLayer(LAYERS.clouds, 260 * spd, t);
      c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = 'rgba(180,222,235,.42)'; c.beginPath(); // rain
      for (const f of flakes) { const x = ((f.x - t * 520 * f.v) % W + W) % W, y = ((f.y + t * 1150 * f.v) % H + H) % H, l = 12 + f.s * 7; c.moveTo(x, y); c.lineTo(x - l * 0.45, y + l); } c.stroke();
    } else if (kind === 2) { scrollLayer(LAYERS.skyline, 25 * spd, t, 70, 0.45); scrollLayer(LAYERS.roofs, 110 * spd, t); gusts(t, 26, 420 * spd, 0.24); }
    else {
      scrollLayer(LAYERS.cannery, 70 * spd, t, 20, 0.55); scrollLayer(LAYERS.cannery, 140 * spd, t + 3.3, 40);
      const fg = c.createLinearGradient(0, 520, 0, H); fg.addColorStop(0, 'rgba(255,180,40,0)'); fg.addColorStop(1, 'rgba(255,180,40,.28)'); c.fillStyle = fg; c.fillRect(0, 520, W, 380);
      for (let i = 0; i < 46; i++) { const f = flakes[i], x = ((f.x - t * 90 * f.v) % W + W) % W, y = ((f.y - t * 60 * f.v) % H + H) % H; A.circ(c, x, y, f.s * 2.1); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,214,110,.5)'; c.stroke(); } // juice bubbles
    }
  }

  const BULLETS = {
    1: sprite(10, (g, r) => { glow(g, r, 'rgba(255,190,30,.95)'); g.beginPath(); g.moveTo(-r * 1.1, -r * 0.65); g.quadraticCurveTo(0, -r * 1.35, r * 1.1, -r * 0.65); g.lineTo(r * 0.55, r); g.lineTo(-r * 0.55, r); g.closePath(); g.fillStyle = '#FFE24A'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#7A3208'; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#D98A10'; g.beginPath(); g.moveTo(-3, -4); g.lineTo(-2, 5); g.moveTo(3, -4); g.lineTo(2, 5); g.stroke(); }),
    2: sprite(13, (g, r) => { glow(g, r, 'rgba(120,235,255,.85)'); A.circ(g, 0, 0, r); g.fillStyle = '#C9F6FF'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0F7FA0'; g.stroke(); A.circ(g, -4, -4, 3.6); g.fillStyle = '#FFFFFF'; g.fill(); A.circ(g, 5, 4, 2); g.fill(); }),
    3: sprite(8, (g, r) => { glow(g, r, 'rgba(255,110,20,1)'); A.circ(g, 0, 0, r); g.fillStyle = '#FFF0A0'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#F0601A'; g.stroke(); }),
    4: sprite(9, (g, r) => { glow(g, r, 'rgba(255,50,40,1)'); g.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 2 ? r * 0.72 : r * 1.2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = '#FFC9B0'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#D8201A'; g.stroke(); A.circ(g, 0, 0, 3); g.fillStyle = '#D8201A'; g.fill(); }),
  };

  // the Dough Dome: a stretchy bubble of pizza dough
  function shield(x, y, t) {
    const g = c.createRadialGradient(x - 20, y - 26, 8, x, y, 66); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(0.72, 'rgba(255,226,168,.14)'); g.addColorStop(1, 'rgba(255,214,140,.62)');
    c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, r = 62 + Math.sin(a * 5 + t * 5) * 1.8; c.lineTo(x + Math.cos(a) * r, y - 4 + Math.sin(a) * r); } c.closePath(); c.fillStyle = g; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,240,208,.92)'; c.stroke();
    A.line(c, [x - 40, y - 34, x - 28, y - 46], 6, 'rgba(255,255,255,.75)'); for (let i = 0; i < 5; i++) { const a = t * 0.8 + i * 1.3; A.circ(c, x + Math.cos(a) * 50, y - 4 + Math.sin(a) * 50, 3); c.fillStyle = 'rgba(210,150,80,.55)'; c.fill(); }
  }
  // a slice of pepperoni on a hot streak; (x, y) is its tip
  function shot(x, y, vy, col) { A.line(c, [x - 30, y - vy * 0.028, x - 5, y - vy * 0.004], 6, col); A.circ(c, x - 3, y, 6); c.fillStyle = col; c.fill(); A.circ(c, x - 3, y, 3.4); c.fillStyle = '#FFFFFF'; c.fill(); }
  // an empty box tumbling out of the van
  function debris(col) { c.fillStyle = '#F6EAD2'; c.fillRect(-13, -4, 26, 8); c.fillStyle = col; c.fillRect(-13, -6, 26, 3); A.circ(c, 0, -4.5, 2); c.fillStyle = '#FFFFFF'; c.fill(); }

  // Nonna bails out under a tablecloth
  function falling(t, fall, x, y) {
    if (fall <= 0.6) return {};
    const k = fall - 0.6, nx = x + 24 + k * 34 + Math.sin(k * 2.4) * 26, ny = y - 76 - fall * fall * 55 + 0.36 * 55 - 60 + k * 62, open = Math.min(1, k * 2.2);
    c.save(); c.translate(nx, ny); c.rotate(Math.sin(k * 2.4) * 0.14);
    for (const sx of [-1, -0.35, 0.35, 1]) A.line(c, [sx * 58 * open, -74, sx * 14, 14], 1.8, '#FFF6E2');
    const cloth = () => { c.beginPath(); c.moveTo(-66 * open, -70); c.quadraticCurveTo(-60 * open, -128 * open - 10, 0, -132 * open); c.quadraticCurveTo(60 * open, -128 * open - 10, 66 * open, -70); c.quadraticCurveTo(48 * open, -84, 33 * open, -72); c.quadraticCurveTo(16 * open, -86, 0, -73); c.quadraticCurveTo(-16 * open, -86, -33 * open, -72); c.quadraticCurveTo(-48 * open, -84, -66 * open, -70); c.closePath(); };
    cloth(); c.fillStyle = '#FFF6E2'; c.fill(); c.save(); c.clip(); c.fillStyle = '#D8402C'; for (let i = -5; i < 5; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) c.fillRect(i * 14, -136 + j * 13, 14, 13); c.restore();
    A.drawNonna(c, t, { wince: true, wave: true });
    c.restore();
    return { empty: true };
  }

  // the memorial: a drizzly rooftop, a good tablecloth, and what is left of Margherita
  function memorial(t, et, f) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9A9DAE'); g.addColorStop(0.65, '#C9C6CC'); g.addColorStop(1, '#DDD3CC'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    scrollLayer(LAYERS.skyline, 0, 0, 130, 0.16);
    c.fillStyle = '#8E8A98'; c.fillRect(0, 690, W, 210); c.fillStyle = '#A5A1AC'; c.fillRect(0, 678, W, 18); c.lineWidth = 2; c.strokeStyle = 'rgba(70,64,84,.22)'; c.beginPath(); for (let y = 740; y < H; y += 46) { c.moveTo(0, y); c.lineTo(W, y); } for (let x = -200; x < W + 200; x += 130) { c.moveTo(800 + (x - 800) * 0.8, 696); c.lineTo(800 + (x - 800) * 1.3, H); } c.stroke();
    for (const [x, y, rx] of [[360, 846, 130], [1230, 868, 150], [820, 872, 90]]) { A.ell(c, x, y, rx, 13); c.fillStyle = 'rgba(210,222,235,.5)'; c.fill(); } // puddles
    // the table
    c.fillStyle = 'rgba(50,40,60,.22)'; A.ell(c, 810, 806, 190, 20); c.fill();
    const cloth = () => { c.beginPath(); c.moveTo(640, 668); c.lineTo(980, 668); c.lineTo(1000, 780); for (let i = 0; i < 6; i++) c.quadraticCurveTo(1000 - i * 63 - 32, 804, 1000 - (i + 1) * 63.4, 780); c.closePath(); };
    cloth(); c.fillStyle = '#F6EFE2'; c.fill(); c.save(); c.clip(); c.fillStyle = 'rgba(178,58,44,.72)'; for (let i = 0; i < 20; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) c.fillRect(615 + i * 20, 668 + j * 17, 20, 17); c.fillStyle = 'rgba(60,40,60,.12)'; for (let i = 0; i < 6; i++) c.fillRect(640 + i * 63, 668, 16, 130); c.restore();
    A.ell(c, 810, 668, 172, 17); c.fillStyle = '#FFF8EC'; c.fill();
    // the open box, the cold pizza, one last curl of steam that never comes
    poly(c, [728, 652, 744, 566, 876, 566, 892, 652], '#E3D2B2'); poly(c, [738, 646, 751, 574, 869, 574, 882, 646], '#D2BC96'); poly(c, [716, 652, 904, 652, 890, 672, 730, 672], '#F0E2C6');
    A.ell(c, 810, 652, 76, 13); c.fillStyle = '#A06A3A'; c.fill(); A.ell(c, 810, 650, 66, 10); c.fillStyle = '#D9BC74'; c.fill();
    for (const [x, y] of [[772, 650], [798, 646], [828, 652], [850, 648], [812, 656]]) { A.ell(c, x, y, 8, 3.4); c.fillStyle = '#9A4A3C'; c.fill(); } for (const [x, y] of [[786, 654], [838, 645]]) { A.ell(c, x, y, 6, 2.4, 0.4); c.fillStyle = '#5C7048'; c.fill(); }
    // her portrait, in better days
    c.save(); c.translate(810, 608); c.rotate(-0.03); A.roundRect(c, -31, -33, 62, 62, 4); c.fillStyle = '#7A5A2C'; c.fill(); c.fillStyle = '#FFF6E2'; c.fillRect(-25, -27, 50, 50); A.circ(c, 0, -2, 20); c.fillStyle = '#C77B30'; c.fill(); A.circ(c, 0, -2, 16.5); c.fillStyle = '#FFCB4A'; c.fill(); for (const [x, y] of [[-7, -8], [6, -7], [0, 5], [9, 4], [-9, 4]]) { A.circ(c, x, y, 2.7); c.fillStyle = '#D8402C'; c.fill(); } A.line(c, [12, -33, 31, -14], 7, '#2A2430', 'butt'); c.restore();
    for (const x of [676, 944]) { c.fillStyle = '#F4ECDC'; c.fillRect(x - 6, 616, 12, 50); A.ell(c, x, 666, 16, 5); c.fillStyle = '#9A7A3A'; c.fill(); const fl = Math.sin(t * 9 + x) * 2; const cg = c.createRadialGradient(x, 604, 2, x, 604, 40); cg.addColorStop(0, 'rgba(255,220,130,.7)'); cg.addColorStop(1, 'rgba(255,220,130,0)'); A.circ(c, x, 604, 40); c.fillStyle = cg; c.fill(); c.beginPath(); c.moveTo(x - 5, 612); c.quadraticCurveTo(x - 6, 602, x + fl, 592); c.quadraticCurveTo(x + 6, 602, x + 5, 612); c.fillStyle = '#FFB23A'; c.fill(); }
    // Nonna, unharmed, and extremely disappointed
    c.save(); c.translate(560, 660 + Math.sin(t * 1.4) * 2); c.scale(1.7, 1.7); A.line(c, [-9, 40, -9, 78], 9, '#4A3A52'); A.line(c, [8, 40, 8, 78], 9, '#4A3A52'); poly(c, [-20, 36, 20, 36, 25, 66, -25, 66], '#20808D'); poly(c, [-9, 34, 15, 34, 18, 60, -10, 60], '#FFF3DC'); A.ell(c, -5, 79, 9, 4); c.fillStyle = '#2A2430'; c.fill(); A.ell(c, 12, 79, 9, 4); c.fill(); A.drawNonna(c, t, { wince: true, mourn: true }); c.restore();
    // the escort, heads down; a tear for each
    const ps = (f.p || []).slice(0, 8);
    ps.forEach((p, i) => {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = 800 + side * (side < 0 ? 370 + k * 115 : 300 + k * 120), y = 730 + k * 20;
      c.fillStyle = 'rgba(50,40,60,.2)'; A.ell(c, x, y + 38, 46, 8); c.fill();
      c.save(); c.translate(x, y); c.scale(-side, 1); c.scale(0.95, 0.95); A.drawRider(c, p[5], 0, { still: true }); c.restore();
      const ty = (et * 60 + i * 40) % 60; c.fillStyle = 'rgba(60,140,235,.9)'; A.circ(c, x - side * 2, y - 38 + ty * 0.6, 3.5); c.fill();
    });
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(96,110,140,.32)'; c.beginPath(); for (let i = 0; i < 110; i++) { const fl = flakes[i], x = ((fl.x - t * 40) % W + W) % W, y = (fl.y + t * 620 * fl.v) % H; c.moveTo(x, y); c.lineTo(x - 3, y + 16); } c.stroke();
  }

  // the party that ordered the pizza rises into view below the victory lap
  const GUESTS = Array.from({ length: 11 }, (_, i) => ({ x: 830 + i * 66, skin: ['#EDB78C', '#A86B45', '#F4CDA4', '#7E4E34', '#D99A6C'][i % 5], top: ['#F2A93C', '#3A8DDE', '#B0479E', '#20808D', '#F5821F', '#E88BA0'][i % 6], hair: ['#3A2418', '#1A1420', '#C98A3A', '#6A3A24'][i % 4], p: i * 1.7 }));
  function finale(t, et) {
    const k = Math.min(1, Math.max(0, (et - 3.2) / 1.6)); if (!k) return;
    c.save(); c.translate(0, (1 - k) * (1 - k) * 330);
    const wall = c.createLinearGradient(0, 760, 0, H); wall.addColorStop(0, '#B4573E'); wall.addColorStop(1, '#7E3530'); c.fillStyle = wall; c.fillRect(740, 790, 900, 130); c.fillStyle = '#E5B98E'; c.fillRect(728, 778, 900, 16); c.lineWidth = 2; c.strokeStyle = 'rgba(70,20,20,.35)'; c.beginPath(); for (let y = 812; y < H; y += 22) { c.moveTo(740, y); c.lineTo(W, y); for (let x = 740 + ((y / 22) % 2 ? 22 : 0); x < W; x += 44) { c.moveTo(x, y); c.lineTo(x, y + 22); } } c.stroke();
    A.line(c, [770, 778, 770, 606], 6, '#5F3A2A'); A.line(c, [1570, 778, 1570, 606], 6, '#5F3A2A'); // bunting
    const sag = (q) => 612 + Math.sin(((q - 770) / 800) * Math.PI) * 52; c.beginPath(); for (let x = 770; x <= 1570; x += 20) c.lineTo(x, sag(x)); c.lineWidth = 3; c.strokeStyle = '#FFF6E2'; c.stroke();
    for (let i = 0; i < 19; i++) { const x = 794 + i * 41; poly(c, [x - 13, sag(x), x + 13, sag(x), x + Math.sin(t * 4 + i) * 3, sag(x) + 27], ['#F7C62F', '#20808D', '#F5821F', '#FFF6E2', '#B0479E'][i % 5]); }
    for (const q of GUESTS) {
      const hop = Math.abs(Math.sin(t * 5 + q.p)) * 15, y = 716 - hop, w = Math.sin(t * 9 + q.p) * 0.35;
      for (const s of [-1, 1]) A.line(c, [q.x + s * 13, y + 26, q.x + s * (24 + w * 6), y - 2, q.x + s * (19 - w * 14), y - 27], 8, q.skin);
      A.roundRect(c, q.x - 17, y + 17, 34, 62, 12); c.fillStyle = q.top; c.fill(); A.circ(c, q.x, y, 15); c.fillStyle = q.skin; c.fill();
      c.beginPath(); c.arc(q.x, y - 2, 15.5, Math.PI * 0.98, Math.PI * 0.02); c.closePath(); c.fillStyle = q.hair; c.fill(); poly(c, [q.x - 8, y - 15, q.x + 8, y - 15, q.x + 1, y - 38], ['#5FD3D8', '#F7C62F', '#FF8FB0'][Math.floor(q.p) % 3]);
      A.circ(c, q.x - 5, y + 3, 1.8); c.fillStyle = '#1A1420'; c.fill(); A.circ(c, q.x + 5, y + 3, 1.8); c.fill(); c.beginPath(); c.arc(q.x, y + 6, 4.5, 0, Math.PI); c.fillStyle = '#7A2430'; c.fill();
    }
    c.fillStyle = '#E5B98E'; c.fillRect(740, 778, 900, 14);
    c.restore();
  }

  return {
    world: drawWorld, bullets: BULLETS, shield, shot, debris, memorial, falling, finale,
    debrisCols: ['#D8402C', '#20808D', '#F2A93C', '#7A3FA8'],
    defuseCols: ['#C9824E', '#FFE9BD', '#FF6A3A'], burstCol: '#FF4A2A', blockCol: 'rgba(255,232,180,1)', diveCol: '#D9903F', stackSmoke: 'rgba(255,226,170,',
    fireworkCols: [['#FFC93A', '#FFFFFF'], ['#5FD3D8', '#FFF0C4'], ['#FF7A4A', '#F7A0D8']],
    lastWords: { w: 250, font: 'italic 900 32px Georgia, serif' },
    cheer: { w: 278, col: '#B23222', sfx: 'horn' },
  };
};
