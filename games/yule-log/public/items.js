// What the item drawings share, for the TV and the phone: helpers, sizes and icons. The drawings
// themselves are in items-classic.js and items-christmas.js, one per item id and theme. Each one draws
// into a canvas context whose origin is the centre of the item, inside a box of about 200×200.
// SIZES[id] is [width, height] in those units, used by the TV for landing and burning, so a drawing has
// to fit the same box in every theme. lib/catalog.js must have a matching id for each drawing.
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

  // Drawings that are the same in both themes
  const both = {};

  both.doodle = (g, t, extra = {}) => {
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

  both.fireworks = (g) => {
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

  // A handwritten letter with a stamp on it. look: { paper, ink, hello, empty, stamps, under }, where
  // under(g) draws on the empty page.
  function letter(g, extra, look) {
    g.save(); g.rotate(-0.05);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
    rr(g, -85, -105, 170, 210, 4); fill(g, look.paper); g.shadowBlur = 0;
    for (let y = -70; y < 100; y += 18) line(g, [-72, y, 72, y], 'rgba(80,120,200,.25)', 1.5);
    line(g, [-58, -100, -58, 102], 'rgba(220,80,80,.35)', 1.5);
    look.under?.(g);
    g.fillStyle = look.ink; g.font = '19px YuleHand, "Comic Sans MS", cursive'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    // Players often start with their own greeting
    if (!/^\s*dear\b/i.test(extra.text || '')) g.fillText(look.hello, -52, -78);
    const words = String(extra.text || look.empty).split(/\s+/);
    let row = '', y = -56; g.font = '17px YuleHand, "Comic Sans MS", cursive';
    for (const w of words) {
      const test = row ? row + ' ' + w : w;
      if (g.measureText(test).width > 128 && row) { g.fillText(row, -52, y); row = w; y += 18; if (y > 96) break; } else row = test;
    }
    if (y <= 96) g.fillText(row, -52, y);
    if (extra.verdict) {
      const stamp = look.stamps[extra.verdict];
      g.save(); g.translate(20, 62); g.rotate(-0.28);
      g.strokeStyle = g.fillStyle = stamp.color; g.lineWidth = 5;
      rr(g, -62, -22, 124, 44, 8); g.stroke();
      g.font = '26px YuleCut, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(stamp.text, 0, 2, 112);
      g.restore();
    }
    g.restore();
  }

  // size: [w, h] of the drawing; mass: how it lands (heavier sinks into the logs and bounces less)
  const SIZES = {
    fruitcake: { size: [190, 120], mass: 3 }, sweater: { size: [230, 170], mass: 1 }, candycane: { size: [110, 200], mass: 0.6 },
    coal: { size: [150, 125], mass: 2.5 }, chestnuts: { size: [175, 175], mass: 1.5 }, tinsel: { size: [210, 120], mass: 0.4 },
    receipt: { size: [110, 195], mass: 0.3 }, mistletoe: { size: [120, 170], mass: 0.5 }, letter: { size: [175, 215], mass: 0.3 },
    doodle: { size: [205, 205], mass: 0.3 }, gingerbread: { size: [200, 195], mass: 1 }, snowglobe: { size: [165, 195], mass: 2.5 },
    santa: { size: [125, 210], mass: 2 }, reindeer: { size: [195, 200], mass: 1.5 }, photo: { size: [205, 175], mass: 0.3 },
    lights: { size: [180, 150], mass: 0.8 }, eggnog: { size: [105, 210], mass: 1.5 }, fireworks: { size: [195, 200], mass: 2.2 },
    snowman: { size: [190, 240], mass: 1.5 }, elf: { size: [200, 210], mass: 1 }, inflatable: { size: [115, 230], mass: 0.4 },
    tree: { size: [200, 220], mass: 2 },
  };

  // Draws an item into a canvas element sized to fit (for catalog and mailbox icons)
  function icon(canvas, theme, id, extra) {
    const size = SIZES[id]?.size;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!size) return;
    const s = Math.min(w / (size[0] + 20), h / (size[1] + 20));
    g.translate(w / 2, h / 2); g.scale(s, s);
    art[theme][id](g, 0, extra || {});
  }

  const art = {}; // theme → item id → draw(g, t, extra), filled in by items-<theme>.js
  window.YULE = { SIZES, INKS, icon, art, both, H: { TAU, rr, circ, fill, stroke, line, eyes, letter } };
})();
