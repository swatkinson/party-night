// The classic drawings, one per item id (see public/items.js). The ids are shared with the Christmas
// theme, so each drawing says which thing it is here.
(() => {
  const { H, both } = window.YULE;
  const { rr, circ, fill, stroke, line, eyes, TAU } = H;
  const D = window.YULE.art.classic = { ...both };
  const oval = (g, x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const poly = (g, pts, c) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); if (c) fill(g, c); };

  // Mystery Casserole: a glass dish, something brown and green in it, a fork that won't come out
  D.fruitcake = (g) => {
    rr(g, -95, -8, 26, 16, 8); fill(g, '#C9702B'); rr(g, 69, -8, 26, 16, 8); fill(g, '#C9702B');
    g.beginPath(); g.moveTo(-84, -20); g.lineTo(-70, 44); g.quadraticCurveTo(-68, 56, -54, 56); g.lineTo(54, 56); g.quadraticCurveTo(68, 56, 70, 44); g.lineTo(84, -20); g.closePath(); fill(g, '#E08A3C');
    g.beginPath(); g.moveTo(-84, -20); g.lineTo(-76, 14); g.lineTo(76, 14); g.lineTo(84, -20); g.closePath(); fill(g, '#F2A85A');
    for (let i = 0; i < 7; i++) { const x = -54 + i * 18; circ(g, x, 34, 6); fill(g, '#FFF3D8'); circ(g, x, 34, 2.6); fill(g, '#8A3F14'); }
    oval(g, 0, -20, 86, 24); fill(g, '#C9702B'); oval(g, 0, -21, 78, 19); fill(g, '#6E6A2C');
    // The crust, and what is under it
    g.beginPath(); g.moveTo(-74, -22);
    for (let i = 0; i <= 12; i++) g.quadraticCurveTo(-74 + i * 12.3 - 6, -42 - (i % 3) * 5, -74 + i * 12.3, -27 - (i % 2) * 5);
    g.quadraticCurveTo(60, -4, 0, -3); g.quadraticCurveTo(-60, -4, -74, -22); fill(g, '#A8702E');
    for (const [x, y, r, c] of [[-46, -26, 10, '#D9A441'], [-14, -32, 12, '#8E9A3A'], [18, -20, 9, '#D9A441'], [44, -28, 11, '#B8522A'], [-30, -13, 7, '#8E9A3A'], [2, -14, 6, '#E8D8A0']]) { oval(g, x, y, r, r * 0.6, x); fill(g, c); }
    // One pea, looking at you
    circ(g, 26, -34, 7); fill(g, '#9CC24A'); circ(g, 28, -35, 2); fill(g, '#22300E');
    // The fork
    g.save(); g.translate(-34, -30); g.rotate(-0.5); rr(g, -3.5, -40, 7, 44, 3); fill(g, '#C4CAD2'); rr(g, -3.5, -40, 3, 44, 2); fill(g, '#EEF2F6'); g.restore();
    // Masking tape
    g.save(); g.translate(30, 32); g.rotate(-0.07); rr(g, -34, -12, 72, 24, 2); fill(g, '#F4E8C0'); g.fillStyle = '#3A3020'; g.font = '19px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1987??', 2, 1); g.restore();
    line(g, [-68, 2, -62, 34], 'rgba(255,255,255,.5)', 5);
  };

  // Your Ex's Hoodie
  D.sweater = (g) => {
    const body = '#5F6B8C', dark = '#47516E', light = '#7583A8';
    g.beginPath(); g.moveTo(-46, -62); g.lineTo(-102, -42); g.lineTo(-114, 52); g.lineTo(-82, 58); g.lineTo(-76, -2); g.lineTo(-72, 82); g.lineTo(72, 82); g.lineTo(76, -2); g.lineTo(82, 58); g.lineTo(114, 52); g.lineTo(102, -42); g.lineTo(46, -62); g.closePath(); fill(g, body);
    poly(g, [-114, 40, -113, 55, -82, 60, -81, 45], dark); poly(g, [114, 40, 113, 55, 82, 60, 81, 45], dark);
    rr(g, -72, 70, 144, 14, 3); fill(g, dark);
    for (let x = -66; x < 72; x += 8) line(g, [x, 72, x, 82], 'rgba(255,255,255,.12)', 2);
    line(g, [-76, -2, -72, 60], dark, 3); line(g, [76, -2, 72, 60], dark, 3);
    // The hood, up, with nobody in it
    g.beginPath(); g.moveTo(-52, -52); g.quadraticCurveTo(-58, -86, 0, -86); g.quadraticCurveTo(58, -86, 52, -52); g.quadraticCurveTo(0, -18, -52, -52); fill(g, light);
    g.beginPath(); g.moveTo(-36, -54); g.quadraticCurveTo(-36, -74, 0, -75); g.quadraticCurveTo(36, -74, 36, -54); g.quadraticCurveTo(0, -30, -36, -54); fill(g, '#2A3048');
    line(g, [-14, -36, -16, 6], '#F4EEE0', 4); line(g, [14, -36, 18, -2], '#F4EEE0', 4);
    circ(g, -16, 9, 4); fill(g, '#F4EEE0'); circ(g, 18, 1, 4); fill(g, '#F4EEE0');
    // The pocket, and a university they did not attend
    poly(g, [-40, 66, -52, 44, -34, 30, 34, 30, 52, 44, 40, 66], dark);
    g.fillStyle = '#F2C230'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 21px YuleCut, Impact, sans-serif'; g.fillText('LAKE STATE', 0, 18);
    // Coffee, mustard, and one small broken heart
    oval(g, 48, -14, 11, 8, 0.4); fill(g, 'rgba(90,55,25,.45)'); circ(g, 40, -4, 4); fill(g, 'rgba(90,55,25,.45)');
    g.save(); g.translate(-46, -18); g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(-18, -2, -10, -14, 0, -5); g.bezierCurveTo(10, -14, 18, -2, 0, 12); fill(g, '#E8534A'); line(g, [1, -6, -3, 0, 3, 4, -1, 11], body, 2.5); g.restore();
  };

  // Scented Candle, scent: Pink
  D.candycane = (g) => {
    line(g, [0, -44, 2, -66], '#3A2A28', 4);
    g.beginPath(); g.moveTo(2, -98); g.quadraticCurveTo(20, -70, 2, -60); g.quadraticCurveTo(-16, -70, 2, -98); fill(g, '#FFB040');
    g.beginPath(); g.moveTo(2, -84); g.quadraticCurveTo(10, -68, 2, -62); g.quadraticCurveTo(-6, -68, 2, -84); fill(g, '#FFF2B0');
    rr(g, -50, -44, 100, 138, 14); fill(g, '#F7A8CC');
    oval(g, 0, -42, 50, 12); fill(g, '#FFC8E0'); oval(g, 0, -40, 38, 8); fill(g, '#F08AB8');
    g.beginPath(); g.moveTo(-50, -30); g.quadraticCurveTo(-46, 10, -38, -8); g.quadraticCurveTo(-30, -28, -24, -30); g.closePath(); fill(g, '#FFC8E0');
    g.beginPath(); g.moveTo(50, -30); g.quadraticCurveTo(48, 28, 38, 4); g.quadraticCurveTo(32, -24, 22, -30); g.closePath(); fill(g, '#FFC8E0');
    rr(g, -50, 80, 100, 14, 7); fill(g, '#D9739F');
    rr(g, -36, 8, 72, 62, 6); fill(g, '#FFF9F0'); rr(g, -31, 13, 62, 52, 4); stroke(g, '#D9739F', 2);
    g.fillStyle = '#C04A82'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '27px YuleCut, Impact, sans-serif'; g.fillText('PINK', 0, 32);
    g.font = '12px YuleHand, "Comic Sans MS", cursive'; g.fillText('no. 9, loud', 0, 53);
    line(g, [-42, -14, -42, 74], 'rgba(255,255,255,.55)', 5);
  };

  // Emotional Support Rock
  D.coal = (g) => {
    poly(g, [-72, 24, -62, -26, -28, -56, 24, -60, 62, -30, 74, 14, 54, 50, -4, 60, -54, 52], '#8B8A92');
    poly(g, [-62, -26, -28, -56, 24, -60, 4, -26, -34, -14], '#ACABB4');
    poly(g, [24, -60, 62, -30, 74, 14, 38, -2, 4, -26], '#9A99A2');
    poly(g, [-72, 24, -54, 52, -4, 60, 54, 50, 74, 14, 48, 34, -10, 42, -50, 30], '#6C6B74');
    for (const [x, y] of [[-50, 0], [52, 22], [-20, -44], [30, -46], [-36, 40]]) { circ(g, x, y, 2.5); fill(g, 'rgba(40,40,50,.35)'); }
    eyes(g, -2, -4, 19, 12, 0.2);
    line(g, [-32, -20, -12, -20], '#4A4952', 4); line(g, [10, -20, 30, -20], '#4A4952', 4);
    g.beginPath(); g.moveTo(-16, 19); g.quadraticCurveTo(0, 30, 18, 17); stroke(g, '#4A4952', 4);
    // A best friend sticker
    g.save(); g.translate(44, 36); g.rotate(-0.2); circ(g, 0, 0, 15); fill(g, '#F2C230'); g.fillStyle = '#5A3A08'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '9px YuleCut, Impact, sans-serif'; g.fillText('GOOD', 0, -4); g.fillText('ROCK', 0, 6); g.restore();
  };

  // Bucket of Popcorn
  D.chestnuts = (g) => {
    const puff = (x, y, s) => { for (const [dx, dy, r, c] of [[-9, 3, 10, '#F6DFA4'], [9, 4, 10, '#F6DFA4'], [0, -7, 12, '#FFF6DC'], [-7, -3, 9, '#FFF6DC'], [8, -3, 9, '#FFFBF0']]) { circ(g, x + dx * s, y + dy * s, r * s); fill(g, c); } oval(g, x + 1, y + 6 * s, 4 * s, 2.6 * s); fill(g, '#D9962E'); };
    for (const [x, y] of [[-54, -28], [54, -30], [-30, -46], [28, -48], [0, -60], [-6, -34], [-46, -14], [42, -14], [16, -20], [-22, -20]]) puff(x, y, 1);
    puff(-70, -62, 0.8); puff(66, -70, 0.75);
    g.beginPath(); g.moveTo(-74, -16); g.lineTo(74, -16); g.lineTo(56, 86); g.lineTo(-56, 86); g.closePath(); fill(g, '#FFF6E4');
    for (let i = 0; i < 4; i++) { const a = -74 + i * 42.4, b = -56 + i * 32; poly(g, [a, -16, a + 21, -16, b + 16, 86, b, 86], '#E8722E'); }
    g.beginPath(); g.moveTo(-76, -20); for (let i = 0; i < 10; i++) g.quadraticCurveTo(-76 + i * 15.2 + 7.6, -4, -76 + (i + 1) * 15.2, -20); g.lineTo(74, -10); g.lineTo(-74, -10); fill(g, '#F2A03A');
    oval(g, 0, 40, 40, 20); fill(g, '#2A3A5C');
    g.fillStyle = '#FFD98A'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '25px YuleCut, Impact, sans-serif'; g.fillText('POP!', 0, 42);
    poly(g, [40, -16, 74, -16, 56, 86, 42, 86], 'rgba(60,20,0,.12)');
  };

  // Craft Glitter: the jar is on its side and the damage is done
  D.tinsel = (g, t = 0) => {
    const cols = ['#F2C230', '#F08AB8', '#4AC0E0', '#B98AF0', '#FFFFFF', '#FF9A4A'];
    g.beginPath(); g.moveTo(-18, 38); g.quadraticCurveTo(-46, 20, -78, 30); g.quadraticCurveTo(-112, 44, -96, 54); g.quadraticCurveTo(-40, 64, -10, 54); fill(g, '#E070B0');
    for (let i = 0; i < 110; i++) { const u = (i * 0.618) % 1, v = (i * 0.755) % 1; const x = -100 + u * 88, y = 54 - v * 24 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.8 + 0.3); g.fillStyle = cols[i % 6]; g.fillRect(x, y, 4, 4); }
    g.save(); g.translate(34, 14); g.rotate(-0.12);
    rr(g, -48, -40, 100, 76, 14); fill(g, 'rgba(190,225,245,.75)');
    g.save(); rr(g, -44, -36, 92, 68, 11); g.clip(); g.fillStyle = '#E070B0'; g.beginPath(); g.moveTo(-50, 12); g.quadraticCurveTo(-10, -18, 56, -30); g.lineTo(56, 40); g.lineTo(-50, 40); g.fill();
    for (let i = 0; i < 120; i++) { const x = -46 + ((i * 0.618) % 1) * 96, y = -28 + ((i * 0.755) % 1) * 62; if (y < 10 - (x + 46) * 0.42) continue; g.fillStyle = cols[i % 6]; g.fillRect(x, y, 4, 4); } g.restore();
    rr(g, -62, -36, 18, 68, 5); fill(g, '#8A94A8'); for (let y = -30; y < 30; y += 8) line(g, [-60, y, -46, y], '#6A7488', 2);
    rr(g, -14, -20, 52, 34, 4); fill(g, '#FFFDF6'); g.fillStyle = '#7A3FB0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '14px YuleCut, Impact, sans-serif'; g.fillText('OH NO', 12, -8); g.font = '12px YuleHand, "Comic Sans MS", cursive'; g.fillText('glitter', 12, 6);
    line(g, [-30, -31, 38, -31], 'rgba(255,255,255,.8)', 4);
    g.restore();
    oval(g, -34, -30, 20, 16, 0.5); fill(g, '#8A94A8'); oval(g, -36, -32, 16, 12, 0.5); fill(g, '#A8B2C4');
    for (let i = 0; i < 9; i++) { const s = 3.5 + 3 * Math.sin(t * 3 + i * 1.7), x = -90 + i * 23, y = -44 + Math.sin(i * 5.3) * 14; poly(g, [x - s * 2, y, x - s * 0.4, y - s * 0.4, x, y - s * 2, x + s * 0.4, y - s * 0.4, x + s * 2, y, x + s * 0.4, y + s * 0.4, x, y + s * 2, x - s * 0.4, y + s * 0.4], cols[i % 6]); }
  };

  // Gym Contract
  D.receipt = (g) => {
    g.save(); g.rotate(-0.07);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(-50, -92); g.lineTo(50, -92); g.lineTo(50, 74); g.lineTo(34, 92); g.lineTo(-50, 92); g.closePath(); fill(g, '#FAFAF4'); g.shadowBlur = 0;
    poly(g, [50, 74, 34, 74, 34, 92], '#D8D6C8');
    rr(g, -50, -92, 100, 32, 0); fill(g, '#23558C');
    // A dumbbell in the letterhead
    line(g, [-42, -76, -22, -76], '#fff', 3); for (const x of [-42, -37, -27, -22]) line(g, [x, -82, x, -70], '#fff', 4);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '14px YuleCut, Impact, sans-serif'; g.fillText('SWOLE', 18, -81); g.fillText('FOREVER', 18, -68);
    g.fillStyle = '#333'; g.font = 'bold 11px system-ui, sans-serif'; g.fillText('MEMBERSHIP', 0, -48);
    for (let i = 0; i < 9; i++) line(g, [-40, -34 + i * 8, i % 3 === 2 ? 14 : 40, -34 + i * 8], '#A8A8A8', 2);
    g.fillStyle = '#B8481E'; g.font = 'bold 11px system-ui, sans-serif'; g.fillText('TERM: ALWAYS', 0, 46);
    g.font = '9px system-ui, sans-serif'; g.fillStyle = '#555'; g.fillText('visits so far: 1', 0, 58);
    line(g, [-40, 80, 20, 80], '#333', 1.5);
    g.beginPath(); g.moveTo(-36, 78); g.bezierCurveTo(-26, 58, -24, 88, -14, 72); g.bezierCurveTo(-8, 64, -6, 84, 6, 72); stroke(g, '#1F2A8A', 2.5);
    line(g, [-48, -2, 48, -6], 'rgba(0,0,0,.07)', 3);
    g.restore();
  };

  // Gas Station Bouquet
  D.mistletoe = (g) => {
    for (const [x, y] of [[-34, -52], [30, -58], [-6, -68], [42, -28], [-44, -22], [6, -34]]) line(g, [x, y, x * 0.1, 40], '#5A8A3A', 4);
    const leaf = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); oval(g, 0, 0, 7, 20); fill(g, '#7AA84A'); g.restore(); };
    leaf(-24, -14, -0.7); leaf(26, -12, 0.8); leaf(-50, -40, -1); leaf(52, -46, 1);
    const flower = (x, y, c, c2, n, r) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; oval(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, r * 0.5, a); fill(g, c); } circ(g, x, y, r * 0.6); fill(g, c2); };
    flower(-34, -52, '#F2A8C8', '#F2C230', 8, 13); flower(-6, -70, '#FFF6E4', '#E8A020', 9, 13); flower(42, -30, '#F2A03A', '#8A4A1A', 9, 12); flower(-44, -20, '#B98AF0', '#F2C230', 7, 11); flower(6, -34, '#F28A6A', '#7A2A1A', 8, 13);
    // This one gave up
    g.beginPath(); g.moveTo(24, -20); g.quadraticCurveTo(36, -84, 54, -62); stroke(g, '#8A7A3A', 4); flower(55, -54, '#B89A78', '#5A4028', 7, 9);
    // Cellophane, with the price still on
    poly(g, [-46, -10, 46, -10, 18, 48, 34, 84, -34, 84, -18, 48], 'rgba(205,230,240,.62)');
    poly(g, [-46, -10, -30, -20, -16, -8, 0, -20, 16, -8, 30, -20, 46, -10, 18, 48, -18, 48], 'rgba(235,248,255,.5)');
    line(g, [-38, -6, -14, 44], 'rgba(255,255,255,.8)', 3); line(g, [20, -4, 6, 42], 'rgba(255,255,255,.6)', 2);
    rr(g, -20, 42, 40, 10, 5); fill(g, '#E8722E'); g.beginPath(); g.ellipse(-14, 40, 13, 7, 0.5, 0, TAU); g.ellipse(14, 40, 13, 7, -0.5, 0, TAU); fill(g, '#F28A3A');
    g.save(); g.translate(18, 18); g.rotate(0.18); poly(g, [-20, -12, 20, -12, 26, 0, 20, 12, -20, 12, -26, 0], '#FFE23A'); g.fillStyle = '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 16px YuleCut, Impact, sans-serif'; g.fillText('3.99', 0, 1); g.restore();
  };

  // Letter to Your Ex, on a page torn from a notebook
  D.letter = (g, t, extra = {}) => H.letter(g, extra, {
    paper: '#FFF3EC', ink: '#4A2A6A', hello: 'Dear you,', empty: 'So. I found your hoodie...',
    stamps: { nice: { text: 'OVER IT', color: 'rgba(20,130,140,.92)' }, naughty: { text: 'NOT OVER IT', color: 'rgba(216,84,24,.92)' } },
    under(p) {
      for (let y = -92; y < 100; y += 20) { circ(p, -76, y, 4); fill(p, 'rgba(60,40,60,.28)'); }
      // A heart, reconsidered; and a tear
      p.save(); p.translate(62, -84); p.beginPath(); p.moveTo(0, 13); p.bezierCurveTo(-20, -3, -11, -15, 0, -5); p.bezierCurveTo(11, -15, 20, -3, 0, 13); fill(p, 'rgba(240,120,130,.55)'); line(p, [-15, -10, 15, 10], '#4A2A6A', 2.5); line(p, [-13, -2, 15, -5], '#4A2A6A', 2); p.restore();
      oval(p, -20, 84, 13, 9, 0.2); fill(p, 'rgba(120,150,200,.16)');
    },
  });

  // Nervous Marshmallow, on his stick
  D.gingerbread = (g) => {
    g.save(); g.rotate(0.6); rr(g, -4, -118, 8, 236, 4); fill(g, '#7E5428'); rr(g, -4, -118, 3, 236, 2); fill(g, '#A87A44'); g.restore();
    // Arms and legs, doing what they can
    line(g, [-46, -8, -74, -34, -84, -58], '#FFF2DC', 13); line(g, [46, 0, 76, -20, 90, -44], '#FFF2DC', 13);
    line(g, [-24, 60, -32, 88, -46, 90], '#FFF2DC', 13); line(g, [24, 60, 36, 82, 50, 76], '#FFF2DC', 13);
    rr(g, -52, -72, 104, 140, 30); fill(g, '#FFF7E8');
    // Toasted on one side already
    g.save(); rr(g, -52, -72, 104, 140, 30); g.clip();
    const tan = g.createLinearGradient(-30, 70, 30, -10); tan.addColorStop(0, 'rgba(150,80,24,.95)'); tan.addColorStop(0.45, 'rgba(222,160,84,.7)'); tan.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = tan; g.fillRect(-60, -80, 120, 160);
    for (const [x, y, r] of [[-34, 50, 8], [-12, 58, 6], [-42, 30, 5]]) { circ(g, x, y, r); fill(g, 'rgba(70,30,8,.5)'); }
    g.restore();
    oval(g, 0, -58, 42, 12); fill(g, '#FFFDF6'); circ(g, 12, -60, 5); fill(g, '#8A6A48');
    eyes(g, 0, -24, 19, 14, 0.4);
    line(g, [-36, -41, -14, -48], '#6A4A2A', 4); line(g, [14, -48, 36, -41], '#6A4A2A', 4);
    oval(g, 2, 14, 13, 16); fill(g, '#6A2A20'); oval(g, 2, 22, 8, 6); fill(g, '#F08A7A');
    // Sweat
    for (const [x, y] of [[-62, -62], [60, -58], [70, 18]]) { g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + 8, y + 2, x, y + 5); g.quadraticCurveTo(x - 8, y + 2, x, y - 10); fill(g, '#7AC8F0'); }
  };

  // Office Water Cooler
  D.snowglobe = (g, t = 0) => {
    rr(g, -46, 8, 92, 88, 8); fill(g, '#E8ECF2'); rr(g, 22, 8, 24, 88, 8); fill(g, '#CCD3DE'); rr(g, -46, 8, 92, 12, 6); fill(g, '#F8FAFC');
    rr(g, -30, 34, 60, 30, 5); fill(g, '#2A3448');
    rr(g, -20, 34, 12, 12, 2); fill(g, '#3A8AE0'); rr(g, 8, 34, 12, 12, 2); fill(g, '#E8722E'); rr(g, -26, 58, 52, 6, 2); fill(g, '#5A667E');
    poly(g, [-20, 50, -8, 50, -10, 60, -18, 60], '#fff');
    // The jug
    rr(g, -18, -10, 36, 22, 4); fill(g, '#5AA6DC');
    rr(g, -58, -94, 116, 90, 22); fill(g, 'rgba(120,195,240,.88)');
    g.save(); rr(g, -55, -91, 110, 84, 20); g.clip(); g.fillStyle = 'rgba(40,130,210,.75)'; g.beginPath(); g.moveTo(-60, -66); for (let i = 0; i <= 12; i++) g.lineTo(-60 + i * 10, -66 + Math.sin(i * 1.1 + t * 3) * 4); g.lineTo(60, 0); g.lineTo(-60, 0); g.fill();
    for (let i = 0; i < 9; i++) { circ(g, -40 + (i * 37) % 84, -14 - ((i * 23 + t * 30) % 46), 3 + (i % 3) * 1.6); stroke(g, 'rgba(255,255,255,.75)', 2); } g.restore();
    for (const y of [-70, -36]) line(g, [-56, y, 56, y], 'rgba(255,255,255,.35)', 4);
    line(g, [-44, -80, -44, -22], 'rgba(255,255,255,.75)', 7);
    // Gossip
    const say = (x, y, w, txt, dir) => { rr(g, x - w / 2, y - 12, w, 24, 10); fill(g, '#fff'); poly(g, [x - 5 * dir, y + 9, x + 8 * dir, y + 9, x - 10 * dir, y + 21], '#fff'); g.fillStyle = '#2A3448'; g.font = '14px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + 1); };
    say(-52, -22, 58, 'so I heard', -1); say(54, 4, 54, 'she DIDN\'T', 1);
  };

  // Garden Gnome, with a fishing rod and no luck
  D.santa = (g) => {
    line(g, [44, 34, 58, -84], '#7E5428', 5); g.beginPath(); g.moveTo(58, -84); g.quadraticCurveTo(66, -50, 60, -8); stroke(g, 'rgba(240,240,240,.8)', 1.5); g.beginPath(); g.arc(58, -4, 4, 0, 2.6); stroke(g, '#C8CCD4', 2.5);
    oval(g, 0, 94, 56, 11); fill(g, '#5A7A3A');
    rr(g, -34, 74, 28, 22, 8); fill(g, '#4A2E1A'); rr(g, 6, 74, 28, 22, 8); fill(g, '#4A2E1A');
    g.beginPath(); g.moveTo(-34, 78); g.quadraticCurveTo(-54, 20, -28, -8); g.lineTo(28, -8); g.quadraticCurveTo(54, 20, 34, 78); g.closePath(); fill(g, '#2F7F8C');
    rr(g, -41, 44, 82, 11, 3); fill(g, '#6B4020'); rr(g, -9, 41, 18, 17, 3); stroke(g, '#E8B84A', 4);
    line(g, [-34, 10, -48, 36, -36, 46], '#266A76', 14); line(g, [34, 8, 48, 30], '#266A76', 14); circ(g, 47, 32, 8); fill(g, '#E8B088'); circ(g, -34, 48, 8); fill(g, '#E8B088');
    circ(g, 0, -28, 26); fill(g, '#F0BE98'); circ(g, -22, -20, 7); fill(g, '#E89A88'); circ(g, 22, -20, 7); fill(g, '#E89A88');
    // A grey beard in three points
    g.beginPath(); g.moveTo(-26, -24); g.quadraticCurveTo(-32, 22, -14, 24); g.lineTo(-8, 18); g.lineTo(0, 38); g.lineTo(8, 18); g.lineTo(14, 24); g.quadraticCurveTo(32, 22, 26, -24); g.quadraticCurveTo(0, -6, -26, -24); fill(g, '#B9AFA2');
    line(g, [-10, 0, -8, 16], '#988E82', 2); line(g, [10, 0, 8, 16], '#988E82', 2);
    circ(g, -10, -34, 4); fill(g, '#222'); circ(g, 10, -34, 4); fill(g, '#222'); line(g, [-17, -43, -5, -41], '#988E82', 4); line(g, [5, -41, 17, -43], '#988E82', 4);
    circ(g, 0, -23, 9); fill(g, '#E08A70');
    // A yellow mushroomy hat
    g.beginPath(); g.moveTo(-34, -44); g.quadraticCurveTo(-24, -84, -8, -104); g.quadraticCurveTo(10, -100, 12, -84); g.quadraticCurveTo(26, -66, 34, -44); g.quadraticCurveTo(0, -56, -34, -44); fill(g, '#E8A02E');
    g.beginPath(); g.moveTo(-34, -44); g.quadraticCurveTo(0, -56, 34, -44); stroke(g, '#B87414', 6);
    for (const [x, y, r] of [[-12, -70, 5], [8, -76, 4], [14, -60, 4]]) { circ(g, x, y, r); fill(g, '#FFE9B8'); }
    line(g, [-20, 28, -16, 38], 'rgba(255,255,255,.3)', 4);
  };

  // Singing Wall Fish, mid-chorus
  D.reindeer = (g) => {
    g.beginPath(); g.moveTo(-94, 0); g.quadraticCurveTo(-92, 74, 0, 84); g.quadraticCurveTo(92, 74, 94, 0); g.quadraticCurveTo(92, -46, 0, -52); g.quadraticCurveTo(-92, -46, -94, 0); fill(g, '#5A3418');
    g.beginPath(); g.moveTo(-84, 2); g.quadraticCurveTo(-82, 66, 0, 74); g.quadraticCurveTo(82, 66, 84, 2); g.quadraticCurveTo(82, -38, 0, -43); g.quadraticCurveTo(-82, -38, -84, 2); fill(g, '#8A5630');
    for (const y of [-18, 6, 30, 52]) { g.beginPath(); g.moveTo(-70, y); g.quadraticCurveTo(0, y + 8, 70, y); stroke(g, 'rgba(60,30,10,.25)', 3); }
    // Tail, body bent off the wall towards you
    g.beginPath(); g.moveTo(-56, 22); g.lineTo(-92, -8); g.quadraticCurveTo(-78, 24, -94, 54); g.lineTo(-52, 34); fill(g, '#E8923A');
    g.beginPath(); g.moveTo(-64, 26); g.quadraticCurveTo(-30, -30, 26, -44); g.quadraticCurveTo(66, -52, 84, -22); g.lineTo(62, -10); g.lineTo(80, 8); g.quadraticCurveTo(62, 40, 14, 48); g.quadraticCurveTo(-34, 52, -64, 26); fill(g, '#3F8E86');
    g.beginPath(); g.moveTo(-56, 30); g.quadraticCurveTo(-10, 14, 54, 14); g.lineTo(74, 14); g.quadraticCurveTo(56, 42, 14, 48); g.quadraticCurveTo(-30, 50, -56, 30); fill(g, '#C8E0B0');
    poly(g, [84, -22, 62, -10, 80, 8, 70, 10, 48, -10, 74, -30], '#B84A4A');
    g.beginPath(); g.moveTo(-22, -20); g.quadraticCurveTo(-4, -66, 30, -44); fill(g, '#E8923A'); for (const [a, b, c, d] of [[-10, -28, 0, -46], [4, -36, 14, -48]]) line(g, [a, b, c, d], '#B86A1E', 3);
    g.beginPath(); g.moveTo(8, 14); g.quadraticCurveTo(-8, 36, -22, 32); g.quadraticCurveTo(-18, 14, 4, 6); fill(g, '#E8923A');
    for (let i = 0; i < 9; i++) { const x = -40 + (i % 5) * 16 + (i > 4 ? 8 : 0), y = i > 4 ? 6 : -4 + Math.abs(2 - i) * 6; g.beginPath(); g.arc(x, y, 6, 0.4, 2.6); stroke(g, '#2A6A64', 2); }
    circ(g, 44, -26, 11); fill(g, '#fff'); circ(g, 47, -26, 6); fill(g, '#111'); circ(g, 45, -29, 2); fill(g, '#fff'); line(g, [32, -42, 52, -42], '#2A6A64', 4);
    // The button nobody should press
    rr(g, -34, 56, 68, 16, 4); fill(g, '#E8C86A'); g.fillStyle = '#4A2E08'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px YuleCut, Impact, sans-serif'; g.fillText('DO NOT PRESS', 0, 65, 60);
    g.fillStyle = '#F2C230'; g.textBaseline = 'alphabetic'; g.font = 'bold 34px system-ui, sans-serif'; g.fillText('♪', 80, -58); g.fillText('♫', 44, -68); g.font = 'bold 24px system-ui, sans-serif'; g.fillText('♪', -66, -58);
  };

  // Company Picnic Photo
  D.photo = (g) => {
    g.save(); g.rotate(0.06);
    g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 8; rr(g, -100, -80, 200, 170, 3); fill(g, '#fff'); g.shadowBlur = 0;
    g.save(); rr(g, -88, -68, 176, 126, 2); g.clip();
    g.fillStyle = '#9AD4F0'; g.fillRect(-88, -68, 176, 60); g.fillStyle = '#6FAE5A'; g.beginPath(); g.ellipse(-50, -4, 70, 22, 0, 0, TAU); g.ellipse(60, -6, 60, 18, 0, 0, TAU); g.fill();
    g.fillStyle = '#3A86B8'; g.fillRect(-88, -4, 176, 70); for (let i = 0; i < 9; i++) line(g, [-80 + i * 19, 8 + (i % 3) * 16, -68 + i * 19, 8 + (i % 3) * 16], 'rgba(255,255,255,.45)', 2.5);
    circ(g, 66, -50, 12); fill(g, '#FFE08A');
    // The canoe, the wrong way up, and two colleagues
    g.beginPath(); g.moveTo(-62, 24); g.quadraticCurveTo(-4, -20, 56, 24); g.closePath(); fill(g, '#D9582E'); g.beginPath(); g.moveTo(-46, 16); g.quadraticCurveTo(-4, -10, 42, 16); stroke(g, '#F2A85A', 3);
    circ(g, -40, -26, 12); fill(g, '#F0C8A0'); rr(g, -56, -14, 32, 30, 9); fill(g, '#F2C230'); line(g, [-52, -8, -74, -34], '#F0C8A0', 6); line(g, [-28, -8, -12, -36], '#F0C8A0', 6); line(g, [-45, -28, -43, -26], '#111', 2.5); line(g, [-37, -28, -35, -26], '#111', 2.5); oval(g, -40, -19, 4, 5); fill(g, '#7A2A20');
    // Only the legs of the other one
    line(g, [30, 18, 26, -10], '#4A3A6A', 8); line(g, [46, 18, 54, -6], '#4A3A6A', 8); oval(g, 22, -13, 9, 5, -0.3); fill(g, '#222'); oval(g, 58, -9, 9, 5, 0.3); fill(g, '#222');
    // A sandwich, adrift
    poly(g, [4, 44, 26, 42, 16, 30], '#F2D49A'); line(g, [5, 41, 24, 39], '#7AB04A', 3);
    g.restore();
    g.fillStyle = '#333'; g.font = '15px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('team building!! never again', 0, 80);
    g.restore();
  };

  // Box of Mystery Cables
  D.lights = (g) => {
    const cols = ['#2A2A32', '#F2C230', '#3A8AD0', '#ECECF2', '#E8722E', '#8A5AC0'];
    for (let k = 0; k < 6; k++) { g.beginPath(); const a = -70 + k * 22; g.moveTo(a, 10); g.bezierCurveTo(a - 40 + k * 10, -90, a + 80 - k * 14, -96 + k * 6, a + 34 - k * 4, 10); g.lineCap = 'round'; stroke(g, cols[k], 7); }
    // Plugs, none of which match anything
    const plug = (x, y, a, c, prongs) => { g.save(); g.translate(x, y); g.rotate(a); if (prongs) { line(g, [-5, -14, -5, -24], '#C8CCD4', 4); line(g, [5, -14, 5, -24], '#C8CCD4', 4); } else { rr(g, -7, -24, 14, 12, 2); fill(g, '#C8CCD4'); } rr(g, -11, -14, 22, 24, 5); fill(g, c); g.restore(); };
    g.beginPath(); g.moveTo(-30, 20); g.bezierCurveTo(-90, -10, -70, -50, -70, -44); stroke(g, '#2A2A32', 7); plug(-70, -48, -0.2, '#2A2A32', true);
    g.beginPath(); g.moveTo(40, 20); g.bezierCurveTo(84, -10, 66, -40, 72, -36); stroke(g, '#ECECF2', 7); plug(72, -42, 0.35, '#ECECF2', false);
    rr(g, -72, -4, 144, 74, 5); fill(g, '#C4935A'); poly(g, [-72, -4, -90, 14, -84, 22, -66, 8], '#A8793F'); poly(g, [72, -4, 90, 14, 84, 22, 66, 8], '#A8793F');
    rr(g, -72, 58, 144, 12, 5); fill(g, '#A8793F'); rr(g, -12, -4, 24, 74, 0); fill(g, 'rgba(230,205,150,.55)');
    g.beginPath(); g.moveTo(44, 0); g.bezierCurveTo(56, 40, 30, 40, 40, 74); stroke(g, '#3A8AD0', 7); plug(40, 74 - 8, Math.PI, '#3A8AD0', true);
    g.save(); g.rotate(-0.04); g.fillStyle = '#3A2410'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '25px YuleCut, Impact, sans-serif'; g.fillText('CABLES?', -10, 24); g.font = '17px YuleHand, "Comic Sans MS", cursive'; g.fillText('keep!! (why)', -10, 46); g.restore();
  };

  // Uncle Rick's Moonshine
  D.eggnog = (g) => {
    rr(g, -16, -108, 32, 22, 6); fill(g, '#A8743E'); line(g, [-10, -100, 10, -100], '#7E5226', 2);
    rr(g, -20, -90, 40, 26, 6); fill(g, '#D8C4A0');
    g.beginPath(); g.arc(-26, -52, 20, 1.2, 5.2); stroke(g, '#C4AC84', 10);
    g.beginPath(); g.moveTo(-20, -70); g.quadraticCurveTo(-52, -54, -52, -14); g.lineTo(-52, 84); g.quadraticCurveTo(-52, 96, -40, 96); g.lineTo(40, 96); g.quadraticCurveTo(52, 96, 52, 84); g.lineTo(52, -14); g.quadraticCurveTo(52, -54, 20, -70); g.closePath(); fill(g, '#E8D8B8');
    g.beginPath(); g.moveTo(-20, -70); g.quadraticCurveTo(-52, -54, -52, -14); g.lineTo(-52, 0); g.lineTo(52, 0); g.lineTo(52, -14); g.quadraticCurveTo(52, -54, 20, -70); g.closePath(); fill(g, '#8A5630');
    line(g, [38, -30, 40, 80], 'rgba(90,50,20,.18)', 14); line(g, [-38, -26, -40, 78], 'rgba(255,255,255,.4)', 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#F2D08A'; g.font = '17px YuleCut, Impact, sans-serif'; g.fillText('UNCLE RICK\'S', 0, -18, 88);
    g.fillStyle = '#3A2410'; g.font = '46px YuleCut, Impact, sans-serif'; g.fillText('XXX', 0, 30);
    g.font = '14px YuleHand, "Comic Sans MS", cursive'; g.fillText('(it means kisses)', 0, 56, 92);
    g.fillStyle = '#B8421A'; g.font = 'bold 12px system-ui'; g.fillText('⚠ FLAMMABLE', 0, 80);
  };

  // Wedding Ice Swan, in a bow tie
  D.snowman = (g) => {
    const ice = '#BFE6F5', lite = '#E8F8FF', deep = '#86C4E0';
    rr(g, -88, 92, 176, 24, 5); fill(g, '#D8DCE4'); rr(g, -88, 92, 176, 7, 3); fill(g, '#F4F6FA');
    for (let i = 0; i < 6; i++) { circ(g, -74 + i * 30, 92, 7); fill(g, i % 2 ? '#F2A08A' : '#8AC06A'); }
    g.beginPath(); g.moveTo(-86, 26); g.quadraticCurveTo(-92, -40, -40, -52); g.quadraticCurveTo(-52, -20, -10, -8); g.lineTo(46, 20); g.quadraticCurveTo(84, 40, 66, 74); g.quadraticCurveTo(52, 96, -6, 94); g.quadraticCurveTo(-78, 92, -86, 26); fill(g, ice);
    // Neck and head
    g.beginPath(); g.moveTo(28, 44); g.bezierCurveTo(100, 10, 6, -40, 30, -84); g.bezierCurveTo(38, -104, 60, -104, 66, -88); g.lineTo(60, -70); g.bezierCurveTo(40, -90, 42, -52, 58, -24); g.bezierCurveTo(86, 20, 78, 56, 50, 76); g.closePath(); fill(g, ice);
    circ(g, 52, -88, 18); fill(g, ice); poly(g, [64, -96, 94, -82, 66, -76], deep);
    // Facets
    poly(g, [-86, 26, -40, -52, -44, 10], lite); poly(g, [-44, 10, -10, -8, 6, 40, -30, 52], lite); poly(g, [-30, 52, 6, 40, 30, 80, -20, 90], deep); poly(g, [-86, 26, -44, 10, -30, 52, -66, 72], deep);
    g.beginPath(); g.moveTo(-66, -20); g.quadraticCurveTo(-46, 30, 6, 40); stroke(g, '#fff', 4); g.beginPath(); g.moveTo(-78, 6); g.quadraticCurveTo(-54, 50, 0, 62); stroke(g, '#fff', 3);
    line(g, [36, -80, 34, -52, 44, -26], '#fff', 5); line(g, [66, 16, 70, 44], '#fff', 4);
    // She has concerns
    circ(g, 55, -90, 4.5); fill(g, '#22405A'); line(g, [46, -102, 58, -99], '#4A86A8', 3);
    g.save(); g.translate(42, -40); g.rotate(0.3); poly(g, [0, 0, -18, -11, -18, 11], '#2A2A3A'); poly(g, [0, 0, 18, -11, 18, 11], '#2A2A3A'); circ(g, 0, 0, 5); fill(g, '#4A4A60'); g.restore();
    // Dripping
    for (const [x, y] of [[88, -66], [-70, 78], [20, 88]]) { g.beginPath(); g.moveTo(x, y - 8); g.quadraticCurveTo(x + 7, y + 3, x, y + 6); g.quadraticCurveTo(x - 7, y + 3, x, y - 8); fill(g, '#5AB4DC'); }
  };

  // Grandma's Porcelain Doll. Her eyes have to be here: the TV draws them again as she burns
  D.elf = (g, t = 0) => {
    rr(g, -100, 62, 200, 16, 2); fill(g, '#8B5A2B'); rr(g, -100, 62, 200, 5, 2); fill(g, '#A87440');
    for (const [x, w, c] of [[-88, 16, '#6A7A9A'], [-72, 12, '#C49A4A'], [70, 18, '#7A5A8A']]) { rr(g, x, 14, w, 48, 2); fill(g, c); line(g, [x + 3, 24, x + w - 3, 24], 'rgba(255,255,255,.4)', 2); }
    line(g, [-20, 62, -24, 94], '#F4EEE8', 13); line(g, [20, 62, 24, 94], '#F4EEE8', 13); rr(g, -36, 90, 22, 13, 6); fill(g, '#1E1A22'); rr(g, 14, 90, 22, 13, 6); fill(g, '#1E1A22');
    // Curls behind the head
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { circ(g, s * (34 + (i % 2) * 5), -50 + i * 17, 12); fill(g, i % 2 ? '#5A2E18' : '#6E3A20'); }
    // The dress
    g.beginPath(); g.moveTo(-22, -4); g.lineTo(22, -4); g.quadraticCurveTo(32, 34, 58, 62); g.lineTo(-58, 62); g.quadraticCurveTo(-32, 34, -22, -4); fill(g, '#5A3A6E');
    for (let i = 0; i < 9; i++) { circ(g, -52 + i * 13, 61, 8); fill(g, '#F0E8F4'); }
    line(g, [-24, 4, -50, 36], '#5A3A6E', 14); line(g, [24, 4, 50, 36], '#5A3A6E', 14); circ(g, -53, 40, 7); fill(g, '#F6ECE6'); circ(g, 53, 40, 7); fill(g, '#F6ECE6');
    for (let i = 0; i < 5; i++) { circ(g, -18 + i * 9, -2, 7); fill(g, '#F0E8F4'); } circ(g, 0, 8, 5); fill(g, '#E8B84A');
    circ(g, 0, -36, 32); fill(g, '#F8F0EA');
    g.beginPath(); g.arc(0, -40, 34, Math.PI, 0); g.quadraticCurveTo(26, -58, 0, -56); g.quadraticCurveTo(-26, -58, -34, -40); fill(g, '#6E3A20');
    poly(g, [0, -78, -22, -92, -22, -66], '#C77BB0'); poly(g, [0, -78, 22, -92, 22, -66], '#C77BB0'); circ(g, 0, -78, 6); fill(g, '#9A5488');
    const look = Math.sin(t * 0.7) > 0.6 ? 1 : 0;
    for (const s of [-1, 1]) { circ(g, s * 11, -36, 8); fill(g, '#fff'); stroke(g, '#3A2430', 1.5); circ(g, s * 11 + look * 2, -35, 5); fill(g, '#3A6A7A'); circ(g, s * 11 + look * 2, -35, 2.6); fill(g, '#111'); circ(g, s * 11 + look * 2 - 1.5, -37, 1.6); fill(g, '#fff'); line(g, [s * 11 - 7, -48, s * 11 + 7, -48], '#5A2E18', 2); }
    circ(g, -20, -24, 6); fill(g, 'rgba(232,120,130,.4)'); circ(g, 20, -24, 6); fill(g, 'rgba(232,120,130,.4)');
    oval(g, 0, -17, 5, 3); fill(g, '#B84050');
    // The crack that was not there yesterday
    line(g, [20, -58, 15, -50, 22, -46, 17, -40], '#5A4048', 2); line(g, [22, -46, 28, -44], '#5A4048', 1.5);
  };

  // Neighbour's Inflatable Flamingo
  D.inflatable = (g) => {
    const pink = '#F58AB0', lite = '#FFB4CE', dark = '#D9608C';
    line(g, [-10, 52, -12, 98], '#F2A03A', 6); line(g, [14, 52, 14, 98], '#F2A03A', 6);
    rr(g, -34, 94, 68, 14, 6); fill(g, '#3A3F4C'); circ(g, 22, 101, 3); fill(g, '#7AE08A'); // the humming fan
    oval(g, 0, 28, 52, 38); fill(g, pink); oval(g, -10, 24, 30, 20, 0.2); fill(g, lite);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-14 + i * 4, 22 + i * 8, 26 - i * 5, 0.3, 1.9); stroke(g, dark, 3.5); }
    poly(g, [-48, 18, -58, 2, -40, 6], dark);
    // The neck, an S made of balloon
    g.beginPath(); g.moveTo(32, 22); g.bezierCurveTo(66, -14, -34, -34, -2, -78); g.lineCap = 'round'; stroke(g, pink, 24);
    g.beginPath(); g.moveTo(26, 14); g.bezierCurveTo(52, -14, -42, -36, -8, -78); stroke(g, lite, 6);
    circ(g, 4, -86, 22); fill(g, pink); circ(g, -2, -93, 8); fill(g, lite);
    g.beginPath(); g.moveTo(18, -98); g.quadraticCurveTo(50, -94, 44, -66); g.quadraticCurveTo(38, -72, 18, -74); fill(g, '#FFF0D8'); g.beginPath(); g.moveTo(47, -82); g.quadraticCurveTo(50, -66, 42, -62); g.quadraticCurveTo(38, -70, 34, -73); fill(g, '#2A2430');
    // Sunglasses, because it thinks it is on holiday from being a flamingo
    rr(g, -8, -100, 24, 13, 5); fill(g, '#22242E'); line(g, [-8, -96, -17, -94], '#22242E', 4); line(g, [-3, -97, 4, -97], 'rgba(255,255,255,.6)', 3);
    line(g, [-36, 40, -50, 98], 'rgba(230,230,240,.6)', 1.5); line(g, [36, 40, 50, 98], 'rgba(230,230,240,.6)', 1.5);
    circ(g, -30, 44, 5); fill(g, dark); circ(g, -30, 44, 2.4); fill(g, '#FFF0D8');
  };

  // Flat-Pack Wardrobe, assembled more or less
  D.tree = (g) => {
    g.save(); g.rotate(-0.03);
    poly(g, [66, -92, 90, -80, 90, 100, 66, 104], '#8A6238');
    rr(g, -80, -92, 148, 196, 3); fill(g, '#D9AE74'); rr(g, -86, -102, 180, 14, 3); fill(g, '#B88A50'); rr(g, -86, -102, 180, 5, 3); fill(g, '#E8C48C');
    // Inside: a rail, three hangers, one lonely shirt
    rr(g, -70, -82, 128, 150, 2); fill(g, '#5A3E22'); line(g, [-68, -70, 56, -70], '#B8BEC8', 4);
    for (const x of [-48, 36]) { g.beginPath(); g.arc(x, -68, 5, 2.4, 6.6); stroke(g, '#B8BEC8', 2.5); poly(g, [x, -62, x - 14, -50, x + 14, -50]); stroke(g, '#B8BEC8', 2.5); }
    poly(g, [-6, -60, -24, -48, -20, -34, -14, -38, -14, 10, 12, 10, 12, -38, 18, -34, 22, -48, 4, -60], '#4AA0B0'); for (let y = -44; y < 8; y += 10) line(g, [-12, y, 10, y], '#3A8494', 2);
    // The left door, on straight. The right door, less so
    rr(g, -76, -86, 44, 158, 2); fill(g, '#E8C08A'); rr(g, -70, -78, 32, 66, 2); stroke(g, '#C4965A', 3); rr(g, -70, -2, 32, 66, 2); stroke(g, '#C4965A', 3); circ(g, -38, -6, 4); fill(g, '#6A6E78');
    g.save(); g.translate(62, -84); g.rotate(0.16); poly(g, [0, 0, -42, 6, -42, 160, 0, 158], '#F0CC98'); rr(g, -36, 14, 30, 60, 2); stroke(g, '#C4965A', 3); rr(g, -36, 86, 30, 62, 2); stroke(g, '#C4965A', 3); circ(g, -36, 82, 4); fill(g, '#6A6E78'); g.restore();
    rr(g, -80, 74, 148, 28, 2); fill(g, '#D9AE74'); rr(g, -72, 78, 132, 20, 2); stroke(g, '#B88A50', 3); circ(g, -6, 88, 4); fill(g, '#6A6E78');
    rr(g, -76, 102, 14, 8, 2); fill(g, '#8A6238'); rr(g, 48, 102, 14, 5, 2); fill(g, '#8A6238');
    // The instructions, taped on, unread
    g.save(); g.translate(-54, 30); g.rotate(-0.12); rr(g, -17, -20, 34, 40, 2); fill(g, '#FFFDF6'); g.fillStyle = '#23558C'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px YuleCut, Impact, sans-serif'; g.fillText('FLÖRP', 0, -10); circ(g, 0, 1, 4); stroke(g, '#333', 1.5); line(g, [0, 5, 0, 12], '#333', 1.5); g.font = 'bold 10px system-ui'; g.fillStyle = '#333'; g.fillText('?', 11, 3); g.restore();
    g.restore();
    // The screw that was left over
    screw(g, 84, -112 + 12, 0.8, 0.6);
  };
  function screw(g, x, y, s, a) {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
    poly(g, [-5, -8, 5, -8, 4, 22, 0, 32, -4, 22], '#B8BEC8'); for (let i = 0; i < 5; i++) line(g, [-6, -3 + i * 6, 6, -6 + i * 6], '#7A828E', 2);
    rr(g, -12, -17, 24, 10, 4); fill(g, '#DCE0E8'); line(g, [-7, -12, 7, -12], '#6A6E78', 2.5);
    g.restore();
  }
  window.YULE.screw = screw; // the TV flings it out of the fire
})();
