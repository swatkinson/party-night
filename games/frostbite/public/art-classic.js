// The classic theme (Sandcastle Siege): zombie crabs, beach towers, the sandcastle and a sunny shore.
(() => {
  const { TAU, rng, ell, circ, pips, clearSpot } = ART.tools;
  const line = (c, pts, w, color) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = w; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
  const poly = (c, pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); };
  const SHADE = 'rgba(120,72,20,.24)';

  // ---------- zombie crabs ----------
  // Seen from the front and drawn at (0,0), scaled by r, because crabs walk sideways anyway.
  // shell/dark/belly: the body. claw: size of the claws. low: how flat it sits. legs: how long they are.
  const LOOK = {
    shambler: { shell: '#C8643F', dark: '#8A3B2C', belly: '#C9C98A', eye: '#FF3B3B', claw: 0.36, legs: 1 },
    slider: { shell: '#E0C48A', dark: '#A98549', belly: '#F2E6BC', eye: '#FF5A2E', claw: 0.24, legs: 1.25, low: 0.3 },
    puffling: { shell: '#DD8560', dark: '#8F4A35', belly: '#D9CF97', eye: '#FF4040', claw: 0.36, legs: 0.85 },
    brute: { shell: '#6C6488', dark: '#3F3A58', belly: '#A9B08C', eye: '#FF2020', claw: 0.56, legs: 0.95 },
    king: { shell: '#A3214B', dark: '#5C1233', belly: '#D9A9A0', eye: '#7CFFEF', claw: 0.6, legs: 1 },
  };

  function claw(c, x, y, size, side, open, L) {
    c.save();
    c.translate(x, y);
    c.scale(side, 1);
    c.rotate(-0.95);
    // two fingers around a gap that snaps shut
    c.beginPath(); c.arc(0, 0, size, 0.16 + open, TAU - 0.16 - open); c.quadraticCurveTo(size * 0.45, -size * 0.12, size * 0.1, 0); c.closePath();
    c.fillStyle = L.shell; c.fill();
    c.lineWidth = Math.max(1.2, size * 0.13); c.strokeStyle = L.dark; c.stroke();
    ell(c, -size * 0.25, -size * 0.4, size * 0.34, size * 0.17, 'rgba(255,255,255,.28)', -0.5);
    c.restore();
  }

  function spiralShell(c, r) {
    circ(c, -r * 0.05, -r * 0.35, r * 0.92, '#8A5A3A');
    circ(c, -r * 0.05, -r * 0.38, r * 0.86, '#F0D3A2');
    c.strokeStyle = '#B9764A'; c.lineWidth = r * 0.17; c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i * 0.29, rr = r * (0.06 + i * 0.0185); c.lineTo(-r * 0.05 + Math.cos(a) * rr, -r * 0.42 + Math.sin(a) * rr); }
    c.stroke();
    ell(c, -r * 0.35, -r * 0.85, r * 0.26, r * 0.12, 'rgba(255,255,255,.55)', -0.6);
  }

  function crown(c, r) {
    // a crown of driftwood gold and coral
    c.beginPath(); c.moveTo(-r * 0.5, -r * 0.5);
    [[-0.6, -1.0], [-0.3, -0.74], [0, -1.16], [0.3, -0.74], [0.6, -1.0], [0.5, -0.5]].forEach(([a, b]) => c.lineTo(r * a, r * b));
    c.closePath(); c.fillStyle = '#F7C63C'; c.fill(); c.strokeStyle = '#A8701A'; c.lineWidth = r * 0.045; c.lineJoin = 'round'; c.stroke();
    ell(c, 0, -r * 0.5, r * 0.5, r * 0.1, '#D99B22');
    for (const [a, b, col] of [[-0.6, -1.0, '#FF7F6B'], [0, -1.16, '#35D0C8'], [0.6, -1.0, '#FF7F6B']]) circ(c, r * a, r * b, r * 0.08, col);
    circ(c, 0, -r * 0.72, r * 0.09, '#35D0C8');
  }

  function crab(c, type, x, y, r, t, seed, flags = 0, flip = false) {
    const L = LOOK[type] || LOOK.shambler;
    const frozen = flags & 2, big = type === 'brute' || type === 'king';
    const ph = frozen ? 0 : t * (type === 'puffling' ? 15 : type === 'slider' ? 18 : big ? 5 : 9) + seed;
    const low = (L.low || 0) * r;
    c.save();
    c.translate(x, y);
    ell(c, 0, r * 0.95, r * 1.15, r * 0.24, 'rgba(110,62,18,.28)');
    if (flip) c.scale(-1, 1);
    if (type === 'slider') { // kicking up sand behind it
      c.strokeStyle = 'rgba(255,248,220,.95)'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * 1.5 - i * 5, r * (0.15 + i * 0.28)); c.lineTo(-r * 2.2 - i * 9, r * (0.15 + i * 0.28)); c.stroke(); }
      for (let i = 0; i < 3; i++) circ(c, -r * (1.4 + ((t * 3 + i * 0.33) % 1) * 0.9), r * (0.8 - ((t * 3 + i * 0.33) % 1) * 0.4), r * 0.1, '#D9AE68');
    }
    if (type === 'king') { // a cape of rotting kelp
      c.beginPath(); c.moveTo(-r * 0.75, -r * 0.35);
      for (let i = 0; i <= 8; i++) c.lineTo(r * (-1.05 + i * 0.262), r * (i % 2 ? 0.62 : 0.98) + Math.sin(ph * 0.5 + i) * r * 0.05);
      c.lineTo(r * 0.75, -r * 0.35); c.closePath(); c.fillStyle = '#2F6B4A'; c.fill(); c.strokeStyle = '#1D4A33'; c.lineWidth = r * 0.04; c.stroke();
    }
    // legs, three a side, stepping in turn
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const step = Math.sin(ph + i * 2.1 + (side > 0 ? Math.PI : 0));
      const foot = r * L.legs * (1.28 - i * 0.3), lift = Math.max(0, step) * r * 0.16;
      line(c, [[side * r * 0.5, r * 0.22 + low * 0.6], [side * (foot + r * 0.02), r * (0.12 + i * 0.12) + low * 0.6 - lift], [side * (foot + r * 0.1) + step * r * 0.08, r * (0.82 + i * 0.06) - lift]], r * (big ? 0.17 : 0.14), L.dark);
    }
    const bob = Math.sin(ph) * r * 0.05;
    c.translate(0, low + bob);
    c.rotate(Math.sin(ph * 0.5) * (big ? 0.04 : 0.07));
    if (type === 'puffling') spiralShell(c, r);
    // arms reaching up, zombie style
    const wave = Math.sin(ph * 0.5) * r * 0.08, open = frozen ? 0.2 : 0.24 + Math.max(0, Math.sin(ph * 0.7)) * 0.34;
    const fid = type === 'slider' || type === 'puffling' ? 1 : 1.25; // one claw outgrew the other
    const ay = -r * (type === 'slider' ? 0.28 : 0.42);
    line(c, [[-r * 0.62, r * 0.05], [-r * 0.98, -r * 0.02], [-r * 1.02, ay + wave]], r * 0.17, L.dark);
    line(c, [[r * 0.62, r * 0.05], [r * 0.98, -r * 0.02], [r * 1.04, ay - wave]], r * 0.17, L.dark);
    claw(c, -r * 1.04, ay + wave - r * L.claw * 0.5, r * L.claw, -1, open, L);
    claw(c, r * 1.06, ay - wave - r * L.claw * 0.6, r * L.claw * fid, 1, open, L);
    // eye stalks
    const small = type === 'puffling', bw = small ? 0.62 : 0.86, bh = small ? 0.42 : type === 'slider' ? 0.46 : 0.6, by = small ? 0.32 : 0.15;
    const top = by - bh, ex = small ? 0.24 : 0.28;
    if (type !== 'king') {
      line(c, [[-r * ex, r * (top + 0.12)], [-r * (ex + 0.05), r * (top - 0.26)]], r * 0.13, L.dark);
      line(c, [[r * ex, r * (top + 0.12)], [r * (ex + 0.05), r * (top - 0.3)]], r * 0.13, L.dark);
    }
    // body: a wide shell with a paler face
    ell(c, 0, r * by, r * bw, r * bh, L.dark);
    ell(c, 0, r * (by - 0.045), r * (bw - 0.05), r * (bh - 0.06), L.shell);
    ell(c, 0, r * (by + bh * 0.45), r * bw * 0.7, r * bh * 0.42, L.belly);
    ell(c, -r * bw * 0.35, r * (by - bh * 0.62), r * bw * 0.36, r * bh * 0.15, 'rgba(255,255,255,.35)', -0.16);
    // a rotten patch and some stitches, because zombie
    ell(c, r * bw * 0.52, r * (by - bh * 0.25), r * 0.17, r * 0.11, '#7E9150', 0.4);
    ell(c, r * bw * 0.56, r * (by - bh * 0.22), r * 0.09, r * 0.05, '#4F6135', 0.4);
    c.strokeStyle = '#3B2A22'; c.lineWidth = Math.max(1.3, r * 0.05); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-r * bw * 0.72, r * (by - bh * 0.1)); c.lineTo(-r * bw * 0.36, r * (by - bh * 0.34));
    for (let i = 0; i < 3; i++) { const sx = -r * bw * (0.65 - i * 0.12), sy = r * (by - bh * (0.15 + i * 0.08)); c.moveTo(sx - r * 0.04, sy - r * 0.08); c.lineTo(sx + r * 0.04, sy + r * 0.08); }
    c.stroke();
    if (type === 'brute') { // barnacles and a plate of old shell for armour
      c.fillStyle = '#8F88AA'; c.strokeStyle = '#3F3A58'; c.lineWidth = r * 0.05;
      c.beginPath(); c.moveTo(-r * 0.78, -r * 0.05);
      [[-0.7, -0.42], [-0.42, -0.44], [-0.22, -0.68], [0.02, -0.5], [0.26, -0.68], [0.44, -0.44], [0.7, -0.42], [0.78, -0.05]].forEach(([a, b]) => c.lineTo(r * a, r * b));
      c.quadraticCurveTo(0, -r * 0.24, -r * 0.78, -r * 0.05); c.closePath(); c.fill(); c.stroke();
      for (const [bx, b, s] of [[-0.48, -0.25, 0.13], [0.5, -0.26, 0.14], [0.02, -0.36, 0.1], [-0.2, -0.3, 0.08], [0.26, -0.31, 0.08]]) { circ(c, r * bx, r * b, r * s, '#E3DCC4'); circ(c, r * bx, r * b, r * s * 0.5, '#4A4238'); }
    }
    // mouth: hungry, dripping
    const my = by + bh * 0.42, mw = bw * 0.36;
    c.beginPath(); c.moveTo(-r * mw, r * (my - 0.06)); c.quadraticCurveTo(0, r * (my + 0.3), r * mw, r * (my - 0.06)); c.closePath(); c.fillStyle = '#3A1620'; c.fill();
    for (let i = 0; i < 4; i++) { const tx = -mw * 0.72 + i * mw * 0.48; poly(c, [[r * (tx - 0.05), r * (my - 0.06)], [r * (tx + 0.06), r * (my - 0.06)], [r * tx, r * (my + 0.06)]], '#FFF7DD'); }
    ell(c, r * mw * 0.5, r * (my + 0.16), r * 0.045, r * 0.12, '#8CFF5A');
    if (type === 'shambler' || type === 'brute') { // seaweed it never shook off
      line(c, [[-r * 0.62, r * (top + 0.24)], [-r * 0.74, r * 0.12], [-r * 0.66, r * 0.4], [-r * 0.78, r * 0.62]], r * 0.1, '#3E8E55');
      ell(c, -r * 0.8, r * 0.3, r * 0.12, r * 0.06, '#57A866', 0.6);
    }
    // eyes: one glowing, one X
    const ey = type === 'king' ? -0.12 : top - 0.36, eyx = type === 'king' ? 0.27 : ex + 0.06, es = type === 'king' ? 0.17 : 0.2;
    circ(c, -r * eyx, r * ey, r * es, '#F4F1E1'); circ(c, r * eyx, r * (ey - 0.03), r * es, '#F4F1E1');
    c.save(); c.shadowColor = L.eye; c.shadowBlur = r * 0.7; circ(c, r * (eyx + 0.03), r * (ey - 0.02), r * es * 0.58, L.eye); c.restore();
    c.strokeStyle = '#111'; c.lineWidth = Math.max(1.4, r * 0.06); const q = es * 0.5;
    c.beginPath(); c.moveTo(-r * (eyx + q), r * (ey - q)); c.lineTo(-r * (eyx - q), r * (ey + q)); c.moveTo(-r * (eyx - q), r * (ey - q)); c.lineTo(-r * (eyx + q), r * (ey + q)); c.stroke();
    if (type === 'king') crown(c, r * 0.92);
    c.restore();

    if (flags & 1 && !frozen) { // slowed: leaning into the breeze
      c.save(); c.translate(x, y); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(2, r * 0.09); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (t * 1.6 + i / 3 + seed) % 1, wx = (a - 0.5) * r * 2.6, wy = (i - 1) * r * 0.55 - r * 0.15;
        c.globalAlpha = Math.sin(a * Math.PI) * 0.9;
        c.beginPath(); c.moveTo(wx - r * 0.55, wy); c.quadraticCurveTo(wx, wy - r * 0.18, wx + r * 0.35, wy); c.arc(wx + r * 0.35, wy - r * 0.15, r * 0.15, Math.PI / 2, -Math.PI * 0.7, true); c.stroke();
      }
      c.restore();
    }
    if (frozen) { // stuck in a sea bubble
      c.save(); c.translate(x, y - r * 0.15);
      const gr = c.createRadialGradient(-r * 0.5, -r * 0.6, r * 0.1, 0, 0, r * 1.6);
      gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(0.35, 'rgba(120,225,235,.25)'); gr.addColorStop(1, 'rgba(40,170,200,.6)');
      c.beginPath(); c.arc(0, 0, r * 1.55, 0, TAU); c.fillStyle = gr; c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.arc(0, 0, r * 1.3, Math.PI * 1.08, Math.PI * 1.35); c.lineWidth = r * 0.13; c.lineCap = 'round'; c.stroke();
      c.restore();
    }
  }

  // ---------- towers ----------
  function pad(c, x, y, n, glow) {
    c.save();
    ell(c, x, y + 6, 42, 18, SHADE);
    circ(c, x, y, 39, glow ? '#FFF9E6' : 'rgba(255,249,230,.72)');
    // a ring of shells pressed into the sand
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU, px = x + Math.cos(a) * 35, py = y + Math.sin(a) * 35;
      c.globalAlpha = glow ? 1 : 0.75;
      circ(c, px, py, 5.2, i % 2 ? '#FF8A6B' : '#2BB5C0'); circ(c, px - 1, py - 1.4, 2, 'rgba(255,255,255,.75)');
    }
    c.fillStyle = glow ? '#0E7C8C' : 'rgba(14,124,140,.85)'; c.font = '28px Frost, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.globalAlpha = 1;
    c.fillText(n, x, y + 2);
    c.restore();
  }

  // Every tower stands on a turned-out bucket of sand, ringed in its builder's colour
  function sandBase(c, x, y, r, ring) {
    ell(c, x + 4, y + r * 0.6, r * 1.2, r * 0.42, SHADE);
    circ(c, x, y, r, '#B98A49');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.save(); c.translate(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1)); c.rotate(a); c.beginPath(); c.roundRect(-5, -5.5, 10, 11, 3); c.fillStyle = '#E8BE75'; c.fill(); c.restore(); }
    circ(c, x, y, r - 3, ring);
    circ(c, x, y, r - 10, '#F6DA9C');
    c.strokeStyle = '#DDB26B'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r - 15, 0.2, 2.4); c.stroke();
  }

  const BALLOONS = ['#FF5FA2', '#28B8E8', '#FFC22E'];
  function balloon(c, x, y, s, color, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    poly(c, [[-s * 0.3, s * 1.32], [s * 0.3, s * 1.32], [0, s * 0.85]], color);
    ell(c, 0, 0, s * 0.92, s * 1.08, color);
    ell(c, 0, s * 0.25, s * 0.75, s * 0.7, 'rgba(0,60,110,.14)');
    ell(c, -s * 0.34, -s * 0.42, s * 0.2, s * 0.32, 'rgba(255,255,255,.8)', 0.5);
    c.restore();
  }
  function coconut(c, x, y, s, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    circ(c, 0, 0, s, '#5A3418'); circ(c, -s * 0.12, -s * 0.15, s * 0.8, '#7C4A24');
    c.strokeStyle = 'rgba(40,20,8,.45)'; c.lineWidth = Math.max(1, s * 0.09);
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(i * s * 0.3, -s * 0.9, s * 1.1, 0.9, 2.2); c.stroke(); }
    circ(c, -s * 0.2, -s * 0.22, s * 0.14, '#2C1608'); circ(c, s * 0.18, -s * 0.26, s * 0.14, '#2C1608'); circ(c, 0, s * 0.08, s * 0.16, '#2C1608');
    c.restore();
  }

  function tower(c, type, level, x, y, color, aim, t, kick) {
    const s = 1 + level * 0.1;
    c.save();
    sandBase(c, x, y, 34 * s, color);
    if (type === 'snowballer') { // a striped pump cannon with a balloon in the muzzle
      c.save(); c.translate(x, y); c.rotate(aim);
      const back = kick * 8, barrels = level === 2 ? [-9, 9] : [0];
      for (const off of barrels) {
        c.beginPath(); c.roundRect(-8 - back, off - 9, 44 * s, 18, 7); c.fillStyle = '#0E8E9E'; c.fill();
        c.fillStyle = '#FFD84D'; for (let i = 0; i < 2; i++) c.fillRect((8 + i * 13) * s - back, off - 9, 6, 18);
        c.beginPath(); c.roundRect(32 * s - back, off - 11, 7, 22, 3); c.fillStyle = '#FF7A52'; c.fill();
      }
      c.rotate(-aim); circ(c, 0, 0, 17 * s, '#0B7482'); circ(c, 0, -1, 13 * s, '#19A9B8'); ell(c, -5, -6, 5, 3.4, 'rgba(255,255,255,.7)', -0.6); c.rotate(aim);
      for (const off of barrels) balloon(c, 43 * s - back, off, 8.5, BALLOONS[(level + (off > 0 ? 1 : 0)) % 3], Math.PI / 2);
      c.restore();
    } else if (type === 'frost') { // a big caged beach fan with ribbons
      c.save(); c.translate(x, y);
      c.beginPath(); c.roundRect(-15 * s, 14 * s, 30 * s, 11 * s, 5); c.fillStyle = '#0B7482'; c.fill();
      c.fillStyle = '#0E8E9E'; c.fillRect(-4, 4, 8, 16 * s);
      const R = 25 * s, cy = -7;
      circ(c, 0, cy, R, '#FFFFFF'); circ(c, 0, cy, R - 3, '#BFF0F2');
      c.save(); c.translate(0, cy); c.rotate(t * (6 + level * 3));
      const n = 3 + level;
      for (let i = 0; i < n; i++) { c.rotate(TAU / n); ell(c, 11 * s, 3, 11 * s, 6.5 * s, i % 2 ? '#FFC93C' : '#FF7A52', 0.35); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(0, cy, R * 0.6, 0, TAU); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.moveTo(0, cy); c.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R); } c.stroke();
      c.lineWidth = 4; c.strokeStyle = '#0E8E9E'; c.beginPath(); c.arc(0, cy, R, 0, TAU); c.stroke();
      circ(c, 0, cy, 6, '#0B7482');
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 9, cy + 2); for (let k = 1; k < 6; k++) c.lineTo(i * 9 + Math.sin(t * 9 + k + i) * 2.4 + i * k * 1.8, cy + 2 + k * 5 * s); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = ['#FF5FA2', '#FFE27A', '#FF5FA2'][i + 1]; c.stroke(); }
      c.restore();
    } else if (type === 'mortar') { // a rope-bound barrel with a coconut waiting in it
      c.save(); c.translate(x, y - 3);
      circ(c, 0, 0, 26 * s, '#6E4524');
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(c, [[Math.cos(a) * 18 * s, Math.sin(a) * 18 * s], [Math.cos(a) * 25 * s, Math.sin(a) * 25 * s]], 2, '#4C2D14'); }
      c.lineWidth = 5; c.strokeStyle = '#E9CB8B'; c.beginPath(); c.arc(0, 0, 24 * s, 0, TAU); c.stroke();
      c.setLineDash([4, 5]); c.lineWidth = 5; c.strokeStyle = '#C49A55'; c.stroke(); c.setLineDash([]);
      circ(c, 0, 0, 18 * s, '#2C1808');
      if (kick < 0.2) coconut(c, 0, 1, (12 + level) * s, 0.3);
      // palm fronds for decoration, one more per level
      for (let i = 0; i <= level + 1; i++) { c.save(); c.rotate(-0.7 - i * 0.62); c.translate(27 * s, 0); ell(c, 5, 0, 12, 4.5, '#2FA35B'); line(c, [[-5, 0], [15, 0]], 1.4, '#1C7440'); c.restore(); }
      c.restore();
    } else if (type === 'aurora') { // a magnifying glass on a driftwood stand
      c.save(); c.translate(x, y);
      line(c, [[-16 * s, 20 * s], [0, 0]], 6, '#8A5A2E'); line(c, [[16 * s, 20 * s], [0, 0]], 6, '#6E4524');
      const cy = -13 * s, R = 21 * s;
      const gl = c.createRadialGradient(0, cy, 4, 0, cy, 48 * s);
      gl.addColorStop(0, `rgba(255,236,130,${0.75 + Math.sin(t * 5) * 0.12})`); gl.addColorStop(1, 'rgba(255,190,40,0)');
      circ(c, 0, cy, 48 * s, gl);
      line(c, [[R * 0.7, cy + R * 0.7], [R * 1.5, cy + R * 1.5]], 9 * s, '#C4412B'); line(c, [[R * 0.75, cy + R * 0.75], [R * 1.0, cy + R * 1.0]], 9 * s, '#F7C63C');
      const lens = c.createLinearGradient(-R, cy - R, R, cy + R);
      lens.addColorStop(0, '#FFFFFF'); lens.addColorStop(0.45, '#BDF1F4'); lens.addColorStop(1, '#FFE27A');
      circ(c, 0, cy, R, lens);
      c.save(); c.beginPath(); c.arc(0, cy, R, 0, TAU); c.clip();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.8; poly(c, [[0, cy], [Math.cos(a) * R, cy + Math.sin(a) * R], [Math.cos(a + 0.2) * R, cy + Math.sin(a + 0.2) * R]], 'rgba(255,200,40,.6)'); }
      c.restore();
      circ(c, 0, cy, 7 * s, '#FFB31F'); circ(c, 0, cy, 4.5 * s, '#FFF3B8');
      c.lineWidth = 6; c.strokeStyle = '#A8701A'; c.beginPath(); c.arc(0, cy, R, 0, TAU); c.stroke();
      c.lineWidth = 3.5; c.strokeStyle = '#F7C63C'; c.stroke();
      c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, cy, R * 0.72, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
      c.restore();
    }
    pips(c, x, y, level, color);
    c.restore();
  }

  // ---------- the sandcastle ----------
  function turret(c, x, base, w, h, flag, t, seed) {
    const top = base - h;
    const gr = c.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, '#FBE0A0'); gr.addColorStop(0.55, '#EFC57C'); gr.addColorStop(1, '#CF9D52');
    if (flag) {
      line(c, [[x, top - 6], [x, top - 34]], 3, '#8A5A2E');
      c.beginPath(); c.moveTo(x, top - 34);
      for (let i = 1; i <= 6; i++) c.lineTo(x + i * 5, top - 32 + i * 1.2 + Math.sin(t * 6 + i * 0.9 + seed) * 2.4);
      for (let i = 6; i >= 0; i--) c.lineTo(x + i * 5, top - 17 - i * 1.2 + Math.sin(t * 6 + i * 0.9 + seed) * 2.4);
      c.closePath(); c.fillStyle = flag; c.fill();
    }
    poly(c, [[x - w * 1.08, base], [x - w * 0.92, top], [x + w * 0.92, top], [x + w * 1.08, base]], gr);
    c.beginPath(); c.roundRect(x - w * 1.12, top - 6, w * 2.24, 11, 3); c.fillStyle = gr; c.fill();
    for (let i = 0; i < 3; i++) { c.beginPath(); c.roundRect(x - w * 1.12 + i * w * 0.86, top - 15, w * 0.52, 11, 2); c.fillStyle = gr; c.fill(); }
    c.fillStyle = 'rgba(150,98,40,.35)'; c.fillRect(x - w * 0.95, top + 5, w * 1.9, 3);
  }
  function castle(c, I, hp, max, t, shake) {
    const x = I.x + (shake ? (Math.random() - 0.5) * shake : 0), y = I.y, r = I.r, base = y + r * 0.45;
    const f = Math.max(0, hp / max), dmg = 1 - f, R = rng(9);
    c.save();
    // moat and mound
    ell(c, x, base + 2, r * 1.42, r * 0.42, '#C28F47'); ell(c, x, base, r * 1.34, r * 0.36, '#3FC3CC'); ell(c, x, base - 3, r * 1.18, r * 0.29, '#D9AC62');
    ell(c, x - r * 0.95, base + r * 0.16, r * 0.2, r * 0.03, 'rgba(255,255,255,.7)');
    // drawbridge toward the trail
    poly(c, [[x - r * 0.3, base - 4], [x + r * 0.02, base - 4], [x - r * 0.2, base + r * 0.36], [x - r * 0.58, base + r * 0.36]], '#8A5A2E');
    for (let i = 1; i < 4; i++) line(c, [[x - r * (0.3 + i * 0.07), base - 4 + i * r * 0.09], [x + r * (0.02 - i * 0.055), base - 4 + i * r * 0.09]], 2, '#5F3B1B');
    // the towers slump as it takes damage
    const slump = (k) => 1 - dmg * k;
    turret(c, x + r * 0.18, base - r * 0.2, r * 0.3, r * 0.82 * slump(0.35), f > 0.1 ? '#FF6B4A' : null, t, 0);
    turret(c, x - r * 0.3, base - r * 0.2, r * 0.2, r * 0.68 * slump(0.5), null, t, 1);
    turret(c, x - r * 0.72, base, r * 0.24, r * 0.74 * slump(0.6), f > 0.35 ? '#12A5B5' : null, t, 2);
    turret(c, x + r * 0.76, base, r * 0.24, r * 0.7 * slump(0.5), f > 0.55 ? '#FFC22E' : null, t, 4);
    // the front wall
    const wall = c.createLinearGradient(0, base - r * 0.6, 0, base);
    wall.addColorStop(0, '#F8D893'); wall.addColorStop(1, '#D8A75C');
    c.fillStyle = wall; c.fillRect(x - r * 0.58, base - r * 0.46, r * 1.16, r * 0.46);
    for (let i = 0; i < 6; i++) { if (dmg > 0.3 && i === 4) continue; if (dmg > 0.6 && i === 1) continue; c.beginPath(); c.roundRect(x - r * 0.58 + i * r * 0.208, base - r * 0.57, r * 0.12, r * 0.13, 2); c.fill(); }
    c.strokeStyle = 'rgba(150,98,40,.4)'; c.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) { const yy = base - i * r * 0.115; c.beginPath(); c.moveTo(x - r * 0.56, yy); c.lineTo(x + r * 0.56, yy); c.stroke(); }
    // cracks as it takes damage
    c.strokeStyle = '#8A5524'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let k = 0; k < Math.floor(dmg * 9); k++) {
      let cx = x + (R() - 0.5) * r * 1.5, cy = base - r * 0.05 - R() * r * 0.42;
      c.beginPath(); c.moveTo(cx, cy);
      for (let j = 0; j < 4; j++) { cx += (R() - 0.5) * 26; cy += R() * 9; c.lineTo(cx, Math.min(base, cy)); }
      c.stroke();
    }
    // gate, windows and shells
    c.beginPath(); c.moveTo(x - r * 0.33, base - 2); c.lineTo(x - r * 0.33, base - r * 0.2); c.arc(x - r * 0.14, base - r * 0.2, r * 0.19, Math.PI, 0); c.lineTo(x + r * 0.05, base - 2); c.closePath(); c.fillStyle = '#6B3F1C'; c.fill();
    c.strokeStyle = '#B98A49'; c.lineWidth = 3; c.stroke();
    for (const [wx, wy] of [[0.18, -0.78], [-0.72, -0.42], [0.76, -0.4]]) { c.beginPath(); c.roundRect(x + r * wx - 5, base + r * wy * slump(0.5), 10, 15, [5, 5, 1, 1]); c.fillStyle = '#7A4A22'; c.fill(); }
    for (const [sx, sy, col] of [[0.22, -0.26, '#FF8A6B'], [0.42, -0.2, '#FFFFFF'], [-0.46, -0.24, '#FFFFFF']]) { ell(c, x + r * sx, base + r * sy, 7, 6, col); c.strokeStyle = 'rgba(150,70,40,.5)'; c.lineWidth = 1.2; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + r * sx, base + r * sy + 5); c.lineTo(x + r * sx + i * 4, base + r * sy - 4); c.stroke(); } }
    // crumbled sand at its feet
    for (let k = 0; k < Math.floor(dmg * 14); k++) { const bx = x + (R() - 0.5) * r * 2.2, rr = 5 + R() * 9; ell(c, bx, base + 4 + R() * 12, rr, rr * 0.6, k % 2 ? '#E8BE75' : '#CF9D52'); }
    // health bar
    const w = 150, bx = x - w / 2 - 10, by = y - r * 0.7 - 40;
    c.fillStyle = 'rgba(14,70,80,.8)'; c.beginPath(); c.roundRect(bx - 4, by - 4, w + 8, 22, 11); c.fill();
    c.fillStyle = f > 0.5 ? '#5ED17A' : f > 0.25 ? '#FFC93C' : '#FF5A5F';
    c.beginPath(); c.roundRect(bx, by, w * f, 14, 7); c.fill();
    c.restore();
  }

  // ---------- background ----------
  function background(cfg) {
    const cv = document.createElement('canvas');
    cv.width = 1600; cv.height = 900;
    const c = cv.getContext('2d');
    const R = rng(77);
    const g = c.createLinearGradient(0, 0, 1600, 900);
    g.addColorStop(0, '#FCEBBE'); g.addColorStop(0.6, '#F8DDA0'); g.addColorStop(1, '#F1CD86');
    c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    // wind ripples and grains
    c.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const x = 130 + R() * 1470, y = R() * 900, w = 30 + R() * 90;
      c.globalAlpha = 0.16 + R() * 0.2; c.lineWidth = 2 + R() * 2.5; c.strokeStyle = R() < 0.5 ? '#FFF8DF' : '#DDB26B';
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + w * 0.3, y - 9, x + w * 0.6, y + 9, x + w, y - 2); c.stroke();
    }
    for (let i = 0; i < 700; i++) { c.globalAlpha = 0.25 + R() * 0.4; circ(c, R() * 1600, R() * 900, 0.8 + R() * 1.6, R() < 0.5 ? '#FFFBEA' : '#C89650'); }
    c.globalAlpha = 1;
    // the shore: wet sand, then shallows, then deep water at the edge of the screen
    const shore = (off, amp, fill) => {
      c.beginPath(); c.moveTo(0, 0);
      for (let y = 0; y <= 900; y += 12) c.lineTo(off + Math.sin(y * 0.019 + 1) * amp + Math.sin(y * 0.047) * amp * 0.4, y);
      c.lineTo(0, 900); c.closePath(); c.fillStyle = fill; c.fill();
    };
    shore(134, 9, 'rgba(196,146,80,.45)');
    const sea = c.createLinearGradient(0, 0, 115, 0);
    sea.addColorStop(0, '#087F9C'); sea.addColorStop(0.55, '#18B0BF'); sea.addColorStop(1, '#7FE3DC');
    shore(106, 9, sea);
    for (let i = 0; i < 46; i++) { const sx = R() * 78, sy = R() * 900, w = 8 + R() * 18; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + w / 2, sy - 5, sx + w, sy); c.stroke(); }
    // the tide pool the crabs climb out of
    c.beginPath(); c.ellipse(66, 560, 92, 66, 0, 0, TAU); c.fillStyle = '#D9AE68'; c.fill();
    for (let i = 0; i < 15; i++) {
      const a = 0.62 + (i / 14) * (TAU - 1.24), rx = 66 + Math.cos(a) * 80, ry = 560 + Math.sin(a) * 56, s = 10 + R() * 9;
      if (rx < -10) continue;
      ell(c, rx + 3, ry + s * 0.5, s * 1.1, s * 0.6, 'rgba(60,40,20,.28)'); ell(c, rx, ry, s, s * 0.8, '#7D7468'); ell(c, rx - s * 0.2, ry - s * 0.25, s * 0.65, s * 0.4, '#A79C8B');
      if (i % 3 === 0) ell(c, rx + s * 0.2, ry + s * 0.1, s * 0.4, s * 0.25, '#4E9A5F');
    }
    ell(c, 58, 560, 58, 36, '#18B0BF'); ell(c, 54, 562, 44, 26, '#0A7C95'); ell(c, 50, 563, 28, 15, '#065A70');
    // the trail: damp sand churned up by claws
    const P = cfg.path;
    const stroke = (w, col) => line(c, P, w, col);
    stroke(98, '#C99B55'); stroke(86, '#E0B56F'); stroke(54, '#E9C485');
    const start = 150;
    let d = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, ay] = P[i], [bx, by] = P[i + 1], len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len;
      for (let s = 0; s < len; s += 19, d += 19) {
        const px = ax + ux * s, py = ay + uy * s;
        if (d < start) continue;
        for (const side of [-1, 1]) { const o = side * (14 + R() * 13), j = (R() - 0.5) * 12; c.save(); c.translate(px - uy * o + ux * j, py + ux * o + uy * j); c.rotate(Math.atan2(uy, ux) + side * 0.5); ell(c, 0, 0, 5.5, 2, 'rgba(150,98,40,.42)'); c.restore(); }
        if (R() < 0.25) { const o = (R() < 0.5 ? -1 : 1) * (44 + R() * 6); circ(c, px - uy * o, py + ux * o, 3 + R() * 4, ['#FFF3D6', '#C9A06A', '#F2A58A'][Math.floor(R() * 3)]); }
      }
    }
    // scenery, kept off the trail and the pads
    const far = clearSpot(cfg);
    const items = [];
    for (let i = 0; i < 900 && items.length < 34; i++) {
      const x = R() * 1600, y = R() * 900;
      if (far(x, y, 76) && far(x, y - 55, 60) && items.every((o) => Math.hypot(o.x - x, o.y - y) > 72)) items.push({ x, y, k: items.length });
    }
    items.sort((a, b) => a.y - b.y);
    const kinds = [palm, umbrella, starfish, grass, bucket, palm, ball3, shells, rocks, grass];
    for (const it of items) kinds[it.k % kinds.length](c, it.x, it.y, it.k, R);
    return cv;
  }
  function palm(c, x, y, k) {
    const lean = k % 2 ? 1 : -1, tx = x + lean * 14, ty = y - 62;
    ell(c, x + 16, y + 4, 36, 11, SHADE);
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9, w = 11 - a * 4; line(c, [[x + lean * 14 * a * a, y - 62 * a], [x + lean * 14 * b * b, y - 62 * b]], w, i % 2 ? '#A06A36' : '#8A5729'); }
    for (const [i, a] of [-0.15, 0.55, 1.25, Math.PI - 0.55 + 0.1, Math.PI + 0.15, Math.PI + 0.85, -0.85].entries()) {
      const L = 43, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.62 + 9, mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.5 - 10;
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my - 7, ex, ey); c.quadraticCurveTo(mx, my + 11, tx, ty); c.closePath();
      c.fillStyle = ['#2FA35B', '#3DB86A', '#27904E'][i % 3]; c.fill();
      c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my + 1, ex, ey); c.lineWidth = 1.5; c.strokeStyle = '#1C7440'; c.stroke();
    }
    coconut(c, tx - 5, ty + 5, 5.5); coconut(c, tx + 6, ty + 6, 5.5);
  }
  function umbrella(c, x, y, k) {
    const [a, b] = [['#19A9B8', '#FFF6DC'], ['#FF7A52', '#FFE9A8'], ['#FF5FA2', '#FFF6DC']][k % 3];
    ell(c, x + 12, y + 8, 44, 17, SHADE);
    // towel
    c.save(); c.translate(x + 6, y + 6); c.rotate(-0.12); c.fillStyle = b; c.fillRect(-8, -9, 50, 20); c.fillStyle = a; for (let i = 0; i < 4; i++) c.fillRect(-5 + i * 12, -9, 5, 20); c.restore();
    line(c, [[x, y], [x - 5, y - 52]], 4, '#F4EBD5');
    for (let i = 0; i < 6; i++) { // the canopy, seen a little from above
      const p0 = Math.PI + (i / 6) * Math.PI, p1 = Math.PI + ((i + 1) / 6) * Math.PI;
      const q0 = [x - 5 + Math.cos(p0) * 40, y - 42 + Math.sin(p0) * 4 + Math.abs(Math.cos(p0)) * 6], q1 = [x - 5 + Math.cos(p1) * 40, y - 42 + Math.sin(p1) * 4 + Math.abs(Math.cos(p1)) * 6];
      c.beginPath(); c.moveTo(x - 5, y - 70); c.quadraticCurveTo((x - 5 + q0[0] * 2) / 3, y - 66, q0[0], q0[1]); c.quadraticCurveTo((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2 - 7, q1[0], q1[1]); c.quadraticCurveTo((x - 5 + q1[0] * 2) / 3, y - 66, x - 5, y - 70); c.closePath();
      c.fillStyle = i % 2 ? b : a; c.fill();
    }
    circ(c, x - 5, y - 71, 3.5, a);
  }
  function starfish(c, x, y, k) {
    c.save(); c.translate(x, y); c.rotate(k * 0.7);
    for (const [s, col, o] of [[17, SHADE, 3], [17, '#F0704E', 0]]) {
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, rr = i % 2 ? s * 0.45 : s; c.lineTo(Math.cos(a) * rr + o, Math.sin(a) * rr + o); }
      c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = col; c.stroke();
    }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; for (const d of [5, 10, 15]) circ(c, Math.cos(a) * d, Math.sin(a) * d, 1.5, '#FFD3B0'); }
    c.restore();
  }
  function grass(c, x, y, k, R) {
    ell(c, x, y + 2, 24, 7, SHADE);
    for (let i = 0; i < 13; i++) { const o = (i - 6) * 3, h = 20 + R() * 18; c.beginPath(); c.moveTo(x + o - 2, y); c.quadraticCurveTo(x + o * 1.3, y - h * 0.6, x + o * 2.1, y - h); c.quadraticCurveTo(x + o * 1.3 + 3, y - h * 0.5, x + o + 3, y); c.closePath(); c.fillStyle = ['#7FAE4B', '#98C25A', '#6A983D'][i % 3]; c.fill(); }
  }
  function bucket(c, x, y) {
    ell(c, x + 5, y + 2, 26, 8, SHADE);
    // a zombie got this sand friend too: one X eye
    poly(c, [[x + 14, y + 2], [x + 18, y - 17], [x + 36, y - 17], [x + 40, y + 2]], '#E8BE75'); for (let i = 0; i < 3; i++) { c.fillStyle = '#E8BE75'; c.fillRect(x + 18 + i * 7, y - 22, 4, 6); }
    circ(c, x + 23, y - 8, 2, '#4C2D14'); line(c, [[x + 29, y - 11], [x + 34, y - 6]], 1.6, '#4C2D14'); line(c, [[x + 34, y - 11], [x + 29, y - 6]], 1.6, '#4C2D14');
    poly(c, [[x - 18, y - 28], [x + 10, y - 28], [x + 5, y + 2], [x - 13, y + 2]], '#19A9B8'); ell(c, x - 4, y - 28, 14, 4.5, '#0B7482'); ell(c, x - 4, y - 30, 11, 5, '#E8BE75');
    poly(c, [[x - 16.5, y - 19], [x + 8.5, y - 19], [x + 7.3, y - 12], [x - 15.3, y - 12]], '#FFD84D');
    line(c, [[x + 2, y - 32], [x + 13, y - 54]], 3.5, '#FF7A52'); ell(c, x + 14, y - 56, 6, 3.5, '#FF7A52', -1);
  }
  function ball3(c, x, y) {
    ell(c, x + 4, y + 2, 20, 7, SHADE);
    c.save(); c.translate(x, y - 14); c.rotate(0.4);
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, -3); c.arc(0, 0, 18, (i / 6) * TAU, ((i + 1) / 6) * TAU); c.closePath(); c.fillStyle = ['#FF7A52', '#FFFFFF', '#19A9B8', '#FFFFFF', '#FFC22E', '#FFFFFF'][i]; c.fill(); }
    circ(c, 0, -3, 4, '#fff'); ell(c, -7, -9, 5, 3, 'rgba(255,255,255,.7)', -0.7);
    c.restore();
  }
  function shells(c, x, y, k) {
    for (const [ox, oy, s, col] of [[0, 0, 13, '#FFD0BE'], [20, 9, 9, '#FFFFFF'], [-17, 10, 8, '#F5A78D']]) {
      const sx = x + ox, sy = y + oy;
      ell(c, sx + 2, sy + 3, s, s * 0.5, SHADE);
      c.beginPath(); c.moveTo(sx, sy + s * 0.5); for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; c.lineTo(sx + Math.cos(a) * s, sy + Math.sin(a) * s * (i % 2 ? 0.92 : 1.05)); } c.closePath(); c.fillStyle = col; c.fill();
      for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; line(c, [[sx, sy + s * 0.4], [sx + Math.cos(a) * s * 0.85, sy + Math.sin(a) * s * 0.85]], 1.2, 'rgba(170,80,50,.45)'); }
    }
  }
  function rocks(c, x, y) {
    ell(c, x + 4, y + 5, 32, 12, SHADE);
    ell(c, x, y - 4, 24, 16, '#8D8274'); ell(c, x - 5, y - 9, 16, 8, '#B5A996'); ell(c, x + 20, y + 1, 13, 9, '#7D7468'); ell(c, x + 17, y - 2, 8, 4, '#A79C8B');
  }

  // Drawn over the background every frame: surf washing up the sand and ripples in the pool
  function ground(c, t) {
    for (const [phase, alpha] of [[0, 0.95], [2.4, 0.55]]) {
      const out = Math.sin(t * 0.7 + phase) * 10;
      c.beginPath();
      for (let y = -10; y <= 910; y += 14) c.lineTo(104 + out + Math.sin(y * 0.019 + 1) * 9 + Math.sin(y * 0.06 + t * 1.3 + phase) * 4, y);
      c.lineWidth = 7; c.strokeStyle = `rgba(255,255,255,${alpha})`; c.lineCap = 'round'; c.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const a = (t * 0.45 + i / 3) % 1;
      c.beginPath(); c.ellipse(54, 562, 12 + a * 42, 7 + a * 26, 0, 0, TAU); c.lineWidth = 3; c.strokeStyle = `rgba(230,255,252,${(1 - a) * 0.8})`; c.stroke();
    }
  }

  // ---------- projectiles and effects (a runs from 0 to 1 over the effect's life) ----------
  function shotBalloon(c, x, y, a, seed) { balloon(c, x, y, 7.5, BALLOONS[seed % 3], a * 9); }
  function shell(c, x, y, a) { coconut(c, x, y, 15, a * 11); }
  function lob(c, x, y, a, color) { balloon(c, x, y, 12.5, color, a * 7); }
  function splat(c, x, y, a, color) {
    c.save(); c.globalAlpha = 1 - a; c.translate(x, y);
    const n = 11, R = 28 + a * 26;
    c.beginPath(); for (let i = 0; i < n * 2; i++) { const an = (i / (n * 2)) * TAU + x, rr = i % 2 ? R * 0.68 : R * (1 + ((i * 7) % 5) * 0.08); c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    c.closePath(); c.fillStyle = '#6FDCEB'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = color; c.stroke();
    circ(c, 0, 0, R * 0.42, 'rgba(255,255,255,.75)');
    c.restore();
  }
  // focused sunlight
  function beam(c, x, y, px, py, level, t) {
    const sy = y - 13 * (1 + level * 0.1), a = Math.atan2(py - sy, px - x), w0 = 17 + level * 2, w1 = 3 + level * 1.5;
    const nx = -Math.sin(a), ny = Math.cos(a);
    c.save();
    const gr = c.createLinearGradient(x, sy, px, py);
    gr.addColorStop(0, 'rgba(255,240,150,.45)'); gr.addColorStop(1, 'rgba(255,170,30,.95)');
    poly(c, [[x + nx * w0, sy + ny * w0], [px + nx * w1, py + ny * w1], [px - nx * w1, py - ny * w1], [x - nx * w0, sy - ny * w0]], gr);
    line(c, [[x, sy], [px, py]], 2.5 + level + Math.sin(t * 30), '#FFFDE8');
    const g = 20 + level * 5 + Math.sin(t * 24) * 3, hot = c.createRadialGradient(px, py, 1, px, py, g);
    hot.addColorStop(0, '#FFFFFF'); hot.addColorStop(0.35, 'rgba(255,225,90,.9)'); hot.addColorStop(1, 'rgba(255,120,20,0)');
    circ(c, px, py, g, hot);
    c.restore();
  }
  // the Big Wave: a curling wall of surf whose front is at x
  function sweep(c, x, av) {
    const front = (y, off) => x + off + Math.sin(y * 0.021 + av * 7) * 34 + Math.sin(y * 0.053 - av * 5) * 14;
    const gr = c.createLinearGradient(x - 620, 0, x + 110, 0);
    gr.addColorStop(0, 'rgba(24,176,191,0)'); gr.addColorStop(0.35, 'rgba(24,176,191,.75)'); gr.addColorStop(0.8, 'rgba(10,130,165,.96)'); gr.addColorStop(1, 'rgba(90,220,220,1)');
    c.beginPath(); c.moveTo(x - 620, -20); for (let y = -20; y <= 920; y += 20) c.lineTo(front(y, 60), y); c.lineTo(x - 620, 920); c.closePath(); c.fillStyle = gr; c.fill();
    for (let k = 0; k < 4; k++) { // streaks running up the face
      c.beginPath(); for (let y = -20; y <= 920; y += 20) c.lineTo(front(y + k * 60, -60 - k * 95), y); c.lineWidth = 9 - k * 1.6; c.lineCap = 'round'; c.strokeStyle = `rgba(210,255,250,${0.6 - k * 0.12})`; c.stroke();
    }
    for (let y = -20; y <= 920; y += 26) { // the foaming lip
      const f = front(y, 60), s = 26 + Math.sin(y * 1.7 + av * 9) * 9;
      circ(c, f - 16, y + 8, s * 0.95, '#BDF3F0'); circ(c, f, y, s, '#FFFFFF'); circ(c, f + 24 + Math.sin(y + av * 14) * 12, y + 13, s * 0.35, '#FFFFFF');
    }
  }
  // gull shadows drifting over the beach, and the sun catching the sand
  const gulls = Array.from({ length: 3 }, (_, i) => ({ x: Math.random() * 1600, y: 120 + i * 260, v: 70 + Math.random() * 40, w: i * 2.1 }));
  const glints = Array.from({ length: 34 }, () => ({ x: Math.random() * 1600, y: Math.random() * 900, w: Math.random() * TAU, s: 3 + Math.random() * 5 }));
  function weather(c, t, dt) {
    for (const b of gulls) {
      b.x += b.v * dt; b.y -= b.v * 0.18 * dt;
      if (b.x > 1700) { b.x = -100; b.y = 200 + Math.random() * 680; }
      const f = Math.sin(t * 3 + b.w) * 9;
      c.beginPath(); c.moveTo(b.x - 44, b.y - f); c.quadraticCurveTo(b.x - 20, b.y - 15, b.x, b.y); c.quadraticCurveTo(b.x + 20, b.y - 15, b.x + 44, b.y - f); c.quadraticCurveTo(b.x + 20, b.y - 1, b.x, b.y + 9); c.quadraticCurveTo(b.x - 20, b.y - 1, b.x - 44, b.y - f); c.closePath(); c.fillStyle = 'rgba(90,60,30,.17)'; c.fill();
    }
    for (const g of glints) {
      const a = Math.sin(t * 1.6 + g.w);
      if (a < 0.55) continue;
      const s = g.s * (a - 0.55) * 2.2;
      poly(c, [[g.x, g.y - s * 1.6], [g.x + s * 0.35, g.y - s * 0.35], [g.x + s * 1.6, g.y], [g.x + s * 0.35, g.y + s * 0.35], [g.x, g.y + s * 1.6], [g.x - s * 0.35, g.y + s * 0.35], [g.x - s * 1.6, g.y], [g.x - s * 0.35, g.y - s * 0.35]], 'rgba(255,255,255,.9)');
    }
  }

  const colors = {
    shadow: 'rgba(110,62,18,.28)', hpBack: 'rgba(14,70,80,.8)', textEdge: 'rgba(92,46,10,.9)', coin: '#FFE27A',
    ball: '#8FE6F2', lob: '#6FDCEB', boom: '#FFF6DC', boomRing: '124,74,36', frostRing: '255,255,255',
    kill: '#F0A070', bigKill: '#C9A9C0', guts: '#7FA64A', bite: '#E8BE75', scrap: '#E8BE75', beam: '#FFB31F', sweep: '#D6FBF8', steam: 'rgba(255,226,60,.8)',
  };

  // ---------- the phone's map (TV units, drawn rotated a quarter turn) ----------
  const DOT = [['#C8643F', 1], ['#A98549', 0.85], ['#DD8560', 0.6], ['#55507A', 1.5], ['#A3214B', 2.2]];
  const mini = {
    back: '#0E7C8C', range: '14,124,140', number: '#0E7C8C', padLine: '#19A9B8', towerLine: '#7A4A22', splat: '#8FE6F2', reload: 'rgba(14,70,80,.6)',
    background(k, cfg) {
      const R = rng(5);
      k.fillStyle = '#F9E0A6'; k.fillRect(0, 0, 1600, 900);
      for (let i = 0; i < 130; i++) circ(k, 150 + R() * 1450, R() * 900, 3 + R() * 3, R() < 0.5 ? '#FFF3CC' : '#E6C27C');
      k.fillStyle = '#E3BC78'; k.fillRect(0, 0, 135, 900); k.fillStyle = '#FFFFFF'; k.fillRect(0, 0, 116, 900); k.fillStyle = '#18B0BF'; k.fillRect(0, 0, 105, 900);
      line(k, cfg.path, 94, '#C99B55'); line(k, cfg.path, 80, '#E6BF7C');
      ell(k, 62, 560, 62, 56, '#7D7468'); ell(k, 54, 560, 44, 36, '#0A7C95');
      // the castle from above: moat, walls and four towers
      const I = cfg.igloo, s = I.r;
      circ(k, I.x, I.y, s * 1.12, '#3FC3CC'); circ(k, I.x, I.y, s * 0.98, '#D9AC62');
      k.fillStyle = '#F6D793'; k.strokeStyle = '#A97635'; k.lineWidth = 6;
      k.beginPath(); k.rect(I.x - s * 0.5, I.y - s * 0.5, s, s); k.fill(); k.stroke();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.beginPath(); k.arc(I.x + a * s * 0.5, I.y + b * s * 0.5, s * 0.27, 0, TAU); k.fillStyle = '#FBE3A9'; k.fill(); k.stroke(); }
      k.fillStyle = '#6B3F1C'; k.fillRect(I.x - s * 0.62, I.y - s * 0.17, s * 0.3, s * 0.34);
      circ(k, I.x + s * 0.05, I.y, s * 0.17, '#FF6B4A');
    },
    // the map is turned, so a crab's left and right are the TV's up and down
    enemy(k, type, x, y) {
      const [col, s] = DOT[type] || DOT[0];
      k.strokeStyle = '#4C2414'; k.lineWidth = 3.5 * s;
      k.beginPath(); for (const o of [-9, 0, 9]) { k.moveTo(x + o * s * 0.7, y - 23 * s); k.lineTo(x + o * s * 0.5, y + 23 * s); } k.stroke();
      for (const side of [-1, 1]) circ(k, x + 15 * s, y + side * 17 * s, 7 * s, col);
      ell(k, x, y, 13 * s, 18 * s, '#4C2414'); ell(k, x, y, 10.5 * s, 15.5 * s, col);
      circ(k, x + 9 * s, y - 5 * s, 4.5 * s, '#FFF7DD'); circ(k, x + 9 * s, y + 5 * s, 4.5 * s, '#FFF7DD'); circ(k, x + 10 * s, y + 5 * s, 2.6 * s, '#FF3B3B');
    },
  };

  ART.classic = { enemy: crab, tower, pad, base: castle, background, ground, ball: shotBalloon, shell, lob, splat, beam, sweep, weather, colors, mini };
})();
