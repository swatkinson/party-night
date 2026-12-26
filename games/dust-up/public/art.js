// Everything drawn on the canvas: bunnies, junk platforms, backdrops, shots and the sparkle on top.
// Reads the sim, never changes it.
window.DU_ART = (() => {
  const INK = '#2b1d2e', TAU = Math.PI * 2;
  // One look per seat: fur, darker fur, ears, and something found under the couch
  const LOOKS = [
    { fur: '#f2a65a', dark: '#c4702f', ears: 'up', hat: 'button', name: 'Marmalade' },
    { fur: '#7cc7e8', dark: '#3f86ad', ears: 'flop', hat: 'cap', name: 'Denim' },
    { fur: '#e87aa4', dark: '#ad4470', ears: 'up', hat: 'bow', name: 'Cotton Candy' },
    { fur: '#a5cf6b', dark: '#658f34', ears: 'one', hat: 'thimble', name: 'Moss' },
    { fur: '#b79be8', dark: '#7857b5', ears: 'flop', hat: 'pin', name: 'Lilac' },
    { fur: '#f3e6cf', dark: '#b39c78', ears: 'up', hat: 'clip', name: 'Oat' },
    { fur: '#8a8fa3', dark: '#4f5468', ears: 'one', hat: 'candy', name: 'Ash' },
    { fur: '#ef6a5b', dark: '#a8362c', ears: 'flop', hat: 'button', name: 'Brick' },
  ];
  const images = {};
  for (const k in window.DU_SPRITES) { const i = new Image(); i.src = window.DU_SPRITES[k]; images[k] = i; }
  const sprite = (g, k, x, y, size, a = 0) => { const i = images[k]; if (!i?.complete || !i.naturalWidth) return; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(i, -size / 2, -size / 2, size, size); g.restore(); };
  const rand = (seed) => { let s = Math.floor(seed * 1e6) || 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };

  // Scruffy fur is slow to stroke, so each look is drawn once
  const furs = {};
  function fur(l) {
    if (furs[l]) return furs[l];
    const c = document.createElement('canvas'); c.width = c.height = 200;
    const g = c.getContext('2d'), L = LOOKS[l], r = rand(0.31 + l * 0.07);
    g.translate(100, 100); g.lineCap = 'round';
    const ring = (n, from, to, w, col) => { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.1, b = a + (r() - 0.3) * 0.5, e = to * (0.88 + r() * 0.2); g.beginPath(); g.moveTo(Math.cos(a) * from, Math.sin(a) * from); g.quadraticCurveTo(Math.cos(a) * e * 0.8, Math.sin(a) * e * 0.8, Math.cos(b) * e, Math.sin(b) * e); g.stroke(); } };
    ring(46, 40, 76, 13, INK); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill();
    ring(46, 36, 69, 7, L.dark); g.fillStyle = L.fur; g.beginPath(); g.arc(0, 0, 57, 0, TAU); g.fill();
    ring(38, 30, 60, 6, L.fur);
    g.globalAlpha = 0.5; ring(16, 38, 52, 3, L.dark); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-20, -28, 16, 9, -0.6, 0, TAU); g.fill();
    return (furs[l] = c);
  }

  function hat(g, kind, R) {
    g.lineWidth = R * 0.1; g.strokeStyle = INK;
    const y = -R * 0.98;
    if (kind === 'button') { g.fillStyle = '#5bb8a6'; g.beginPath(); g.ellipse(0, y, R * 0.42, R * 0.2, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * R * 0.13, y, R * 0.05, 0, TAU); g.fill(); } }
    if (kind === 'cap') { g.fillStyle = '#e8574b'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-R * 0.5 + (i / 8) * R, y + (i % 2 ? R * 0.18 : R * 0.08)); g.lineTo(R * 0.38, y - R * 0.18); g.lineTo(-R * 0.38, y - R * 0.18); g.closePath(); g.fill(); g.stroke(); }
    if (kind === 'bow') { g.fillStyle = '#ffd84d'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, y); g.lineTo(d * R * 0.45, y - R * 0.25); g.lineTo(d * R * 0.45, y + R * 0.2); g.closePath(); g.fill(); g.stroke(); } }
    if (kind === 'thimble') { g.fillStyle = '#c9d3dc'; g.beginPath(); g.moveTo(-R * 0.32, y + R * 0.14); g.lineTo(-R * 0.22, y - R * 0.4); g.quadraticCurveTo(0, y - R * 0.58, R * 0.22, y - R * 0.4); g.lineTo(R * 0.32, y + R * 0.14); g.closePath(); g.fill(); g.stroke(); }
    if (kind === 'pin') { g.beginPath(); g.moveTo(0, y + R * 0.2); g.lineTo(R * 0.25, y - R * 0.45); g.stroke(); g.fillStyle = '#e8574b'; g.beginPath(); g.arc(R * 0.27, y - R * 0.5, R * 0.16, 0, TAU); g.fill(); g.stroke(); }
    if (kind === 'clip') { g.strokeStyle = INK; g.lineWidth = R * 0.2; const p = () => { box(g, -R * 0.4, y - R * 0.2, R * 0.8, R * 0.32, R * 0.16); g.stroke(); }; p(); g.strokeStyle = '#7cc7e8'; g.lineWidth = R * 0.1; p(); }
    if (kind === 'candy') { g.fillStyle = '#f28ab2'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * R * 0.2, y); g.lineTo(d * R * 0.5, y - R * 0.18); g.lineTo(d * R * 0.5, y + R * 0.18); g.closePath(); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, y, R * 0.24, 0, TAU); g.fill(); g.stroke(); }
  }

  // o: { look, vx, vy, aim, t, squash, dead, mood: 'scared' | 'happy' | 'angry' }
  function bunny(g, x, y, R, o) {
    const L = LOOKS[o.look % LOOKS.length];
    const sq = o.squash || 0, sway = Math.max(-1, Math.min(1, (o.vx || 0) / 600)), rise = Math.max(-1, Math.min(1, (o.vy || 0) / 900));
    g.save(); g.translate(x, y); g.rotate(sway * 0.16); g.scale(1 + sq * 0.35 - Math.abs(rise) * 0.08, 1 - sq * 0.35 + Math.abs(rise) * 0.1);
    const run = Math.sin((o.t || 0) * 18) * Math.min(1, Math.abs(o.vx || 0) / 200);
    g.fillStyle = L.dark; g.strokeStyle = INK; g.lineWidth = R * 0.13;
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * R * 0.45, R * 0.95 + (o.air ? R * 0.1 : d * run * R * 0.12), R * 0.34, R * 0.18, 0, 0, TAU); g.fill(); g.stroke(); }
    for (const d of [-1, 1]) {
      const flop = L.ears === 'flop' || (L.ears === 'one' && d > 0);
      g.save(); g.translate(d * R * 0.42, -R * 0.72); g.rotate(d * (flop ? 1.15 : 0.18) - sway * 0.6 + rise * d * 0.45 + Math.sin((o.t || 0) * 3 + d) * 0.05);
      g.fillStyle = L.fur; g.beginPath(); g.ellipse(0, -R * 0.55, R * 0.24, R * 0.66, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = L.dark; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(0, -R * 0.55, R * 0.1, R * 0.42, 0, 0, TAU); g.fill(); g.restore();
    }
    g.drawImage(fur(o.look % LOOKS.length), -R * 1.5, -R * 1.5, R * 3, R * 3);
    const ax = (o.aim?.x || 0) * R * 0.16, ay = (o.aim?.y || 0) * R * 0.14, mood = o.mood, blink = !mood && ((o.t || 0) + o.look * 0.7) % 3.4 < 0.12;
    for (const d of [-1, 1]) {
      const ex = d * R * 0.34 + ax * 0.8, ey = -R * 0.1 + ay * 0.8;
      if (o.dead) { g.lineWidth = R * 0.12; g.beginPath(); g.moveTo(ex - R * 0.14, ey - R * 0.14); g.lineTo(ex + R * 0.14, ey + R * 0.14); g.moveTo(ex + R * 0.14, ey - R * 0.14); g.lineTo(ex - R * 0.14, ey + R * 0.14); g.stroke(); continue; }
      if (blink) { g.lineWidth = R * 0.1; g.beginPath(); g.moveTo(ex - R * 0.18, ey); g.lineTo(ex + R * 0.18, ey); g.stroke(); continue; }
      if (mood === 'happy') { g.lineWidth = R * 0.12; g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey + R * 0.1, R * 0.2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); continue; }
      const wide = mood === 'scared' ? 1.25 : 1;
      g.fillStyle = '#fff'; g.lineWidth = R * 0.08; g.beginPath(); g.ellipse(ex, ey, R * 0.24 * wide, R * 0.29 * wide, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(ex + ax * 0.7, ey + ay * 0.9, R * (mood === 'scared' ? 0.08 : 0.13), 0, TAU); g.fill();
      if (mood === 'angry') { g.lineWidth = R * 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(ex - d * R * 0.24, ey - R * 0.2); g.lineTo(ex + d * R * 0.26, ey - R * 0.42); g.stroke(); }
    }
    g.fillStyle = INK; g.beginPath(); g.ellipse(ax * 1.2, R * 0.26 + ay, R * 0.1, R * 0.07, 0, 0, TAU); g.fill();
    if (mood === 'scared' || mood === 'happy') { g.fillStyle = '#7a2b3f'; g.lineWidth = R * 0.06; g.beginPath(); if (mood === 'happy') { g.arc(ax * 1.2, R * 0.36 + ay, R * 0.17, 0, Math.PI); g.closePath(); } else g.ellipse(ax * 1.2, R * 0.46 + ay, R * 0.11, R * 0.15, 0, 0, TAU); g.fill(); g.stroke(); } else { g.lineWidth = R * 0.07; g.beginPath(); g.arc(ax * 1.2 - R * 0.09, R * 0.34 + ay, R * 0.09, 0, Math.PI); g.arc(ax * 1.2 + R * 0.09, R * 0.34 + ay, R * 0.09, 0, Math.PI); g.stroke(); }
    hat(g, L.hat, R);
    g.restore();
  }

  const BOOKS = ['#b8443f', '#2f6f7d', '#6b4a8c', '#3d7a4b', '#c07a2c'];
  function plat(g, p, T) {
    const { w, h } = p, r = rand(p.seed + 0.01), x = -w / 2, y = -h / 2;
    g.save(); if (p.gone) g.globalAlpha *= 0.16; g.translate(p.x, p.y); g.rotate(p.a);
    g.lineWidth = 5; g.strokeStyle = INK; g.lineJoin = 'round';
    const clip = (fn) => { g.save(); g.clip(); fn(); g.restore(); };
    if (p.k === 'book') {
      const col = BOOKS[Math.floor(p.seed * 5) % 5];
      box(g, x, y, w, h, 6); g.fillStyle = col; g.fill();
      g.fillStyle = '#f4e6c6'; g.fillRect(x + 12, y + 8, w - 6, h - 16); g.strokeStyle = '#cdb78c'; g.lineWidth = 2;
      for (let i = y + 13; i < h / 2 - 9; i += 5) { g.beginPath(); g.moveTo(x + 14, i); g.lineTo(w / 2, i); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 5; box(g, x, y, w, h, 6); g.stroke();
      g.fillStyle = '#ffd84d'; if (w > 110) { g.fillRect(w / 2 - 46, h / 2 - 8, 16, 26); g.lineWidth = 3; g.strokeRect(w / 2 - 46, h / 2 - 8, 16, 26); }
    } else if (p.k === 'ruler') {
      box(g, x, y, w, h, 3); g.fillStyle = '#e9c46a'; g.fill(); g.lineWidth = 2;
      for (let i = 0, k = x + 10; k < w / 2 - 6; k += 10, i++) { g.beginPath(); g.moveTo(k, y); g.lineTo(k, y + (i % 5 ? 7 : 13)); g.stroke(); }
      g.lineWidth = 5; box(g, x, y, w, h, 3); g.stroke();
    } else if (p.k === 'cushion') {
      box(g, x, y, w, h, 26); g.fillStyle = '#d9695f'; g.fill();
      clip(() => { g.strokeStyle = '#efa08c'; g.lineWidth = 9; for (let k = x - h; k < w / 2; k += 38) { g.beginPath(); g.moveTo(k, h / 2); g.lineTo(k + h, y); g.stroke(); } });
      box(g, x, y, w, h, 26); g.stroke(); g.fillStyle = '#ffd84d'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.stroke();
    } else if (p.k === 'tray') {
      box(g, x, y, w, h, 14); g.fillStyle = '#5bb8a6'; g.fill(); g.stroke(); g.fillStyle = '#fdf6e8'; for (let k = x + 26; k < w / 2 - 14; k += 34) { g.beginPath(); g.arc(k, 0, 5, 0, TAU); g.fill(); }
    } else if (p.k === 'plate') {
      box(g, x, y, w, h * 0.62, 12); g.fillStyle = '#fdf6e8'; g.fill(); g.stroke(); box(g, x + w * 0.2, y + h * 0.5, w * 0.6, h * 0.5, 8); g.fillStyle = '#c8d8e4'; g.fill(); g.stroke();
      g.strokeStyle = '#6f8fd0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 14, y + 8); g.lineTo(w / 2 - 14, y + 8); g.stroke();
    } else if (p.k === 'block') {
      box(g, x, y, w, h, 10); g.fillStyle = ['#e8574b', '#6f8fd0', '#8fbf5a', '#f2b632'][Math.floor(p.seed * 4) % 4]; g.fill(); g.stroke();
      box(g, x + 14, y + 14, w - 28, h - 28, 6); g.fillStyle = '#fdf1da'; g.fill(); g.lineWidth = 3; g.stroke();
      g.fillStyle = INK; g.font = `${Math.min(w, h) * 0.5}px "Bagel Fat One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (w > 60) g.fillText('DUST'[Math.floor(p.seed * 97) % 4], 0, 3);
    } else if (p.k === 'pencil') {
      box(g, x, y, w, h, 4); g.fillStyle = '#f2b632'; g.fill(); clip(() => { g.fillStyle = '#d9932a'; g.fillRect(x, y + h * 0.6, w, h); g.fillStyle = '#f28ab2'; g.fillRect(x, y, 26, h); g.fillStyle = '#c9d3dc'; g.fillRect(x + 26, y, 14, h); g.fillStyle = '#f4dcb8'; g.fillRect(w / 2 - 34, y, 34, h); g.fillStyle = INK; g.fillRect(w / 2 - 10, y, 10, h); }); box(g, x, y, w, h, 4); g.stroke();
    } else if (p.k === 'trap') {
      const open = !(p.wait > 0);
      box(g, x, y + 8, w, h - 8, 4); g.fillStyle = '#c98a4b'; g.fill(); g.stroke();
      g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); const jaw = open ? -30 : 26; g.moveTo(-4, y + 6); g.lineTo(jaw, y - (open ? 16 : 0)); g.stroke(); g.strokeStyle = '#dfe7ee'; g.lineWidth = 4; g.stroke();
      if (open) { g.fillStyle = '#ffd84d'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(8, y + 7); g.lineTo(28, y + 7); g.lineTo(28, y - 7); g.closePath(); g.fill(); g.stroke(); }
    } else if (p.k === 'turret') {
      g.fillStyle = '#c98a4b'; box(g, -15, y - 10, 30, 22, 5); g.fill(); g.stroke();
      box(g, x, y, w, h, 13); g.fillStyle = '#c9d3dc'; g.fill(); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(-20, y + 10); g.lineTo(20, y + 10); g.stroke();
      g.fillStyle = '#e8574b'; g.lineWidth = 3; g.beginPath(); g.arc(-12, 9, 7, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(6, 4); g.lineTo(20, 4); g.moveTo(6, 13); g.lineTo(20, 13); g.stroke();
    } else if (p.k === 'soap') {
      box(g, x, y, w, h, 18); g.fillStyle = '#f7b7c8'; g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.65)'; box(g, x + 14, y + 6, w - 28, 8, 4); g.fill();
      g.strokeStyle = '#d98aa2'; g.lineWidth = 4; box(g, -50, -5, 100, 16, 8); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.8)'; g.strokeStyle = INK; g.lineWidth = 3; for (const [bx, q] of [[x + 30, 9], [x + 47, 6], [w / 2 - 36, 8]]) { g.beginPath(); g.arc(bx, y + 1, q, 0, TAU); g.fill(); g.stroke(); }
    } else if (p.k === 'jam') {
      box(g, x, y + 10, w, h - 10, 8); g.fillStyle = '#d9a35f'; g.fill(); g.stroke();
      g.fillStyle = '#b5305a'; g.beginPath(); g.moveTo(x + 4, y + 14); g.quadraticCurveTo(x + 4, y, x + 20, y); g.lineTo(w / 2 - 20, y); g.quadraticCurveTo(w / 2 - 4, y, w / 2 - 4, y + 14);
      for (let i = 0; i < 5; i++) { const a = w / 2 - 4 - i * ((w - 8) / 5), b = a - (w - 8) / 5; g.quadraticCurveTo((a + b) / 2, y + (i % 2 ? 22 : 40), b, y + 14); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.5)'; box(g, x + 24, y + 5, 40, 6, 3); g.fill();
    } else if (p.k === 'domino') {
      box(g, x, y, w, h, 14); g.fillStyle = '#3b3350'; g.fill(); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#fdf1da'; g.beginPath(); g.moveTo(0, y + 10); g.lineTo(0, h / 2 - 10); g.stroke();
      g.fillStyle = '#fdf1da'; for (const [a, b] of [[-0.36, -0.24], [-0.36, 0.24], [-0.25, 0], [-0.14, -0.24], [-0.14, 0.24], [0.14, 0.24], [0.25, 0], [0.36, -0.24]]) { g.beginPath(); g.arc(a * w, b * h, 7, 0, TAU); g.fill(); }
    } else if (p.k === 'belt') {
      box(g, x, y, w, h, 12); g.fillStyle = '#4d6f9c'; g.fill(); g.stroke();
      clip(() => { g.strokeStyle = '#ffd84d'; g.lineWidth = 6; const m = (T * 270) % 30; for (let k = x - 30; k < w / 2 + 30; k += 30) { g.beginPath(); g.moveTo(k + m, y + 3); g.lineTo(k + m + 9, y + 9); g.lineTo(k + m, y + 15); g.moveTo(k + m, h / 2 - 15); g.lineTo(k + m + 9, h / 2 - 9); g.lineTo(k + m, h / 2 - 3); g.stroke(); } });
      box(g, x, y, w, h, 12); g.stroke();
    } else if (p.k === 'drawer') {
      box(g, x, y, w, h, 6); g.fillStyle = '#c98a4b'; g.fill(); g.stroke(); box(g, x + 12, y + 9, w - 24, h - 18, 4); g.lineWidth = 3; g.strokeStyle = '#8a5a34'; g.stroke();
      g.strokeStyle = INK; g.fillStyle = '#ffd84d'; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * w * 0.22, 0, 8, 0, TAU); g.fill(); g.stroke(); }
    } else if (p.k === 'brass') {
      box(g, x, y, w, h, 8); g.fillStyle = '#c9973f'; g.fill(); clip(() => { g.fillStyle = '#e8c272'; g.fillRect(x, y, w, 12); g.strokeStyle = '#8f6424'; g.lineWidth = 3; for (let k = x + 46; k < w / 2 - 30; k += 40) { g.beginPath(); g.arc(k, 8, 10, 0, TAU); g.stroke(); } }); box(g, x, y, w, h, 8); g.stroke();
    } else if (p.k === 'box') {
      box(g, x, y, w, h, 4); g.fillStyle = '#c69a6b'; g.fill(); g.stroke(); box(g, x - 4, y - 2, w + 8, 20, 4); g.fillStyle = '#e8574b'; g.fill(); g.stroke(); g.fillStyle = '#fdf1da'; box(g, -18, 2, 36, 18, 3); g.fill(); g.lineWidth = 3; g.stroke();
    } else if (p.k === 'pins') {
      g.lineWidth = 6; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); g.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); g.stroke(); g.strokeStyle = '#dfe7ee'; g.lineWidth = 2.5; g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = '#e8574b'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(-24, 0, 24, -0.9, 0.9); g.moveTo(9, -19); g.arc(24, 0, 24, Math.PI + 0.9, Math.PI - 0.9, true); g.stroke(); g.fillStyle = '#6fa04a'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.stroke();
    } else if (p.k === 'candle') {
      const flame = (s) => { for (const [c, m] of [['#f2762e', 1], ['#ffd84d', 0.62], ['#fff6d8', 0.32]]) { const f = s * m, j = Math.sin(T * 31 + m * 9) * 4; g.fillStyle = c; g.beginPath(); g.moveTo(-17 * Math.min(1, f / 60) - 3, y - 4); g.quadraticCurveTo(-26 * Math.min(1, f / 60), y - f * 0.45, j, y - f); g.quadraticCurveTo(26 * Math.min(1, f / 60), y - f * 0.45, 17 * Math.min(1, f / 60) + 3, y - 4); g.closePath(); g.fill(); } };
      if (p.lit) flame(134 + Math.sin(T * 23) * 7); else if (p.warm || !p.pieceId) flame(30);
      g.lineWidth = 5; g.beginPath(); g.moveTo(0, y); g.lineTo(0, y - 11); g.stroke();
      box(g, x, y, w, h, 6); g.fillStyle = '#b79be8'; g.fill(); g.stroke(); g.fillStyle = '#d8c6f7'; box(g, x + 5, y + 3, 9, h * 0.6, 4); g.fill(); box(g, x - 9, h / 2 - 11, w + 18, 11, 5); g.fillStyle = '#ffd84d'; g.fill(); g.stroke();
    } else if (p.k === 'cracker') {
      const hot = p.fuse && Math.sin(p.fuse * 50) > 0; if (hot) g.scale(1.14, 1.14);
      for (const d of [-1, 1]) { g.fillStyle = '#ffd84d'; g.beginPath(); g.moveTo(d * 12, 0); g.lineTo(d * 36, -19); g.lineTo(d * 30, 0); g.lineTo(d * 36, 19); g.closePath(); g.fill(); g.stroke(); }
      box(g, -20, -20, 40, 40, 9); g.fillStyle = hot ? '#fff' : '#3f8f5a'; g.fill(); g.stroke(); g.fillStyle = '#e8574b'; g.fillRect(-18, -6, 36, 12); g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); g.lineWidth = 3; g.stroke();
    } else if (p.k === 'button') {
      g.fillStyle = '#5bb8a6'; g.beginPath(); g.arc(0, 0, 33, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#3f8f84'; g.beginPath(); g.arc(0, 0, 23, 0, TAU); g.stroke(); g.fillStyle = INK; for (const a of [-8, 8]) for (const b of [-8, 8]) { g.beginPath(); g.arc(a, b, 4.5, 0, TAU); g.fill(); }
    } else if (p.k === 'pipe') {
      g.fillStyle = '#8a5a44'; g.beginPath(); g.moveTo(-26, y); g.lineTo(26, y); g.lineTo(18, 14); g.quadraticCurveTo(0, h / 2 + 4, -18, 14); g.closePath(); g.fill(); g.stroke(); box(g, x, h / 2 - 12, w, 12, 5); g.fillStyle = '#ffd84d'; g.fill(); g.stroke();
      g.fillStyle = 'rgba(190,234,245,.85)'; g.lineWidth = 3; for (const [a, b, q] of [[-12, y - 6, 9], [7, y - 9, 12], [19, y - 2, 7]]) { g.beginPath(); g.arc(a, b, q, 0, TAU); g.fill(); g.stroke(); }
    } else if (p.k === 'fan') {
      g.fillStyle = '#4d6f9c'; box(g, x + 6, h / 2 - 14, w - 12, 14, 5); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -4, 27, 0, TAU); g.fillStyle = '#bfe3ee'; g.fill(); g.stroke();
      g.save(); g.translate(0, -4); g.rotate(T * 14); g.fillStyle = '#5bb8a6'; for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.ellipse(0, -13, 7, 12, 0, 0, TAU); g.fill(); } g.restore();
      g.fillStyle = INK; g.beginPath(); g.arc(0, -4, 5, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const k = (T * 1.6 + i / 6) % 1, wx = ((i * 7) % 5 - 2) * 14; g.globalAlpha *= 1; g.save(); g.globalAlpha *= Math.sin(k * Math.PI); g.beginPath(); g.moveTo(wx, -36 - k * 330); g.lineTo(wx, -62 - k * 330); g.stroke(); g.restore(); }
    } else {
      box(g, x, y, w, h, 5); g.fillStyle = '#9a6a43'; g.fill(); clip(() => { g.strokeStyle = '#7b5032'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const k = y + (i + 0.5) * (h / 4); g.beginPath(); g.moveTo(x, k); g.bezierCurveTo(x + w * 0.3, k + 6 * (r() - 0.5), w * 0.2, k + 14 * (r() - 0.5), w / 2, k); g.stroke(); } }); box(g, x, y, w, h, 5); g.stroke();
    }
    if (p.fixed) for (const d of [-1, 1]) { const bx = d * (w / 2 - 18); g.fillStyle = '#c9d3dc'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(bx, 0, 8, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(bx - 4, -4); g.lineTo(bx + 4, 4); g.stroke(); }
    const worn = 1 - p.hp / p.max;
    if (worn > 0) { g.strokeStyle = INK; g.lineWidth = 3; const c = rand(p.seed + 0.4); for (let i = 0; i < Math.ceil(worn * 6); i++) { let cx = x + c() * w, cy = y; g.beginPath(); g.moveTo(cx, cy); for (let j = 0; j < 3; j++) { cx += (c() - 0.5) * 24; cy += h / 3; g.lineTo(cx, cy); } g.stroke(); } }
    g.restore();
    if (p.swing) { const s = p.swing; g.save(); g.globalAlpha = 0.55; g.strokeStyle = INK; g.lineWidth = 4; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(p.x + d * w * 0.4, p.y); g.lineTo(p.base.x + p.ox + d * w * 0.1, p.base.y - s.len); g.stroke(); } g.restore(); }
    if (p.lift > 0 && p.liftAt) { const c = Math.cos(p.a), q = Math.sin(p.a), bx = p.x + p.liftAt.x * c - p.liftAt.y * q, by = p.y + p.liftAt.x * q + p.liftAt.y * c; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx, by - 70); g.stroke(); sprite(g, 'balloon', bx + Math.sin(T * 3) * 5, by - 100, 100); }
  }

  // ---------- backdrops: big soft household shapes, drawn once per arena ----------
  function backdrop(A) {
    const c = document.createElement('canvas'), [cols] = A.size; c.width = cols * 80; c.height = cols * 45;
    const g = c.getContext('2d'), r = rand(A.name.length * 0.0371 + 0.2);
    g.scale(cols / 20, cols / 20); // drawn as 1600×900, whatever the level's size
    const sky = g.createLinearGradient(0, 0, 0, 900); sky.addColorStop(0, A.sky[0]); sky.addColorStop(1, A.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, 1600, 900);
    const far = 'rgba(20,10,30,.16)', near = 'rgba(20,10,30,.24)', lit = 'rgba(255,235,200,.10)';
    const rect = (x, y, w, h, q, f) => { g.fillStyle = f; box(g, x, y, w, h, q); g.fill(); };
    const disc = (x, y, q, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); };
    if (A.scene === 'shelf') for (let s = 0; s < 3; s++) { rect(0, 270 + s * 300, 1600, 26, 0, near); for (let x = 10; x < 1580;) { const w = 34 + r() * 50, h = 130 + r() * 110; if (r() > 0.12) rect(x, 270 + s * 300 - h, w - 5, h, 4, r() > 0.75 ? lit : far); x += w; } }
    if (A.scene === 'kitchen') { for (let x = 0; x < 1600; x += 100) for (let y = 0; y < 600; y += 100) rect(x + 4, y + 4, 92, 92, 8, (x + y) % 300 ? 'rgba(255,255,255,.035)' : lit); rect(0, 600, 1600, 300, 0, near); rect(180, 330, 220, 270, 30, far); rect(1190, 250, 260, 350, 20, far); disc(800, 470, 130, far); rect(920, 440, 200, 30, 15, far); }
    if (A.scene === 'toys') { disc(1330, 230, 130, lit); for (let i = 0; i < 9; i++) { const s = 110 + r() * 110; rect(i * 185 - 30, 900 - s * (1 + (i % 3)), s, s * 3, 12, i % 2 ? far : near); } for (let i = 0; i < 5; i++) rect(300 - (60 + i * 18), 230 + i * 46, 120 + i * 36, 42, 21, far); rect(288, 180, 24, 50, 12, far); }
    if (A.scene === 'couch') { rect(60, 260, 1480, 700, 90, far); rect(-60, 420, 260, 600, 80, near); rect(1400, 420, 260, 600, 80, near); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) disc(400 + i * 400, 380 + j * 170, 16, near); rect(120, 40, 200, 150, 8, lit); }
    if (A.scene === 'clock') { disc(800, 330, 300, 'rgba(255,235,200,.05)'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; rect(800 + Math.cos(a) * 262 - 7, 330 + Math.sin(a) * 262 - 7, 14, 14, 7, lit); } }
    if (A.scene === 'attic') { g.fillStyle = near; g.beginPath(); g.moveTo(0, 0); g.lineTo(800, 0); g.lineTo(0, 560); g.moveTo(1600, 0); g.lineTo(800, 0); g.lineTo(1600, 560); g.fill(); disc(800, 250, 120, lit); g.fillStyle = far; g.fillRect(794, 130, 12, 240); g.fillRect(680, 244, 240, 12); rect(120, 640, 300, 300, 10, far); rect(1160, 580, 260, 400, 10, far); g.fillStyle = 'rgba(255,235,200,.06)'; g.beginPath(); g.moveTo(700, 300); g.lineTo(900, 300); g.lineTo(1250, 900); g.lineTo(350, 900); g.fill(); }
    if (A.scene === 'bath') { rect(100, 520, 1400, 500, 160, near); rect(60, 490, 1480, 50, 25, far); rect(1300, 200, 40, 300, 10, far); rect(1180, 200, 160, 40, 20, far); }
    if (A.scene === 'laundry') { disc(1250, 210, 100, lit); for (const y of [130, 230]) { g.strokeStyle = near; g.lineWidth = 6; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(800, y + 90, 1600, y); g.stroke(); } }
    const v = g.createRadialGradient(800, 420, 420, 800, 450, 1050); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(15,5,25,.45)'); g.fillStyle = v; g.fillRect(0, 0, 1600, 900);
    return c;
  }

  // What moves in the backdrop, in the same 1600×900 space. Slow and faint, so it's never mistaken for a trap
  const wash = (k) => `rgba(20,10,30,${k})`, glow = (k) => `rgba(255,235,200,${k})`;
  const AMBIENT = {
    clock(g, T) {
      let dir = 1;
      for (const [x, y, q, n] of [[330, 300, 210, 14], [780, 620, 260, 18], [1260, 330, 240, 16], [1500, 760, 170, 12], [90, 780, 180, 12]]) {
        g.save(); g.translate(x, y); g.rotate((dir * T * 26) / q); dir = -dir; g.fillStyle = wash(q > 220 ? 0.24 : 0.16);
        for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); g.fillRect(-q * 0.09, -q * 1.12, q * 0.18, q * 0.18); g.restore(); }
        g.beginPath(); g.arc(0, 0, q, 0, TAU); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, u = q * 0.55; g.moveTo(Math.cos(a) * u + q * 0.24, Math.sin(a) * u); g.arc(Math.cos(a) * u, Math.sin(a) * u, q * 0.24, 0, TAU, true); } g.fill();
        g.fillStyle = glow(0.1); g.beginPath(); g.arc(0, 0, q * 0.15, 0, TAU); g.fill(); g.restore();
      }
      // a pendulum, once a second
      g.save(); g.translate(800, -60); g.rotate(Math.sin(T * Math.PI) * 0.22); g.fillStyle = glow(0.09); g.fillRect(-6, 0, 12, 560); g.beginPath(); g.arc(0, 600, 62, 0, TAU); g.fill(); g.restore();
    },
    laundry(g, T) {
      [130, 230].forEach((y, row) => { for (let i = 0; i < 7; i++) {
        const x = 130 + i * 220, k = (i * 7 + row * 3) % 5, h = 140 + ((i * 53 + row * 31) % 80), w = 104 + k * 9, yy = y + 45 * (1 - ((x - 800) / 800) ** 2) * (1 + row * 0.2) + 6;
        g.save(); g.translate(x, yy); g.transform(1, 0, Math.sin(T * 0.9 + i * 0.8 + row) * 0.13, 1, 0, 0); g.fillStyle = k === 1 ? glow(0.12) : wash(0.17); g.beginPath();
        if (k < 2) { g.roundRect(-w / 2, 0, w, h, 12); g.moveTo(-w / 2, 4); g.lineTo(-w / 2 - 34, 56); g.lineTo(-w / 2, 74); g.moveTo(w / 2, 4); g.lineTo(w / 2, 74); g.lineTo(w / 2 + 34, 56); } else if (k === 2) { g.roundRect(-24, 0, 48, h * 0.8, 16); g.roundRect(-24, h * 0.8 - 40, 84, 44, 20); } else { g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.lineTo(w / 2, h); g.quadraticCurveTo(w / 4, h - 18, 0, h); g.quadraticCurveTo(-w / 4, h + 18, -w / 2, h); }
        g.fill(); g.fillStyle = glow(0.16); g.fillRect(-w / 3, -12, 8, 24); g.fillRect(w / 3 - 8, -12, 8, 24); g.restore();
      } });
    },
    bath(g, T) {
      for (let i = 0; i < 40; i++) { const q = 8 + ((i * 37) % 44), v = 16 + ((i * 13) % 26), y = 960 - ((T * v + i * 173) % 1060), x = ((i * 211) % 1600) + Math.sin(T * 0.7 + i) * 22; g.fillStyle = i % 3 ? 'rgba(255,255,255,.07)' : glow(0.1); g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - q * 0.35, y - q * 0.35, q * 0.2, 0, TAU); g.fill(); }
      const d = (T % 2.6) / 2.6; g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(1200, 246 + d * d * 260, 7, 0, TAU); g.fill();
    },
    shelf(g, T) { // the cat is up here
      g.save(); g.translate(1330, 270); g.fillStyle = wash(0.3);
      g.beginPath(); g.ellipse(0, -52, 74, 56, 0, 0, TAU); g.ellipse(-62, -104, 40, 36, 0, 0, TAU); g.fill();
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(-62 + d * 34, -112); g.lineTo(-62 + d * 30, -160 + Math.max(0, Math.sin(T * 0.8 + d) - 0.93) * 60); g.lineTo(-62 + d * 6, -134); g.fill(); }
      g.strokeStyle = wash(0.3); g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(66, -30); g.bezierCurveTo(120, -10, 100 + Math.sin(T * 1.1) * 22, 70, 130 + Math.sin(T * 1.1 - 0.7) * 42, 120); g.stroke();
      if (T % 4.3 > 0.18) { g.fillStyle = 'rgba(255,216,77,.55)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(-62 + d * 15 + Math.sin(T * 0.4) * 3, -106, 6, 8, 0, 0, TAU); g.fill(); } }
      g.restore();
    },
    kitchen(g, T) {
      for (let i = 0; i < 6; i++) { const x = 360 + i * 150, a = Math.sin(T * 1.3 + i * 1.1) * 0.07; g.save(); g.translate(x, 60); g.rotate(a); g.fillStyle = wash(0.17); g.fillRect(-6, 0, 12, 130); g.beginPath(); if (i % 3 === 0) g.arc(0, 160, 36, 0, TAU); else if (i % 3 === 1) g.roundRect(-30, 120, 60, 80, 8); else g.ellipse(0, 156, 24, 38, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = wash(0.2); g.fillRect(320, 54, 830, 10);
      for (let i = 0; i < 9; i++) { const k = (T * 0.16 + i / 9) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.12; g.fillStyle = '#fff'; g.beginPath(); g.arc(290 + Math.sin(T * 0.8 + i * 2 + k * 4) * 26, 320 - k * 300, 24 + k * 46, 0, TAU); g.fill(); } g.globalAlpha = 1;
    },
    toys(g, T) { // a little train goes round behind everything
      const x = ((T * 62) % 2300) - 450; g.fillStyle = wash(0.22); g.fillRect(0, 556, 1600, 7);
      for (let i = 0; i < 4; i++) { const w = 104, a = x - i * 122; g.beginPath(); g.roundRect(a, 494, w, 46, 8); if (!i) { g.roundRect(a, 452, 46, 60, 8); g.rect(a + 72, 464, 16, 34); } g.fill(); for (const d of [24, 80]) { g.beginPath(); g.arc(a + d, 544, 13, 0, TAU); g.fill(); } }
      for (let i = 0; i < 5; i++) { const k = (T * 0.5 + i / 5) % 1; g.globalAlpha = (1 - k) * 0.16; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 80 - k * 120, 452 - k * 70, 12 + k * 26, 0, TAU); g.fill(); } g.globalAlpha = 1;
      for (let i = 0; i < 6; i++) { const sx = 700 + i * 110, sy = 120 + (i % 2) * 60 + Math.sin(T * 0.8 + i) * 12; g.strokeStyle = glow(0.12); g.lineWidth = 3; g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, sy - 24); g.stroke(); g.save(); g.translate(sx, sy); g.rotate(Math.sin(T * 0.6 + i) * 0.4); g.fillStyle = glow(0.16); g.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU - Math.PI / 2, q = j % 2 ? 12 : 27; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); }
    },
    attic(g, T) { // the light comes and goes with the clouds, and something hangs from the rafters
      g.fillStyle = glow(0.05 + Math.sin(T * 0.35) * 0.025); g.beginPath(); g.moveTo(700, 300); g.lineTo(900, 300); g.lineTo(1250, 900); g.lineTo(350, 900); g.fill();
      for (const [x, len, k] of [[250, 210, 0], [1390, 260, 2]]) { const y = len + Math.sin(T * 0.7 + k) * 30; g.strokeStyle = wash(0.35); g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke(); g.fillStyle = wash(0.4); g.beginPath(); g.arc(x, y + 16, 18, 0, TAU); g.fill(); g.lineWidth = 4; for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x, y + 14); g.quadraticCurveTo(x + d * 26, y - 6 + i * 11, x + d * (30 + Math.sin(T * 4 + i) * 3), y + 14 + i * 12); g.stroke(); } }
    },
    couch(g, T) { // the television is on, and something is watching from the back
      const f = 0.05 + (Math.sin(T * 2.3) * Math.sin(T * 5.1) + 1) * 0.02; const l = g.createLinearGradient(0, 0, 900, 0); l.addColorStop(0, `rgba(140,200,255,${f * 1.6})`); l.addColorStop(1, 'rgba(140,200,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 900, 900);
      if (T % 11 < 8 && T % 3.7 > 0.2) { g.fillStyle = 'rgba(255,216,77,.4)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(1130 + d * 26, 610, 13, 17, 0, 0, TAU); g.fill(); } g.fillStyle = wash(0.8); for (const d of [-1, 1]) { g.beginPath(); g.ellipse(1130 + d * 26 + Math.sin(T * 0.5) * 6, 610, 4, 14, 0, 0, TAU); g.fill(); } }
    },
  };
  function ambient(g, scene, W, T) {
    g.save(); g.scale(W / 1600, W / 1600); AMBIENT[scene]?.(g, T);
    // Dust in the light
    g.fillStyle = 'rgba(255,240,210,.22)';
    for (let i = 0; i < 70; i++) { const x = (((i * 197.3 + T * (6 + (i % 7) * 2)) % 1640) + 1640) % 1640 - 20, y = ((i * 131.7 + Math.sin(T * 0.4 + i) * 30 - T * (3 + (i % 5))) % 920 + 920) % 920 - 10; g.beginPath(); g.arc(x, y, 1 + (i % 4) * 0.8, 0, TAU); g.fill(); }
    g.restore();
  }

  // The vacuum: a wide nozzle with a hungry slot, and air streaming down into it
  function vacuum(g, y, T, angry, W = 1600, H = 900) {
    const top = Math.min(y - 46, H - 42) + Math.sin(T * 30) * (angry ? 3 : 0);
    g.save();
    g.strokeStyle = 'rgba(255,245,225,.3)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < (angry ? 40 : 16); i++) { const k = (T * (angry ? 1.7 : 0.7) + i * 0.37) % 1, x = (i * 397) % W, len = angry ? 160 : 70; g.globalAlpha = Math.sin(k * Math.PI); g.beginPath(); g.moveTo(x, top - len * (1 - k) - 20); g.lineTo(x, top - len * (1 - k) + 6); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#c23b3b'; g.strokeStyle = INK; g.lineWidth = 7; box(g, -140, top, W + 280, 1600, 34); g.fill(); g.stroke();
    g.fillStyle = '#1a0f1f'; box(g, 24, top + 13, W - 48, 26, 13); g.fill();
    g.fillStyle = '#e9d9c0'; for (let x = 40; x < W - 30; x += 26) { g.save(); g.translate(x, top + 14); g.rotate(Math.sin(T * 16 + x) * 0.25); g.fillRect(-4, 0, 8, 20); g.restore(); }
    g.fillStyle = 'rgba(255,255,255,.25)'; box(g, 30, top + 48, W - 60, 8, 4); g.fill();
    g.restore();
  }

  // ---------- the fight ----------
  const HOW = { pricked: 'OUCH!', singed: 'SIZZLE!', conked: 'CONK!', clocked: 'WHACK!', bonked: 'BOING!', snapped: 'SNAP!', popped: 'POP!', snipped: 'SNIP!', zapped: 'ZAP!', toasted: 'TOASTED!', 'bowled over': 'BONK!', papercut: 'BANG!', socked: 'SOCKED!', flattened: 'SPLAT!', vacuumed: 'SLURP!', squashed: 'SQUISH!' };
  function createView() {
    let bits = [], shake = 0, bg = null, bgKey = '', flash = 0, cam = null;
    const squash = new Map(), cheer = new Map(), drops = new Map(); // by player: landing squash, glee after a knock-out; by piece: just placed
    const bit = (o) => { if (bits.length < 500) bits.push({ t: 0, vx: 0, vy: 0, g: 0, ...o }); };
    const dust = (x, y, n, col, speed = 220, life = 0.5) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.3 + Math.random()); bit({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 9, col, life: life * (0.6 + Math.random() * 0.8) }); } };
    const COLORS = ['#e8574b', '#ffd84d', '#7cc7e8', '#a5cf6b', '#e87aa4', '#fdf6e8'];
    const confetti = (x, y, n, wide) => { for (let i = 0; i < n; i++) bit({ k: 'chunk', soft: true, x: x + (Math.random() - 0.5) * wide, y: y - Math.random() * 260, vx: (Math.random() - 0.5) * 260, vy: Math.random() * 120, g: 230, r: 9 + Math.random() * 9, life: 2 + Math.random(), col: COLORS[i % 6] }); };
    function event(e, sim) {
      const p = sim.players.find((q) => q.id === e.id);
      if (e.name === 'jump' || e.name === 'hop') dust(e.x, e.y, 5, '#f4e6d0', 110, 0.35);
      if (e.name === 'land') { dust(e.x, e.y, Math.min(10, e.v / 90), '#f4e6d0', 130, 0.35); for (const q of sim.players) if (Math.abs(q.x - e.x) < 2) squash.set(q.id, Math.min(1, e.v / 700)); }
      if (e.name === 'blast') { shake = Math.max(shake, e.r / 5); bit({ k: 'boom', x: e.x, y: e.y, r: e.r, life: 0.38 }); dust(e.x, e.y, 22, '#fff3d6', 420, 0.6); dust(e.x, e.y, 10, '#f2a65a', 320, 0.5); }
      if (e.name === 'slam') { shake = 16; bit({ k: 'ring', x: e.x, y: e.y, r: e.r * 1.3, life: 0.35, col: '#fff' }); dust(e.x, e.y, 18, '#f4e6d0', 380); }
      if (e.name === 'zap') { bit({ k: 'ring', x: e.x, y: e.y, r: e.r, life: 0.3, col: '#ffe96b' }); shake = Math.max(shake, 8); }
      if (e.name === 'arc') bit({ k: 'arc', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 0.3 });
      if (e.name === 'crumble') for (let i = 0; i < 12; i++) bit({ k: 'chunk', x: e.x + (Math.random() - 0.5) * e.w * Math.cos(e.a), y: e.y + (Math.random() - 0.5) * e.w * Math.sin(e.a), vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 300, g: 1400, r: 10 + Math.random() * 14, life: 1.3, col: '#9a6a43' });
      if (e.name === 'snip' || e.name === 'block') { dust(e.x, e.y, 8, e.name === 'snip' ? '#dfe7ee' : '#fff', 300, 0.35); bit({ k: 'ring', x: e.x, y: e.y, r: 40, life: 0.2, col: '#fff' }); }
      if (['puff', 'pop', 'tie', 'stick', 'bubble', 'twang', 'bump', 'boing', 'toast', 'walljump', 'fuse', 'swap'].includes(e.name)) dust(e.x, e.y, e.name === 'puff' ? 14 : 6, '#fdf6e8', 190, 0.4);
      if (e.name === 'party') for (let i = 0; i < 24; i++) { const v = 200 + Math.random() * 520, s = (Math.random() - 0.5) * 1.1, vx = e.dx * Math.cos(s) - e.dy * Math.sin(s), vy = e.dx * Math.sin(s) + e.dy * Math.cos(s); bit({ k: 'chunk', x: e.x, y: e.y, vx: vx * v, vy: vy * v, g: 700, r: 8 + Math.random() * 7, life: 0.9, col: ['#e8574b', '#ffd84d', '#7cc7e8', '#a5cf6b', '#e87aa4'][i % 5] }); }
      if (e.name === 'snap') { shake = Math.max(shake, 8); dust(e.x, e.y, 8, '#dfe7ee', 260, 0.3); }
      if (e.name === 'fluff' && p) { shake = Math.max(shake, 8); for (let i = 0; i < 20; i++) { const a = Math.random() * TAU, v = 100 + Math.random() * 300; bit({ k: 'fluff', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 200, r: 6 + Math.random() * 8, col: '#fff7e6', life: 0.8 }); } }
      if (e.name === 'drop') drops.set(e.id, 0);
      if (e.name === 'ko' && p) {
        const L = LOOKS[p.look % LOOKS.length], y = Math.min(e.y, sim.H - 120), from = sim.players.find((q) => q.id === e.by);
        if (e.by) cheer.set(e.by, 1.3);
        // The loser is still in the picture for a moment: down the slot, or away from whoever did it
        if (e.how === 'vacuumed') bit({ k: 'slurp', x: e.x, y: sim.vacuum - 30, look: p.look, life: 0.5 });
        else { const d = from ? Math.sign(e.x - from.x) || 1 : Math.sign(e.vx) || 1; bit({ k: 'body', x: e.x, y: e.y, vx: d * (260 + Math.random() * 260) + e.vx * 0.3, vy: -620 - Math.random() * 260, g: 1700, spin: d * (7 + Math.random() * 6), look: p.look, life: 1.7 }); }
        shake = Math.max(shake, 14); flash = 0.12;
        for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, v = 120 + Math.random() * 520; bit({ k: 'fluff', x: e.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 260, r: 6 + Math.random() * 13, col: i % 3 ? L.fur : L.dark, life: 0.8 + Math.random() }); }
        bit({ k: 'word', x: Math.max(190, Math.min(sim.W - 190, e.x)), y: Math.max(190, y - 40), vy: -60, text: e.own ? 'OOPS!' : HOW[e.how] || 'OUT!', col: L.fur, life: 1.1 });
      }
    }
    // The part of the level on screen: all of it, or in a fight just enough for everyone still in, with room
    // to see what's coming. Turned into { x, y, w } and eased, so it never jumps
    function aim(sim, dt, follow, focus) {
      const { W, H } = sim, live = sim.players.filter((p) => !p.out);
      let to = { x: 0, y: 0, w: W };
      if (follow && live.length && sim.clock > 0.5) {
        const xs = live.map((p) => p.x), ys = live.map((p) => p.y), x0 = Math.min(...xs) - 420, x1 = Math.max(...xs) + 420, y0 = Math.min(...ys) - 320, y1 = Math.max(...ys) + 330;
        const w = Math.min(W, Math.max(x1 - x0, ((y1 - y0) * 16) / 9, W * 0.68));
        to = { w, x: Math.max(0, Math.min(W - w, (x0 + x1 - w) / 2)), y: Math.max(0, Math.min(H - (w * 9) / 16, (y0 + y1 - (w * 9) / 16) / 2)) };
      }
      if (focus && follow) { const w = Math.min(W, focus.w); to = { w, x: Math.max(0, Math.min(W - w, focus.x - w / 2)), y: Math.max(0, Math.min(H - (w * 9) / 16, focus.y - (w * 9) / 32)) }; }
      if (!cam || !follow || cam.W !== W) cam = { ...to, W };
      const k = 1 - Math.exp(-dt * (focus ? 5 : to.w > cam.w ? 4 : 1.4)); // out quickly, in gently
      for (const q of ['x', 'y', 'w']) cam[q] += (to[q] - cam[q]) * k;
      cam.x = Math.max(0, Math.min(W - cam.w, cam.x)); cam.y = Math.max(0, Math.min(H - (cam.w * 9) / 16, cam.y));
    }
    // o: { focus: { x, y, w } to look at, slow: how fast time runs, leader: id, happy: id }
    function draw(g, sim, A, names, dt, T, follow = false, o = {}) {
      const real = dt; dt *= o.slow ?? 1;
      const { W, H } = sim;
      if (bgKey !== A.name) { bg = backdrop(A); bgKey = A.name; bits = []; drops.clear(); }
      shake = Math.max(0, shake - real * 50); flash = Math.max(0, flash - real);
      aim(sim, real, follow, o.focus);
      const zoom = 1600 / cam.w;
      g.save(); g.scale(zoom, zoom); g.translate(-cam.x, -cam.y);
      // Further away, so it moves less than the level does
      g.save(); g.translate(cam.x * 0.22, cam.y * 0.22); g.drawImage(bg, 0, 0); ambient(g, A.scene, W, T); g.restore();
      g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      for (const p of sim.plats) {
        const t = drops.get(p.pieceId);
        if (t === undefined) { plat(g, p, T); continue; }
        drops.set(p.pieceId, t + real); if (t > 0.45) drops.delete(p.pieceId);
        const k = 1 + Math.exp(-t * 9) * Math.cos(t * 26) * 0.35; g.save(); g.translate(p.x, p.y); g.scale(k, 2 - k); g.translate(-p.x, -p.y); plat(g, p, T); g.restore();
      }
      for (const q of sim.props) { g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.scale(1, q.squash > 0 ? 0.65 : 1); sprite(g, q.kind, 0, -18, 54); g.restore(); }
      const R = sim.R;
      // Where a jump will land
      for (const p of sim.players) if (!p.out && !p.ground) {
        let y = Infinity; for (const pl of sim.plats) if (!pl.gone && Math.abs(Math.sin(pl.a)) < 0.3 && Math.abs(p.x - pl.x) < pl.w / 2) { const t = pl.y - pl.h / 2; if (t > p.y && t < y) y = t; }
        const k = 1 - (y - p.y) / 420; if (k > 0) { g.fillStyle = `rgba(20,10,30,${k * 0.4})`; g.beginPath(); g.ellipse(p.x, y + 3, R * (0.5 + k * 0.6), 6, 0, 0, TAU); g.fill(); }
      }
      for (const p of sim.players) {
        if (p.out) continue;
        const glee = Math.max(0, (cheer.get(p.id) || 0) - real), fast = Math.hypot(p.vx, p.vy); cheer.set(p.id, glee);
        const mood = o.happy === p.id || (glee && p.ground) ? 'happy' : p.trap > 0 || p.lift > 0 || (p.vy > 420 && p.y > sim.vacuum - 330) ? 'scared' : p.charge || p.iron || p.marble > 0 || (p.cdMax[0] > 1 && p.cdMax[0] - p.cd[0] < 0.5) ? 'angry' : '';
        const hop = o.happy === p.id ? Math.abs(Math.sin(T * 7)) * 26 : 0;
        if (fast > 760 && dt && Math.random() < 0.7) bit({ k: 'dot', x: p.x, y: p.y, vx: p.vx * 0.1, vy: p.vy * 0.1, r: 12 + Math.random() * 8, col: LOOKS[p.look % LOOKS.length].fur, life: 0.28 });
        if (p.reel) { const pl = p.reel.plat, c = Math.cos(pl.a), s = Math.sin(pl.a), x = pl.x + p.reel.at.x * c - p.reel.at.y * s, y = pl.y + p.reel.at.x * s + p.reel.at.y * c; cord(g, p.x, p.y, x, y); }
        if (p.dry) for (let i = 0; i < 9; i++) { const k = (T * 3.4 + i / 9) % 1, w = (i % 3) - 1, d = 40 + k * 290; g.globalAlpha = (1 - k) * 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x + p.dry.x * d - p.dry.y * w * d * 0.42, p.y + p.dry.y * d + p.dry.x * w * d * 0.42, 6 + k * 18, 0, TAU); g.fill(); g.globalAlpha = 1; }
        if (p.charge) { g.strokeStyle = '#ffe96b'; g.lineWidth = 4; g.globalAlpha = 0.4 + 0.6 * Math.random(); g.setLineDash([14, 16]); g.beginPath(); g.arc(p.x, p.y, p.charge.r * (1 - p.charge.t * 0.9), 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        const sq = squash.get(p.id) || 0; squash.set(p.id, Math.max(0, sq - dt * 6));
        // where it's aiming
        if (!o.happy) { g.fillStyle = LOOKS[p.look % LOOKS.length].fur; g.strokeStyle = INK; g.lineWidth = 4; g.save(); g.translate(p.x + p.aim.x * (R + 24), p.y + p.aim.y * (R + 24)); g.rotate(Math.atan2(p.aim.y, p.aim.x)); g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
        if (p.fluff) { g.fillStyle = 'rgba(255,247,230,.92)'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, m = R + 13 + Math.sin(a * 10 + T * 2) * 4; g.lineTo(p.x + Math.cos(a) * m, p.y + Math.sin(a) * m); } g.closePath(); g.stroke(); g.fill(); }
        if (p.magnet > 0) { g.strokeStyle = '#ff8d80'; g.lineWidth = 5; for (let i = 0; i < 3; i++) { const k = (T * 2.2 + i / 3) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.7; g.beginPath(); g.arc(p.x, p.y, 60 + (1 - k) * 430, 0, TAU); g.stroke(); } g.globalAlpha = 1; sprite(g, 'magnet', p.x, p.y - R * 2.3, R * 2.4); }
        if (p.feather > 0) sprite(g, 'feather', p.x - p.face * R * 1.1, p.y - R * 0.9, R * 2.2, Math.sin(T * 9) * 0.25);
        if (p.safe > 0) g.globalAlpha = 0.6;
        const roll = p.marble > 0;
        if (roll) { g.save(); g.translate(p.x, p.y); g.rotate(p.x / R); bunny(g, 0, 0, R * 0.8, { look: p.look, t: T, aim: p.aim }); g.restore(); g.fillStyle = 'rgba(160,220,245,.35)'; g.strokeStyle = '#e8fbff'; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y, R + 8, 0, TAU); g.fill(); g.stroke(); } else bunny(g, p.x, p.y - hop, R, { look: p.look, vx: o.happy ? 0 : p.vx, vy: o.happy ? 0 : p.vy, aim: p.aim, t: T, squash: sq, air: !p.ground || hop > 4, mood });
        if (o.leader === p.id) crown(g, p.x, p.y - hop - R * 2.75 + Math.sin(T * 3) * 3, R * 0.62);
        g.globalAlpha = 1;
        if (p.iron) sprite(g, 'iron', p.x, p.y + R * 0.9, R * 3.2);
        if (p.shield > 0) { sprite(g, 'umbrella', p.x, p.y - R * 1.3, R * 4.4); g.strokeStyle = 'rgba(190,160,240,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, R + 20, 0, TAU); g.stroke(); }
        if (p.trap > 0) { g.fillStyle = 'rgba(190,234,245,.35)'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, R + 16 + Math.sin(T * 9) * 2, 0, TAU); g.fill(); g.stroke(); }
        if (p.lift > 0) sprite(g, 'balloon', p.x, p.y - R * 2.6, R * 3.4);
        if (p.gum > 0) { g.fillStyle = '#f28ab2'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.ellipse(p.x, p.y + R, R * 1.2, R * 0.42, 0, 0, TAU); g.fill(); g.stroke(); }
        g.font = '26px "Bagel Fat One",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 6; g.strokeStyle = INK; g.fillStyle = '#fff'; const ny = p.y + R + 34; g.strokeText(names[p.id] || '', p.x, ny); g.fillText(names[p.id] || '', p.x, ny);
        // an arrow for anyone above the screen
        if (p.y < -R) { g.fillStyle = LOOKS[p.look % LOOKS.length].fur; g.beginPath(); g.moveTo(p.x, 8); g.lineTo(p.x - 18, 40); g.lineTo(p.x + 18, 40); g.closePath(); g.stroke(); g.fill(); }
      }
      const SIZE = { yoyo: 50, ball: 44, jacks: 40, swap: 52, gum: 46, kernel: 34, toast: 42, scissors: 62, hook: 30, plane: 54, sock: 48, balloon: 56, spring: 44 };
      for (const s of sim.shots) {
        if (s.tether) { const o = sim.players.find((p) => p.id === s.owner); if (o) cord(g, o.x, o.y, s.x, s.y); }
        if (s.kind === 'bubble') { g.fillStyle = 'rgba(190,234,245,.4)'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); g.stroke(); continue; }
        if (dt && TRAIL[s.kind] && Math.random() < 0.6) bit({ k: 'dot', x: s.x - s.vx * 0.012, y: s.y - s.vy * 0.012, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 4 + Math.random() * 6, col: TRAIL[s.kind], life: 0.32 });
        if (s.fuse) { const k = s.t / s.life; if (Math.sin(k * k * 60) > 0) { g.fillStyle = 'rgba(255,90,60,.55)'; g.beginPath(); g.arc(s.x, s.y, 24, 0, TAU); g.fill(); } }
        sprite(g, s.kind, s.x, s.y, SIZE[s.kind] || 40, s.kind === 'balloon' ? 0 : s.a);
      }
      for (const b of bits) {
        b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2 * dt;
        const k = Math.min(1, b.t / b.life);
        g.globalAlpha = 1;
        if (b.k === 'body') { b.a = (b.a || 0) + b.spin * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.a); bunny(g, 0, 0, R, { look: b.look, dead: true, t: T, air: true }); g.restore(); if (dt && Math.random() < 0.5) dust(b.x, b.y, 1, LOOKS[b.look % LOOKS.length].fur, 60, 0.4); continue; }
        if (b.k === 'slurp') { g.save(); g.translate(b.x, b.y + k * k * 130); g.scale(1 - k * 0.55, 1 + k * 0.9); bunny(g, 0, 0, R, { look: b.look, mood: 'scared', t: T, air: true }); g.restore(); continue; }
        g.globalAlpha = 1 - k * k;
        if (b.k === 'dot' || b.k === 'fluff') { g.fillStyle = b.col; g.beginPath(); g.arc(b.x, b.y, b.r * (1 - k * 0.6), 0, TAU); g.fill(); }
        if (b.k === 'chunk') { g.fillStyle = b.col; g.strokeStyle = INK; g.lineWidth = 3; g.save(); g.translate(b.x, b.y); g.rotate(b.t * 5); if (b.soft) g.scale(1, Math.cos(b.t * 9 + b.r)); g.beginPath(); g.rect(-b.r / 2, -b.r / 2, b.r, b.r); g.fill(); if (!b.soft) g.stroke(); g.restore(); }
        if (b.k === 'boom') { const q = b.r * (0.5 + 0.6 * Math.sqrt(k)); g.fillStyle = k < 0.3 ? '#fff' : '#ffd27a'; g.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, m = q * (i % 2 ? 0.78 : 1.08); g.lineTo(b.x + Math.cos(a) * m, b.y + Math.sin(a) * m); } g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); }
        if (b.k === 'ring') { g.strokeStyle = b.col; g.lineWidth = 9 * (1 - k) + 1; g.beginPath(); g.arc(b.x, b.y, b.r * Math.sqrt(k), 0, TAU); g.stroke(); }
        if (b.k === 'arc') { for (const [w, c] of [[12, '#ffe96b'], [5, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(b.x, b.y); for (let i = 1; i < 6; i++) g.lineTo(b.x + ((b.x2 - b.x) * i) / 6 + (Math.random() - 0.5) * 34, b.y + ((b.y2 - b.y) * i) / 6 + (Math.random() - 0.5) * 34); g.lineTo(b.x2, b.y2); g.stroke(); } }
        if (b.k === 'word') { g.font = `${44 + 10 * Math.min(1, b.t * 8)}px "Bagel Fat One",sans-serif`; g.textAlign = 'center'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = b.col; g.strokeText(b.text, b.x, b.y); g.fillText(b.text, b.x, b.y); }
      }
      g.globalAlpha = 1;
      bits = bits.filter((b) => b.t < b.life);
      vacuum(g, sim.vacuum, T, sim.vacuum < H + 84, W, H);
      g.restore();
      // The edges glow red as the vacuum climbs
      const near = follow && sim.vacuum < H + 60 ? 0.22 + Math.sin(T * 5) * 0.08 : 0;
      if (near) { const v = g.createRadialGradient(800, 430, 480, 800, 450, 1000); v.addColorStop(0, 'rgba(194,40,50,0)'); v.addColorStop(1, `rgba(194,40,50,${near * 2})`); g.fillStyle = v; g.fillRect(0, 0, 1600, 900); }
      if (flash) { g.fillStyle = `rgba(255,255,255,${flash * 2})`; g.fillRect(0, 0, 1600, 900); }
    }
    return { event, draw, confetti };
  }
  const TRAIL = { kernel: '#fff3d6', scissors: '#dfe7ee', ball: '#a5cf6b', plane: '#ffffff', toast: '#8a5a34', swap: '#b79be8', gum: '#f28ab2' };
  // Whoever is winning wears it
  function crown(g, x, y, s) {
    g.save(); g.translate(x, y); g.fillStyle = '#ffd84d'; g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-s, s * 0.5); g.lineTo(-s * 1.1, -s * 0.5); g.lineTo(-s * 0.5, 0); g.lineTo(0, -s * 0.8); g.lineTo(s * 0.5, 0); g.lineTo(s * 1.1, -s * 0.5); g.lineTo(s, s * 0.5); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  // Confetti that never runs out, for the podium
  function party(g, T) {
    const C = ['#e8574b', '#ffd84d', '#7cc7e8', '#a5cf6b', '#e87aa4', '#fdf6e8'];
    for (let i = 0; i < 110; i++) { const v = 90 + (i * 37) % 110, y = ((T * v + i * 97) % 1000) - 40, x = ((i * 149) % 1640) - 20 + Math.sin(T * 1.4 + i) * 40; g.save(); g.translate(x, y); g.rotate(T * (1 + (i % 3)) + i); g.scale(1, Math.cos(T * 4 + i)); g.fillStyle = C[i % 6]; g.fillRect(-8, -5, 16, 10); g.restore(); }
  }
  const cord = (g, x, y, x2, y2) => { g.lineCap = 'round'; for (const [w, c] of [[11, INK], [5, '#f2a65a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); } };

  // ---------- building ----------
  const P = window.DU_PIECES, CELL = P.CELL;
  // A piece as it will look, with an arrow where it slides
  function piece(g, p, T, alpha = 1) {
    const c = P.centre(p), def = P.ALL[p.kind];
    g.save(); g.globalAlpha *= alpha;
    if (def.nozzle) { sprite(g, 'nozzle', c.x, c.y, 50 + def.w * 34); g.restore(); return; }
    if (def.glide) path(g, c, def.glide);
    P.parts(p).forEach((d) => plat(g, { ...d, base: d, ox: 0, oy: 0, a: d.a || 0, hp: 1, max: 1, seed: ((p.id || 1) * 0.618) % 1 }, T));
    g.restore();
  }
  function path(g, c, glide) {
    g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5; g.lineCap = 'round'; g.setLineDash([4, 14]);
    const to = glide * CELL; g.beginPath(); g.moveTo(0, 0); g.lineTo(to, 0); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(to - 14, -12); g.lineTo(to, 0); g.lineTo(to - 14, 12); g.stroke(); g.restore();
  }
  // What a piece in hand would hit from there: the arc of the toast, the height of the flame, the swing
  function reach(g, h, level, pieces, T) {
    const c = P.centre(h), ux = Math.sin(c.a), uy = -Math.cos(c.a), { W, H } = P.dims(level), kind = h.kind;
    const def = P.PIECES[kind]; if (!def) return;
    const hot = 'rgba(255,130,96,.95)', air = 'rgba(200,236,250,.95)', part = def.plats(c)[0];
    g.save(); g.lineCap = 'round'; g.lineWidth = 6;
    if (kind === 'turret') {
      const full = new Set([...P.reserved(level).base, ...pieces.flatMap(P.cells)]), grav = 1900 * 0.45 * (window.DU_LEVELS[level].grav || 1);
      let x = part.x + ux * 50, y = part.y + uy * 50, vx = ux * 760, vy = uy * 760; g.fillStyle = hot;
      for (let t = 0, n = 0; t < 2.4 && x > 0 && x < W && y < H && y > -400 && !(y > 0 && full.has(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`)); t += 1 / 60, n++) { if ((n + Math.floor(T * 14)) % 3 === 0) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); } vy += grav / 60; x += vx / 60; y += vy / 60; }
    }
    g.setLineDash([12, 14]); g.lineDashOffset = -T * 40;
    if (kind === 'candle' || kind === 'fan') { const [far, wide, col] = kind === 'fan' ? [430, 92, air] : [136, 56, hot]; g.translate(part.x, part.y); g.rotate(c.a); g.strokeStyle = col; g.globalAlpha *= 0.8; box(g, -wide / 2, -far, wide, far - 26, 16); g.stroke(); g.globalAlpha *= 0.25; g.fillStyle = col; g.fill(); }
    if (kind === 'bubbler') { g.strokeStyle = air; g.beginPath(); g.moveTo(part.x + ux * 60, part.y + uy * 60); g.lineTo(part.x + ux * 420, part.y + uy * 420); g.stroke(); }
    if (kind === 'cracker') { g.strokeStyle = hot; g.beginPath(); g.arc(c.x, c.y, 135, 0, TAU); g.stroke(); }
    if (kind === 'whirl') { g.strokeStyle = air; g.beginPath(); g.arc(c.x, c.y, 118, 0, TAU); g.stroke(); }
    if (kind === 'pendulum') { const s = part.swing, a = Math.PI / 2; g.strokeStyle = hot; for (const q of [s.len - 32, s.len + 32]) { g.beginPath(); g.arc(part.x, part.y - s.len, q, a - s.a, a + s.a); g.stroke(); } }
    g.restore();
  }
  // Grid, off-limits cells, everyone's piece in hand. ghosts: [{ kind, x, y, rot, look, name, why }]
  function building(g, level, pieces, ghosts, T) {
    const { cols, rows, W, H } = P.dims(level);
    g.save(); g.scale(1600 / W, 1600 / W);
    g.fillStyle = 'rgba(20,10,30,.28)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= cols; x++) { g.moveTo(x * CELL, 0); g.lineTo(x * CELL, rows * CELL); }
    for (let y = 0; y <= rows; y++) { g.moveTo(0, y * CELL); g.lineTo(W, y * CELL); }
    g.stroke();
    for (const c of P.reserved(level).start) { const [x, y] = c.split(',').map(Number); g.fillStyle = 'rgba(43,29,46,.4)'; box(g, x * CELL + 6, y * CELL + 6, CELL - 12, CELL - 12, 10); g.fill(); }
    for (const p of pieces) if (P.ALL[p.kind].glide) path(g, P.centre(p), P.ALL[p.kind].glide);
    for (const h of ghosts) {
      const s = P.size(h.kind, h.rot), col = LOOKS[h.look % LOOKS.length].fur, x = h.x * CELL, y = h.y * CELL, w = s.w * CELL, t = s.h * CELL;
      if (P.ALL[h.kind].nozzle) {
        for (const q of P.swallowed(pieces, h)) for (const c of P.cells(q)) { const [cx, cy] = c.split(',').map(Number); g.fillStyle = `rgba(232,87,75,${0.45 + 0.25 * Math.sin(T * 10)})`; box(g, cx * CELL + 3, cy * CELL + 3, CELL - 6, CELL - 6, 8); g.fill(); }
        g.fillStyle = 'rgba(190,225,240,.25)'; box(g, x, y, w, t, 12); g.fill();
      } else if (h.why) { g.fillStyle = 'rgba(232,87,75,.5)'; box(g, x, y, w, t, 12); g.fill(); }
      if (!h.why) reach(g, h, level, pieces, T);
      piece(g, h, T, h.why ? 0.55 : 0.95);
      g.strokeStyle = INK; g.lineWidth = 11; box(g, x, y, w, t, 12); g.stroke(); g.strokeStyle = col; g.lineWidth = 6; g.stroke();
      const label = h.why || h.name, ly = y > 40 ? y - 12 : y + t + 30;
      g.font = '32px "Bagel Fat One",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = INK; g.strokeText(label, x + w / 2, ly); g.fillStyle = h.why ? '#ffb3a8' : col; g.fillText(label, x + w / 2, ly);
    }
    g.restore();
  }
  // A piece on its card: scaled to fit, always the right way up
  function icon(canvas, kind) {
    const g = canvas.getContext('2d'), s = P.size(kind, 0), k = Math.min(canvas.width / (s.w * CELL + 16), canvas.height / (s.h * CELL + 16), 2);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (P.ALL[kind].nozzle) {
      const n = s.w, u = canvas.height / 3.4, x0 = canvas.width / 2 - (n * u) / 2, y0 = canvas.height / 2 - (n * u) / 2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { box(g, x0 + i * u + 3, y0 + j * u + 3, u - 6, u - 6, 8); g.fillStyle = 'rgba(232,87,75,.4)'; g.fill(); }
      const draw = () => sprite(g, 'nozzle', canvas.width / 2, canvas.height / 2, canvas.height * (0.5 + n * 0.12));
      if (images.nozzle.complete) draw(); else images.nozzle.addEventListener('load', draw, { once: true });
      return;
    }
    g.save(); g.translate(canvas.width / 2, canvas.height / 2); g.scale(k, k);
    for (const d of P.PIECES[kind].plats({ x: 0, y: 0, a: 0 })) plat(g, { ...d, base: d, ox: 0, oy: 0, a: d.a || 0, hp: 1, max: 1, seed: 0.4 }, 0);
    g.restore();
  }

  return { piece, building, icon, LOOKS, bunny, backdrop, ambient, party, crown, vacuum, createView, sprite };
})();
