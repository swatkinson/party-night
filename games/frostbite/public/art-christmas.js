// Christmas mode (Frostbite Fort): zombie penguins, snow towers, the igloo and the snowfield.
(() => {
  const { TAU, rng, ell, circ, pips, clearSpot } = ART.tools;

  // ---------- zombie penguins ----------
  // Drawn facing right at (0,0), scaled by r. Body colours are dead-fish greys and greens.
  const LOOK = {
    shambler: { back: '#2F4A3A', belly: '#A9C98A', beak: '#C9822E', eye: '#FF3B3B' },
    slider: { back: '#2A4A48', belly: '#9FCBB0', beak: '#D08A2E', eye: '#FF5A2E' },
    puffling: { back: '#6E8A6E', belly: '#C3DBA8', beak: '#B9822E', eye: '#FF4040' },
    brute: { back: '#233A2C', belly: '#B5CC94', beak: '#D98A2B', eye: '#FF2020', neck: '#E7B93A' },
    king: { back: '#1A1F2E', belly: '#C9C2D8', beak: '#E2992E', eye: '#7CFFEF', neck: '#F2C94C' },
  };

  function penguin(c, type, x, y, r, t, seed, flags = 0, flip = false) {
    const L = LOOK[type] || LOOK.shambler;
    c.save();
    c.translate(x, y);
    // shadow
    ell(c, 0, r * 0.95, r * 0.85, r * 0.25, 'rgba(30,50,80,.22)');
    if (flip) c.scale(-1, 1);
    const frozen = flags & 2;
    const ph = frozen ? 0 : t * (type === 'puffling' ? 14 : type === 'brute' || type === 'king' ? 5 : 8) + seed;
    if (type === 'slider') {
      // belly-down torpedo with speed streaks
      c.rotate(Math.sin(ph) * 0.04);
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * 1.4 - i * 6, r * (0.1 + i * 0.25)); c.lineTo(-r * 2.1 - i * 10, r * (0.1 + i * 0.25)); c.stroke(); }
      ell(c, 0, r * 0.35, r * 1.25, r * 0.6, L.back);
      ell(c, 0, r * 0.58, r * 1.05, r * 0.36, L.belly);
      ell(c, r * 1.1, r * 0.05, r * 0.5, r * 0.45, L.back);
      c.beginPath(); c.moveTo(r * 1.5, r * 0.02); c.lineTo(r * 1.95, r * 0.15); c.lineTo(r * 1.5, r * 0.25); c.fillStyle = L.beak; c.fill();
      circ(c, r * 1.25, -r * 0.05, r * 0.13, '#fff'); circ(c, r * 1.28, -r * 0.05, r * 0.07, L.eye);
      // flippers trailing like a zombie reaching forward
      ell(c, r * 0.8, -r * 0.3, r * 0.5, r * 0.14, L.back, -0.2);
    } else {
      const sway = Math.sin(ph) * (type === 'brute' || type === 'king' ? 0.07 : 0.13);
      const hop = Math.abs(Math.sin(ph)) * r * (type === 'puffling' ? 0.25 : 0.08);
      c.translate(0, -hop);
      c.rotate(sway);
      // feet
      ell(c, -r * 0.3, r * 0.92 + hop, r * 0.28, r * 0.12, '#C96E1E');
      ell(c, r * 0.35, r * 0.92 + hop, r * 0.28, r * 0.12, '#C96E1E');
      if (type === 'king') { // tattered cape
        c.beginPath(); c.moveTo(-r * 0.5, -r * 0.6); c.quadraticCurveTo(-r * 1.3, r * 0.3, -r * 1.0, r * 0.95);
        for (let i = 0; i < 4; i++) c.lineTo(-r * (0.85 - i * 0.18), r * (i % 2 ? 0.95 : 0.75));
        c.closePath(); c.fillStyle = '#5B2A86'; c.fill();
      }
      if (type === 'puffling') { // fluff
        for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; circ(c, Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.8, r * 0.38, L.back); }
      }
      ell(c, 0, 0, r * 0.82, r * 1.02, L.back);
      ell(c, r * 0.12, r * 0.15, r * 0.56, r * 0.78, L.belly);
      // stitches and a rotten patch, because zombie
      c.strokeStyle = '#5E6B4E'; c.lineWidth = Math.max(1.5, r * 0.06);
      c.beginPath(); c.moveTo(r * 0.05, r * 0.25); c.lineTo(r * 0.35, r * 0.45); c.stroke();
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(r * (0.1 + i * 0.1) - 3, r * (0.29 + i * 0.07) + 4); c.lineTo(r * (0.1 + i * 0.1) + 3, r * (0.29 + i * 0.07) - 4); c.stroke(); }
      ell(c, -r * 0.1, r * 0.55, r * 0.14, r * 0.1, '#7E9150');
      if (L.neck) ell(c, r * 0.35, -r * 0.45, r * 0.22, r * 0.14, L.neck, 0.4);
      // reaching flippers
      const reach = Math.sin(ph * 0.5) * r * 0.06;
      ell(c, r * 0.62, -r * 0.05 + reach, r * 0.55, r * 0.15, L.back, -0.12);
      ell(c, r * 0.55, r * 0.2 - reach, r * 0.5, r * 0.14, L.back, 0.05);
      // eyes: one glowing, one X
      circ(c, r * 0.36, -r * 0.55, r * 0.22, '#F4F1E1');
      c.save(); c.shadowColor = L.eye; c.shadowBlur = r * 0.8; circ(c, r * 0.42, -r * 0.55, r * 0.13, L.eye); c.restore();
      c.strokeStyle = '#111'; c.lineWidth = Math.max(1.5, r * 0.07);
      c.beginPath(); c.moveTo(-r * 0.05, -r * 0.68); c.lineTo(r * 0.13, -r * 0.5); c.moveTo(r * 0.13, -r * 0.68); c.lineTo(-r * 0.05, -r * 0.5); c.stroke();
      // beak, hanging open
      c.beginPath(); c.moveTo(r * 0.55, -r * 0.42); c.lineTo(r * 1.05, -r * 0.32); c.lineTo(r * 0.58, -r * 0.3); c.fillStyle = L.beak; c.fill();
      c.beginPath(); c.moveTo(r * 0.58, -r * 0.27); c.lineTo(r * 0.92, -r * 0.18); c.lineTo(r * 0.56, -r * 0.18); c.fillStyle = '#9C5E1C'; c.fill();
      ell(c, r * 0.66, -r * 0.08, r * 0.05, r * 0.12, '#8CFF5A');
      if (type === 'brute') { // ice-block armour helmet and shoulder plate
        c.fillStyle = 'rgba(190,225,250,.85)'; c.strokeStyle = '#7FB2D6'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(-r * 0.55, -r * 1.12, r * 1.05, r * 0.45, r * 0.1); c.fill(); c.stroke();
        c.beginPath(); c.roundRect(-r * 0.9, -r * 0.4, r * 0.55, r * 0.75, r * 0.12); c.fill(); c.stroke();
      }
      if (type === 'king') { // crown
        c.beginPath(); c.moveTo(-r * 0.45, -r * 0.95);
        [[-0.45, -1.45], [-0.2, -1.1], [0.05, -1.55], [0.3, -1.1], [0.55, -1.45], [0.5, -0.95]].forEach(([a, b]) => c.lineTo(r * a, r * b));
        c.closePath(); c.fillStyle = '#F2C94C'; c.fill(); c.strokeStyle = '#B8862B'; c.lineWidth = 2; c.stroke();
        circ(c, r * 0.05, -r * 1.12, r * 0.07, '#E0245E');
      }
    }
    if (flags & 1) { // slowed: frost tint
      c.globalAlpha = 0.35; ell(c, 0, 0, r * 0.95, r * 1.1, '#8FD3FF'); c.globalAlpha = 1;
    }
    c.restore();
    if (frozen) { // ice cube
      c.save(); c.translate(x, y);
      c.fillStyle = 'rgba(170,220,255,.5)'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(-r * 1.15, -r * 1.3, r * 2.3, r * 2.4, 8); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-r * 0.8, -r * 0.9); c.lineTo(-r * 0.3, -r * 1.1); c.stroke();
      c.restore();
    }
  }

  // ---------- towers ----------
  function pad(c, x, y, n, glow) {
    c.save();
    ell(c, x, y + 6, 40, 16, 'rgba(40,70,110,.18)');
    circ(c, x, y, 38, glow ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.55)');
    c.setLineDash([8, 7]); c.lineWidth = 3; c.strokeStyle = glow ? '#2F7FC1' : 'rgba(47,127,193,.55)';
    c.beginPath(); c.arc(x, y, 36, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = glow ? '#2F7FC1' : 'rgba(47,127,193,.75)'; c.font = '28px Frost, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(n, x, y + 2);
    c.restore();
  }

  function snowBlock(c, x, y, r, ring) {
    ell(c, x, y + r * 0.55, r * 1.1, r * 0.42, 'rgba(40,70,110,.22)');
    circ(c, x, y, r, ring);
    circ(c, x, y, r - 6, '#F4FAFF');
    c.strokeStyle = '#C8DCEC'; c.lineWidth = 2;
    c.beginPath(); c.arc(x, y, r - 14, 0.2, 2.4); c.stroke();
  }
  function tower(c, type, level, x, y, color, aim, t, kick) {
    const s = 1 + level * 0.1;
    c.save();
    snowBlock(c, x, y, 34 * s, color);
    if (type === 'snowballer') {
      c.save(); c.translate(x, y); c.rotate(aim);
      const back = kick * 8;
      c.fillStyle = '#2B4C6F';
      const barrels = level === 2 ? [-9, 9] : [0];
      for (const off of barrels) { c.beginPath(); c.roundRect(-4 - back, off - 8, 44 * s, 16, 6); c.fill(); }
      circ(c, 0, 0, 17 * s, '#3A6A97');
      circ(c, -4, -5, 6, '#6E9CC6');
      for (const off of barrels) circ(c, 40 * s - back, off, 9, '#fff');
      c.restore();
    } else if (type === 'frost') {
      c.save(); c.translate(x, y);
      c.fillStyle = '#7FC8F2'; c.beginPath(); c.roundRect(-22 * s, -22 * s, 44 * s, 44 * s, 10); c.fill();
      c.strokeStyle = '#3C8FC2'; c.lineWidth = 3; c.stroke();
      c.rotate(t * (6 + level * 3));
      for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); ell(c, 10 * s, 0, 12 * s, 5 * s, '#EAF7FF'); }
      circ(c, 0, 0, 5, '#3C8FC2');
      c.restore();
    } else if (type === 'mortar') {
      c.save(); c.translate(x, y);
      circ(c, 0, 0, 24 * s, '#4A5868');
      circ(c, 0, 0, 17 * s - kick * 4, '#1F2733');
      circ(c, 0, 0, 10 * s, '#0F141B');
      c.strokeStyle = '#D9E7F2'; c.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 18 * s, Math.sin(a) * 18 * s); c.lineTo(Math.cos(a) * 24 * s, Math.sin(a) * 24 * s); c.stroke(); }
      c.restore();
    } else if (type === 'aurora') {
      c.save(); c.translate(x, y);
      const gl = c.createRadialGradient(0, -8, 2, 0, -8, 40 * s);
      const hue = (t * 60) % 360;
      gl.addColorStop(0, `hsla(${hue},90%,70%,.9)`); gl.addColorStop(1, `hsla(${hue},90%,60%,0)`);
      c.fillStyle = gl; c.beginPath(); c.arc(0, -8, 40 * s, 0, TAU); c.fill();
      c.fillStyle = '#2B3A4F'; c.fillRect(-4, -4, 8, 22);
      c.beginPath(); c.roundRect(-13 * s, -26 * s, 26 * s, 26 * s, 6); c.fillStyle = '#E9FFF8'; c.fill();
      c.strokeStyle = '#2B3A4F'; c.lineWidth = 3; c.stroke();
      circ(c, 0, -13 * s, 7 * s, `hsl(${hue},90%,60%)`);
      c.restore();
    }
    pips(c, x, y, level, color);
    c.restore();
  }

  // ---------- igloo ----------
  function igloo(c, I, hp, max, t, shake) {
    const x = I.x + (shake ? (Math.random() - 0.5) * shake : 0), y = I.y, r = I.r;
    c.save();
    ell(c, x, y + r * 0.35, r * 1.35, r * 0.4, 'rgba(40,70,110,.25)');
    // tunnel toward the trail
    c.beginPath(); c.moveTo(x - r * 0.55, y + r * 0.3); c.lineTo(x - r * 1.05, y + r * 0.3); c.lineTo(x - r * 1.05, y - r * 0.12);
    c.quadraticCurveTo(x - r * 0.8, y - r * 0.5, x - r * 0.55, y - r * 0.3); c.closePath();
    c.fillStyle = '#EAF6FF'; c.fill(); c.strokeStyle = '#A9C9E2'; c.lineWidth = 3; c.stroke();
    ell(c, x - r * 1.0, y + r * 0.08, r * 0.14, r * 0.24, '#24384F');
    // dome
    const gr = c.createLinearGradient(x, y - r, x, y + r * 0.3);
    gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#CFE6F7');
    c.beginPath(); c.arc(x, y + r * 0.3, r, Math.PI, 0); c.closePath(); c.fillStyle = gr; c.fill();
    c.strokeStyle = '#A9C9E2'; c.lineWidth = 3; c.stroke();
    c.save(); c.beginPath(); c.arc(x, y + r * 0.3, r, Math.PI, 0); c.clip();
    c.strokeStyle = '#B7D3EA'; c.lineWidth = 2;
    for (let i = 1; i < 5; i++) { const yy = y + r * 0.3 - (i * r) / 4.6; c.beginPath(); c.moveTo(x - r, yy); c.lineTo(x + r, yy); c.stroke();
      for (let k = -3; k <= 3; k++) { const xx = x + k * 30 + (i % 2) * 15; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + r / 4.6); c.stroke(); } }
    // cracks as it takes damage
    const dmg = 1 - hp / max;
    c.strokeStyle = '#5C7E9C'; c.lineWidth = 2.5;
    const R = rng(9);
    for (let k = 0; k < Math.floor(dmg * 9); k++) {
      let cx = x + (R() - 0.5) * r * 1.6, cy = y + r * 0.3 - R() * r * 0.9;
      c.beginPath(); c.moveTo(cx, cy);
      for (let j = 0; j < 4; j++) { cx += (R() - 0.5) * 30; cy += R() * 16; c.lineTo(cx, cy); }
      c.stroke();
    }
    c.restore();
    // door
    c.beginPath(); c.arc(x - r * 0.15, y + r * 0.3, r * 0.3, Math.PI, 0); c.fillStyle = '#24384F'; c.fill();
    // string of lights over the dome
    for (let i = 0; i < 11; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / 11);
      const lx = x + Math.cos(a) * (r + 2), ly = y + r * 0.3 + Math.sin(a) * (r + 2);
      const on = Math.floor(t * 3 + i) % 3 !== 0;
      c.save(); if (on) { c.shadowColor = ['#FF4D4D', '#FFD54A', '#4DD2FF', '#6BFF7A'][i % 4]; c.shadowBlur = 12; }
      circ(c, lx, ly, 5, on ? ['#FF4D4D', '#FFD54A', '#4DD2FF', '#6BFF7A'][i % 4] : '#556'); c.restore();
    }
    // wreath
    c.lineWidth = 7; c.strokeStyle = '#2E7D46'; c.beginPath(); c.arc(x + r * 0.45, y - r * 0.25, 13, 0, TAU); c.stroke();
    circ(c, x + r * 0.45, y - r * 0.25 + 13, 4, '#D62F3A');
    // health bar
    const w = 150, bx = x - w / 2 - 10, by = y - r * 0.7 - 40, f = Math.max(0, hp / max);
    c.fillStyle = 'rgba(14,42,71,.75)'; c.beginPath(); c.roundRect(bx - 4, by - 4, w + 8, 22, 11); c.fill();
    c.fillStyle = f > 0.5 ? '#5ED17A' : f > 0.25 ? '#FFC93C' : '#FF5A5F';
    c.beginPath(); c.roundRect(bx, by, w * f, 14, 7); c.fill();
    c.restore();
  }

  // ---------- background ----------
  function background(cfg) {
    const cv = document.createElement('canvas');
    cv.width = 1600; cv.height = 900;
    const c = cv.getContext('2d');
    const R = rng(42);
    const g = c.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, '#EEF6FC'); g.addColorStop(1, '#D3E5F3');
    c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    for (let i = 0; i < 500; i++) { c.globalAlpha = 0.25 + R() * 0.4; circ(c, R() * 1600, R() * 900, 1 + R() * 3, R() < 0.5 ? '#FFFFFF' : '#C5DBEC'); }
    for (let i = 0; i < 40; i++) { c.globalAlpha = 0.25; ell(c, R() * 1600, R() * 900, 60 + R() * 120, 14 + R() * 20, '#FFFFFF'); }
    c.globalAlpha = 1;
    // the sea on the left, with an ice shelf the penguins climb out of
    const sea = c.createLinearGradient(0, 0, 130, 0);
    sea.addColorStop(0, '#0A3460'); sea.addColorStop(1, '#165E96');
    c.beginPath(); c.moveTo(0, 0); c.lineTo(110, 0);
    for (let y = 0; y <= 900; y += 30) c.lineTo(100 + Math.sin(y * 0.05) * 14 + R() * 8, y);
    c.lineTo(0, 900); c.closePath(); c.fillStyle = sea; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 9; i++) { // floes
      const fx = 15 + R() * 60, fy = R() * 900;
      if (Math.abs(fy - 560) < 90) continue;
      c.beginPath(); const n = 6, rr = 10 + R() * 16;
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU; c.lineTo(fx + Math.cos(a) * rr * (0.7 + R() * 0.5), fy + Math.sin(a) * rr * 0.6 * (0.7 + R() * 0.5)); }
      c.closePath(); c.fillStyle = '#EAF6FF'; c.fill();
    }
    // ice shelf with the breathing hole
    c.beginPath(); c.ellipse(70, 560, 90, 70, 0, 0, TAU); c.fillStyle = '#E3F1FB'; c.fill(); c.strokeStyle = '#A9C9E2'; c.lineWidth = 3; c.stroke();
    ell(c, 52, 560, 38, 22, '#0B2E52');
    ell(c, 52, 556, 30, 14, '#113F6B');
    // the trail
    const P = cfg.path;
    const line = (w, col) => { c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
    line(96, '#A8C2D8');
    line(84, '#C9DBE9');
    line(52, '#D6E5F0');
    c.setLineDash([2, 26]); line(10, 'rgba(120,150,175,.45)'); c.setLineDash([]);
    // decorations, kept off the trail and the pads
    const far = clearSpot(cfg);
    const items = [];
    for (let i = 0; i < 400 && items.length < 26; i++) {
      const x = R() * 1600, y = R() * 900;
      if (far(x, y, 75) && far(x, y - 55, 60) && items.every((o) => Math.hypot(o.x - x, o.y - y) > 60)) items.push({ x, y, k: R() });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.k < 0.72) tree(c, it.x, it.y, 0.7 + it.k * 0.6);
      else if (it.k < 0.86) rock(c, it.x, it.y);
      else if (it.k < 0.93) snowman(c, it.x, it.y);
      else candy(c, it.x, it.y);
    }
    return cv;
  }
  function tree(c, x, y, s) {
    ell(c, x, y + 4, 26 * s, 9 * s, 'rgba(40,70,110,.2)');
    c.fillStyle = '#6B4A2B'; c.fillRect(x - 5 * s, y - 12 * s, 10 * s, 16 * s);
    for (let i = 0; i < 3; i++) {
      const w = (34 - i * 8) * s, top = y - (30 + i * 22) * s, bot = y - (6 + i * 22) * s;
      c.beginPath(); c.moveTo(x, top - 10 * s); c.lineTo(x + w, bot); c.lineTo(x - w, bot); c.closePath(); c.fillStyle = ['#1F6B45', '#25804F', '#2E9A5D'][i]; c.fill();
      c.beginPath(); c.moveTo(x, top - 10 * s); c.lineTo(x + w * 0.45, top + 8 * s); c.lineTo(x - w * 0.45, top + 8 * s); c.closePath(); c.fillStyle = '#F7FBFF'; c.fill();
    }
  }
  function rock(c, x, y) {
    ell(c, x, y, 26, 16, '#8A99A8'); ell(c, x - 4, y - 6, 20, 9, '#F5FAFF');
  }
  function snowman(c, x, y) {
    ell(c, x, y + 4, 22, 7, 'rgba(40,70,110,.2)');
    circ(c, x, y - 12, 18, '#FBFDFF'); circ(c, x, y - 38, 12, '#FBFDFF');
    c.strokeStyle = '#C8DCEC'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 12, 18, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y - 38, 12, 0, TAU); c.stroke();
    // a zombie got this one too: one X eye
    circ(c, x - 4, y - 41, 2, '#222'); c.strokeStyle = '#222'; c.beginPath(); c.moveTo(x + 2, y - 44); c.lineTo(x + 7, y - 39); c.moveTo(x + 7, y - 44); c.lineTo(x + 2, y - 39); c.stroke();
    c.beginPath(); c.moveTo(x, y - 37); c.lineTo(x + 12, y - 35); c.lineTo(x, y - 34); c.fillStyle = '#F08A24'; c.fill();
    c.fillStyle = '#D62F3A'; c.fillRect(x - 12, y - 28, 24, 5);
  }
  function candy(c, x, y) {
    c.lineCap = 'round'; c.lineWidth = 9; c.strokeStyle = '#fff';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 40); c.arc(x + 9, y - 40, 9, Math.PI, 0); c.stroke();
    c.setLineDash([6, 6]); c.strokeStyle = '#D62F3A'; c.stroke(); c.setLineDash([]);
  }

  // ---------- projectiles and effects (a runs from 0 to 1 over the effect's life) ----------
  function ball(c, x, y) {
    circ(c, x, y, 7, '#FFFFFF'); c.strokeStyle = '#9DB8CF'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 7, 0, 6.28); c.stroke();
  }
  function shell(c, x, y) {
    circ(c, x, y, 14, '#FFFFFF'); c.lineWidth = 3; c.strokeStyle = '#4A5868'; c.beginPath(); c.arc(x, y, 14, 0, 6.28); c.stroke();
  }
  function lob(c, x, y, a, color) {
    circ(c, x, y, 11, '#FFFFFF'); c.lineWidth = 3; c.strokeStyle = color; c.beginPath(); c.arc(x, y, 11, 0, 6.28); c.stroke();
  }
  function splat(c, x, y, a, color) {
    c.globalAlpha = 1 - a;
    circ(c, x, y, 26 + a * 26, '#FFFFFF');
    c.lineWidth = 4; c.strokeStyle = color; c.beginPath(); c.arc(x, y, 26 + a * 30, 0, 6.28); c.stroke();
    c.globalAlpha = 1;
  }
  // the aurora
  function beam(c, x, y, px, py, level, t) {
    const gr = c.createLinearGradient(x, y, px, py);
    gr.addColorStop(0, 'rgba(110,255,190,.95)'); gr.addColorStop(0.5, 'rgba(90,200,255,.9)'); gr.addColorStop(1, 'rgba(200,120,255,.95)');
    c.save(); c.shadowColor = '#7CFFD9'; c.shadowBlur = 18; c.strokeStyle = gr; c.lineCap = 'round';
    c.lineWidth = 6 + level * 3 + Math.sin(t * 30) * 2;
    c.beginPath(); c.moveTo(x, y - 14);
    const mx = (x + px) / 2 + Math.sin(t * 9) * 12, my = (y + py) / 2 + Math.cos(t * 7) * 12;
    c.quadraticCurveTo(mx, my, px, py); c.stroke();
    c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
    c.restore();
  }
  // the avalanche: a wall of snow whose front is at x
  function sweep(c, x, av) {
    const gr = c.createLinearGradient(x - 500, 0, x + 120, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = gr;
    c.beginPath(); c.moveTo(x - 500, 0); c.lineTo(x + 40, 0);
    for (let y = 0; y <= 900; y += 45) c.lineTo(x + 60 + Math.sin(y * 0.04 + av * 10) * 50, y);
    c.lineTo(x - 500, 900); c.closePath(); c.fill();
  }
  // snowfall
  const snow = Array.from({ length: 140 }, () => ({ x: Math.random() * 1600, y: Math.random() * 900, r: 1 + Math.random() * 3, v: 20 + Math.random() * 50, w: Math.random() * 6 }));
  function weather(c, t, dt) {
    for (const f of snow) {
      f.y += f.v * dt; f.x += Math.sin(t + f.w) * 12 * dt;
      if (f.y > 905) { f.y = -5; f.x = Math.random() * 1600; }
      c.globalAlpha = 0.8; circ(c, f.x, f.y, f.r, '#FFFFFF');
    }
    c.globalAlpha = 1;
  }

  const colors = {
    shadow: 'rgba(30,50,80,.25)', hpBack: 'rgba(14,42,71,.7)', textEdge: 'rgba(14,42,71,.85)', coin: '#FFD54A',
    ball: '#FFFFFF', lob: '#FFFFFF', boom: '#FFFFFF', boomRing: '255,255,255', frostRing: '143,211,255',
    kill: '#EEF6FC', bigKill: '#C8D2B4', guts: '#6F8F4E', bite: '#D6E8F5', scrap: '#FFFFFF', beam: '#B8FFE6', sweep: '#FFFFFF', steam: 'rgba(160,110,70,.55)',
  };

  // ---------- the phone's map (TV units, drawn rotated a quarter turn) ----------
  const DOT = [['#2E3A35', 1], ['#263B45', 0.9], ['#6F7B76', 0.6], ['#1F2A27', 1.5], ['#5B2A86', 2.3]];
  const mini = {
    back: '#0E2A47', range: '47,127,193', number: '#2F7FC1', padLine: '#5D8FBA', towerLine: '#0E2A47', splat: '#FFFFFF', reload: 'rgba(14,42,71,.6)',
    background(k, cfg) {
      k.fillStyle = '#E4F0F9'; k.fillRect(0, 0, 1600, 900);
      k.fillStyle = '#165E96'; k.fillRect(0, 0, 105, 900);
      k.beginPath(); k.ellipse(70, 560, 90, 70, 0, 0, 6.28); k.fillStyle = '#E3F1FB'; k.fill();
      k.beginPath(); k.ellipse(52, 560, 36, 22, 0, 0, 6.28); k.fillStyle = '#0B2E52'; k.fill();
      k.beginPath(); cfg.path.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y)));
      k.lineJoin = 'round'; k.lineCap = 'round';
      k.lineWidth = 92; k.strokeStyle = '#A8C2D8'; k.stroke();
      k.lineWidth = 78; k.strokeStyle = '#CADCEA'; k.stroke();
      const I = cfg.igloo;
      k.beginPath(); k.arc(I.x, I.y, I.r * 0.9, 0, 6.28); k.fillStyle = '#FFFFFF'; k.fill();
      k.strokeStyle = '#8FB4D3'; k.lineWidth = 6; k.stroke();
      k.beginPath(); k.arc(I.x - 20, I.y, I.r * 0.35, 0, 6.28); k.fillStyle = '#24384F'; k.fill();
    },
    enemy(k, type, x, y) {
      const [col, s] = DOT[type] || DOT[0];
      k.beginPath(); k.arc(x, y, 17 * s, 0, 6.28); k.fillStyle = col; k.fill();
      k.beginPath(); k.arc(x + 6 * s, y - 4 * s, 5 * s, 0, 6.28); k.fillStyle = '#FF3B3B'; k.fill();
    },
  };

  ART.christmas = { enemy: penguin, tower, pad, base: igloo, background, ground() {}, ball, shell, lob, splat, beam, sweep, weather, colors, mini };
})();
