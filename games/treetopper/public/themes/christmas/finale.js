// The Christmas finale's scenery: a living room with a fire, the tree the camera climbs, and a table
// with a runner. finale.js has the camera, the story and what both themes share.
(() => {
  const CREAM = '#FFF6E4', RED = '#C8102E', GOLD = '#F2C230', INK = '#2A1A10';
  const { text } = window.Scene, { TABLE, TRAY_Y, TREE } = window.Finale;

  function room(c) {
    const g = c.createLinearGradient(0, 0, 0, 2400); g.addColorStop(0, '#2E1014'); g.addColorStop(1, '#5A1E22');
    c.fillStyle = g; c.fillRect(-200, -200, 5200, 2700);
    c.fillStyle = 'rgba(255,220,180,.04)'; for (let i = 0; i < 4800; i += 160) c.fillRect(i, 0, 64, 2400);
    // Window
    c.fillStyle = '#2A1408'; c.fillRect(460, 560, 680, 1160);
    const sky = c.createLinearGradient(0, 600, 0, 1700); sky.addColorStop(0, '#081530'); sky.addColorStop(1, '#25406E');
    c.fillStyle = sky; c.fillRect(500, 600, 600, 1080);
    c.fillStyle = '#FFF8D0'; c.beginPath(); c.arc(930, 760, 60, 0, 7); c.fill();
    c.fillStyle = '#E8F0FF'; c.beginPath(); c.moveTo(500, 1680); c.quadraticCurveTo(800, 1560, 1100, 1640); c.lineTo(1100, 1680); c.fill();
    c.fillStyle = '#2A1408'; c.fillRect(790, 600, 24, 1080); c.fillRect(500, 1130, 600, 24);
    c.fillStyle = '#F0F4FF'; c.fillRect(440, 1700, 720, 40);
    // Picture frame
    c.fillStyle = '#B8860B'; c.fillRect(1500, 700, 380, 300); c.fillStyle = '#20384A'; c.fillRect(1530, 730, 320, 240);
    c.fillStyle = '#E8F0FF'; c.beginPath(); c.moveTo(1530, 970); c.lineTo(1640, 820); c.lineTo(1720, 900); c.lineTo(1780, 840); c.lineTo(1850, 970); c.fill();
    // Fireplace with stockings
    c.fillStyle = '#7C7469'; c.fillRect(3660, 1480, 820, 900);
    for (let r = 0; r < 9; r++) for (let i = 0; i < 5; i++) { c.fillStyle = (r + i) % 2 ? '#8F877B' : '#6E675D'; c.fillRect(3670 + i * 162 + (r % 2) * 40, 1490 + r * 98, 150, 88); }
    c.fillStyle = '#4A2A16'; c.fillRect(3620, 1430, 900, 70);
    c.fillStyle = '#140A06'; c.fillRect(3830, 1880, 480, 500);
    ['#C8102E', '#2E8B57', '#1D3E8A', '#C8102E'].forEach((col, i) => { const sx = 3700 + i * 200; c.fillStyle = '#F4EEDC'; c.fillRect(sx, 1500, 110, 50); c.fillStyle = col; c.fillRect(sx + 10, 1550, 90, 170); c.beginPath(); c.ellipse(sx + 90, 1720, 80, 50, 0, 0, 7); c.fill(); });
    // Garland on the mantel
    c.strokeStyle = '#1E5A36'; c.lineWidth = 40; c.beginPath(); c.moveTo(3620, 1440); for (let i = 1; i <= 6; i++) c.quadraticCurveTo(3620 + i * 150 - 75, 1530, 3620 + i * 150, 1440); c.stroke();
    // Floor
    const fl = c.createLinearGradient(0, 2380, 0, 2700); fl.addColorStop(0, '#5A3420'); fl.addColorStop(1, '#2E1A10');
    c.fillStyle = fl; c.fillRect(-200, 2380, 5200, 520);
    c.fillStyle = '#2A120C'; c.fillRect(-200, 2360, 5200, 30);
  }
  function fire(c, T) {
    for (const [w, h, col, q] of [[200, 330, '#EE8A2A', 5], [120, 190, '#FFD34A', 7]]) {
      c.save(); c.translate(4070, 2380); c.scale(1, .88 + .1 * Math.sin(T * q) + .05 * Math.sin(T * q * 2.7));
      c.fillStyle = col; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(-w * .9, -h * .6, -w * .3, -h * .5); c.quadraticCurveTo(-w * .1, -h * .8, 0, -h); c.quadraticCurveTo(w * .2, -h * .6, w * .5, -h * .7); c.quadraticCurveTo(w, -h * .4, w, 0); c.fill(); c.restore();
    }
    const glow = c.createRadialGradient(4070, 2250, 50, 4070, 2250, 1400); glow.addColorStop(0, 'rgba(255,150,60,.3)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
    c.fillStyle = glow; c.fillRect(2600, 900, 2400, 1800);
  }

  // ---------- the tree ----------
  const TIERS = 7;
  function tierPath(i) {
    const { x, tip, base, half } = TREE, h = (base - tip) / TIERS;
    const top = tip + i * h * .82, bottom = tip + (i + 1) * h + h * .25, w = half * (.25 + .75 * (i + 1) / TIERS);
    const p = new Path2D(); p.moveTo(x, top);
    const n = 6 + i;
    p.lineTo(x + w, bottom);
    for (let j = n; j >= 0; j--) { const bx = x - w + 2 * w * j / n; p.quadraticCurveTo(bx + w / n, bottom + 40, bx, bottom); }
    p.closePath();
    return p;
  }
  let tiers = null;
  function tree(c, T) {
    tiers ||= Array.from({ length: TIERS }, (_, i) => tierPath(i));
    const { x, base } = TREE;
    c.fillStyle = '#4A2A16'; c.fillRect(x - 60, base - 40, 120, 120);
    c.fillStyle = '#8B1A1A'; c.beginPath(); c.moveTo(x - 150, base + 40); c.lineTo(x + 150, base + 40); c.lineTo(x + 120, base + 130); c.lineTo(x - 120, base + 130); c.fill();
    tiers.forEach((p, i) => {
      c.save(); c.translate(0, 18); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill(p); c.restore();
      c.fillStyle = i % 2 ? '#1F6B3A' : '#185A30'; c.fill(p);
      c.save(); c.clip(p); c.fillStyle = 'rgba(120,200,120,.12)'; c.fillRect(TREE.x - 900, 0, 900, 3000); c.restore();
    });
    // Garland and twinkling lights
    c.strokeStyle = '#E3B341'; c.lineWidth = 10; c.setLineDash([2, 22]); c.lineCap = 'round';
    for (let i = 1; i < TIERS; i++) { const y = TREE.tip + (base - TREE.tip) * i / TIERS + 60, w = TREE.half * (.25 + .75 * i / TIERS) * .8; c.beginPath(); c.moveTo(x - w, y - 40); c.quadraticCurveTo(x, y + 60, x + w, y - 10); c.stroke(); }
    c.setLineDash([]);
    const cols = ['#FF4D4D', '#FFD23F', '#4DD87A', '#5AB4FF', '#FF8AD8'];
    for (let i = 0; i < 70; i++) {
      const v = (i * 0.618) % 1, row = (i * 0.377) % 1, y = TREE.tip + 120 + row * (base - TREE.tip - 200), w = TREE.half * ((y - TREE.tip) / (base - TREE.tip)) * .85, lx = x + (v * 2 - 1) * w;
      const on = .5 + .5 * Math.sin(T * 2.3 + i * 1.9);
      c.fillStyle = cols[i % 5]; c.globalAlpha = .35 + .65 * on; c.beginPath(); c.arc(lx, y, 11, 0, 7); c.fill();
      c.globalAlpha = .25 * on; c.beginPath(); c.arc(lx, y, 30, 0, 7); c.fill(); c.globalAlpha = 1;
    }
  }
  const SPOTS = [[2430, 1790], [2660, 1720], [2920, 1780], [3150, 1880], [2530, 2010], [2800, 1990], [3060, 2080], [2300, 2100]];
  function losers(c, list, art, T) {
    list.slice(0, SPOTS.length).forEach((e, i) => {
      const d = art.get(e.drawing); if (!d) return;
      const o = Art.ornament(d.ops), s = 170 / Math.max(o.w, o.h), [x, y] = SPOTS[i], sw = Math.sin(T * 1.3 + i) * .05;
      c.save(); c.translate(x, y); c.rotate(sw);
      c.strokeStyle = '#E3D3A0'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 0); c.stroke();
      c.drawImage(o.canvas, -o.ax * s, -o.ay * s, o.w * s, o.h * s);
      c.restore();
    });
  }
  function presents(c) {
    [[2980, '#1D3E8A', 200], [3200, RED, 160], [3380, '#2E8B57', 230]].forEach(([px, col, h]) => { c.fillStyle = col; c.fillRect(px, 2380 - h, 200, h); c.fillStyle = GOLD; c.fillRect(px + 88, 2380 - h, 24, h); c.fillRect(px, 2380 - h * .55, 200, 20); });
  }

  // ---------- the table and the champion ----------
  function table(c) {
    c.fillStyle = '#8A5A32'; c.beginPath(); c.moveTo(1240, TABLE + 70); c.lineTo(1300, TABLE - 30); c.lineTo(2740, TABLE - 30); c.lineTo(2800, TABLE + 70); c.fill();
    c.fillStyle = '#6B4226'; c.fillRect(1240, TABLE + 70, 1560, 40);
    c.fillStyle = '#5A361E'; c.fillRect(1260, TABLE + 110, 1520, 600);
    c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 8; i++) c.fillRect(1300 + i * 190, TABLE + 120, 8, 600);
    // Red-and-white tablecloth runner
    c.fillStyle = '#F4EEDC'; c.beginPath(); c.moveTo(1500, TABLE + 70); c.lineTo(1530, TABLE - 30); c.lineTo(2510, TABLE - 30); c.lineTo(2540, TABLE + 70); c.lineTo(2540, TABLE + 260); c.lineTo(1500, TABLE + 260); c.fill();
    c.fillStyle = RED; for (let i = 0; i < 10; i++) c.fillRect(1500 + i * 104, TABLE + 230, 52, 30);
  }
  function tray(c) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2020, TRAY_Y + 50, 680, 50, 0, 0, 7); c.fill();
    c.fillStyle = '#9AA3AB'; Art.rr(c, 1360, TRAY_Y - 30, 1320, 90, 24); c.fill();
    c.fillStyle = '#C9D0D6'; Art.rr(c, 1380, TRAY_Y - 22, 1280, 66, 18); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(1400, TRAY_Y - 16, 1240, 6);
  }
  // Puts the sweater on; the right arm is raised by `raise` radians. Returns where the hands are.
  function wear(c, sw, x, top, k, raise) {
    if (sw) return Theme.look.wearSweater(c, sw, x, top, k, [0.32, raise]);
    c.fillStyle = '#B3202A'; Art.rr(c, x - 240, top, 480, 640, 60); c.fill();
    return [{ x: x - 260, y: top + 560 }, { x: x + 320, y: top - 220 }];
  }
  function hat(c, hx, hy) {
    c.fillStyle = RED; c.beginPath(); c.moveTo(hx - 120, hy - 60); c.quadraticCurveTo(hx - 40, hy - 260, hx + 170, hy - 200); c.quadraticCurveTo(hx + 60, hy - 150, hx + 120, hy - 60); c.fill();
    c.fillStyle = '#FFFFFF'; Art.rr(c, hx - 135, hy - 90, 270, 56, 28); c.fill(); c.beginPath(); c.arc(hx + 178, hy - 196, 36, 0, 7); c.fill();
  }
  function plaque(c, name, title) {
    c.fillStyle = 'rgba(0,0,0,.3)'; Art.rr(c, -260, -84, 540, 190, 24); c.fill();
    c.fillStyle = GOLD; Art.rr(c, -270, -96, 540, 190, 24); c.fill();
    c.fillStyle = '#B8860B'; Art.rr(c, -252, -78, 504, 154, 16); c.fill();
    text(c, name, 0, 4, 78, '#fff', { max: 470, stroke: [INK, 8] });
    text(c, title, 0, 60, 40, CREAM, { f: 'hand', max: 470 });
  }
  // The arm that reaches down for the winning cookie, its wrist at (tx, y)
  function sleeve(c, sw, tx, y) {
    if (sw) c.drawImage(sw.sleeve, tx - sw.sleeve.width * .62, y - sw.sleeve.height * 1.25 + 40, sw.sleeve.width * 1.25, sw.sleeve.height * 1.25);
  }

  const flakes = Array.from({ length: 160 }, (_, i) => ({ x: (i * 97.13) % 1600, y: (i * 53.7) % 900, s: 2 + (i % 4), v: 40 + (i % 7) * 12 }));
  function weather(c, T, amount) {
    c.fillStyle = '#fff';
    for (const f of flakes) { const y = (f.y + T * f.v) % 940 - 20, x = f.x + Math.sin(T + f.y) * 20; c.globalAlpha = amount * (.5 + f.s / 8); c.beginPath(); c.arc(x, y, f.s, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }

  Theme.add('christmas', { finale: {
    behind(c, T) { room(c); fire(c, T); }, centre: tree, losers, front: presents, table, tray, wear, hat, plaque, sleeve, weather,
    seat: (o, s) => ({ dx: -o.w * s / 2, icing: null }), // the topper sits centred on the tip
    crumb: '#B8763A',
  } });
})();
