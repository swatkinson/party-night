// The finale: one big living-room scene (4800×2700 world units) and a camera that moves through it.
// Close on the baking tray (round 3's cookies), a hand takes the winner and crunches it off-screen;
// up to the points leader wearing round 2's winning sweater, cookie held high; up the tree past
// round 1's ornaments to the winning ornament, placed on top; then out to the whole room in the snow.
// Everything is a function of t (seconds since the finale began), so a reloaded TV picks up mid-way.
window.Finale = (() => {
  const { text, block } = window.Scene;
  const CREAM = '#FFF6E4', RED = '#C8102E', GOLD = '#F2C230', INK = '#2A1A10';
  const PODIUM = 27;
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) ** 3; };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Where things are
  const TABLE = 2300, TRAY_Y = 2290, CARD_Y = TABLE + 150, PERSON = { x: 1950, top: 1590, k: 1.25 }, TREE = { x: 2760, tip: 560, base: 2260, half: 640 };
  const CRUNCH = [5.9, 6.7, 7.5], PLACED = 21;
  const CAM = [
    [0, 1760, 2366, 1.9], [2.6, 2200, 2366, 1.9], [3.4, 2020, 2366, 1.9], [7.9, 2020, 2366, 1.9],
    [10.4, 2080, 1600, .85], [13.0, 2080, 1600, .85], [15.4, 2800, 1880, 1.0], [17.4, 2800, 1880, 1.0],
    [19.6, 2760, 560, 1.15], [24.0, 2760, 560, 1.15], [26.6, 2400, 1350, 1 / 3], [99, 2400, 1350, 1 / 3],
  ];
  function camera(t) {
    let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= t) i++;
    const [t0, x0, y0, z0] = CAM[i], [t1, x1, y1, z1] = CAM[i + 1], u = smooth((t - t0) / (t1 - t0));
    // Zoom moves in log space so the pull-out doesn't lurch
    return { x: lerp(x0, x1, u), y: lerp(y0, y1, u), z: Math.exp(lerp(Math.log(z0), Math.log(z1), u)) };
  }

  let lastT = -1, crumbs = [];
  function start() { lastT = -1; crumbs = []; Sound.music(true); }
  function cues(t) {
    const crossed = (at) => lastT < at && t >= at;
    if (lastT < 0 && t > 1) Sound.music(true);
    if (crossed(3.0)) Sound.play('whoosh');
    CRUNCH.forEach((at) => { if (crossed(at)) { Sound.play('crunch'); for (let i = 0; i < 26; i++) crumbs.push({ at, x: 2020 + (Math.random() - .5) * 260, y: 2150, vx: (Math.random() - .5) * 160, vy: Math.random() * -120, r: 3 + Math.random() * 7, rot: Math.random() * 6 }); } });
    if (crossed(9)) Sound.play('chime');
    if (crossed(15.2)) Sound.play('sparkle');
    if (crossed(PLACED)) { Sound.play('fanfare'); Sound.play('sparkle', .3); }
    if (crossed(PODIUM)) Sound.play('tada');
    lastT = t;
  }

  // ---------- the room ----------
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
  function ornaments(c, losers, art, T) {
    losers.slice(0, SPOTS.length).forEach((e, i) => {
      const d = art.get(e.drawing); if (!d) return;
      const o = Art.ornament(d.ops), s = 170 / Math.max(o.w, o.h), [x, y] = SPOTS[i], sw = Math.sin(T * 1.3 + i) * .05;
      c.save(); c.translate(x, y); c.rotate(sw);
      c.strokeStyle = '#E3D3A0'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 0); c.stroke();
      c.drawImage(o.canvas, -o.ax * s, -o.ay * s, o.w * s, o.h * s);
      c.restore();
    });
  }
  function topper(c, e, art, t, T) {
    const d = e && art.get(e.drawing); if (!d) return;
    const o = Art.ornament(d.ops), s = 300 / Math.max(o.w, o.h), drop = 1 - ease((t - 19) / 2), y = TREE.tip + 40 - o.h * s * .5 - drop * 900;
    if (t < 18.6) return;
    const placed = t >= PLACED;
    if (placed) {
      const a = t - PLACED, R = 380 + 40 * Math.sin(T * 2);
      c.save(); c.translate(TREE.x, y); c.rotate(T * .2);
      for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillStyle = `rgba(255,230,140,${.18 * Math.min(1, a)})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -R * 1.6); c.lineTo(40, -R * 1.6); c.fill(); }
      c.restore();
      const g = c.createRadialGradient(TREE.x, y, 20, TREE.x, y, R); g.addColorStop(0, `rgba(255,240,170,${.7 * Math.min(1, a)})`); g.addColorStop(1, 'rgba(255,240,170,0)');
      c.fillStyle = g; c.beginPath(); c.arc(TREE.x, y, R, 0, 7); c.fill();
    }
    c.drawImage(o.canvas, TREE.x - o.w * s / 2, y - o.h * s / 2, o.w * s, o.h * s);
    if (placed) for (let i = 0; i < 14; i++) { const a = T * 1.5 + i * .45, r = 200 + 60 * Math.sin(T * 3 + i); c.globalAlpha = .5 + .5 * Math.sin(T * 5 + i * 2); TV.star(TREE.x + Math.cos(a) * r, y + Math.sin(a) * r * .8, 14 + (i % 3) * 6, i % 2 ? '#FFF3B0' : GOLD); c.globalAlpha = 1; }
  }

  // ---------- the table, the tray and the cookies ----------
  function trayLayout(n) { const step = Math.min(175, 1150 / Math.max(1, n)); return Array.from({ length: n }, (_, i) => 2020 + (i - (n - 1) / 2) * step); }
  function table(c) {
    c.fillStyle = '#8A5A32'; c.beginPath(); c.moveTo(1240, TABLE + 70); c.lineTo(1300, TABLE - 30); c.lineTo(2740, TABLE - 30); c.lineTo(2800, TABLE + 70); c.fill();
    c.fillStyle = '#6B4226'; c.fillRect(1240, TABLE + 70, 1560, 40);
    c.fillStyle = '#5A361E'; c.fillRect(1260, TABLE + 110, 1520, 600);
    c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 8; i++) c.fillRect(1300 + i * 190, TABLE + 120, 8, 600);
    // Red-and-white tablecloth runner
    c.fillStyle = '#F4EEDC'; c.beginPath(); c.moveTo(1500, TABLE + 70); c.lineTo(1530, TABLE - 30); c.lineTo(2510, TABLE - 30); c.lineTo(2540, TABLE + 70); c.lineTo(2540, TABLE + 260); c.lineTo(1500, TABLE + 260); c.fill();
    c.fillStyle = RED; for (let i = 0; i < 10; i++) c.fillRect(1500 + i * 104, TABLE + 230, 52, 30);
  }
  function tray(c, cookies, art, t, xs, winIdx) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(2020, TRAY_Y + 50, 680, 50, 0, 0, 7); c.fill();
    c.fillStyle = '#9AA3AB'; Art.rr(c, 1360, TRAY_Y - 30, 1320, 90, 24); c.fill();
    c.fillStyle = '#C9D0D6'; Art.rr(c, 1380, TRAY_Y - 22, 1280, 66, 18); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(1400, TRAY_Y - 16, 1240, 6);
    cookies.forEach((e, i) => {
      if (i === winIdx) return;
      const d = art.get(e.drawing); if (!d) return;
      c.drawImage(Art.cookie(d.ops, d.shape), xs[i] - 85, TRAY_Y - 120, 170, 170);
      Scene.card(c, e.label, xs[i], CARD_Y, 150);
    });
  }
  function winnerCookie(c, e, art, t, xs, winIdx) {
    const d = e && art.get(e.drawing); if (!d) return null;
    const bites = CRUNCH.filter((at) => t >= at).length, cv = Art.cookie(d.ops, d.shape, { bites });
    return { cv, d, bites, x: xs[winIdx] };
  }

  // ---------- the champion ----------
  function person(c, sw, cookie, t, T, leader) {
    const { x, top, k } = PERSON;
    // Legs behind the table
    c.fillStyle = '#26304A'; c.fillRect(x - 170, top + 600, 150, 300); c.fillRect(x + 20, top + 600, 150, 300);
    // Neck and head, wearing a hat
    const hx = x, hy = top - 120, chew = t > 9 && t < 14 ? Math.abs(Math.sin(T * 9)) : 0;
    c.fillStyle = '#E8B48A'; c.fillRect(x - 40, top - 40, 80, 70);
    let hands = [];
    if (sw) {
      const raise = t < 8 ? 3.0 : lerp(3.0, 2.5, ease((t - 8) / 2)) + Math.sin(T * 2) * .04;
      hands = Art.wearSweater(c, sw, x, top, k, [0.32, raise]);
    } else {
      c.fillStyle = '#B3202A'; Art.rr(c, x - 240, top, 480, 640, 60); c.fill();
      hands = [{ x: x - 260, y: top + 560 }, { x: x + 320, y: top - 220 }];
    }
    for (const h of hands) { c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(h.x, h.y + 20, 40, 0, 7); c.fill(); }
    // The bitten cookie, held high
    if (cookie && t >= 7.9) { const h = hands[1], s = 230; c.save(); c.translate(h.x, h.y - 40); c.rotate(-.15 + Math.sin(T * 2) * .05); c.drawImage(cookie.cv, -s / 2, -s * .75, s, s); c.restore(); c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(h.x - 26, h.y + 4, 22, 0, 7); c.arc(h.x + 22, h.y + 2, 22, 0, 7); c.fill(); }
    c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(hx, hy, 118, 0, 7); c.fill();
    c.beginPath(); c.arc(hx - 116, hy + 10, 26, 0, 7); c.arc(hx + 116, hy + 10, 26, 0, 7); c.fill();
    c.fillStyle = 'rgba(230,90,90,.45)'; c.beginPath(); c.arc(hx - 62, hy + 32, 24, 0, 7); c.arc(hx + 62, hy + 32, 24, 0, 7); c.fill();
    const blink = (T % 4) < .12;
    c.fillStyle = INK;
    if (blink) { c.fillRect(hx - 52, hy - 8, 30, 6); c.fillRect(hx + 22, hy - 8, 30, 6); } else { c.beginPath(); c.arc(hx - 38, hy - 6, 11, 0, 7); c.arc(hx + 38, hy - 6, 11, 0, 7); c.fill(); }
    c.fillStyle = '#7A1E1E'; c.beginPath();
    if (chew) c.ellipse(hx, hy + 52, 28 - chew * 8, 8 + chew * 14, 0, 0, 7); else { c.arc(hx, hy + 40, 36, .15 * Math.PI, .85 * Math.PI); }
    c.fill();
    if (t > 9) { c.fillStyle = '#B8763A'; for (const [a, b] of [[-70, 70], [60, 78], [-20, 92]]) { c.beginPath(); c.arc(hx + a, hy + b, 5, 0, 7); c.fill(); } }
    // Hat
    c.fillStyle = RED; c.beginPath(); c.moveTo(hx - 120, hy - 60); c.quadraticCurveTo(hx - 40, hy - 260, hx + 170, hy - 200); c.quadraticCurveTo(hx + 60, hy - 150, hx + 120, hy - 60); c.fill();
    c.fillStyle = '#FFFFFF'; Art.rr(c, hx - 135, hy - 90, 270, 56, 28); c.fill(); c.beginPath(); c.arc(hx + 178, hy - 196, 36, 0, 7); c.fill();
    // Name plaque
    if (leader) {
      c.save(); c.translate(x - 560, hy - 40); c.rotate(-.04);
      c.fillStyle = 'rgba(0,0,0,.3)'; Art.rr(c, -260, -84, 540, 190, 24); c.fill();
      c.fillStyle = GOLD; Art.rr(c, -270, -96, 540, 190, 24); c.fill();
      c.fillStyle = '#B8860B'; Art.rr(c, -252, -78, 504, 154, 16); c.fill();
      text(c, leader, 0, 4, 78, '#fff', { max: 470, stroke: [INK, 8] });
      text(c, 'Champion of Christmas', 0, 60, 40, CREAM, { f: 'hand', max: 470 });
      c.restore();
    }
  }
  function reachingArm(c, sw, cookie, t, xs, winIdx) {
    if (!cookie || t < 2.8 || t > 6) return;
    const tx = cookie.x, grab = TRAY_Y - 60;
    const y = t < 4.2 ? lerp(grab - 700, grab, ease((t - 2.8) / 1.4)) : lerp(grab, grab - 900, smooth((t - 4.4) / 1.2));
    if (t >= 4.2) c.drawImage(cookie.cv, tx - 85, y + 60 - 120 + 0, 170, 170);
    if (sw) c.drawImage(sw.sleeve, tx - sw.sleeve.width * .62, y - sw.sleeve.height * 1.25 + 40, sw.sleeve.width * 1.25, sw.sleeve.height * 1.25);
    c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(tx, y + 30, 44, 0, 7); c.fill();
    c.beginPath(); c.arc(tx - 36, y + 62, 18, 0, 7); c.arc(tx + 36, y + 62, 18, 0, 7); c.fill();
  }

  // ---------- captions ----------
  function caption(c, a, title, e, line) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = Math.min(1, a);
    const g = c.createLinearGradient(0, 690, 0, 900); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,.8)');
    c.fillStyle = g; c.fillRect(0, 690, 1600, 210);
    text(c, title, 800, 770, 46, GOLD, { stroke: ['#6E0A16', 8], max: 1500 });
    if (e) {
      text(c, '“' + e.label + '”', 800, 828, 44, CREAM, { f: 'hand', max: 1500 });
      text(c, `drawn by ${e.artist}, written by ${e.writer}, put together by ${e.assembler}`, 800, 872, 28, '#F7D9A8', { f: 'hand', max: 1500 });
    } else if (line) text(c, line, 800, 836, 40, CREAM, { f: 'hand', max: 1500 });
    c.restore();
  }
  const window_ = (t, a, b) => Math.min(ease((t - a) / .5), ease((b - t) / .5));

  // ---------- the frame ----------
  const flakes = Array.from({ length: 160 }, (_, i) => ({ x: (i * 97.13) % 1600, y: (i * 53.7) % 900, s: 2 + (i % 4), v: 40 + (i % 7) * 12 }));
  function draw(c, S, art, t, T) {
    cues(t);
    const F = S.finale || {}, ck = F.cookie || {}, swE = F.sweater?.champ, orn = F.ornament || {};
    const cookies = ck.champ ? [...(ck.losers || [])] : [];
    let winIdx = -1;
    if (ck.champ) { winIdx = Math.floor(cookies.length / 2); cookies.splice(winIdx, 0, ck.champ); }
    const xs = trayLayout(cookies.length);
    const sd = swE && art.get(swE.drawing);
    const sw = sd ? Art.sweater(sd.ops, { colour: swE.colour, layout: swE.layout, label: swE.label, s: 6 }) : null;
    const cookie = ck.champ ? winnerCookie(c, ck.champ, art, t, xs, winIdx) : null;

    const cam = camera(t);
    c.save();
    c.translate(800, 450); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
    room(c); fire(c, T);
    tree(c, T);
    ornaments(c, orn.losers || [], art, T);
    topper(c, orn.champ, art, t, T);
    // Presents under the tree
    [[2980, '#1D3E8A', 200], [3200, RED, 160], [3380, '#2E8B57', 230]].forEach(([px, col, h]) => { c.fillStyle = col; c.fillRect(px, 2380 - h, 200, h); c.fillStyle = GOLD; c.fillRect(px + 88, 2380 - h, 24, h); c.fillRect(px, 2380 - h * .55, 200, 20); });
    person(c, sw, cookie, t, T, F.leader);
    table(c);
    tray(c, cookies, art, t, xs, winIdx);
    if (cookie && t < 4.2) {
      const glow = c.createRadialGradient(cookie.x, TRAY_Y - 40, 10, cookie.x, TRAY_Y - 40, 150); glow.addColorStop(0, `rgba(255,230,140,${.45 + .15 * Math.sin(T * 3)})`); glow.addColorStop(1, 'rgba(255,230,140,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(cookie.x, TRAY_Y - 40, 150, 0, 7); c.fill();
      c.drawImage(cookie.cv, cookie.x - 95, TRAY_Y - 135, 190, 190);
      Scene.card(c, ck.champ.label, cookie.x, CARD_Y, 150);
    } else if (ck.champ) Scene.card(c, ck.champ.label, xs[winIdx], CARD_Y, 150);
    reachingArm(c, sw, cookie, t, xs, winIdx);
    // Crumbs fall from the bites above
    for (const q of crumbs) {
      const a = t - q.at; if (a < 0 || a > 2) continue;
      const y = Math.min(TRAY_Y - 10, q.y + q.vy * a + 900 * a * a), x = q.x + q.vx * a;
      c.fillStyle = '#B8763A'; c.save(); c.translate(x, y); c.rotate(q.rot + a * 4); c.fillRect(-q.r, -q.r * .7, q.r * 2, q.r * 1.4); c.restore();
    }
    c.restore();

    // Screen-space: CRUNCH!, snow, captions
    CRUNCH.forEach((at, i) => {
      const a = t - at; if (a < 0 || a > .9) return;
      c.save(); c.translate(800 + (i - 1) * 300, 150 + i * 30); const s = 1 + ease(a / .25) * .3; c.scale(s, s); c.rotate((i - 1) * .12); c.globalAlpha = Math.min(1, (0.9 - a) * 3);
      text(c, 'CRUNCH!', 0, 0, 110, GOLD, { stroke: ['#6E0A16', 16] }); c.restore();
    });
    const snow = Math.max(ease((t - 22) / 3), t < 1.5 ? 1 - t / 1.5 : 0) * .9;
    if (snow > 0) {
      c.fillStyle = '#fff';
      for (const f of flakes) { const y = (f.y + T * f.v) % 940 - 20, x = f.x + Math.sin(T + f.y) * 20; c.globalAlpha = snow * (.5 + f.s / 8); c.beginPath(); c.arc(x, y, f.s, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    if (t < 1.2) { c.fillStyle = `rgba(0,0,0,${1 - t / 1.2})`; c.fillRect(0, 0, 1600, 900); }
    caption(c, window_(t, .6, 3.2), 'Round 3: Gingerbread Cookies', null, 'The bakery tray, fresh out of the oven…');
    caption(c, window_(t, 3.4, 8.2), 'The tastiest cookie', ck.champ);
    caption(c, window_(t, 9.2, 14.6), 'The winning sweater', swE);
    caption(c, window_(t, 15.1, 18.8), 'Round 1: Ornaments', null, 'All the baubles found a branch…');
    caption(c, window_(t, PLACED, 25.6), 'THE TREE TOPPER', orn.champ);
    if (t > 25.4 && t < PODIUM + .3) { c.save(); c.globalAlpha = window_(t, 25.4, PODIUM + .3); text(c, 'Merry Christmas!', 800, 200, 120, GOLD, { stroke: ['#6E0A16', 18] }); c.restore(); }
    if (t < PODIUM) text(c, 'Space to skip', 1560, 40, 24, 'rgba(255,246,228,.5)', { f: 'hand', align: 'right' });
  }

  return { start, draw, PODIUM };
})();
