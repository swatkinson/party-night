// The classic finale's scenery: the village hall on contest day. A six-tier cake where the tree would
// be, a trestle table with the baking tray, a crowd, a range cooker nobody is watching, and a goose
// with somebody's baguette. finale.js has the camera and the story.
(() => {
  const { rr, shade } = window.Art, { text } = window.Scene, { TABLE, TRAY_Y, TREE } = window.Finale;
  const CREAM = '#FFF6E4', BERRY = '#D63E66', BUTTER = '#FFC93C', INK = '#3B2130', PLUM = '#5A1F3D', SKY = '#2B7DA6';
  const FLOOR = 2380;
  const oval = (c, x, y, rx, ry, col, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); };
  const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };

  // ---------- the hall ----------
  // An arched window on the green, w wide, standing on a sill at y
  function archWindow(c, x, top, w, bottom) {
    const r = w / 2, path = (q) => { c.beginPath(); c.moveTo(x - r - q, bottom + q); c.lineTo(x - r - q, top + r); c.arc(x, top + r, r + q, Math.PI, 0); c.lineTo(x + r + q, bottom + q); c.closePath(); };
    c.fillStyle = '#B9804A'; path(38); c.fill(); c.fillStyle = '#FFF3DA'; path(24); c.fill();
    c.save(); path(0); c.clip();
    const sky = c.createLinearGradient(0, top, 0, bottom); sky.addColorStop(0, '#6CC3EC'); sky.addColorStop(1, '#D9F3EE');
    c.fillStyle = sky; c.fillRect(x - r, top, w, bottom - top);
    for (const [a, b, s] of [[-.5, .3, 1], [.35, .18, .8], [.1, .5, 1.1]]) for (const [dx, dy, q] of [[0, 0, 40], [44, -18, 50], [96, 0, 38], [48, 14, 46]]) oval(c, x + a * w + dx * s, top + b * (bottom - top) + dy * s, q * s, q * s * .8, 'rgba(255,255,255,.85)');
    c.fillStyle = '#A5D274'; c.beginPath(); c.moveTo(x - r, bottom - 210); c.quadraticCurveTo(x - r * .2, bottom - 340, x + r, bottom - 180); c.lineTo(x + r, bottom); c.lineTo(x - r, bottom); c.fill();
    c.fillStyle = '#7DB552'; c.beginPath(); c.moveTo(x - r, bottom - 90); c.quadraticCurveTo(x + r * .3, bottom - 210, x + r, bottom - 70); c.lineTo(x + r, bottom); c.lineTo(x - r, bottom); c.fill();
    c.restore();
    c.strokeStyle = '#FFF3DA'; c.lineWidth = 18; c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom); c.moveTo(x - r, top + r); c.lineTo(x + r, top + r); c.moveTo(x - r, (top + r + bottom) / 2 + 40); c.lineTo(x + r, (top + r + bottom) / 2 + 40); c.stroke();
    c.fillStyle = '#B9804A'; c.fillRect(x - r - 60, bottom + 20, w + 120, 34); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x - r - 60, bottom + 20, w + 120, 7);
  }
  function hall(c, T) {
    const wall = c.createLinearGradient(0, 0, 0, 1900); wall.addColorStop(0, '#E9B877'); wall.addColorStop(1, '#F8DDA6');
    c.fillStyle = wall; c.fillRect(-300, -300, 5400, 2700);
    c.fillStyle = 'rgba(140,80,30,.13)'; for (let x = -240; x < 5000; x += 120) c.fillRect(x, -300, 7, 2300);
    archWindow(c, 800, 640, 560, 1500); archWindow(c, TREE.x, 130, 900, 1500); archWindow(c, 4080, 640, 560, 1360);
    // Roof timbers
    const beam = (x1, y1, x2, y2, w) => { c.lineCap = 'butt'; c.strokeStyle = '#6E4526'; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = '#8F5E36'; c.lineWidth = w * .55; c.beginPath(); c.moveTo(x1, y1 - w * .12); c.lineTo(x2, y2 - w * .12); c.stroke(); };
    beam(-300, 40, 5100, 40, 90);
    for (const x of [1430, 3560]) { beam(x, 40, x, 2000, 84); beam(x - 330, 60, x - 10, 420, 52); beam(x + 330, 60, x + 10, 420, 52); }
    // Blue wainscot with a rail
    c.fillStyle = '#2F7FA8'; c.fillRect(-300, 1800, 5400, 600); c.fillStyle = '#256688'; for (let x = -260; x < 5000; x += 190) { rr(c, x, 1880, 150, 440, 10); c.fill(); }
    c.fillStyle = '#FFF3DA'; c.fillRect(-300, 1776, 5400, 34); c.fillStyle = 'rgba(60,20,40,.2)'; c.fillRect(-300, 1810, 5400, 10); c.fillStyle = '#1D4E69'; c.fillRect(-300, 2336, 5400, 50);
    // Floorboards
    const fl = c.createLinearGradient(0, FLOOR, 0, 2720); fl.addColorStop(0, '#C98F54'); fl.addColorStop(1, '#8A5A30');
    c.fillStyle = fl; c.fillRect(-300, FLOOR, 5400, 500);
    c.strokeStyle = 'rgba(80,40,15,.35)'; c.lineWidth = 5; for (let i = 0; i < 34; i++) { const x = -200 + i * 160; c.beginPath(); c.moveTo(2400 + (x - 2400) * .92, FLOOR); c.lineTo(2400 + (x - 2400) * 1.25, 2760); c.stroke(); }
    // The banner
    c.save(); c.translate(1000, 430 + Math.sin(T * .8) * 6); c.rotate(-.025);
    c.strokeStyle = '#6E4526'; c.lineWidth = 7; c.beginPath(); c.moveTo(-660, -110); c.lineTo(-560, -90); c.moveTo(660, -110); c.lineTo(560, -90); c.moveTo(-660, -110); c.lineTo(-690, -400); c.moveTo(660, -110); c.lineTo(640, -400); c.stroke();
    c.fillStyle = 'rgba(60,20,20,.25)'; c.beginPath(); c.moveTo(-600, -84); c.quadraticCurveTo(0, -30, 600, -84); c.lineTo(588, 110); c.quadraticCurveTo(0, 170, -588, 110); c.fill();
    c.fillStyle = CREAM; c.beginPath(); c.moveTo(-600, -104); c.quadraticCurveTo(0, -50, 600, -104); c.lineTo(588, 90); c.quadraticCurveTo(0, 150, -588, 90); c.fill();
    c.strokeStyle = BERRY; c.lineWidth = 12; c.beginPath(); c.moveTo(-572, -74); c.quadraticCurveTo(0, -20, 572, -74); c.moveTo(-562, 62); c.quadraticCurveTo(0, 120, 562, 62); c.stroke();
    text(c, 'VILLAGE BAKING CONTEST', 0, 58, 104, PLUM, { max: 1060 });
    c.restore();
    // Paper lanterns on the right
    c.strokeStyle = '#6E4526'; c.lineWidth = 6; c.beginPath(); c.moveTo(3560, 200); c.quadraticCurveTo(4180, 470, 4900, 180); c.stroke();
    [[3730, 270, '#4FB3E8'], [3930, 328, BUTTER], [4140, 348, '#F07BA0'], [4350, 330, '#9BCB3C'], [4560, 282, '#FF8F4A']].forEach(([x, y, col], i) => {
      c.save(); c.translate(x, y); c.rotate(Math.sin(T * 1.2 + i) * .07);
      c.fillStyle = INK; c.fillRect(-3, -10, 6, 34); oval(c, 0, 96, 84, 76, shade(col, -.12)); oval(c, 0, 94, 78, 72, col); oval(c, 0, 94, 40, 72, shade(col, .25)); oval(c, -26, 66, 18, 12, 'rgba(255,255,255,.5)', -.5);
      c.fillStyle = INK; rr(c, -26, 16, 52, 14, 5); c.fill(); rr(c, -26, 160, 52, 14, 5); c.fill(); c.restore();
    });
  }

  // ---------- the crowd ----------
  const SKIN = ['#F2C9A0', '#C98A5C', '#8A5638', '#F7D7B8', '#A96C44'], HAIR = ['#5B3216', '#2B2028', '#C9CDD2', '#B0522A', '#E3B75A'], TOPS = ['#D63E66', '#FFC93C', '#7A5AA6', '#FF8F4A', '#36BFB1', '#F48CC0', '#F6EBD8'];
  function villager(c, x, y, i, T) {
    const s = .92 + (i % 3) * .09, hop = Math.abs(Math.sin(T * 3.2 + i * 1.7)) * 18, clap = Math.abs(Math.sin(T * 9 + i)) * 26, skin = SKIN[i % 5], hair = HAIR[(i * 3 + 1) % 5];
    c.save(); c.translate(x, y - hop); c.scale(s, s);
    c.fillStyle = TOPS[(i * 5 + 2) % 7]; rr(c, -92, 78, 184, 420, 70); c.fill();
    if (i % 4 === 1) { c.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 6; k++) c.fillRect(-88, 130 + k * 52, 176, 20); }
    if (i % 3 === 0) { oval(c, 0, -12, 84, 88, hair); oval(c, -62, 40, 28, 54, hair); oval(c, 62, 40, 28, 54, hair); }
    c.fillStyle = shade(skin, -.14); c.fillRect(-22, 50, 44, 46); oval(c, 0, 0, 72, 76, skin); oval(c, -72, 6, 14, 18, skin); oval(c, 72, 6, 14, 18, skin);
    if (i % 5 === 2) { oval(c, 0, -62, 96, 22, '#D9A860'); c.fillStyle = '#E8BF7C'; rr(c, -56, -116, 112, 60, 26); c.fill(); c.fillStyle = BERRY; c.fillRect(-56, -76, 112, 14); } else if (i % 5 === 4) { c.fillStyle = '#4A5A66'; c.beginPath(); c.ellipse(-4, -44, 78, 40, -.06, Math.PI, 0); c.fill(); oval(c, 26, -44, 72, 12, '#3A4852'); } else { c.fillStyle = hair; c.beginPath(); c.arc(0, -8, 74, Math.PI * 1.02, -.02 * Math.PI); c.quadraticCurveTo(20, -52, -20, -34); c.quadraticCurveTo(-56, -40, -74, -10); c.fill(); if (i % 5 === 3) oval(c, 0, -88, 32, 28, hair); }
    c.fillStyle = INK; c.beginPath(); c.arc(-24, 2, 7, 0, 7); c.arc(24, 2, 7, 0, 7); c.fill();
    if (i % 4 === 2) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.arc(-25, 2, 18, 0, 7); c.moveTo(43, 2); c.arc(25, 2, 18, 0, 7); c.moveTo(-7, 2); c.lineTo(7, 2); c.stroke(); }
    oval(c, -44, 24, 13, 9, 'rgba(225,80,90,.35)'); oval(c, 44, 24, 13, 9, 'rgba(225,80,90,.35)');
    c.fillStyle = '#7A1E2E'; c.beginPath(); if (i % 2) c.arc(0, 24, 22, 0, Math.PI); else c.ellipse(0, 34, 13, 16, 0, 0, 7); c.fill();
    // Clapping hands
    oval(c, -16 - clap, 176, 26, 32, skin, .4); oval(c, 16 + clap, 176, 26, 32, shade(skin, -.06), -.4);
    c.restore();
  }

  // ---------- the other entries, and the range ----------
  function cloth(c, x, y, w, h, col) {
    c.fillStyle = 'rgba(50,20,20,.28)'; c.beginPath(); c.ellipse(x + w / 2, y + h, w * .54, 34, 0, 0, 7); c.fill();
    c.fillStyle = CREAM; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.globalAlpha = .5; c.fillStyle = col; for (let i = 0; i < w; i += 80) c.fillRect(x + i, y, 40, h); for (let j = 0; j < h; j += 80) c.fillRect(x, y + j, w, 40); c.restore();
    c.fillStyle = 'rgba(60,20,40,.14)'; for (let i = 1; i < 6; i++) poly(c, 'rgba(60,20,40,.1)', x + w * i / 6, y + 30, x + w * i / 6 + 26, y + h, x + w * i / 6 - 26, y + h);
    c.fillStyle = shade(CREAM, -.05); c.beginPath(); c.moveTo(x - 24, y + 26); c.lineTo(x + 20, y - 34); c.lineTo(x + w - 20, y - 34); c.lineTo(x + w + 24, y + 26); c.fill();
    c.save(); c.clip(); c.globalAlpha = .45; c.fillStyle = col; for (let i = -40; i < w + 40; i += 80) c.fillRect(x + i, y - 40, 40, 80); c.fillRect(x - 40, y - 16, w + 80, 20); c.restore();
  }
  function smoke(c, x, y, T, n, size, rise, col = 'rgba(90,80,90,') {
    for (let i = 0; i < n; i++) { const p = ((i / n + T * .13) % 1); oval(c, x + Math.sin(T * .9 + i * 2.1) * 40 * p + p * 70, y - p * rise, size * (.35 + p), size * (.3 + p * .85), col + (.42 * Math.sin(p * Math.PI)) + ')'); }
  }
  function rivals(c, T) {
    cloth(c, 90, 2060, 1080, 330, '#36BFB1');
    // A Victoria sponge that has given up
    const tier = Theme.look.tier;
    oval(c, 300, 2068, 170, 34, '#CFE3EC'); oval(c, 300, 2060, 160, 30, '#FFFFFF');
    c.save(); c.translate(300, 2030); c.rotate(.12); tier(c, 6, -46, 120, 26, 70, { side: '#E9B46A', icing: '#FBE3B4', dots: '#C98A3C', shadow: false }); c.restore();
    c.save(); c.translate(312, 1968); c.rotate(-.2); tier(c, 20, -40, 112, 24, 58, { side: '#E9B46A', icing: '#F58FA9', shadow: false }); c.restore();
    oval(c, 240, 1918, 18, 18, '#C81E46');
    // A jelly that can't keep still
    const w = Math.sin(T * 7) * 12; oval(c, 620, 2062, 150, 30, '#FFFFFF');
    c.fillStyle = 'rgba(226,60,110,.85)'; c.beginPath(); c.moveTo(500, 2056); c.quadraticCurveTo(510 + w, 1930, 560 + w, 1900); c.quadraticCurveTo(620 + w * 1.4, 1868, 680 + w, 1900); c.quadraticCurveTo(730 + w, 1930, 740, 2056); c.quadraticCurveTo(620, 2086, 500, 2056); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 12; c.lineCap = 'round'; for (const d of [-62, 0, 62]) { c.beginPath(); c.moveTo(620 + d * 1.35, 2036); c.quadraticCurveTo(620 + d * 1.1 + w * .6, 1960, 620 + d * .6 + w, 1918); c.stroke(); }
    // A loaf that came out as charcoal
    c.fillStyle = '#C98F54'; rr(c, 830, 2050, 280, 26, 10); c.fill();
    c.fillStyle = '#2E2428'; c.beginPath(); c.moveTo(860, 2052); c.quadraticCurveTo(840, 1946, 910, 1946); c.quadraticCurveTo(970, 1916, 1030, 1946); c.quadraticCurveTo(1100, 1946, 1080, 2052); c.fill();
    c.strokeStyle = '#5E4A48'; c.lineWidth = 10; for (const d of [920, 970, 1020]) { c.beginPath(); c.moveTo(d - 16, 1996); c.lineTo(d + 16, 1960); c.stroke(); }
    smoke(c, 965, 1930, T, 6, 46, 330);
  }
  function range(c, T) {
    smoke(c, 4010, 1500, T, 10, 120, 900, 'rgba(110,96,104,');
    // A cream enamel range on little feet, hood above
    poly(c, '#8E1F42', 3700, 1480, 3800, 1300, 4340, 1300, 4440, 1480); c.fillStyle = '#B02C52'; c.fillRect(3700, 1470, 740, 46); c.fillStyle = BUTTER; c.fillRect(3700, 1508, 740, 10);
    c.fillStyle = 'rgba(40,10,20,.3)'; oval(c, 4070, 2400, 470, 34, 'rgba(40,10,20,.3)');
    c.fillStyle = '#4A3A40'; for (const x of [3690, 4400]) c.fillRect(x, 2330, 50, 62);
    c.fillStyle = '#EBD9B8'; rr(c, 3640, 1760, 860, 590, 34); c.fill(); c.fillStyle = '#FFF3DA'; rr(c, 3650, 1760, 840, 560, 30); c.fill();
    c.fillStyle = '#4A3A40'; rr(c, 3620, 1730, 900, 48, 16); c.fill();
    // Pans, one boiling over
    c.fillStyle = '#C9764A'; rr(c, 3720, 1620, 200, 112, 18); c.fill(); c.fillStyle = '#E59A68'; c.fillRect(3732, 1636, 22, 84); c.fillStyle = '#5E4534'; rr(c, 3900, 1646, 150, 24, 12); c.fill();
    const lid = Math.abs(Math.sin(T * 8)) * 16; c.fillStyle = '#4AA3C8'; rr(c, 4200, 1580, 230, 152, 20); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(4220, 1600, 22, 110);
    for (let i = 0; i < 9; i++) oval(c, 4212 + i * 26, 1584 + Math.sin(T * 5 + i) * 6, 22, 18, CREAM); oval(c, 4210, 1640 + (T * 40) % 60, 13, 30, CREAM);
    c.save(); c.translate(4315, 1560 - lid); c.rotate(Math.sin(T * 8) * .05); oval(c, 0, 0, 118, 20, '#2F7FA8'); oval(c, 0, -20, 20, 14, '#2F7FA8'); c.restore();
    // Doors: one with a glow behind the glass, one that definitely shouldn't be glowing like that
    const glow = .7 + .3 * Math.sin(T * 6) * Math.sin(T * 2.3);
    for (const [x, hot] of [[3690, 0], [4090, 1]]) {
      c.fillStyle = '#D8C49E'; rr(c, x, 1860, 360, 400, 22); c.fill(); c.fillStyle = '#2E1A20'; rr(c, x + 34, 1950, 292, 240, 18); c.fill();
      c.save(); rr(c, x + 34, 1950, 292, 240, 18); c.clip();
      if (hot) for (let i = 0; i < 5; i++) { const fx = x + 60 + i * 60, fh = 130 + 60 * Math.sin(T * 7 + i * 2); c.fillStyle = i % 2 ? '#FFC93C' : '#FF7A2E'; c.beginPath(); c.moveTo(fx - 46, 2195); c.quadraticCurveTo(fx - 40, 2195 - fh * .6, fx, 2195 - fh); c.quadraticCurveTo(fx + 40, 2195 - fh * .6, fx + 46, 2195); c.fill(); }
      else { c.fillStyle = `rgba(255,160,60,${.55 * glow})`; c.fillRect(x, 1940, 400, 260); for (const d of [90, 180, 270]) { oval(c, x + d, 2120, 34, 24, '#B9743A'); c.fillStyle = '#7E4E26'; c.fillRect(x + 44, 2142, 280, 8); } }
      c.restore();
      c.fillStyle = '#C9CDD2'; rr(c, x + 40, 1894, 280, 24, 12); c.fill();
    }
    c.fillStyle = BERRY; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(3760 + i * 124, 1816, 24, 0, 7); c.fill(); }
    if (glow > .8) oval(c, 4270, 2250, 420, 260, 'rgba(255,140,50,.12)');
  }

  // ---------- the cake ----------
  // From the bottom up: the y of each tier's top, its half-width, and its flavour
  const TIERS = [
    { y: 1960, r: 640, side: '#F3A9BE', icing: '#FFF8EC', dots: '#D63E66' }, { y: 1650, r: 505, side: '#8FCFE8', icing: '#FFF8EC', dots: '#FFFFFF' },
    { y: 1360, r: 390, side: '#FFD979', icing: '#F58FA9', dots: '#FFFFFF' }, { y: 1090, r: 290, side: '#8A5232', icing: '#FFF8EC', dots: '#FFC93C' },
    { y: 830, r: 205, side: '#C9A6E8', icing: '#FFF8EC', dots: '#FFFFFF' }, { y: 592, r: 132, side: '#F48CC0', icing: '#FFF1C4', dots: '#FFFFFF' },
  ];
  const FLAT = .105; // how flat the ellipses are
  function cake(c, T) {
    // A round table under it
    oval(c, TREE.x, 2420, 760, 60, 'rgba(50,20,20,.35)');
    c.fillStyle = '#7A5AA6'; c.beginPath(); c.moveTo(TREE.x - 740, 2300); c.lineTo(TREE.x - 700, 2410); for (let i = 0; i <= 14; i++) c.quadraticCurveTo(TREE.x - 700 + i * 100 - 50, 2450, TREE.x - 700 + i * 100, 2410); c.lineTo(TREE.x + 740, 2300); c.fill();
    oval(c, TREE.x, 2300, 740, 84, '#9474C0'); oval(c, TREE.x, 2286, 690, 74, '#CFE3EC'); oval(c, TREE.x, 2276, 680, 70, '#FFFFFF');
    TIERS.forEach((q, i) => {
      const under = i ? TIERS[i - 1].y : TREE.base;
      Theme.look.tier(c, TREE.x, q.y, q.r, q.r * FLAT, under - q.y + 4, { side: q.side, icing: q.icing, dots: q.dots, drip: .3, shadow: i > 0 });
    });
    // Sugar flowers up one side, and candles that sparkle
    const flowers = [[-520, 1990, 34], [-440, 2014, 26], [-380, 1720, 30], [430, 1690, 34], [366, 1704, 24], [-300, 1390, 28], [270, 1380, 32], [-196, 1112, 26], [150, 1112, 22], [-128, 848, 22], [128, 846, 20]];
    flowers.forEach(([dx, y, r], i) => { const col = ['#FF8F4A', '#D63E66', '#FFC93C', '#7C8CF0'][i % 4]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + i; oval(c, TREE.x + dx + Math.cos(a) * r * .62, y + Math.sin(a) * r * .55, r * .46, r * .42, shade(col, k % 2 ? .15 : 0)); } oval(c, TREE.x + dx, y, r * .34, r * .32, '#FFF3B0'); });
    for (let i = 0; i < 26; i++) { const row = TIERS[i % 6], a = ((i * .618) % 1) * 2 - 1, y = row.y + 60 + ((i * 37) % 120), on = .5 + .5 * Math.sin(T * 3 + i * 2.1); c.globalAlpha = on * .9; const x = TREE.x + a * row.r * .86, s = 9 + (i % 3) * 4; poly(c, '#FFFFFF', x, y - s, x + s * .28, y - s * .28, x + s, y, x + s * .28, y + s * .28, x, y + s, x - s * .28, y + s * .28, x - s, y, x - s * .28, y - s * .28); }
    c.globalAlpha = 1;
  }
  // The other toppers stand on the front of the two lowest ledges: [tier, how far across, -1 to 1]
  const SPOTS = [[1, 0], [0, -.42], [0, .42], [1, -.72], [1, .72], [0, .85], [0, -.85], [0, 0]];
  function losers(c, list, art, T) {
    const spots = SPOTS.slice(0, list.length).map((p, i) => [p, list[i], i]).sort((a, b) => b[0][0] - a[0][0]);
    for (const [[tier, across], e, i] of spots) {
      const d = art.get(e.drawing); if (!d) continue;
      const q = TIERS[tier], x = TREE.x + across * q.r * .93, y = q.y + q.r * FLAT * .86 * Math.sqrt(1 - across * across * .9), o = Art.ornament(d.ops), s = 236 / Math.max(o.w, o.h);
      c.save(); c.translate(x, y + 5); c.rotate(Math.sin(T * 1.5 + i * 1.3) * .035);
      c.drawImage(o.canvas, -o.ax * s, -o.ay * s, o.w * s, o.h * s); c.restore();
      dollop(c, x, y + 4, 26);
    }
  }
  function dollop(c, x, y, r) { oval(c, x, y + r * .22, r * 1.1, r * .5, 'rgba(120,50,80,.25)'); oval(c, x, y, r, r * .46, '#FFFFFF'); oval(c, x - r * .3, y - r * .1, r * .4, r * .16, 'rgba(255,255,255,.9)'); }

  // ---------- the goose ----------
  function goose(c, x, y, T) {
    const step = Math.sin(T * 9);
    c.save(); c.translate(x, y - Math.abs(step) * 10); c.rotate(step * .04); c.scale(1.35, 1.35);
    c.strokeStyle = '#E8862E'; c.lineWidth = 13; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 22, 60); c.lineTo(s * 22 + step * s * 26, 118); c.lineTo(s * 22 + step * s * 26 + 26, 118); c.stroke(); }
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(-150, -42); c.quadraticCurveTo(-90, -70, -20, -62); c.quadraticCurveTo(78, -66, 96, 0); c.quadraticCurveTo(80, 82, -20, 78); c.quadraticCurveTo(-110, 74, -150, -42); c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 42; c.beginPath(); c.moveTo(66, -10); c.quadraticCurveTo(122, -80, 92, -166); c.stroke(); oval(c, 100, -178, 38, 30, '#FFFFFF');
    c.fillStyle = '#DDE7EC'; c.beginPath(); c.moveTo(-94, -20); c.quadraticCurveTo(0, -52, 40, 0); c.quadraticCurveTo(0, 54, -60, 36); c.fill();
    // The baguette
    c.save(); c.translate(150, -160); c.rotate(-.22); c.fillStyle = '#A8682E'; rr(c, -90, -24, 250, 46, 23); c.fill(); c.fillStyle = '#DDA055'; rr(c, -90, -26, 250, 38, 19); c.fill(); c.strokeStyle = '#F7D9A0'; c.lineWidth = 8; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-54 + i * 44, -16); c.lineTo(-34 + i * 44, 2); c.stroke(); } c.restore();
    poly(c, '#E8862E', 128, -196, 182, -178, 126, -160); c.fillStyle = INK; c.beginPath(); c.arc(108, -186, 6, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(94, -202); c.lineTo(114, -196); c.stroke();
    c.restore();
  }

  // ---------- the table and the champion ----------
  function table(c) {
    const l = 1240, r = 2800;
    c.fillStyle = 'rgba(40,10,20,.25)'; c.fillRect(l - 20, TABLE + 60, r - l + 40, 900);
    // Gingham, butter and white, falling to the floor
    const drop = TABLE + 68; c.fillStyle = CREAM; c.fillRect(l, drop, r - l, 700);
    c.save(); c.beginPath(); c.rect(l, drop, r - l, 700); c.clip(); c.fillStyle = 'rgba(79,163,200,.42)'; for (let i = 0; i < 32; i++) c.fillRect(l + i * 52, drop, 26, 700); for (let j = 0; j < 14; j++) c.fillRect(l, drop + j * 52, r - l, 26); c.restore();
    for (let i = 1; i < 9; i++) { const x = l + i * (r - l) / 9; const g = c.createLinearGradient(x - 30, 0, x + 30, 0); g.addColorStop(0, 'rgba(60,20,40,0)'); g.addColorStop(.5, 'rgba(60,20,40,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - 30, drop, 60, 700); }
    // The top, in perspective
    c.fillStyle = CREAM; c.beginPath(); c.moveTo(l, drop); c.lineTo(l + 60, TABLE - 30); c.lineTo(r - 60, TABLE - 30); c.lineTo(r, drop); c.fill();
    c.save(); c.clip(); for (let i = 0; i < 32; i++) poly(c, 'rgba(79,163,200,.42)', l + i * 52, drop, l + i * 52 + 26, drop, l + 60 + (i * 52 + 26) * .923, TABLE - 30, l + 60 + i * 52 * .923, TABLE - 30); c.fillStyle = 'rgba(79,163,200,.42)'; for (const [a, h] of [[-24, 12], [2, 17], [36, 22]]) c.fillRect(l, TABLE + a, r - l, h); c.restore();
    c.strokeStyle = BERRY; c.lineWidth = 7; c.beginPath(); c.moveTo(l, drop); c.lineTo(r, drop); c.stroke();
  }
  function tray(c) {
    c.fillStyle = 'rgba(50,15,30,.32)'; c.beginPath(); c.ellipse(2020, TRAY_Y + 52, 690, 40, 0, 0, 7); c.fill();
    // A dark, well-used baking sheet lined with paper
    c.fillStyle = '#3E4653'; rr(c, 1340, TRAY_Y - 34, 1360, 92, 26); c.fill(); c.fillStyle = '#5A6575'; rr(c, 1350, TRAY_Y - 34, 1340, 76, 22); c.fill();
    c.fillStyle = '#F2E2C0'; c.beginPath(); c.moveTo(1392, TRAY_Y + 30); c.lineTo(1404, TRAY_Y - 26); for (let i = 0; i <= 24; i++) c.lineTo(1404 + i * 51.3, TRAY_Y - 26 - (i % 2) * 5); c.lineTo(2648, TRAY_Y + 30); c.fill();
    c.fillStyle = 'rgba(180,120,50,.25)'; for (const [x, w] of [[1500, 50], [1770, 70], [2200, 60], [2490, 80]]) { c.beginPath(); c.ellipse(x, TRAY_Y + 6, w, 9, 0, 0, 7); c.fill(); }
    for (const x of [1322, 2700]) { c.fillStyle = BERRY; rr(c, x - 34, TRAY_Y - 24, 68, 66, 20); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 20, TRAY_Y - 14, 10, 44); } // oven-glove grips
  }
  // A striped shirt sleeve rolled to the elbow, from (x, y), len long, at angle a from straight down
  function arm(c, x, y, len, a, k) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = '#F2C9A0'; rr(c, -34 * k, len * .45, 68 * k, len * .58, 30 * k); c.fill();
    c.fillStyle = CREAM; rr(c, -54 * k, -46 * k, 108 * k, len * .6 + 46 * k, 46 * k); c.fill();
    c.save(); c.clip(); c.fillStyle = '#4AA3C8'; for (let i = -1; i < 9; i++) c.fillRect(-60 * k, i * 44 * k, 120 * k, 17 * k); c.fillStyle = 'rgba(60,20,60,.14)'; c.fillRect(18 * k, -60 * k, 60 * k, len); c.restore();
    c.fillStyle = shade(CREAM, -.06); rr(c, -60 * k, len * .55, 120 * k, 34 * k, 14 * k); c.fill(); c.strokeStyle = 'rgba(60,20,60,.2)'; c.lineWidth = 3 * k; c.stroke();
    c.restore();
  }
  function wear(c, ap, x, top, k, raise) {
    const len = 350 * k, hands = [];
    // Shoulders and shirt
    c.fillStyle = CREAM; c.beginPath(); c.moveTo(x - 60, top - 8); c.quadraticCurveTo(x - 215, top + 4, x - 222, top + 110); c.lineTo(x - 206, top + 660); c.lineTo(x + 206, top + 660); c.lineTo(x + 222, top + 110); c.quadraticCurveTo(x + 215, top + 4, x + 60, top - 8); c.quadraticCurveTo(x, top + 46, x - 60, top - 8); c.fill();
    c.save(); c.clip(); c.fillStyle = '#4AA3C8'; for (let i = 0; i < 13; i++) c.fillRect(x - 240, top + 20 + i * 55, 480, 21); c.restore();
    [[-1, 0.32], [1, raise]].forEach(([side, ang]) => {
      const px = x + side * 178, py = top + 62, a = -ang * side;
      arm(c, px, py, len, a, k); hands.push({ x: px - Math.sin(a) * len, y: py + Math.cos(a) * len - 14 });
    });
    if (ap) Theme.look.drawApron(c, ap, x, top + 34, k * .9);
    else { c.fillStyle = '#2F7FA8'; rr(c, x - 170, top + 60, 340, 640, 40); c.fill(); }
    // The collar sits over the strap
    poly(c, '#FFFFFF', x - 66, top - 16, x - 2, top + 30, x - 48, top + 62, x - 92, top + 8); poly(c, '#FFFFFF', x + 66, top - 16, x + 2, top + 30, x + 48, top + 62, x + 92, top + 8);
    return hands;
  }
  function hat(c, hx, hy) {
    // Curls under a tall, floppy baker's hat with a proud rosette
    for (const [dx, dy, r] of [[-104, -34, 34], [-116, 4, 24], [104, -34, 34], [116, 4, 24]]) oval(c, hx + dx, hy + dy, r, r, '#B0522A');
    for (const [dx, dy, r, col] of [[-72, -196, 74, '#EADFD0'], [80, -200, 76, '#EADFD0'], [0, -226, 92, '#F4ECDF'], [-66, -204, 66, '#FFFFFF'], [72, -210, 66, '#FFFFFF'], [4, -238, 78, '#FFFFFF']]) oval(c, hx + dx, hy + dy, r, r * .92, col);
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(hx - 112, hy - 60); c.lineTo(hx - 104, hy - 176); c.lineTo(hx + 104, hy - 176); c.lineTo(hx + 112, hy - 60); c.quadraticCurveTo(hx, hy - 88, hx - 112, hy - 60); c.fill();
    c.strokeStyle = 'rgba(120,80,100,.22)'; c.lineWidth = 6; c.lineCap = 'round'; for (const d of [-64, -22, 22, 64]) { c.beginPath(); c.moveTo(hx + d, hy - 98); c.lineTo(hx + d * .96, hy - 176); c.stroke(); }
    c.fillStyle = BERRY; c.beginPath(); c.moveTo(hx - 114, hy - 56); c.quadraticCurveTo(hx, hy - 86, hx + 114, hy - 56); c.lineTo(hx + 112, hy - 86); c.quadraticCurveTo(hx, hy - 116, hx - 112, hy - 86); c.fill();
  }
  function plaque(c, name, title) {
    // A wooden spoon sign
    c.fillStyle = 'rgba(60,20,20,.3)'; rr(c, -258, -84, 540, 192, 40); c.fill();
    c.fillStyle = '#A8682E'; rr(c, -270, -98, 540, 194, 40); c.fill(); c.fillStyle = '#E8B878'; rr(c, -262, -98, 524, 182, 36); c.fill();
    c.strokeStyle = BERRY; c.lineWidth = 7; c.setLineDash([18, 12]); rr(c, -244, -80, 488, 146, 26); c.stroke(); c.setLineDash([]);
    text(c, name, 0, 6, 78, '#fff', { max: 450, stroke: [PLUM, 14] });
    text(c, title, 0, 52, 40, PLUM, { f: 'hand', max: 450 });
  }
  function sleeve(c, ap, tx, y) { arm(c, tx, y - 560, 590, 0, 1.15); }

  // Sprinkles rain down on the winner
  const bits = Array.from({ length: 150 }, (_, i) => ({ x: (i * 97.13) % 1600, y: (i * 53.7) % 900, v: 70 + (i % 7) * 20, l: 9 + (i % 4) * 3, col: ['#F0566E', BUTTER, '#4FB3E8', '#9BCB3C', '#B07BE0', '#FFFFFF'][i % 6] }));
  function weather(c, T, amount) {
    c.lineCap = 'round'; c.lineWidth = 7; c.globalAlpha = Math.min(1, amount * 1.1);
    for (const f of bits) { const y = (f.y + T * f.v) % 940 - 20, x = f.x + Math.sin(T + f.y) * 16, a = T * 2 + f.x; c.strokeStyle = f.col; c.beginPath(); c.moveTo(x - Math.cos(a) * f.l, y - Math.sin(a) * f.l); c.lineTo(x + Math.cos(a) * f.l, y + Math.sin(a) * f.l); c.stroke(); }
    c.globalAlpha = 1;
  }

  Theme.add('classic', { finale: {
    behind(c, T) {
      hall(c, T);
      range(c, T);
      for (let i = 0; i < 8; i++) villager(c, 60 + i * 176, 1770 + (i % 2) * 46, i, T);
      rivals(c, T);
      for (let i = 0; i < 2; i++) villager(c, 4590 + i * 190, 1850 + i * 40, i + 9, T);
    },
    centre: cake, losers,
    front(c, T) { goose(c, 3200 + ((T * 150) % 2300), 2500, T); },
    table, tray, wear, hat, plaque, sleeve, weather,
    // The stick stands in the middle of the top tier, whatever the drawing's shape
    seat: (o, s) => ({ dx: -o.ax * s, icing: (c, x, y) => dollop(c, x, y - 6, 34) }),
    crumb: '#D79A52',
  } });
})();
