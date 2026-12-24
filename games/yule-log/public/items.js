// Drawings of every item, shared by the TV and the phone. Each one draws into a canvas context whose
// origin is the centre of the item, inside a box of about 200×200 (some are taller or wider).
// ITEMS[id].size is [width, height] in those units, used by the TV for landing and burning.
// lib/catalog.js must have a matching id for each drawing here.
(() => {
  const INKS = ['#1F2A44', '#C8312F', '#2F7A3E', '#2F6FB5']; // doodle colours; lib/engine.js DRAW_COLORS = length
  const TAU = Math.PI * 2;

  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const fill = (g, c) => { g.fillStyle = c; g.fill(); };
  const stroke = (g, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const line = (g, pts, c, w) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineCap = 'round'; g.lineJoin = 'round'; stroke(g, c, w); };
  const eyes = (g, x, y, gap, r, look = 0) => {
    for (const s of [-1, 1]) { circ(g, x + s * gap, y, r); fill(g, '#fff'); circ(g, x + s * gap + look * r * 0.4, y + r * 0.15, r * 0.55); fill(g, '#111'); }
  };

  const D = {};

  D.fruitcake = (g) => {
    // A brick of cake, a ring of icing, suspicious cherries
    g.beginPath(); g.ellipse(0, 30, 92, 28, 0, 0, TAU); fill(g, '#4A2615');
    rr(g, -92, -30, 184, 60, 6); fill(g, '#6B3A1F');
    g.beginPath(); g.ellipse(0, -30, 92, 28, 0, 0, TAU); fill(g, '#83492A');
    g.beginPath(); g.ellipse(0, -34, 80, 22, 0, 0, TAU); fill(g, '#F4EEE0');
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.beginPath(); g.ellipse(Math.cos(a) * 80, -30 + Math.sin(a) * 22 + 6, 7, 11, 0, 0, TAU); fill(g, '#F4EEE0'); }
    const bits = [[-60, 0, '#C8312F'], [-25, 12, '#3FA34D'], [10, -2, '#C8312F'], [45, 14, '#F2C230'], [70, -4, '#3FA34D'], [-75, 18, '#F2C230'], [30, 20, '#C8312F']];
    for (const [x, y, c] of bits) { circ(g, x, y, 7); fill(g, c); }
    circ(g, 0, -40, 11); fill(g, '#C8312F'); circ(g, -4, -44, 3); fill(g, 'rgba(255,255,255,.6)');
    g.beginPath(); g.ellipse(-14, -50, 12, 5, -0.5, 0, TAU); g.ellipse(14, -50, 12, 5, 0.5, 0, TAU); fill(g, '#2F7A3E');
  };

  D.sweater = (g) => {
    const red = '#B8262E';
    g.beginPath();
    g.moveTo(-50, -80); g.lineTo(-105, -55); g.lineTo(-115, 40); g.lineTo(-85, 45); g.lineTo(-80, -10);
    g.lineTo(-75, 85); g.lineTo(75, 85); g.lineTo(80, -10); g.lineTo(85, 45); g.lineTo(115, 40); g.lineTo(105, -55); g.lineTo(50, -80);
    g.quadraticCurveTo(0, -55, -50, -80); g.closePath(); fill(g, red);
    rr(g, -75, 70, 150, 15, 3); fill(g, '#7E1A20');
    for (let x = -66; x <= 66; x += 22) { g.beginPath(); g.moveTo(x - 8, -40); g.lineTo(x, -50); g.lineTo(x + 8, -40); stroke(g, '#fff', 4); }
    for (let x = -66; x <= 66; x += 22) { g.beginPath(); g.moveTo(x - 8, 58); g.lineTo(x, 48); g.lineTo(x + 8, 58); stroke(g, '#fff', 4); }
    // The reindeer, with too many legs
    g.beginPath(); g.ellipse(0, 8, 30, 15, 0, 0, TAU); fill(g, '#8B5A2B');
    circ(g, 30, -10, 11); fill(g, '#8B5A2B'); circ(g, 40, -8, 5); fill(g, '#FF3B30');
    line(g, [26, -20, 22, -34, 14, -38], '#F2C230', 3); line(g, [32, -20, 36, -34, 44, -36], '#F2C230', 3);
    for (let i = 0; i < 6; i++) line(g, [-24 + i * 9, 18, -26 + i * 9, 34], '#8B5A2B', 4);
    circ(g, 27, -12, 2); fill(g, '#111');
  };

  D.candycane = (g) => {
    g.save(); g.rotate(0.35);
    g.beginPath(); g.moveTo(18, 95); g.lineTo(18, -40); g.arc(-18, -40, 36, 0, Math.PI, true);
    g.lineCap = 'round'; stroke(g, '#fff', 26);
    g.save(); g.clip(); g.restore();
    g.setLineDash([16, 16]);
    g.beginPath(); g.moveTo(18, 95); g.lineTo(18, -40); g.arc(-18, -40, 36, 0, Math.PI, true); stroke(g, '#E0242C', 26);
    g.setLineDash([]);
    g.beginPath(); g.moveTo(10, 90); g.lineTo(10, -40); stroke(g, 'rgba(255,255,255,.45)', 5);
    g.restore();
  };

  D.coal = (g) => {
    g.beginPath(); g.moveTo(-70, 20); g.lineTo(-55, -40); g.lineTo(-10, -62); g.lineTo(45, -48); g.lineTo(75, -5); g.lineTo(60, 45); g.lineTo(5, 62); g.lineTo(-50, 50); g.closePath(); fill(g, '#22201E');
    g.beginPath(); g.moveTo(-55, -40); g.lineTo(-10, -62); g.lineTo(5, -15); g.lineTo(-30, 0); g.closePath(); fill(g, '#3A3633');
    g.beginPath(); g.moveTo(45, -48); g.lineTo(75, -5); g.lineTo(30, 5); g.closePath(); fill(g, '#2E2B28');
    // A smug face
    line(g, [-30, -6, -14, -10], '#6B635C', 4); line(g, [12, -12, 28, -8], '#6B635C', 4);
    g.beginPath(); g.moveTo(-18, 18); g.quadraticCurveTo(5, 32, 26, 14); stroke(g, '#6B635C', 4);
  };

  D.chestnuts = (g) => {
    g.beginPath(); g.moveTo(-70, -30); g.lineTo(70, -30); g.lineTo(85, 80); g.quadraticCurveTo(0, 95, -85, 80); g.closePath(); fill(g, '#C9A26B');
    for (let i = -60; i <= 60; i += 15) line(g, [i, -26, i * 1.15, 82], 'rgba(90,60,20,.25)', 2);
    g.beginPath(); g.ellipse(0, -30, 70, 12, 0, 0, TAU); fill(g, '#A88450');
    const nuts = [[-38, -48], [0, -60], [38, -46], [-18, -38], [20, -36]];
    for (const [x, y] of nuts) {
      g.beginPath(); g.moveTo(x - 22, y + 10); g.quadraticCurveTo(x - 22, y - 22, x, y - 26); g.quadraticCurveTo(x + 22, y - 22, x + 22, y + 10); g.quadraticCurveTo(x, y + 18, x - 22, y + 10); fill(g, '#6E3B1E');
      g.beginPath(); g.ellipse(x - 6, y - 10, 5, 9, -0.3, 0, TAU); fill(g, 'rgba(255,220,180,.35)');
      g.beginPath(); g.ellipse(x, y + 10, 18, 6, 0, 0, Math.PI); fill(g, '#D8B98A');
    }
    rr(g, -44, 20, 88, 34, 6); fill(g, '#F4EEE0'); g.fillStyle = '#6E3B1E'; g.font = 'bold 20px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROAST', 0, 38);
  };

  D.tinsel = (g, t = 0) => {
    const cols = ['#E8E8F0', '#F2C230', '#C8D8F0', '#F0A0C8'];
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const x = -100 + i * 5; const y = Math.sin(i * 0.45 + k * 1.3) * 28 + (k - 1.5) * 18; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.lineCap = 'round'; stroke(g, cols[k], 9);
      for (let i = 0; i <= 40; i += 2) {
        const x = -100 + i * 5, y = Math.sin(i * 0.45 + k * 1.3) * 28 + (k - 1.5) * 18;
        line(g, [x, y - 10, x + 3, y + 10], cols[(k + 1) % 4], 2);
      }
    }
    for (let i = 0; i < 7; i++) { const a = t * 3 + i; const x = Math.sin(i * 7.1) * 80, y = Math.cos(i * 3.3) * 40; const s = 4 + 3 * Math.sin(a); g.beginPath(); g.moveTo(x - s * 2, y); g.lineTo(x, y - s * 2); g.lineTo(x + s * 2, y); g.lineTo(x, y + s * 2); fill(g, '#fff'); }
  };

  D.receipt = (g) => {
    g.save(); g.rotate(-0.08);
    g.beginPath(); g.moveTo(-50, -95);
    for (let x = -50; x <= 50; x += 10) g.lineTo(x, x % 20 === 0 ? -95 : -88);
    for (let x = 50; x >= -50; x -= 10) g.lineTo(x, x % 20 === 0 ? 95 : 88);
    g.closePath(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8; fill(g, '#FAFAF4'); g.shadowBlur = 0;
    g.fillStyle = '#333'; g.textAlign = 'center'; g.font = 'bold 15px ui-monospace, monospace';
    g.fillText('GIFT RECEIPT', 0, -62);
    g.font = '12px ui-monospace, monospace';
    const rows = ['1 x SOCKS   12.99', '1 x MUG     08.50', '1 x REGRET  ∞.∞∞'];
    rows.forEach((r, i) => g.fillText(r, 0, -30 + i * 20));
    line(g, [-38, 36, 38, 36], '#333', 1.5);
    g.font = 'bold 13px ui-monospace, monospace'; g.fillText('NO RETURNS', 0, 58);
    for (let i = 0; i < 18; i++) { g.fillRect(-40 + i * 4.6, 66, i % 3 ? 2 : 3, 16); }
    g.restore();
  };

  D.mistletoe = (g) => {
    line(g, [0, -95, 0, -45], '#B8262E', 5);
    g.beginPath(); g.ellipse(-14, -52, 14, 8, 0.4, 0, TAU); g.ellipse(14, -52, 14, 8, -0.4, 0, TAU); fill(g, '#C8312F');
    const leaf = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 28, 15, 34, 0, 0, TAU); fill(g, '#3F8A3A'); line(g, [0, 0, 0, 56], '#2A6127', 2); g.restore(); };
    leaf(0, -40, -1.1); leaf(0, -40, 1.1); leaf(0, -40, -0.45); leaf(0, -40, 0.45); leaf(0, -40, 0);
    for (const [x, y] of [[-10, -28], [8, -22], [0, -36], [16, -34], [-18, -38]]) { circ(g, x, y, 8); fill(g, '#F8F4E8'); circ(g, x - 2, y - 2, 2.5); fill(g, '#fff'); }
  };

  D.letter = (g, t, extra = {}) => {
    g.save(); g.rotate(-0.05);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
    rr(g, -85, -105, 170, 210, 4); fill(g, '#FBF4E2'); g.shadowBlur = 0;
    for (let y = -70; y < 100; y += 18) line(g, [-72, y, 72, y], 'rgba(80,120,200,.25)', 1.5);
    line(g, [-58, -100, -58, 102], 'rgba(220,80,80,.35)', 1.5);
    g.fillStyle = '#2B3A6B'; g.font = '19px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    // Players often start with their own greeting
    if (!/^\s*dear\b/i.test(extra.text || '')) g.fillText('Dear Santa,', -52, -78);
    const words = String(extra.text || 'I would like...').split(/\s+/);
    let row = '', y = -56; g.font = '17px YuleHand, "Comic Sans MS", cursive';
    for (const w of words) {
      const test = row ? row + ' ' + w : w;
      if (g.measureText(test).width > 128 && row) { g.fillText(row, -52, y); row = w; y += 18; if (y > 96) break; } else row = test;
    }
    if (y <= 96) g.fillText(row, -52, y);
    if (extra.verdict) {
      // Santa's stamp
      const nice = extra.verdict === 'nice';
      g.save(); g.translate(20, 62); g.rotate(-0.28);
      g.strokeStyle = g.fillStyle = nice ? 'rgba(47,138,62,.9)' : 'rgba(200,40,40,.9)'; g.lineWidth = 5;
      rr(g, -62, -22, 124, 44, 8); g.stroke();
      g.font = '26px YuleCut, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(nice ? 'NICE' : 'NAUGHTY', 0, 2, 112);
      g.restore();
    }
    g.restore();
  };

  D.doodle = (g, t, extra = {}) => {
    g.save(); g.rotate(0.04);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
    rr(g, -100, -100, 200, 200, 4); fill(g, '#FFFDF6'); g.shadowBlur = 0;
    const strokes = extra.drawing;
    if (strokes && strokes.length) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const s of strokes) {
        g.beginPath();
        for (let i = 0; i < s.p.length; i += 2) { const x = -92 + s.p[i] * 0.184, y = -92 + s.p[i + 1] * 0.184; i ? g.lineTo(x, y) : g.moveTo(x, y); }
        if (s.p.length === 2) g.lineTo(-92 + s.p[0] * 0.184 + 0.1, -92 + s.p[1] * 0.184);
        stroke(g, INKS[s.c] || INKS[0], [0, 2.5, 5, 9][s.w] || 5);
      }
    } else {
      // Catalog picture: a pencil scribble
      g.beginPath(); g.moveTo(-60, 30); g.bezierCurveTo(-40, -60, 0, 60, 20, -20); g.bezierCurveTo(30, -50, 60, -10, 50, 40); stroke(g, INKS[0], 5);
      circ(g, -30, -40, 14); stroke(g, INKS[1], 5);
      g.save(); g.translate(55, 55); g.rotate(-0.8); rr(g, -8, -50, 16, 80, 3); fill(g, '#F2C230'); g.beginPath(); g.moveTo(-8, 30); g.lineTo(8, 30); g.lineTo(0, 46); fill(g, '#E8C9A0'); rr(g, -8, -56, 16, 10, 3); fill(g, '#E86FA6'); g.restore();
    }
    g.restore();
  };

  D.gingerbread = (g) => {
    const c = '#B86B2E';
    circ(g, 0, -62, 32); fill(g, c);
    g.beginPath(); g.moveTo(-28, -40); g.lineTo(-88, -24); g.quadraticCurveTo(-100, -4, -84, 4); g.lineTo(-30, -4);
    g.lineTo(-58, 80); g.quadraticCurveTo(-48, 98, -30, 88); g.lineTo(0, 30); g.lineTo(30, 88); g.quadraticCurveTo(48, 98, 58, 80); g.lineTo(30, -4);
    g.lineTo(84, 4); g.quadraticCurveTo(100, -4, 88, -24); g.lineTo(28, -40); g.closePath(); fill(g, c);
    // Icing
    g.beginPath(); g.moveTo(-80, -22); for (let i = 0; i < 4; i++) g.quadraticCurveTo(-74 + i * 4, -30 + (i % 2) * 14, -68 + i * 4, -18); stroke(g, '#fff', 4);
    g.beginPath(); g.moveTo(80, -22); for (let i = 0; i < 4; i++) g.quadraticCurveTo(74 - i * 4, -30 + (i % 2) * 14, 68 - i * 4, -18); stroke(g, '#fff', 4);
    eyes(g, 0, -68, 11, 7, 0.3);
    g.beginPath(); g.ellipse(0, -48, 9, 7, 0, 0, TAU); fill(g, '#5A2A10'); // shocked mouth
    for (const [y, col] of [[-12, '#E0242C'], [10, '#3FA34D'], [32, '#F2C230']]) { circ(g, 0, y, 8); fill(g, col); circ(g, -2, y - 2, 2.5); fill(g, 'rgba(255,255,255,.6)'); }
  };

  D.snowglobe = (g, t = 0) => {
    rr(g, -70, 50, 140, 45, 10); fill(g, '#6B3A1F'); rr(g, -70, 50, 140, 12, 6); fill(g, '#83492A');
    rr(g, -50, 68, 100, 16, 4); fill(g, '#F2C230');
    circ(g, 0, -15, 80); fill(g, 'rgba(190,225,255,.55)');
    g.save(); circ(g, 0, -15, 78); g.clip();
    g.beginPath(); g.ellipse(0, 52, 90, 30, 0, 0, TAU); fill(g, '#fff');
    // The tiny village
    for (const [x, w, h, col] of [[-40, 30, 34, '#C8312F'], [0, 34, 46, '#4A90D9'], [38, 26, 30, '#3FA34D']]) {
      rr(g, x - w / 2, 34 - h, w, h, 2); fill(g, col);
      g.beginPath(); g.moveTo(x - w / 2 - 4, 34 - h); g.lineTo(x, 34 - h - 18); g.lineTo(x + w / 2 + 4, 34 - h); fill(g, '#fff');
      rr(g, x - 5, 34 - h + 10, 10, 10, 1); fill(g, '#FFE08A');
    }
    for (let i = 0; i < 26; i++) { const x = Math.sin(i * 12.9) * 70; const y = ((Math.cos(i * 7.7) * 80 + t * 30 + i * 9) % 140) - 90; circ(g, x, y, 2.6); fill(g, '#fff'); }
    g.restore();
    circ(g, 0, -15, 80); stroke(g, 'rgba(255,255,255,.8)', 3);
    g.beginPath(); g.arc(0, -15, 66, -2.6, -1.9); stroke(g, 'rgba(255,255,255,.9)', 6);
  };

  D.santa = (g) => {
    g.beginPath(); g.moveTo(-60, 95); g.quadraticCurveTo(-70, 10, -36, -10); g.lineTo(36, -10); g.quadraticCurveTo(70, 10, 60, 95); g.closePath(); fill(g, '#C8312F');
    rr(g, -60, 40, 120, 16, 3); fill(g, '#222'); rr(g, -12, 38, 24, 20, 3); stroke(g, '#F2C230', 4);
    rr(g, -62, 84, 124, 14, 6); fill(g, '#fff');
    circ(g, 0, -40, 32); fill(g, '#F5C9A8');
    g.beginPath(); g.moveTo(-34, -40); g.quadraticCurveTo(-40, 20, 0, 30); g.quadraticCurveTo(40, 20, 34, -40); g.quadraticCurveTo(0, -18, -34, -40); fill(g, '#fff');
    circ(g, -11, -46, 4); fill(g, '#111'); circ(g, 11, -46, 4); fill(g, '#111');
    circ(g, 0, -36, 7); fill(g, '#E89A88');
    g.beginPath(); g.moveTo(-36, -58); g.quadraticCurveTo(0, -110, 40, -86); g.lineTo(52, -70); g.quadraticCurveTo(20, -78, 36, -58); g.closePath(); fill(g, '#C8312F');
    rr(g, -40, -66, 80, 14, 7); fill(g, '#fff'); circ(g, 54, -70, 10); fill(g, '#fff');
  };

  D.reindeer = (g) => {
    const b = '#9A6234';
    g.beginPath(); g.ellipse(0, 25, 62, 36, 0, 0, TAU); fill(g, b);
    for (const x of [-40, -18, 18, 40]) { rr(g, x - 7, 45, 14, 46, 6); fill(g, b); rr(g, x - 8, 82, 16, 10, 3); fill(g, '#3A2414'); }
    g.beginPath(); g.ellipse(48, -28, 28, 30, 0.3, 0, TAU); fill(g, b);
    g.beginPath(); g.ellipse(68, -18, 18, 14, 0, 0, TAU); fill(g, '#C08A5A');
    circ(g, 84, -20, 10); fill(g, '#FF2A2A'); circ(g, 81, -23, 3); fill(g, 'rgba(255,255,255,.7)');
    eyes(g, 46, -36, 9, 7, 0.6);
    line(g, [36, -54, 26, -88, 10, -96], '#E5C58A', 6); line(g, [28, -78, 44, -90], '#E5C58A', 5);
    line(g, [58, -54, 66, -88, 82, -96], '#E5C58A', 6); line(g, [64, -78, 50, -92], '#E5C58A', 5);
    // Music notes, because it will not stop
    g.fillStyle = '#F2C230'; g.font = 'bold 30px system-ui, sans-serif'; g.fillText('♪', -70, -30); g.fillText('♫', -36, -58);
    rr(g, -30, 10, 34, 22, 4); fill(g, '#444'); g.fillStyle = '#9f9'; g.font = 'bold 12px system-ui'; g.fillText('ON', -22, 26);
  };

  D.photo = (g) => {
    g.save(); g.rotate(0.06);
    g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 8;
    rr(g, -100, -80, 200, 170, 3); fill(g, '#fff'); g.shadowBlur = 0;
    rr(g, -88, -68, 176, 126, 2); fill(g, '#3A4A6A');
    rr(g, -88, 20, 176, 38, 0); fill(g, '#5A5A62');
    // The photocopier, and two blurry people
    rr(g, 20, -10, 60, 40, 3); fill(g, '#CFCFD8'); rr(g, 24, -16, 52, 8, 2); fill(g, '#9A9AA8');
    for (const [x, col, hat] of [[-50, '#E8534A', true], [-10, '#4A90D9', false]]) {
      circ(g, x, -30, 13); fill(g, '#F0C8A0');
      rr(g, x - 16, -17, 32, 44, 10); fill(g, col);
      if (hat) { g.beginPath(); g.moveTo(x - 13, -38); g.lineTo(x + 6, -62); g.lineTo(x + 13, -38); fill(g, '#C8312F'); }
      line(g, [x - 5, -32, x - 3, -30], '#111', 2); line(g, [x + 3, -32, x + 5, -30], '#111', 2);
    }
    line(g, [-36, -10, -24, -2], '#F0C8A0', 6);
    g.fillStyle = '#333'; g.font = '14px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'center'; g.fillText('office party!!! never again', 0, 80);
    g.restore();
  };

  D.lights = (g, t = 0) => {
    const cols = ['#FF3B30', '#34C759', '#FFCC00', '#0A84FF', '#FF2D92'];
    const pts = [];
    for (let i = 0; i < 14; i++) { const a = i * 0.9; pts.push([Math.cos(a) * (40 + i * 3) + Math.sin(i * 2.3) * 14, Math.sin(a) * (30 + i * 2.6)]); }
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineJoin = 'round'; stroke(g, '#1F4A28', 5);
    g.beginPath(); for (let i = 0; i < 30; i++) { const a = i * 1.7; const x = Math.cos(a) * 60, y = Math.sin(a * 1.3) * 45; i ? g.lineTo(x, y) : g.moveTo(x, y); } stroke(g, '#1F4A28', 4);
    pts.forEach(([x, y], i) => {
      g.save(); g.translate(x, y); g.rotate(i);
      rr(g, -4, -4, 8, 8, 2); fill(g, '#555');
      g.beginPath(); g.ellipse(0, 12, 7, 11, 0, 0, TAU); fill(g, i === 6 ? '#555' : cols[i % cols.length]);
      g.restore();
    });
  };

  D.eggnog = (g) => {
    g.beginPath(); g.moveTo(-50, -40); g.lineTo(50, -40); g.lineTo(50, 95); g.lineTo(-50, 95); g.closePath(); fill(g, '#F7EFD8');
    g.beginPath(); g.moveTo(-50, -40); g.lineTo(0, -95); g.lineTo(50, -40); fill(g, '#E8DDC0');
    g.beginPath(); g.moveTo(-50, -40); g.lineTo(0, -95); g.lineTo(0, -40); fill(g, '#F2E8CE');
    rr(g, -12, -108, 24, 18, 2); fill(g, '#E8DDC0');
    rr(g, -50, -10, 100, 70, 0); fill(g, '#2F7A3E');
    g.fillStyle = '#F2C230'; g.textAlign = 'center'; g.font = 'bold 22px YuleCut, Impact, sans-serif';
    g.fillText('UNCLE', 0, 14); g.fillText("RICK'S", 0, 38);
    g.fillStyle = '#fff'; g.font = 'bold 11px system-ui'; g.fillText('80% PROOF', 0, 54);
    g.fillStyle = '#C8312F'; g.font = 'bold 14px system-ui'; g.fillText('⚠ FLAMMABLE', 0, 82);
  };

  D.fireworks = (g) => {
    rr(g, -95, -20, 190, 110, 4); fill(g, '#A8733E');
    for (let y = -10; y < 90; y += 26) line(g, [-95, y, 95, y], '#7E5228', 2);
    rr(g, -95, -20, 190, 110, 4); stroke(g, '#5A3A1C', 5);
    const cols = ['#C8312F', '#2F6FB5', '#F2C230', '#3FA34D', '#B565D6'];
    for (let i = 0; i < 6; i++) {
      const x = -72 + i * 29, h = 60 + (i % 3) * 14;
      rr(g, x - 10, -20 - h + 30, 20, h, 3); fill(g, cols[i % 5]);
      g.beginPath(); g.moveTo(x - 10, -20 - h + 30); g.lineTo(x, -20 - h + 10); g.lineTo(x + 10, -20 - h + 30); fill(g, '#F4EEE0');
      line(g, [x, -20 - h + 10, x + 4, -20 - h - 4], '#333', 2);
    }
    rr(g, -70, 30, 140, 40, 3); fill(g, '#F4EEE0');
    g.fillStyle = '#C8312F'; g.textAlign = 'center'; g.font = 'bold 15px YuleCut, Impact, sans-serif'; g.fillText('DO NOT PUT', 0, 47); g.fillText('IN FIRE', 0, 64);
  };

  D.snowman = (g) => {
    circ(g, 0, 50, 50); fill(g, '#F4F8FF'); circ(g, 0, -10, 38); fill(g, '#F4F8FF'); circ(g, 0, -62, 28); fill(g, '#F4F8FF');
    g.beginPath(); g.arc(0, 50, 50, 0.3, 2.8); stroke(g, '#C8D8EC', 6);
    rr(g, -26, -100, 52, 12, 3); fill(g, '#222'); rr(g, -18, -136, 36, 38, 3); fill(g, '#222'); rr(g, -18, -108, 36, 8, 0); fill(g, '#C8312F');
    circ(g, -10, -68, 4); fill(g, '#111'); circ(g, 10, -68, 4); fill(g, '#111');
    g.beginPath(); g.moveTo(0, -60); g.lineTo(34, -54); g.lineTo(0, -52); fill(g, '#F28C38');
    // Worried eyebrows
    line(g, [-16, -78, -5, -75], '#111', 2.5); line(g, [5, -75, 16, -78], '#111', 2.5);
    g.beginPath(); g.arc(0, -40, 9, -2.6, -0.5); stroke(g, '#111', 3);
    rr(g, -36, -42, 72, 14, 6); fill(g, '#3FA34D'); rr(g, 16, -36, 14, 36, 4); fill(g, '#3FA34D');
    for (const y of [-14, 4, 30]) { circ(g, 0, y, 5); fill(g, '#222'); }
    line(g, [-34, -10, -80, -40, -90, -36], '#6B3A1F', 4); line(g, [34, -10, 80, -40, 92, -46], '#6B3A1F', 4);
  };

  D.elf = (g, t = 0) => {
    // A doll elf sitting on a shelf, staring
    rr(g, -100, 62, 200, 16, 2); fill(g, '#8B5A2B');
    g.beginPath(); g.moveTo(-30, 0); g.lineTo(30, 0); g.lineTo(36, 60); g.lineTo(-36, 60); g.closePath(); fill(g, '#C8312F');
    rr(g, -34, 52, 68, 10, 3); fill(g, '#fff');
    line(g, [-20, 62, -26, 100], '#C8312F', 12); line(g, [20, 62, 26, 100], '#C8312F', 12);
    circ(g, -28, 102, 7); fill(g, '#fff'); circ(g, 28, 102, 7); fill(g, '#fff');
    line(g, [-30, 12, -54, 46], '#C8312F', 10); line(g, [30, 12, 54, 46], '#C8312F', 10);
    g.beginPath(); g.moveTo(-36, 0); g.lineTo(0, 16); g.lineTo(36, 0); g.lineTo(0, -8); fill(g, '#fff');
    circ(g, 0, -34, 30); fill(g, '#F5D2B4');
    g.beginPath(); g.moveTo(-30, -38); g.lineTo(-48, -56); g.lineTo(-28, -30); fill(g, '#F5D2B4');
    g.beginPath(); g.moveTo(30, -38); g.lineTo(48, -56); g.lineTo(28, -30); fill(g, '#F5D2B4');
    g.beginPath(); g.moveTo(-32, -48); g.quadraticCurveTo(0, -110, 30, -96); g.quadraticCurveTo(10, -80, 32, -48); fill(g, '#C8312F');
    rr(g, -34, -54, 68, 10, 5); fill(g, '#fff');
    const look = Math.sin(t * 0.7) > 0.6 ? 1 : 0;
    for (const s of [-1, 1]) { circ(g, s * 11, -36, 8); fill(g, '#fff'); circ(g, s * 11 + look * 2, -35, 5); fill(g, '#1F2A44'); circ(g, s * 11 + look * 2 - 1, -37, 1.6); fill(g, '#fff'); }
    g.beginPath(); g.arc(0, -20, 8, 0.2, Math.PI - 0.2); stroke(g, '#8B3A2A', 2.5);
    circ(g, -18, -24, 5); fill(g, 'rgba(232,90,90,.4)'); circ(g, 18, -24, 5); fill(g, 'rgba(232,90,90,.4)');
  };

  D.inflatable = (g, t = 0, extra = {}) => {
    const s = extra.puff || 1;
    g.save(); g.scale(s, s);
    circ(g, 0, 48, 54); fill(g, '#FFFFFF'); circ(g, 0, -18, 40); fill(g, '#FFFFFF'); circ(g, 0, -70, 28); fill(g, '#FFFFFF');
    g.beginPath(); g.arc(0, 48, 54, 0.3, 2.8); stroke(g, '#D0DDEE', 5);
    g.beginPath(); g.ellipse(-20, 30, 10, 26, 0.4, 0, TAU); fill(g, 'rgba(210,225,245,.7)');
    circ(g, -10, -76, 5); fill(g, '#111'); circ(g, 10, -76, 5); fill(g, '#111');
    g.beginPath(); g.arc(0, -66, 12, 0.3, Math.PI - 0.3); stroke(g, '#111', 3);
    rr(g, -30, -108, 60, 14, 6); fill(g, '#3FA34D'); circ(g, 0, -114, 10); fill(g, '#fff');
    rr(g, -40, -44, 80, 14, 6); fill(g, '#C8312F');
    g.beginPath(); g.moveTo(-52, 70); g.lineTo(-70, 98); g.lineTo(-40, 92); stroke(g, '#888', 2);
    rr(g, -12, 88, 24, 12, 3); fill(g, '#444'); // the humming fan
    g.restore();
  };

  D.tree = (g, t = 0) => {
    rr(g, -14, 70, 28, 34, 3); fill(g, '#6B3A1F');
    rr(g, -40, 92, 80, 18, 4); fill(g, '#C8312F');
    const tiers = [[60, 95, 80], [30, 75, 40], [0, 55, 4], [-30, 38, -30]];
    for (const [y, w, top] of tiers) { g.beginPath(); g.moveTo(-w, y + 16); g.lineTo(0, top - 50); g.lineTo(w, y + 16); g.closePath(); fill(g, '#2F7A3E'); }
    g.beginPath(); g.moveTo(0, -84); g.lineTo(8, -30); g.lineTo(-30, 70); g.closePath(); fill(g, 'rgba(0,0,0,.12)');
    const balls = [[-50, 60, '#C8312F'], [40, 50, '#F2C230'], [-20, 30, '#4A90D9'], [25, 10, '#C8312F'], [-30, -10, '#F2C230'], [10, -30, '#B565D6'], [-6, 52, '#E86FA6'], [60, 74, '#4A90D9']];
    for (const [x, y, c] of balls) { circ(g, x, y, 8); fill(g, c); circ(g, x - 2, y - 3, 2.5); fill(g, 'rgba(255,255,255,.7)'); }
    g.beginPath(); g.moveTo(-60, 40); g.quadraticCurveTo(0, 60, 54, 30); stroke(g, '#F2C230', 3);
    g.beginPath(); g.moveTo(-38, 2); g.quadraticCurveTo(0, 20, 34, -6); stroke(g, '#F2C230', 3);
    g.save(); g.translate(0, -96); g.rotate(Math.sin(t * 2) * 0.08);
    g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); fill(g, '#FFD84A'); stroke(g, '#E0A800', 2);
    g.restore();
  };

  // size: [w, h] of the drawing; mass: how it lands (heavier sinks into the logs and bounces less)
  const ITEMS = {
    fruitcake: { size: [190, 120], mass: 3 }, sweater: { size: [230, 170], mass: 1 }, candycane: { size: [110, 200], mass: 0.6 },
    coal: { size: [150, 125], mass: 2.5 }, chestnuts: { size: [175, 175], mass: 1.5 }, tinsel: { size: [210, 120], mass: 0.4 },
    receipt: { size: [110, 195], mass: 0.3 }, mistletoe: { size: [120, 170], mass: 0.5 }, letter: { size: [175, 215], mass: 0.3 },
    doodle: { size: [205, 205], mass: 0.3 }, gingerbread: { size: [200, 195], mass: 1 }, snowglobe: { size: [165, 195], mass: 2.5 },
    santa: { size: [125, 210], mass: 2 }, reindeer: { size: [195, 200], mass: 1.5 }, photo: { size: [205, 175], mass: 0.3 },
    lights: { size: [180, 150], mass: 0.8 }, eggnog: { size: [105, 210], mass: 1.5 }, fireworks: { size: [195, 200], mass: 2.2 },
    snowman: { size: [190, 240], mass: 1.5 }, elf: { size: [200, 210], mass: 1 }, inflatable: { size: [115, 230], mass: 0.4 },
    tree: { size: [200, 220], mass: 2 },
  };
  for (const id of Object.keys(ITEMS)) ITEMS[id].draw = D[id];

  // Draws an item into a canvas element sized to fit (for catalog and mailbox icons)
  function icon(canvas, id, extra) {
    const it = ITEMS[id];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!it) return;
    const s = Math.min(w / (it.size[0] + 20), h / (it.size[1] + 20));
    g.translate(w / 2, h / 2); g.scale(s, s);
    it.draw(g, 0, extra || {});
  }

  window.YULE = { ITEMS, INKS, icon };
})();
