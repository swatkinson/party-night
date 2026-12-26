// Christmas mode's scenery for the TV: the skies of the four legs, the bullets, and the endings' sets.
// tv.js runs the show and calls these; scene-classic.js is its twin, with the same parts.
(window.SG_SCENES ??= {}).christmas = (kit) => {
  const { c, W, H, flakes, stars, layer, wave, scrollLayer, sprite, glow, drawSky: paintSky } = kit;
  const A = { ...window.SG_ART, ...window.SG_ART.themes.christmas };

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
  const SKIES = [
    ['#070B2C', '#1B2A66', '#3A4E8E'],
    ['#151B2B', '#2E3850', '#56627E'],
    ['#0A0A24', '#2A2050', '#5A3A66'],
    ['#14030A', '#3D0E14', '#7A2412'],
    ['#2A3F7E', '#E58A86', '#FFD49A'],
  ];
  const drawSky = (kind, t, mix) => paintSky(SKIES[kind], mix);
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

  const BULLETS = {
    1: sprite(10, (g, r) => { glow(g, r, 'rgba(255,120,30,.9)'); A.circ(g, 0, 0, r); g.fillStyle = '#2A2228'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#FF8A2A'; g.stroke(); A.circ(g, -3, -3, 3); g.fillStyle = '#FFB060'; g.fill(); }),
    2: sprite(13, (g, r) => { glow(g, r, 'rgba(140,200,255,.8)'); A.circ(g, 0, 0, r); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#5AA8FF'; g.stroke(); }),
    3: sprite(8, (g, r) => { glow(g, r, 'rgba(255,90,20,1)'); A.circ(g, 0, 0, r); g.fillStyle = '#FFE14A'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#FF4A1A'; g.stroke(); }),
    4: sprite(9, (g, r) => { glow(g, r, 'rgba(255,60,180,1)'); g.beginPath(); g.moveTo(0, -r * 1.2); g.lineTo(r, 0); g.lineTo(0, r * 1.2); g.lineTo(-r, 0); g.closePath(); g.fillStyle = '#FFC2EC'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#FF2AA0'; g.stroke(); }),
  };

  // the snow globe shield
  function shield(x, y, t) {
    const g = c.createRadialGradient(x - 20, y - 24, 8, x, y, 64);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.7, 'rgba(150,220,255,.14)'); g.addColorStop(1, 'rgba(150,220,255,.5)');
    A.circ(c, x, y - 4, 62); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(220,245,255,.85)'; c.stroke();
    for (let i = 0; i < 6; i++) { const a = t * 1.5 + i; c.fillStyle = '#fff'; c.fillRect(x + Math.cos(a) * 40, y - 4 + Math.sin(a * 1.3) * 40, 3, 3); }
  }
  // a candy-cane shot; (x, y) is its tip
  function shot(x, y, vy, col) {
    A.line(c, [x - 26, y - vy * 0.025, x, y], 7, col);
    A.line(c, [x - 18, y - vy * 0.017, x, y], 3, '#FFFFFF');
  }
  // a present tumbling out of the sleigh
  function debris(col) { c.fillStyle = col; c.fillRect(-9, -9, 18, 18); c.fillStyle = '#FFD84A'; c.fillRect(-2, -9, 4, 18); }

  // the memorial: a grey dawn, a snow mound, and Santa's hat
  function memorial(t, et, f) {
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

  return {
    world: drawWorld, bullets: BULLETS, shield, shot, debris, memorial,
    debrisCols: ['#2D8CFF', '#1FA35A', '#9B4DDB', '#E0303A'],
    defuseCols: ['#FF9DE2', '#FFFFFF', '#FFD84A'], burstCol: '#FF5AB4', blockCol: 'rgba(190,240,255,1)', diveCol: '#B96A2E', stackSmoke: 'rgba(30,26,30,',
    fireworkCols: [['#FF4A4A', '#FFD84A'], ['#4AFF7A', '#FFFFFF'], ['#4AB4FF', '#FF9DE2']],
    lastWords: { w: 250, font: 'italic 900 30px Georgia, serif' },
    cheer: { w: 290, col: '#B3162A', sfx: 'ho' },
    falling: () => ({}), // extra drawHero options while the sleigh goes down
    finale: () => {}, // nothing but sky below the victory lap
  };
};
