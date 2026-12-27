// Sticky Fingers: draws the museum and everyone in it. The TV, the burglar's phone, the replay and the
// how-to-play all use it. Everything is in tiles: the caller scales the canvas so 1 unit is 1 tile.
//
//   const w = SF_DRAW.world(M, chosen, pixelsPerTile)
//   w.render(ctx, { t, known, alarm, dark, lamps, burglar, … })   see render() for what goes in
//   SF_DRAW.smoother()            turns 20 snapshots a second into smooth movement
window.SF_DRAW = (() => {
  const G = window.SF_GEO, T = window.SF_TUNING, TAU = Math.PI * 2;
  const LOOKS = [
    { color: '#FF5D5D', hat: 'cap', name: 'Red' }, { color: '#FFD23F', hat: 'bowler', name: 'Yellow' }, { color: '#4CD98A', hat: 'beanie', name: 'Green' },
    { color: '#4DB8FF', hat: 'propeller', name: 'Blue' }, { color: '#C58BFF', hat: 'beret', name: 'Purple' }, { color: '#FF9A3D', hat: 'hard', name: 'Orange' },
  ];
  const THEMES = {
    old: { floor: ['#8A5E3C', '#7E5434', '#93663F'], seam: '#5E3D25', wall: '#4A2B3F', face: '#B5485A', trim: '#E7C27D', rug: '#8E2F45', bench: '#5B3A29', stone: '#D9D2C3', glow: 0.5, night: 0.7 },
    modern: { floor: ['#98A5B4', '#929FAF', '#9FABB9'], seam: '#94A1AF', wall: '#2E3C55', face: '#E9EDF2', trim: '#5B7088', rug: '#C7D0D9', bench: '#6D7F92', stone: '#F1EFEA', glow: 0.3, night: 0.73 },
  };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  // Fonts misbehave at tiny sizes, so text is drawn big and scaled down
  function text(c, s, x, y, size, { fill = '#fff', stroke, align = 'center', weight = 800, font = 'Figtree, system-ui, sans-serif' } = {}) {
    c.save(); c.translate(x, y); c.scale(size / 40, size / 40); c.font = `${weight} 40px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = stroke; c.strokeText(s, 0, 0); }
    c.fillStyle = fill; c.fillText(s, 0, 0); c.restore();
  }
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- the pictures ----------
  // Each fills a 100 × 70 canvas. All original, none of them good
  const PICTURES = [
    (c) => { c.fillStyle = '#7FC8E8'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#4E9A51'; c.fillRect(0, 52, 100, 18); c.fillStyle = '#FFE27A'; c.beginPath(); c.ellipse(46, 44, 20, 13, 0, 0, TAU); c.fill(); circle(c, 66, 28, 10); c.fill(); c.fillStyle = '#F08A24'; c.fillRect(74, 26, 13, 5); c.fillStyle = '#222'; circle(c, 68, 25, 2); c.fill(); c.fillStyle = '#222'; c.fillRect(57, 12, 18, 7); c.fillRect(53, 18, 26, 3); }, // a duck in a hat
    (c) => { c.fillStyle = '#3E3557'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#C9A06B'; c.beginPath(); c.ellipse(50, 34, 20, 25, 0.15, 0, TAU); c.fill(); c.fillStyle = '#8A683E'; for (const [x, y] of [[42, 24], [60, 30], [46, 48], [57, 47]]) { circle(c, x, y, 2); c.fill(); } c.fillStyle = '#222'; circle(c, 44, 32, 2); c.fill(); circle(c, 57, 32, 2); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.arc(50, 38, 6, 0.3, 2.6); c.stroke(); c.fillStyle = '#EEE'; c.beginPath(); c.ellipse(50, 62, 26, 8, 0, 0, TAU); c.fill(); }, // Sir Potato
    (c) => { c.fillStyle = '#F4D7C5'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(50, 38, 34, 22, -0.2, 0, TAU); c.fill(); c.fillStyle = '#FFB627'; circle(c, 54, 36, 11); c.fill(); c.fillStyle = '#fff'; circle(c, 50, 32, 3); c.fill(); }, // an egg
    (c) => { c.fillStyle = '#23395B'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#F2F2E9'; circle(c, 76, 17, 9); c.fill(); c.fillStyle = '#111827'; c.beginPath(); c.moveTo(24, 70); c.lineTo(28, 30); c.lineTo(34, 38); c.lineTo(46, 38); c.lineTo(52, 30); c.lineTo(56, 70); c.fill(); c.fillStyle = '#FFD23F'; circle(c, 35, 47, 3); c.fill(); circle(c, 46, 47, 3); c.fill(); }, // the cat
    (c) => { c.fillStyle = '#E8B04A'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#4E9A51'; c.fillRect(42, 14, 16, 46); c.fillRect(26, 28, 9, 18); c.fillRect(26, 40, 20, 8); c.fillRect(65, 22, 9, 18); c.fillRect(55, 34, 19, 8); c.fillStyle = '#E4572E'; c.fillRect(34, 58, 32, 12); c.fillStyle = '#FF7FA5'; circle(c, 50, 13, 6); c.fill(); }, // cactus
    (c) => { c.fillStyle = '#2B6777'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#FF8552'; c.beginPath(); c.ellipse(46, 38, 24, 14, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(66, 38); c.lineTo(86, 24); c.lineTo(86, 52); c.fill(); c.fillStyle = '#fff'; circle(c, 34, 34, 5); c.fill(); c.fillStyle = '#111'; circle(c, 33, 34, 2.5); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.moveTo(24, 46); c.lineTo(36, 44); c.stroke(); }, // disappointed fish
    (c) => { c.fillStyle = '#EDE3D0'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#B5651D'; c.beginPath(); c.moveTo(20, 50); c.lineTo(80, 50); c.lineTo(72, 26); c.lineTo(28, 26); c.fill(); c.fillStyle = '#7CB342'; c.fillRect(20, 44, 60, 5); c.fillStyle = '#E53935'; c.fillRect(24, 38, 52, 5); c.fillStyle = '#222'; circle(c, 42, 32, 2); c.fill(); circle(c, 58, 32, 2); c.fill(); c.fillStyle = '#4DB8FF'; circle(c, 60, 37, 2.5); c.fill(); }, // sad sandwich
    (c) => { for (let i = 0; i < 5; i++) { c.fillStyle = ['#E4572E', '#F2B632', '#3BB3A9', '#2E4057', '#F4D7C5'][i]; c.fillRect(i * 20, 0, 20, 70); } c.fillStyle = '#fff'; circle(c, 62, 40, 12); c.fill(); }, // very expensive stripes
    (c) => { c.fillStyle = '#BFD7EA'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#6B8F71'; c.beginPath(); c.moveTo(0, 70); c.lineTo(30, 26); c.lineTo(54, 58); c.lineTo(74, 20); c.lineTo(100, 70); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(74, 20); c.lineTo(66, 34); c.lineTo(82, 34); c.fill(); c.fillStyle = '#C0392B'; c.fillRect(20, 52, 11, 9); }, // a view
    (c) => { c.fillStyle = '#6A2E4F'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#EFC9A4'; circle(c, 50, 32, 17); c.fill(); c.fillStyle = '#F4F1EA'; c.beginPath(); c.ellipse(50, 18, 23, 11, 0, 0, TAU); c.fill(); c.fillStyle = '#5B3A29'; c.beginPath(); c.ellipse(41, 41, 11, 4, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(59, 41, 11, 4, -0.3, 0, TAU); c.fill(); c.fillStyle = '#222'; circle(c, 44, 31, 2); c.fill(); circle(c, 56, 31, 2); c.fill(); c.fillStyle = '#2E4057'; c.fillRect(28, 54, 44, 16); }, // the founder
    (c) => { c.fillStyle = '#F7E9C1'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#7C5CBF'; c.beginPath(); c.ellipse(48, 42, 21, 16, 0, 0, TAU); c.fill(); c.fillRect(66, 30, 15, 6); c.strokeStyle = '#7C5CBF'; c.lineWidth = 6; c.beginPath(); c.arc(26, 42, 10, 1.3, 5); c.stroke(); c.fillRect(40, 20, 16, 6); }, // teapot
    (c) => { c.fillStyle = '#111827'; c.fillRect(0, 0, 100, 70); c.fillStyle = '#F2C94C'; c.beginPath(); c.arc(48, 34, 24, 0.7, 4.6); c.quadraticCurveTo(40, 34, 66, 50); c.fill(); c.fillStyle = '#fff'; for (const [x, y] of [[80, 14], [88, 44], [16, 16], [74, 60]]) { circle(c, x, y, 1.6); c.fill(); } }, // banana moon
  ];
  const pictures = PICTURES.map((f) => { const k = canvas(200, 140), c = k.getContext('2d'); c.scale(2, 2); f(c); return k; });

  // Things on walls are drawn upright, then turned so their bottom faces the room
  function onWall(c, s, off, fn) { c.save(); c.translate(s.x + s.fx * off, s.y + s.fy * off); c.rotate(Math.atan2(s.fy, s.fx) + Math.PI / 2); fn(); c.restore(); }
  function painting(c, s, i, gone) {
    onWall(c, s, 0.7, () => {
      if (gone) { c.fillStyle = 'rgba(255,248,226,.85)'; c.fillRect(-0.42, -0.24, 0.84, 0.5); c.strokeStyle = 'rgba(40,20,20,.55)'; c.lineWidth = 0.035; c.setLineDash([0.08, 0.06]); c.strokeRect(-0.42, -0.24, 0.84, 0.5); c.setLineDash([]); circle(c, 0, -0.3, 0.035); c.fillStyle = '#222'; c.fill(); return; }
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-0.44, -0.24, 0.94, 0.6);
      c.fillStyle = i % 3 ? '#E3B04B' : '#F7F3E8'; c.fillRect(-0.49, -0.31, 0.98, 0.64); c.drawImage(pictures[i % pictures.length], -0.42, -0.25, 0.84, 0.52);
    });
  }
  function fuseBox(c, s, cut) {
    onWall(c, s, 0.62, () => {
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-0.3, -0.26, 0.68, 0.62);
      c.fillStyle = cut ? '#4B5563' : '#9FB0C3'; c.fillRect(-0.34, -0.3, 0.68, 0.6);
      if (cut) { c.fillStyle = '#0B0F1A'; c.fillRect(-0.24, -0.21, 0.48, 0.42); c.lineWidth = 0.05; for (const [k, a, b] of [['#FF5D5D', -0.14, 0.05], ['#FFD23F', 0, -0.05], ['#4DB8FF', 0.13, 0.08]]) { c.strokeStyle = k; c.beginPath(); c.moveTo(a, -0.2); c.lineTo(a + 0.03, -0.05 + b * 0.5); c.moveTo(a, 0.2); c.lineTo(a - 0.04, 0.08); c.stroke(); } } else {
        c.fillStyle = '#FFD23F'; poly(c, [[0.03, -0.23], [-0.15, 0.04], [-0.02, 0.04], [-0.05, 0.22], [0.14, -0.06], [0.02, -0.06]]); c.fill(); circle(c, 0.24, -0.2, 0.05); c.fillStyle = '#4CFF9A'; c.fill();
      }
    });
  }
  function exitDoor(c, s, open) {
    onWall(c, s, 0.78, () => {
      c.fillStyle = open ? '#D7FFE6' : '#3B4559'; c.fillRect(-0.5, -0.2, 1, 0.5);
      if (!open) { c.strokeStyle = '#232B3B'; c.lineWidth = 0.05; for (let y = -0.1; y < 0.3; y += 0.12) { c.beginPath(); c.moveTo(-0.5, y); c.lineTo(0.5, y); c.stroke(); } }
      c.fillStyle = open ? '#14B85F' : '#8B3A3A'; c.fillRect(-0.36, -0.29, 0.72, 0.24); text(c, 'EXIT', 0, -0.165, 0.2, { fill: open ? '#fff' : '#E8B9B9' });
    });
  }
  const STATUES = 4;
  function plinth(c, p, i, state, stone, wob = 0) {
    c.save(); c.translate(p.x, p.y);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-0.33, -0.28, 0.76, 0.74);
    c.fillStyle = stone; c.fillRect(-0.38, -0.38, 0.76, 0.76); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-0.38, 0.22, 0.76, 0.16); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.03; c.strokeRect(-0.29, -0.31, 0.58, 0.48);
    if (state === 'broken') { c.fillStyle = '#CFCAC0'; for (let k = 0; k < 7; k++) { c.save(); c.translate(hash(i, k) * 1.1 - 0.55, hash(k, i) * 0.9 - 0.4); c.rotate(k); c.fillRect(-0.1, -0.08, 0.2 - k * 0.012, 0.15); c.restore(); } }
    if (state === 'statue') { c.rotate(wob); statue(c, i % STATUES); }
    c.restore();
  }
  function statue(c, kind) {
    const a = '#F4F2EC', b = '#C9C5BB', d = '#97938A';
    c.lineJoin = 'round'; c.strokeStyle = d; c.lineWidth = 0.045;
    const part = (fill, f) => { c.beginPath(); f(); c.fillStyle = fill; c.fill(); c.stroke(); };
    if (kind === 0) { part(b, () => c.ellipse(0, 0.02, 0.33, 0.2, 0, 0, TAU)); part(a, () => c.arc(0, -0.28, 0.2, 0, TAU)); c.beginPath(); c.moveTo(-0.12, -0.2); c.quadraticCurveTo(0, -0.3, 0.12, -0.2); c.lineWidth = 0.06; c.stroke(); part(a, () => { c.moveTo(0.2, -0.05); c.lineTo(0.5, -0.36); c.lineTo(0.56, -0.29); c.lineTo(0.3, 0.06); }); }
    if (kind === 1) { part(b, () => c.ellipse(-0.05, 0, 0.32, 0.2, 0, 0, TAU)); part(a, () => { c.moveTo(0.12, -0.06); c.quadraticCurveTo(0.1, -0.4, 0.2, -0.58); c.lineTo(0.32, -0.55); c.quadraticCurveTo(0.26, -0.2, 0.3, 0); }); part(a, () => c.arc(0.27, -0.6, 0.11, 0, TAU)); part(b, () => { c.moveTo(0.36, -0.64); c.lineTo(0.56, -0.58); c.lineTo(0.36, -0.55); }); }
    if (kind === 2) { part(b, () => c.ellipse(0, 0.04, 0.34, 0.19, 0, 0, TAU)); part(a, () => { c.moveTo(-0.2, -0.02); c.lineTo(-0.3, -0.42); c.lineTo(-0.2, -0.45); c.lineTo(-0.08, -0.12); c.lineTo(0.08, -0.12); c.lineTo(0.2, -0.45); c.lineTo(0.3, -0.42); c.lineTo(0.2, -0.02); }); part(a, () => c.arc(0, -0.26, 0.17, 0, TAU)); part(b, () => c.ellipse(0, -0.55, 0.36, 0.12, 0, 0, TAU)); }
    if (kind === 3) { part(b, () => c.ellipse(0, 0.04, 0.3, 0.2, 0, 0, TAU)); part(a, () => c.ellipse(0, -0.14, 0.21, 0.22, 0, 0, TAU)); part(a, () => { c.moveTo(-0.18, -0.36); c.lineTo(-0.17, -0.62); c.lineTo(-0.04, -0.5); c.lineTo(0.04, -0.5); c.lineTo(0.17, -0.62); c.lineTo(0.18, -0.36); c.closePath(); }); part(a, () => c.arc(0, -0.38, 0.17, 0, TAU)); }
  }

  // ---------- the building ----------
  function building(M, ppt) {
    const k = canvas(M.w * ppt, M.h * ppt), c = k.getContext('2d'), C = THEMES[M.id] || THEMES.old;
    c.scale(ppt, ppt);
    c.fillStyle = C.floor[0]; c.fillRect(0, 0, M.w, M.h);
    if (M.id === 'modern') { for (let y = 0; y < M.h; y += 2) for (let x = 0; x < M.w; x += 2) { c.fillStyle = C.floor[Math.floor(hash(x, y) * 3)]; c.fillRect(x, y, 1.97, 1.97); } } else {
      for (let y = 0; y < M.h * 3; y++) for (let x = -1; x < M.w; x += 2) { c.fillStyle = C.floor[Math.floor(hash(x, y) * 3)]; c.fillRect(x + (y % 2), y / 3, 1.96, 0.31); }
      c.fillStyle = C.rug; c.fillRect(10.5, 10.1, 20, 1.8); c.strokeStyle = C.trim; c.lineWidth = 0.08; c.strokeRect(10.7, 10.3, 19.6, 1.4);
    }
    for (const v of M.spots.vent) { c.fillStyle = '#242B3A'; c.fillRect(v.x - 0.4, v.y - 0.4, 0.8, 0.8); c.fillStyle = '#7C899C'; for (let i = 0; i < 4; i++) c.fillRect(v.x - 0.34, v.y - 0.32 + i * 0.18, 0.68, 0.09); }
    // Soft shadows under everything solid
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 0.35 * ppt; c.shadowOffsetY = 0.14 * ppt; c.fillStyle = C.wall;
    for (const p of M.polys) if (p.kind !== 'glass' && p.kind !== 'low') { poly(c, p.pts); c.fill(); }
    c.restore();
    for (const p of M.polys) {
      if (p.kind === 'wall') { poly(c, p.pts); c.fillStyle = C.wall; c.fill(); }
      if (p.kind === 'column') { circle(c, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 0.44); c.fillStyle = C.stone; c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.05; c.stroke(); circle(c, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 0.28); c.stroke(); }
      if (p.kind === 'block') { poly(c, p.pts); c.fillStyle = p.hue || '#E4572E'; c.fill(); c.save(); c.clip(); const mx = (p.x0 + p.x1) / 2, my = (p.y0 + p.y1) / 2; p.pts.forEach((a, i) => { const b = p.pts[(i + 1) % p.pts.length]; poly(c, [a, b, [mx, my]]); c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${0.06 + 0.05 * (i % 3)})`; c.fill(); }); c.restore(); }
      if (p.bench) { c.fillStyle = C.bench; c.fillRect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); }
    }
    // The front of each wall that faces down the screen gets some height
    for (const p of M.polys) if (p.kind === 'wall') for (let i = 0; i < p.pts.length; i++) {
      const [ax, ay] = p.pts[i], [bx, by] = p.pts[(i + 1) % p.pts.length];
      if (bx >= ax || ay > M.h - 1.01) continue; // edges run right to left along the bottom
      c.fillStyle = C.face; poly(c, [[ax, ay], [bx, by], [bx, by - 0.46], [ax, ay - 0.46]]); c.fill();
      c.fillStyle = C.trim; poly(c, [[ax, ay], [bx, by], [bx, by - 0.07], [ax, ay - 0.07]]); c.fill(); poly(c, [[ax, ay - 0.43], [bx, by - 0.43], [bx, by - 0.48], [ax, ay - 0.48]]); c.fill();
    }
    for (const p of M.polys) if (p.kind === 'glass') { poly(c, p.pts); c.fillStyle = 'rgba(190,240,255,.55)'; c.fill(); c.strokeStyle = 'rgba(235,252,255,.95)'; c.lineWidth = 0.06; c.stroke(); }
    return k;
  }
  function doorShut(c, d) {
    c.fillStyle = '#6B3F22'; c.strokeStyle = '#E0A85A'; c.lineWidth = 0.05;
    if (d.upright) { c.fillRect(d.x - 0.14, d.y - d.h / 2, 0.28, d.h); c.strokeRect(d.x - 0.14, d.y - d.h / 2, 0.28, d.h); if (d.h > 1) { c.beginPath(); c.moveTo(d.x - 0.14, d.y); c.lineTo(d.x + 0.14, d.y); c.stroke(); } } else { c.fillRect(d.x - d.w / 2, d.y - 0.14, d.w, 0.28); c.strokeRect(d.x - d.w / 2, d.y - 0.14, d.w, 0.28); if (d.w > 1) { c.beginPath(); c.moveTo(d.x, d.y - 0.14); c.lineTo(d.x, d.y + 0.14); c.stroke(); } }
  }
  function doorOpen(c, d) {
    c.fillStyle = '#8A5530'; c.strokeStyle = '#E0A85A'; c.lineWidth = 0.05;
    const leaf = Math.min(0.8, (d.upright ? d.h : d.w) / 2);
    const one = (x, y, w, h) => { c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); };
    if (d.upright) { one(d.x - 0.1, d.y - d.h / 2, leaf, 0.14); one(d.x - 0.1, d.y + d.h / 2 - 0.14, leaf, 0.14); } else { one(d.x - d.w / 2, d.y - 0.1, 0.14, leaf); one(d.x + d.w / 2 - 0.14, d.y - 0.1, 0.14, leaf); }
  }

  // ---------- people ----------
  function hat(c, kind, color) {
    const dark = 'rgba(0,0,0,.28)';
    c.lineWidth = 0.045; c.strokeStyle = 'rgba(20,14,40,.75)';
    const dot = (x, y, r, f) => { circle(c, x, y, r); c.fillStyle = f; c.fill(); c.stroke(); };
    if (kind === 'cap') { c.beginPath(); c.ellipse(0.2, 0, 0.19, 0.24, 0, 0, TAU); c.fillStyle = '#1B2340'; c.fill(); c.stroke(); dot(-0.02, 0, 0.27, color); dot(0.12, 0, 0.06, '#FFE9A8'); }
    if (kind === 'bowler') { dot(0, 0, 0.36, color); dot(0, 0, 0.22, color); circle(c, 0, 0, 0.24); c.strokeStyle = dark; c.lineWidth = 0.08; c.stroke(); }
    if (kind === 'beanie') { dot(0, 0, 0.28, color); c.strokeStyle = dark; c.lineWidth = 0.05; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(Math.cos(i * 1.05) * 0.26, Math.sin(i * 1.05) * 0.26); c.lineTo(-Math.cos(i * 1.05) * 0.26, -Math.sin(i * 1.05) * 0.26); c.stroke(); } c.strokeStyle = 'rgba(20,14,40,.75)'; dot(0, 0, 0.12, '#fff'); }
    if (kind === 'propeller') { dot(0, 0, 0.28, color); c.save(); c.rotate(performance.now() / 160); for (const s of [1, -1]) { c.beginPath(); c.ellipse(0.17 * s, 0, 0.18, 0.07, 0, 0, TAU); c.fillStyle = '#FFD23F'; c.fill(); c.stroke(); } c.restore(); dot(0, 0, 0.05, '#E4572E'); }
    if (kind === 'beret') { c.beginPath(); c.ellipse(-0.05, 0.06, 0.35, 0.29, 0.5, 0, TAU); c.fillStyle = color; c.fill(); c.stroke(); dot(-0.03, 0.04, 0.045, '#3B2163'); }
    if (kind === 'hard') { c.beginPath(); c.ellipse(0.05, 0, 0.36, 0.3, 0, 0, TAU); c.fillStyle = color; c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-0.26, -0.05, 0.56, 0.1); dot(0.22, 0, 0.07, '#FFF6C9'); }
  }
  // g: { x, y, face, dir, look, state, moving, boost, heart, … }
  function guard(c, g, t, { big = 1.15 } = {}) {
    const L = LOOKS[g.look % LOOKS.length] || LOOKS[0], S = big, down = g.state === 'down' || g.state === 'shame', step = g.moving ? Math.sin(t * 17 + g.look) : 0;
    c.save(); c.translate(g.x, g.y);
    if (g.heart) { const p = (t * 1.9) % 1, q = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65; circle(c, 0, 0, 0.55 + q * 0.32); c.strokeStyle = `rgba(255,70,110,${0.95 - p * 0.75})`; c.lineWidth = 0.13; c.stroke(); }
    circle(c, 0, 0.06, 0.46 * S); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill();
    if (g.state === 'zapped') c.translate(Math.sin(t * 70) * 0.05, Math.cos(t * 61) * 0.05);
    c.scale(S, S); c.rotate(g.face);
    if (g.state === 'lunge' || down) c.scale(1.45, 0.92);
    c.strokeStyle = 'rgba(20,14,40,.8)'; c.lineWidth = 0.05;
    // Feet, then shoulders, then arms
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(step * s * 0.17 - (down ? 0.36 : 0), s * 0.15, 0.13, 0.08, 0, 0, TAU); c.fillStyle = '#1B2340'; c.fill(); }
    c.beginPath(); c.ellipse(0, 0, 0.23, 0.38, 0, 0, TAU); c.fillStyle = L.color; c.fill(); c.stroke();
    const reach = g.state === 'lunge' || down ? 0.5 : 0.26;
    for (const s of [-1, 1]) { circle(c, reach, s * 0.24, 0.09); c.fillStyle = '#F3C9A2'; c.fill(); c.stroke(); }
    if (g.state === 'sacked') { c.beginPath(); c.ellipse(-0.04, 0, 0.36, 0.33, 0, 0, TAU); c.fillStyle = '#C49A62'; c.fill(); c.stroke(); c.strokeStyle = '#7E5C30'; c.beginPath(); c.moveTo(-0.3, -0.12); c.lineTo(-0.38, 0); c.lineTo(-0.3, 0.12); c.stroke(); text(c, '?', 0, 0, 0.4, { fill: '#5A3E1C' }); } else {
      // The flashlight points where the light does, not where they walk
      c.save(); c.rotate(g.dir - g.face); c.fillStyle = '#2A3350'; c.fillRect(0.2, -0.06, 0.26, 0.12); c.fillStyle = g.range > 0 ? '#FFF3B8' : '#59617A'; c.fillRect(0.44, -0.09, 0.09, 0.18); c.restore();
      circle(c, 0.03, 0, 0.2); c.fillStyle = '#F3C9A2'; c.fill(); hat(c, L.hat, L.color);
    }
    c.restore();
    if (g.state === 'zapped') { c.strokeStyle = '#8FF3FF'; c.lineWidth = 0.06; for (let i = 0; i < 4; i++) { const a = i * 1.6 + Math.floor(t * 14) * 0.9; c.beginPath(); c.moveTo(g.x + Math.cos(a) * 0.35, g.y + Math.sin(a) * 0.35); c.lineTo(g.x + Math.cos(a + 0.3) * 0.6, g.y + Math.sin(a + 0.3) * 0.6); c.lineTo(g.x + Math.cos(a) * 0.8, g.y + Math.sin(a) * 0.8); c.stroke(); } }
    if (down || g.state === 'zapped') for (let i = 0; i < 3; i++) text(c, '★', g.x + Math.cos(t * 5 + i * 2.1) * 0.55, g.y - 0.55 + Math.sin(t * 5 + i * 2.1) * 0.2, 0.32, { fill: '#FFE27A' });
    if (g.boost && g.moving) for (let i = 1; i < 4; i++) { c.strokeStyle = `rgba(255,255,255,${0.5 - i * 0.12})`; c.lineWidth = 0.07; const a = g.face + Math.PI, o = (i - 2) * 0.28; c.beginPath(); c.moveTo(g.x + Math.cos(a) * 0.6 - Math.sin(a) * o, g.y + Math.sin(a) * 0.6 + Math.cos(a) * o); c.lineTo(g.x + Math.cos(a) * 1.15 - Math.sin(a) * o, g.y + Math.sin(a) * 1.15 + Math.cos(a) * o); c.stroke(); }
  }
  function thief(c, b, t, { big = 1.15, loot = 0.5, alpha = 1 } = {}) {
    const step = b.moving ? Math.sin(t * (b.running ? 19 : 9)) : 0;
    c.save(); c.globalAlpha = alpha * (b.safe ? 0.55 + 0.35 * Math.sin(t * 22) : 1); c.translate(b.x, b.y);
    circle(c, 0, 0.06, 0.46 * big); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
    c.scale(big, big); c.rotate(b.face); c.strokeStyle = '#0B0F1A'; c.lineWidth = 0.05;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(step * s * 0.18, s * 0.14, 0.13, 0.08, 0, 0, TAU); c.fillStyle = '#0B0F1A'; c.fill(); }
    const r = 0.2 + loot * 0.16; c.beginPath(); c.ellipse(-0.3 - loot * 0.08, 0.1, r, r * 0.92, 0, 0, TAU); c.fillStyle = '#D9B77C'; c.fill(); c.stroke(); text(c, '$', -0.3 - loot * 0.08, 0.1, 0.26, { fill: '#7E5C30' });
    c.save(); c.beginPath(); c.ellipse(0, 0, 0.26, 0.45, 0, 0, TAU); c.fillStyle = '#F7F4EC'; c.fill(); c.save(); c.clip(); c.fillStyle = '#141A2E'; for (let y = -0.42; y < 0.45; y += 0.17) c.fillRect(-0.3, y, 0.6, 0.085); c.restore(); c.stroke(); c.restore();
    const hands = b.busy ? 0.42 + Math.sin(t * 20) * 0.05 : 0.24; for (const s of [-1, 1]) { circle(c, hands, s * (b.busy ? 0.12 : 0.3), 0.085); c.fillStyle = '#141A2E'; c.fill(); }
    circle(c, 0.05, 0, 0.21); c.fillStyle = '#F3C9A2'; c.fill(); c.stroke(); c.beginPath(); c.ellipse(0.17, 0, 0.075, 0.19, 0, 0, TAU); c.fillStyle = '#141A2E'; c.fill(); for (const s of [-1, 1]) { circle(c, 0.18, s * 0.085, 0.052); c.fillStyle = '#fff'; c.fill(); circle(c, 0.195, s * 0.085, 0.024); c.fillStyle = '#141A2E'; c.fill(); }
    circle(c, -0.03, 0, 0.2); c.fillStyle = '#3A4470'; c.fill(); c.stroke(); circle(c, -0.05, 0, 0.075); c.fillStyle = '#E4572E'; c.fill();
    c.restore();
  }
  function dog(c, d, t, face) {
    const a = d.pull ?? face, pull = d.pull !== null;
    c.save(); c.translate(d.x + (pull ? Math.cos(a) * 0.12 * Math.sin(t * 25) : 0), d.y); c.rotate(a);
    circle(c, 0, 0.04, 0.26); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    c.strokeStyle = '#3E2716'; c.lineWidth = 0.04; c.fillStyle = '#B9763C';
    c.beginPath(); c.moveTo(-0.25, 0); c.lineTo(-0.42, Math.sin(t * 16) * 0.12); c.lineWidth = 0.08; c.strokeStyle = '#8A5226'; c.stroke(); c.strokeStyle = '#3E2716'; c.lineWidth = 0.04;
    c.beginPath(); c.ellipse(0, 0, 0.27, 0.14, 0, 0, TAU); c.fill(); c.stroke(); circle(c, 0.27, 0, 0.13); c.fill(); c.stroke(); c.fillStyle = '#6B3F1E'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(0.22, s * 0.13, 0.1, 0.05, s * 0.5, 0, TAU); c.fill(); } circle(c, 0.4, 0, 0.045); c.fillStyle = '#111'; c.fill();
    c.restore();
    if (pull) { const x = d.x + Math.cos(a) * 0.85, y = d.y + Math.sin(a) * 0.85; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#FFB627'; poly(c, [[0.32, 0], [-0.1, -0.24], [0, 0], [-0.1, 0.24]]); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 14); c.fill(); c.restore(); }
  }
  function smoke(c, s, t) { const k = Math.min(1, s.left / 0.7); for (let i = 0; i < 14; i++) { const a = i * 2.4 + t * 0.25 * (i % 2 ? 1 : -1), r = s.r * (0.15 + 0.62 * hash(i, 3)); circle(c, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, s.r * (0.32 + 0.2 * hash(i, 9))); c.fillStyle = `rgba(${190 + (i % 3) * 18},${196 + (i % 3) * 16},${214 + (i % 3) * 12},${0.42 * k})`; c.fill(); } }
  function bubble(c, x, y, s) {
    const w = Math.max(1.4, s.length * 0.27 + 0.6);
    c.fillStyle = '#fff'; c.strokeStyle = '#141A2E'; c.lineWidth = 0.06; c.beginPath(); c.roundRect(x - w / 2, y - 1.65, w, 0.75, 0.32); c.fill(); c.stroke(); poly(c, [[x - 0.14, y - 0.93], [x + 0.16, y - 0.93], [x, y - 0.66]]); c.fill(); text(c, s, x, y - 1.26, 0.46, { fill: '#141A2E', weight: 700 });
  }

  // ---------- a whole picture ----------
  function world(M, chosen, ppt) {
    const base = building(M, ppt), lit = canvas(base.width, base.height), C = THEMES[M.id] || THEMES.old;
    let key = '', L = null;
    const spots = {}; for (const k of ['fuse', 'art', 'exit']) spots[k] = chosen[k].map((i) => ({ ...M.spots[k][i], n: i }));
    // known: { fuse: [done], art: [done], plinths: ['statue' | 'empty' | 'broken'] }
    function scene(v) {
      const k = JSON.stringify([v.known.fuse.map(Boolean), v.known.art.map(Boolean), v.known.plinths, !!v.alarm]);
      if (k === key) return;
      key = k;
      const c = lit.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base, 0, 0); c.scale(ppt, ppt);
      spots.exit.forEach((s) => exitDoor(c, s, v.alarm)); spots.fuse.forEach((s, i) => fuseBox(c, s, v.known.fuse[i])); spots.art.forEach((s, i) => painting(c, s, spots.art[0].n + i, v.known.art[i]));
      M.plinths.forEach((p, i) => plinth(c, p, i, v.known.plinths[i], C.stone));
      M.doors.forEach((d) => doorShut(c, d));
    }
    // v: known, alarm, t · dark (0 to 1) · guards [{ x, y, dir, range, half, look, name, … }] · burglar or null
    //    open, locks (door ids) · smokes · sensors · ripples [{ x, y, age, big }] · wobble { i: angle } · names
    function render(c, v) {
      const t = v.t, m = c.getTransform(), size = c.canvas;
      scene(v);
      c.drawImage(lit, 0, 0, M.w, M.h);
      if (v.alarm) { c.fillStyle = `rgba(255,30,50,${0.1 + 0.08 * Math.sin(t * 5)})`; c.fillRect(0, 0, M.w, M.h); }
      c.fillStyle = `rgba(9,13,48,${v.dark ?? C.night})`; c.fillRect(0, 0, M.w, M.h);
      const open = v.open || [], shut = M.doors.flatMap((d, i) => (open.includes(i) ? [] : [i])), sky = { shut, smokes: v.smokes || [] };
      const beams = (v.guards || []).filter((g) => g.range > 0).map((g) => ({ g, pts: G.cone(M, g, sky) }));
      if (beams.length) {
        if (!L || L.width !== size.width || L.height !== size.height) L = canvas(size.width, size.height);
        const l = L.getContext('2d');
        l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, L.width, L.height); l.setTransform(m);
        for (const { g, pts } of beams) { const q = l.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.range); q.addColorStop(0, '#fff'); q.addColorStop(0.72, 'rgba(255,255,255,.92)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); l.fillStyle = q; poly(l, pts); l.fill(); }
        l.globalCompositeOperation = 'source-in'; l.drawImage(lit, 0, 0, M.w, M.h);
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L, 0, 0); c.restore();
        c.save(); c.globalCompositeOperation = 'lighter';
        for (const { g, pts } of beams) { const q = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.range); q.addColorStop(0, `rgba(255,196,84,${C.glow})`); q.addColorStop(1, `rgba(255,180,80,${C.glow / 8})`); c.fillStyle = q; poly(c, pts); c.fill(); }
        c.restore();
      }
      for (const i of open) { const d = M.doors[i]; c.fillStyle = C.floor[0]; if (d.upright) c.fillRect(d.x - 0.18, d.y - d.h / 2, 0.36, d.h); else c.fillRect(d.x - d.w / 2, d.y - 0.18, d.w, 0.36); c.fillStyle = `rgba(9,13,48,${(v.dark ?? C.night) * 0.6})`; if (d.upright) c.fillRect(d.x - 0.18, d.y - d.h / 2, 0.36, d.h); else c.fillRect(d.x - d.w / 2, d.y - 0.18, d.w, 0.36); doorOpen(c, d); }
      for (const i of v.locks || []) { const d = M.doors[i]; c.save(); c.translate(d.x, d.y); const s = 1 + 0.08 * Math.sin(t * 6); c.scale(s, s); c.strokeStyle = '#FFE27A'; c.lineWidth = 0.1; c.beginPath(); c.arc(0, -0.12, 0.17, Math.PI, 0); c.stroke(); c.fillStyle = '#FFC531'; c.strokeStyle = '#6B4A00'; c.lineWidth = 0.05; c.beginPath(); c.roundRect(-0.27, -0.12, 0.54, 0.42, 0.08); c.fill(); c.stroke(); circle(c, 0, 0.07, 0.06); c.fillStyle = '#6B4A00'; c.fill(); c.restore(); }
      // Sparks from a dead fuse box, once the guards know about it
      spots.fuse.forEach((s, i) => { if (v.known.fuse[i] !== true && v.known.fuse[i] !== 1) return; if (hash(Math.floor(t * 9), i) < 0.35) for (let k = 0; k < 4; k++) { const a = hash(k, Math.floor(t * 18) + i) * TAU, r = 0.15 + hash(i, k) * 0.35; c.strokeStyle = k % 2 ? '#FFF3B8' : '#FFB627'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(s.x + s.fx * 0.6, s.y + s.fy * 0.6); c.lineTo(s.x + s.fx * 0.6 + Math.cos(a) * r, s.y + s.fy * 0.6 + Math.sin(a) * r); c.stroke(); } });
      if (v.alarm) for (const s of spots.exit) { const p = (t * 1.2) % 1; circle(c, s.x + s.fx * 0.6, s.y + s.fy * 0.6, 0.5 + p * 1.1); c.strokeStyle = `rgba(80,255,150,${1 - p})`; c.lineWidth = 0.12; c.stroke(); }
      for (const [i, a] of Object.entries(v.wobble || {})) plinth(c, M.plinths[i], +i, 'statue', C.stone, a);
      for (const r of v.ripples || []) for (let k = 0; k < (r.big ? 3 : 2); k++) { const p = r.age * 1.1 - k * 0.22; if (p <= 0 || p >= 1) continue; circle(c, r.x, r.y, 0.15 + p * (r.big ? 2.1 : 1.05)); c.strokeStyle = `rgba(150,225,255,${(1 - p) * 0.95})`; c.lineWidth = 0.1 * (1 - p) + 0.02; c.stroke(); }
      for (const s of v.sensors || []) { circle(c, s.x, s.y, 0.2); c.fillStyle = '#26304A'; c.fill(); circle(c, s.x, s.y, 0.11); c.fillStyle = s.on ? '#FF3B5C' : '#4CFF9A'; c.fill(); if (s.on) { const p = (t * 2.5) % 1; circle(c, s.x, s.y, 0.3 + p * T.sensor.radius); c.strokeStyle = `rgba(255,59,92,${1 - p})`; c.lineWidth = 0.14; c.stroke(); } }
      v.under?.(c);
      if (v.burglar) thief(c, v.burglar, t, { loot: v.loot ?? 0.5 });
      for (const g of v.guards || []) { if (g.dog) dog(c, g.dog, t, g.face); guard(c, g, t); }
      for (const s of v.smokes || []) smoke(c, s, t);
      if (v.names !== false) for (const g of v.guards || []) if (g.name) text(c, g.name, g.x, g.y + 0.92, 0.4, { fill: LOOKS[g.look % 6].color, stroke: '#0A0E28' });
      for (const g of v.guards || []) if (g.say) bubble(c, Math.max(2.5, Math.min(M.w - 2.5, g.x)), Math.max(1.8, g.y), g.say);
      v.over?.(c);
    }
    return { M, spots, render, base };
  }

  // ---------- smoothing ----------
  // push() snapshots as they arrive; at() gives one for right now, a little in the past, in between two of them
  function smoother(delay = 0.09) {
    const list = [];
    let off = null;
    const mix = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + G.angle(b - a) * k;
    const between = (p, q, k) => { const far = Math.hypot(q.x - p.x, q.y - p.y) > 2; if (far) return q; const o = { ...q, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), face: turn(p.face, q.face, k) }; if (q.dir !== undefined) { o.dir = turn(p.dir, q.dir, k); o.range = mix(p.range, q.range, k); } if (q.dog && p.dog) o.dog = { ...q.dog, x: mix(p.dog.x, q.dog.x, k), y: mix(p.dog.y, q.dog.y, k) }; return o; };
    return {
      clear() { list.length = 0; off = null; },
      push(f) {
        const now = performance.now() / 1000, o = f.t - now;
        if (list.length && f.t < list.at(-1).t - 0.5) { list.length = 0; off = null; } // a new round
        off = off === null || Math.abs(o - off) > 0.6 ? o : mix(off, o, 0.06);
        list.push(f); if (list.length > 12) list.shift();
      },
      latest: () => list.at(-1) || null,
      at() {
        if (!list.length) return null;
        const t = performance.now() / 1000 + off - delay;
        let i = list.length - 1;
        while (i > 0 && list[i - 1].t >= t) i--;
        const q = list[i], p = list[i - 1];
        if (!p || q.t <= p.t) return { ...q, now: Math.max(t, q.t) };
        const k = Math.max(0, Math.min(1, (t - p.t) / (q.t - p.t)));
        const out = { ...q, now: t, guards: q.guards.map((g) => { const o = p.guards.find((x) => x.id === g.id); return o ? between(o, g, k) : g; }) };
        if (q.burglar) out.burglar = p.burglar ? between(p.burglar, q.burglar, k) : q.burglar;
        if (q.me) out.me = p.me ? between(p.me, q.me, k) : q.me;
        return out;
      },
    };
  }
  // A guard's portrait, for lists and cards
  function face(look, size = 96, state = 'ok') { const k = canvas(size * 2, size * 2), c = k.getContext('2d'); c.scale(size * 1.75, size * 1.75); c.translate(0.57, 0.57); guard(c, { x: 0, y: 0, face: Math.PI / 2, dir: Math.PI / 2, look, state, range: 1 }, 0, { big: 1 }); return k.toDataURL(); }
  function thiefFace(size = 96, loot = 0.6) { const k = canvas(size * 2, size * 2), c = k.getContext('2d'); c.scale(size * 1.5, size * 1.5); c.translate(0.72, 0.68); thief(c, { x: 0, y: 0, face: Math.PI / 2 - 0.5 }, 0, { big: 1, loot }); return k.toDataURL(); }

  return { LOOKS, THEMES, world, smoother, guard, thief, text, face, thiefFace, pictures, bubble, circle, poly, painting, fuseBox, statue };
})();
