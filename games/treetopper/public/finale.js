// The finale: one big scene (4800×2700 world units) and a camera that moves through it. Close on the
// baking tray (round 3's cookies), a hand takes the winner and crunches it off-screen; up to the
// points leader wearing round 2's winner, cookie held high; up the tree (or the giant cake) past
// round 1's losers to the winner, placed on top; then out to the whole room.
// Everything is a function of t (seconds since the finale began), so a reloaded TV picks up mid-way.
// The camera, the timing and the story are here; the scenery is the theme's (themes/<theme>/finale.js,
// Theme.look.finale), painted to the same places so one camera serves both.
window.Finale = (() => {
  const { text } = window.Scene;
  const set = () => Theme.look.finale, col = () => Theme.look.col;
  const PODIUM = 27;
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) ** 3; };
  const lerp = (a, b, t) => a + (b - a) * t;

  // Where things are. TREE is whatever stands in the middle: the tree, or the cake.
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

  // ---------- the winner on top ----------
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
    const { dx, icing } = set().seat(o, s);
    c.drawImage(o.canvas, TREE.x + dx, y - o.h * s / 2, o.w * s, o.h * s);
    if (icing && placed) icing(c, TREE.x, y + o.h * s / 2);
    if (placed) for (let i = 0; i < 14; i++) { const a = T * 1.5 + i * .45, r = 200 + 60 * Math.sin(T * 3 + i); c.globalAlpha = .5 + .5 * Math.sin(T * 5 + i * 2); TV.star(TREE.x + Math.cos(a) * r, y + Math.sin(a) * r * .8, 14 + (i % 3) * 6, i % 2 ? '#FFF3B0' : col().gold); c.globalAlpha = 1; }
  }

  // ---------- the tray and the cookies ----------
  function trayLayout(n) { const step = Math.min(175, 1150 / Math.max(1, n)); return Array.from({ length: n }, (_, i) => 2020 + (i - (n - 1) / 2) * step); }
  function tray(c, cookies, art, t, xs, winIdx) {
    set().tray(c);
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
    const raise = t < 8 ? 3.0 : lerp(3.0, 2.5, ease((t - 8) / 2)) + Math.sin(T * 2) * .04;
    const hands = set().wear(c, sw, x, top, k, raise);
    for (const h of hands) { c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(h.x, h.y + 20, 40, 0, 7); c.fill(); }
    // The bitten cookie, held high
    if (cookie && t >= 7.9) { const h = hands[1], s = 230; c.save(); c.translate(h.x, h.y - 40); c.rotate(-.15 + Math.sin(T * 2) * .05); c.drawImage(cookie.cv, -s / 2, -s * .75, s, s); c.restore(); c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(h.x - 26, h.y + 4, 22, 0, 7); c.arc(h.x + 22, h.y + 2, 22, 0, 7); c.fill(); }
    c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(hx, hy, 118, 0, 7); c.fill();
    c.beginPath(); c.arc(hx - 116, hy + 10, 26, 0, 7); c.arc(hx + 116, hy + 10, 26, 0, 7); c.fill();
    c.fillStyle = 'rgba(230,90,90,.45)'; c.beginPath(); c.arc(hx - 62, hy + 32, 24, 0, 7); c.arc(hx + 62, hy + 32, 24, 0, 7); c.fill();
    const blink = (T % 4) < .12;
    c.fillStyle = col().ink;
    if (blink) { c.fillRect(hx - 52, hy - 8, 30, 6); c.fillRect(hx + 22, hy - 8, 30, 6); } else { c.beginPath(); c.arc(hx - 38, hy - 6, 11, 0, 7); c.arc(hx + 38, hy - 6, 11, 0, 7); c.fill(); }
    c.fillStyle = '#7A1E1E'; c.beginPath();
    if (chew) c.ellipse(hx, hy + 52, 28 - chew * 8, 8 + chew * 14, 0, 0, 7); else { c.arc(hx, hy + 40, 36, .15 * Math.PI, .85 * Math.PI); }
    c.fill();
    if (t > 9) { c.fillStyle = set().crumb; for (const [a, b] of [[-70, 70], [60, 78], [-20, 92]]) { c.beginPath(); c.arc(hx + a, hy + b, 5, 0, 7); c.fill(); } }
    set().hat(c, hx, hy);
    // Name plaque
    if (leader) {
      c.save(); c.translate(x - 560, hy - 40); c.rotate(-.04);
      set().plaque(c, leader, Theme.words.finale.champion);
      c.restore();
    }
  }
  function reachingArm(c, sw, cookie, t, xs, winIdx) {
    if (!cookie || t < 2.8 || t > 6) return;
    const tx = cookie.x, grab = TRAY_Y - 60;
    const y = t < 4.2 ? lerp(grab - 700, grab, ease((t - 2.8) / 1.4)) : lerp(grab, grab - 900, smooth((t - 4.4) / 1.2));
    if (t >= 4.2) c.drawImage(cookie.cv, tx - 85, y + 60 - 120 + 0, 170, 170);
    set().sleeve(c, sw, tx, y);
    c.fillStyle = '#F2C9A0'; c.beginPath(); c.arc(tx, y + 30, 44, 0, 7); c.fill();
    c.beginPath(); c.arc(tx - 36, y + 62, 18, 0, 7); c.arc(tx + 36, y + 62, 18, 0, 7); c.fill();
  }

  // ---------- captions ----------
  function caption(c, a, title, e, line) {
    if (a <= 0) return;
    c.save(); c.globalAlpha = Math.min(1, a);
    const g = c.createLinearGradient(0, 690, 0, 900); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.35, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,.8)');
    c.fillStyle = g; c.fillRect(0, 690, 1600, 210);
    text(c, title, 800, 770, 46, col().gold, { stroke: [col().stroke, 8], max: 1500 });
    if (e) {
      text(c, '“' + e.label + '”', 800, 828, 44, col().cream, { f: 'hand', max: 1500 });
      text(c, `drawn by ${e.artist}, written by ${e.writer}, put together by ${e.assembler}`, 800, 872, 28, col().sub, { f: 'hand', max: 1500 });
    } else if (line) text(c, line, 800, 836, 40, col().cream, { f: 'hand', max: 1500 });
    c.restore();
  }
  const window_ = (t, a, b) => Math.min(ease((t - a) / .5), ease((b - t) / .5));

  // ---------- the frame ----------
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
    set().behind(c, T);
    set().centre(c, T);
    set().losers(c, orn.losers || [], art, T);
    topper(c, orn.champ, art, t, T);
    set().front(c, T);
    person(c, sw, cookie, t, T, F.leader);
    set().table(c);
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
      c.fillStyle = set().crumb; c.save(); c.translate(x, y); c.rotate(q.rot + a * 4); c.fillRect(-q.r, -q.r * .7, q.r * 2, q.r * 1.4); c.restore();
    }
    c.restore();

    // Screen-space: CRUNCH!, snow or sprinkles, captions
    CRUNCH.forEach((at, i) => {
      const a = t - at; if (a < 0 || a > .9) return;
      c.save(); c.translate(800 + (i - 1) * 300, 150 + i * 30); const s = 1 + ease(a / .25) * .3; c.scale(s, s); c.rotate((i - 1) * .12); c.globalAlpha = Math.min(1, (0.9 - a) * 3);
      text(c, 'CRUNCH!', 0, 0, 110, col().gold, { stroke: [col().stroke, 16] }); c.restore();
    });
    const snow = Math.max(ease((t - 22) / 3), t < 1.5 ? 1 - t / 1.5 : 0) * .9;
    if (snow > 0) set().weather(c, T, snow);
    const W = Theme.words.finale;
    if (t < 1.2) { c.fillStyle = `rgba(0,0,0,${1 - t / 1.2})`; c.fillRect(0, 0, 1600, 900); }
    caption(c, window_(t, .6, 3.2), W.tray[0], null, W.tray[1]);
    caption(c, window_(t, 3.4, 8.2), W.cookie, ck.champ);
    caption(c, window_(t, 9.2, 14.6), W.wear, swE);
    caption(c, window_(t, 15.1, 18.8), W.losers[0], null, W.losers[1]);
    caption(c, window_(t, PLACED, 25.6), W.top, orn.champ);
    if (t > 25.4 && t < PODIUM + .3) { c.save(); c.globalAlpha = window_(t, 25.4, PODIUM + .3); text(c, W.end, 800, 200, 120, col().gold, { stroke: [col().stroke, 18], max: 1500 }); c.restore(); }
    if (t < PODIUM) text(c, 'Space to skip', 1560, 40, 24, 'rgba(255,246,228,.5)', { f: 'hand', align: 'right' });
  }

  return { start, draw, PODIUM, TABLE, TRAY_Y, TREE };
})();
