// The TV. One canvas, redrawn every frame from the last state the server sent; it decides nothing.
// A cosy living room at night: fairy lights, snow at the window, the players as bulbs on a string.
(() => {
  const { KINDS, ROUNDS } = window.Kinds;
  const { text, block, wrap } = window.Scene;
  const cv = document.getElementById('stage'), c = cv.getContext('2d');
  const socket = PARTY.socket();
  const qr = new Image(); qr.src = 'qr.png';
  const art = new Map();
  let S = null, skew = 0, k = 1, T = 0, phaseAt = 0, lastSeq = -1, lastPhase = '', room = null;
  const serverNow = () => Date.now() + skew;
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) ** 3; };
  const back = (x) => { x = Math.max(0, Math.min(1, x)); const q = 1.7; return 1 + (q + 1) * (x - 1) ** 3 + q * (x - 1) ** 2; };
  const pop = (t) => Math.max(.001, back(t / .35));
  const CREAM = '#FFF6E4', RED = '#C8102E', GOLD = '#F2C230', INK = '#2A1A10', GREEN = '#2E8B57';
  const BULBS = ['#FF4D4D', '#FFD23F', '#4DD87A', '#5AB4FF', '#FF8AD8', '#FF9A3C', '#B48CFF', '#7EF0E0', '#FFFFFF', '#FFB3B3', '#C8FF6B', '#9AD0FF'];

  function fit() {
    const f = Math.min(innerWidth / 1600, innerHeight / 900);
    k = Math.min(2.4, f * (window.devicePixelRatio || 1));
    cv.width = Math.round(1600 * k); cv.height = Math.round(900 * k);
    cv.style.width = 1600 * f + 'px'; cv.style.height = 900 * f + 'px';
    room = null;
  }
  addEventListener('resize', fit); fit();

  // ---------- connection ----------
  socket.on('connect', () => { document.getElementById('off').hidden = true; socket.emit('tv:hello'); });
  socket.on('disconnect', () => { document.getElementById('off').hidden = false; });
  socket.on('art', (list) => { for (const d of list) art.set(d.id, d); });
  socket.on('react', (r) => { reactions.push({ ...r, t: T, x: 300 + Math.random() * 1000, wob: Math.random() * 6 }); if (reactions.length > 80) reactions.shift(); Sound.play('pop'); });
  socket.on('state', (s) => {
    const prev = S;
    S = s; skew = s.now - Date.now();
    if (s.seq !== lastSeq) { phaseAt = T; lastSeq = s.seq; cue(prev, s); }
    lastPhase = s.phase;
  });
  // Sounds for what just happened
  function cue(prev, s) {
    if (s.phase === 'intro') Sound.play('chime');
    else if (s.phase === 'draw' || s.phase === 'write' || s.phase === 'assemble') Sound.play('sleigh');
    else if (s.phase === 'showdown') {
      if (s.showdown.stage === 'vote') Sound.play('whoosh');
      else Sound.play('drumroll');
    } else if (s.phase === 'roundEnd') Sound.play('fanfare');
    else if (s.phase === 'podium') Sound.play('tada');
    if (s.phase === 'finale' && prev?.phase !== 'finale') Finale.start();
    if (s.phase !== 'finale' && s.phase !== 'podium') Sound.stopMusic();
    if (prev && s.phase === 'lobby' && prev.players.length < s.players.length) Sound.play('ding');
  }
  let doneBefore = new Set();
  function watchDone() {
    if (!S) return;
    const now = new Set(S.players.filter((p) => p.done).map((p) => p.n));
    for (const n of now) if (!doneBefore.has(n)) Sound.play('ding');
    doneBefore = now;
  }

  // ---------- input ----------
  const soundBtn = document.getElementById('sound');
  let askedSound = false;
  function wake() { if (Sound.enable()) soundBtn.hidden = true; }
  soundBtn.onclick = wake;
  addEventListener('pointerdown', wake);
  addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); return; }
    if (!S) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      // The first press turns the sound on; after that keys always work, even if the browser keeps audio off
      if (!Sound.on() && !askedSound) { askedSound = true; wake(); return; }
      if (S.phase === 'lobby') socket.emit('start', {});
      else if (S.phase === 'podium') socket.emit('lobby', {});
      else socket.emit('advance', { seq: S.seq });
    }
    if ((e.key === 't' || e.key === 'T') && S.phase === 'lobby') socket.emit('relaxed', { on: !S.relaxed });
  });

  // ---------- the room ----------
  function drawRoom(x) {
    const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#3A1418'); g.addColorStop(1, '#5A1E22');
    x.fillStyle = g; x.fillRect(0, 0, 1600, 900);
    x.fillStyle = 'rgba(255,220,180,.04)';
    for (let i = 0; i < 1600; i += 64) x.fillRect(i, 0, 26, 760);
    x.fillStyle = 'rgba(255,215,150,.06)';
    for (let yy = 30; yy < 760; yy += 64) for (let xx = (yy / 64 % 2) * 32 + 13; xx < 1600; xx += 64) { x.beginPath(); x.moveTo(xx, yy - 8); x.lineTo(xx + 6, yy); x.lineTo(xx, yy + 8); x.lineTo(xx - 6, yy); x.fill(); }
    // Window with the night outside
    x.fillStyle = '#2A1408'; x.fillRect(46, 150, 250, 380);
    const sky = x.createLinearGradient(0, 160, 0, 520); sky.addColorStop(0, '#0B1A3A'); sky.addColorStop(1, '#25406E');
    x.fillStyle = sky; x.fillRect(60, 164, 222, 352);
    x.fillStyle = '#E8F0FF'; x.beginPath(); x.moveTo(60, 516); x.quadraticCurveTo(170, 470, 282, 500); x.lineTo(282, 516); x.fill();
    x.fillStyle = '#2A1408'; x.fillRect(165, 164, 12, 352); x.fillRect(60, 334, 222, 12);
    x.fillStyle = '#F0F4FF'; x.fillRect(40, 524, 262, 18);
    // Floor and skirting
    const fl = x.createLinearGradient(0, 760, 0, 900); fl.addColorStop(0, '#5A3420'); fl.addColorStop(1, '#2E1A10');
    x.fillStyle = fl; x.fillRect(0, 760, 1600, 140);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 1600; i += 180) x.fillRect(i, 760, 4, 140);
    x.fillStyle = '#2A120C'; x.fillRect(0, 748, 1600, 16);
    // Warm glow from the fire, off to the right
    const glow = x.createRadialGradient(1500, 820, 20, 1500, 820, 700); glow.addColorStop(0, 'rgba(255,150,60,.28)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
    x.fillStyle = glow; x.fillRect(0, 0, 1600, 900);
    const vig = x.createRadialGradient(800, 450, 300, 800, 450, 950); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.5)');
    x.fillStyle = vig; x.fillRect(0, 0, 1600, 900);
  }
  function backdrop() {
    if (!room) { room = Art.canvas(cv.width, cv.height); const x = room.getContext('2d'); x.scale(k, k); drawRoom(x); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(room, 0, 0); c.restore();
    // Snow past the window
    c.save(); c.beginPath(); c.rect(60, 164, 222, 340); c.clip(); c.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 40; i++) { const sx = 60 + ((i * 97 + Math.sin(T * .7 + i) * 14) % 222 + 222) % 222, sy = 164 + ((i * 53 + T * (24 + i % 5 * 8)) % 360); c.beginPath(); c.arc(sx, sy, 1.5 + i % 3, 0, 7); c.fill(); }
    c.restore();
    lightsAcross();
  }
  // A string of fairy lights along the top of the wall
  function lightsAcross() {
    c.save();
    c.strokeStyle = '#1A2A1A'; c.lineWidth = 3; c.beginPath();
    for (let x = -20; x <= 1620; x += 20) { const y = 22 + Math.sin(x / 1600 * Math.PI * 5) * 14; x === -20 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();
    for (let i = 0; i < 34; i++) {
      const x = 20 + i * 48, y = 22 + Math.sin(x / 1600 * Math.PI * 5) * 14 + 10, col = BULBS[i % 5], on = .55 + .45 * Math.sin(T * 2.2 + i * 1.7);
      bulb(x, y, 8, col, on);
    }
    c.restore();
  }
  function bulb(x, y, r, col, on = 1, dim = false) {
    if (!dim) { const g = c.createRadialGradient(x, y + r, 0, x, y + r, r * 4.5); g.addColorStop(0, col + Math.round(on * 120).toString(16).padStart(2, '0')); g.addColorStop(1, col + '00'); c.fillStyle = g; c.beginPath(); c.arc(x, y + r, r * 4.5, 0, 7); c.fill(); }
    c.fillStyle = '#3A3A3A'; c.fillRect(x - r * .45, y - r * .7, r * .9, r * .8);
    c.fillStyle = dim ? '#4A4A52' : col; c.globalAlpha = dim ? 1 : .6 + .4 * on;
    c.beginPath(); c.ellipse(x, y + r * .9, r * .75, r * 1.1, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * .25, y + r * .5, r * .18, r * .35, 0, 0, 7); c.fill();
  }

  // ---------- pieces every screen uses ----------
  function banner(title, sub, y = 104, size = 82) {
    const t = T - phaseAt;
    c.save(); c.translate(800, y); const s = pop(t); c.scale(s, s);
    text(c, title, 0, 0, size, CREAM, { max: 1300, stroke: ['#6E0A16', 14] });
    if (sub) text(c, sub, 0, size * .62, 34, '#F7D9A8', { f: 'hand', max: 1300 });
    c.restore();
  }
  // The timer: a candle burning down, with the seconds on its holder
  function candle(x = 1480, y = 740) {
    if (!S || !S.ends) return;
    const left = Math.max(0, S.ends - serverNow()), p = Math.min(1, left / Math.max(1, S.ends - S.startedAt)), h = 30 + 190 * p;
    c.save();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + 12, 80, 16, 0, 0, 7); c.fill();
    const wax = c.createLinearGradient(x - 30, 0, x + 30, 0); wax.addColorStop(0, '#C9B9A0'); wax.addColorStop(.4, '#FFF6E4'); wax.addColorStop(1, '#D8C8B0');
    c.fillStyle = p < .2 ? '#FFDFDF' : '#FFF6E4'; c.fillStyle = wax; c.fillRect(x - 30, y - h, 60, h);
    c.fillStyle = '#F3E6CF'; c.beginPath(); c.ellipse(x, y - h, 30, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#FFF6E4'; c.beginPath(); c.moveTo(x + 14, y - h); c.quadraticCurveTo(x + 20, y - h + 30, x + 16, y - h + 46); c.lineTo(x + 24, y - h + 4); c.fill();
    c.strokeStyle = '#2A1A10'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + 1, y - h - 12); c.stroke();
    const fy = y - h - 14, flick = Math.sin(T * 17) * 2 + Math.sin(T * 7.3) * 2;
    const g = c.createRadialGradient(x, fy - 10, 2, x, fy - 10, 90); g.addColorStop(0, 'rgba(255,200,90,.5)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, fy - 10, 90, 0, 7); c.fill();
    c.fillStyle = '#FFB13B'; c.beginPath(); c.moveTo(x - 10, fy); c.quadraticCurveTo(x - 12 + flick, fy - 26, x + flick, fy - 40); c.quadraticCurveTo(x + 12 + flick, fy - 24, x + 10, fy); c.closePath(); c.fill();
    c.fillStyle = '#FFF3B0'; c.beginPath(); c.ellipse(x + flick * .3, fy - 10, 4.5, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#B8860B'; c.beginPath(); c.ellipse(x, y, 70, 16, 0, 0, 7); c.fill();
    c.fillStyle = '#E3B341'; c.beginPath(); c.ellipse(x, y - 5, 64, 13, 0, 0, 7); c.fill();
    text(c, Math.ceil(left / 1000), x, y + 54, 44, left < 10000 ? '#FF6B6B' : CREAM, { stroke: [INK, 8] });
    c.restore();
  }
  // Players as bulbs on a string along the bottom: lit when they've finished this step
  function playerLights(list, { y = 800, lit = (p) => p.done, label = (p) => p.name } = {}) {
    const n = list.length; if (!n) return;
    const span = Math.min(1180, n * 170), x0 = 800 - span / 2 + span / n / 2 - 60, step = span / n;
    c.save(); c.strokeStyle = '#1A2A1A'; c.lineWidth = 3; c.beginPath();
    for (let i = -1; i <= n; i++) { const x = x0 + i * step, yy = y - 26 + (i % 2 ? 6 : 0); i === -1 ? c.moveTo(x, yy) : c.lineTo(x, yy); }
    c.stroke();
    list.forEach((p, i) => {
      const x = x0 + i * step, on = lit(p), col = BULBS[p.n % BULBS.length];
      bulb(x, y - 24 + (i % 2 ? 6 : 0), 16, col, on ? .8 + .2 * Math.sin(T * 4 + i) : 0, !on);
      c.globalAlpha = p.on === false ? .45 : 1;
      text(c, label(p), x, y + 46, 30, on ? CREAM : '#B9A890', { f: 'hand', max: step - 12, stroke: ['rgba(0,0,0,.6)', 6] });
      c.globalAlpha = 1;
    });
    c.restore();
  }
  const makers = () => S.players.filter((p) => !p.aud);
  function roomCode() { text(c, `${S.joinUrl.replace(/^https?:\/\//, '')}`, 24, 884, 22, 'rgba(255,246,228,.55)', { f: 'hand', align: 'left' }); }
  function panel(x, y, w, h, col = CREAM, r = 22) { c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 24; c.shadowOffsetY = 10; c.fillStyle = col; Art.rr(c, x, y, w, h, r); c.fill(); c.restore(); }

  // ---------- reactions floating up ----------
  const reactions = [];
  function reactionsLayer() {
    for (let i = reactions.length - 1; i >= 0; i--) {
      const r = reactions[i], a = T - r.t;
      if (a > 3.2) { reactions.splice(i, 1); continue; }
      const x = r.x + Math.sin(a * 3 + r.wob) * 30, y = 880 - a * 260, s = 1 + a * .15;
      c.save(); c.globalAlpha = Math.min(1, (3.2 - a) * 1.5); c.translate(x, y); c.scale(s, s);
      icon(r.kind, BULBS[r.n % BULBS.length]);
      c.restore();
    }
  }
  function icon(kind, tint) {
    c.lineCap = 'round';
    if (kind === 'heart') { c.fillStyle = '#FF3B5C'; c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-34, -6, -18, -30, 0, -14); c.bezierCurveTo(18, -30, 34, -6, 0, 18); c.fill(); }
    else if (kind === 'snow') { c.strokeStyle = '#E8F6FF'; c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, -22); c.lineTo(0, 22); c.moveTo(-7, -15); c.lineTo(0, -9); c.lineTo(7, -15); c.moveTo(-7, 15); c.lineTo(0, 9); c.lineTo(7, 15); c.stroke(); c.restore(); } }
    else if (kind === 'cookie') { c.fillStyle = '#C98545'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.fillStyle = '#5B3216'; for (const [a, b] of [[-7, -6], [6, -2], [-2, 8], [9, 9]]) { c.beginPath(); c.arc(a, b, 3.2, 0, 7); c.fill(); } }
    else { c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.arc(-7, -5, 4, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(7, -5, 4, Math.PI, 0); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(0, 4, 10, 0, Math.PI); c.fill(); c.fillStyle = '#7EC8FF'; c.beginPath(); c.ellipse(-15, 0, 3, 5, 0, 0, 7); c.fill(); }
    c.strokeStyle = tint; c.lineWidth = 3; c.globalAlpha *= .5; c.beginPath(); c.arc(0, 0, 28, 0, 7); c.stroke();
  }

  // ---------- lobby ----------
  function lobby() {
    backdrop();
    // The title: a small tree wearing a crown-ornament
    c.save(); c.translate(800, 118);
    text(c, 'TREE TOPPER', 0, 0, 118, GOLD, { stroke: ['#6E0A16', 18] });
    text(c, 'Christmas crafts. Fierce competition.', 0, 52, 36, CREAM, { f: 'hand' });
    c.restore();
    // Join card
    panel(110, 230, 420, 470, CREAM);
    if (qr.complete && qr.naturalWidth) c.drawImage(qr, 150, 258, 340, 340);
    text(c, 'Scan to join', 320, 650, 40, INK, { f: 'hand' });
    panel(570, 230, 400, 470, CREAM);
    text(c, 'ROOM CODE', 770, 300, 40, INK);
    text(c, S.room, 770, 432, 150, RED, { max: 360, stroke: ['#fff', 6] });
    text(c, 'or type it in at', 770, 500, 32, '#6E5A44', { f: 'hand' });
    text(c, S.joinUrl.replace(/^https?:\/\//, '').replace(/\/[^/]+\/[^/]+$/, '/join'), 770, 546, 38, INK, { f: 'hand', max: 360 });
    text(c, `Timers: ${S.relaxed ? 'Relaxed' : 'Normal'}  (T to change)`, 770, 640, 28, '#6E5A44', { f: 'hand', max: 360 });
    // Players hang as baubles on a garland
    panel(1010, 230, 480, 470, 'rgba(10,30,20,.82)');
    text(c, 'CRAFTERS', 1250, 290, 40, GOLD);
    const ps = S.players;
    if (!ps.length) block(c, 'Nobody yet. Grab a phone!', 1250, 470, 400, 200, 44, '#B9C7B5', 'hand');
    ps.slice(0, 12).forEach((p, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = 1140 + col * 220, y = 340 + row * 58, age = born('p' + p.name);
      c.save(); c.globalAlpha = p.on ? 1 : .4; c.translate(x, y - (1 - ease(age / .4)) * 60);
      c.fillStyle = BULBS[p.n % BULBS.length]; c.beginPath(); c.arc(0, 18, 16, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-5, 13, 5, 0, 7); c.fill();
      c.fillStyle = '#E3B341'; c.fillRect(-6, -2, 12, 7);
      text(c, (p.vip ? '★ ' : '') + p.name + (p.aud ? ' (watching)' : ''), 28, 30, 32, CREAM, { f: 'hand', align: 'left', max: 170 });
      c.restore();
    });
    const need = S.min - makers().length;
    const msg = need > 0 ? `Need ${need} more crafter${need === 1 ? '' : 's'} to start` : `${S.players.find((p) => p.vip)?.name || 'The VIP'} starts the game, or press Space`;
    panel(400, 735, 800, 70, need > 0 ? 'rgba(10,30,20,.85)' : GREEN, 35);
    text(c, msg, 800, 783, 38, CREAM, { f: 'hand', max: 760 });
  }
  const births = new Map();
  const born = (key) => { if (!births.has(key)) births.set(key, T); return T - births.get(key); };

  // ---------- a round's how-to card ----------
  const HOW = {
    ornament: ['Draw two baubles, any shape you like. They get a gold cap and a hook.', 'Write three gift tags. Who is it for? What does it say?'],
    sweater: ['Draw a little picture. It gets knitted into a repeating pattern.', 'Write three slogans to knit across the chest.'],
    cookie: ['You get two gingerbread cookies. Pipe icing and sprinkles on them.', 'Name the cookies for the bakery window.'],
  };
  function intro() {
    backdrop();
    const t = T - phaseAt, K = KINDS[S.kind];
    banner(`Round ${S.round + 1}: ${K.name}`, 'Here is how it works', 110, 76);
    const steps = [['1', 'DRAW', HOW[S.kind][0]], ['2', 'WRITE', HOW[S.kind][1]], ['3', 'BUILD', `You get other people's drawings and words. Put one of each together.${S.kind === 'sweater' ? ' Pick the colour and pattern too.' : ''}`], ['4', 'VOTE', 'Entries battle two at a time. The winner stays on. Last one standing is crowned.']];
    steps.forEach(([n, name, line], i) => {
      const a = t - .5 - i * .45; if (a < 0) return;
      const x = 80 + i * 370, s = pop(a);
      c.save(); c.translate(x + 170, 440); c.scale(s, s); c.rotate([-.02, .015, -.01, .02][i]);
      panel(-170, -200, 340, 400, CREAM);
      c.fillStyle = [RED, '#1D3E8A', GREEN, '#B8860B'][i]; c.beginPath(); c.arc(0, -140, 44, 0, 7); c.fill();
      text(c, n, 0, -122, 54, '#fff');
      text(c, name, 0, -50, 54, INK);
      block(c, line, 0, 70, 290, 190, 36, '#4A3524', 'hand', 1.05);
      c.restore();
    });
    if (S.round === 0 && t > 2.6) {
      c.save(); c.globalAlpha = ease((t - 2.6) / .5);
      text(c, 'Votes score points for the artist and the writer. Building a winner scores too.', 800, 724, 34, '#F7D9A8', { f: 'hand', max: 1300 });
      c.restore();
    }
    candle(1500, 790);
    text(c, 'Space to start', 1480, 890, 24, 'rgba(255,246,228,.6)', { f: 'hand' });
    roomCode();
  }

  // ---------- working steps ----------
  const SAMPLE = { ornament: 'To Grandma, from the cat', sweater: 'Sleigh All Day', cookie: 'The Crumbly Duke' };
  let demo = null;
  function demoArt() {
    if (demo) return demo;
    const ring = (cx, cy, r, n = 30) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); } return p; };
    demo = {
      ornament: { ops: [{ k: 's', c: 6, w: 28, p: ring(300, 330, 200) }, { k: 'f', c: 6, x: 300, y: 330 }, { k: 's', c: 2, w: 28, p: [110, 300, 200, 250, 300, 300, 400, 250, 490, 300] }, { k: 's', c: 10, w: 12, p: [150, 420, 250, 400, 350, 420, 450, 400] }] },
      sweater: { ops: [{ k: 's', c: 0, w: 40, p: [200, 40, 200, 360] }, { k: 's', c: 0, w: 40, p: [60, 200, 340, 200] }, { k: 's', c: 0, w: 40, p: [90, 90, 310, 310] }, { k: 's', c: 0, w: 40, p: [310, 90, 90, 310] }] },
      cookie: { shape: 'person', ops: [{ k: 's', c: 0, w: 20, p: [130, 260, 160, 240, 190, 260, 220, 240] }, { k: 's', c: 0, w: 20, p: [280, 260, 310, 240, 340, 260, 370, 240] }, { k: 's', c: 2, w: 34, p: [220, 90, 221, 91] }, { k: 's', c: 2, w: 34, p: [280, 90, 281, 91] }, { k: 's', c: 0, w: 10, p: [215, 140, 250, 160, 285, 140] }, { k: 'k', w: 40, p: [220, 220, 250, 330, 280, 220] }] },
    };
    return demo;
  }
  function step() {
    backdrop();
    const K = KINDS[S.kind], t = T - phaseAt;
    const titles = { draw: [`Draw ${S.kind === 'cookie' ? 'on your cookies' : 'your ' + K.one + 's'}!`, HOW[S.kind][0]], write: [K.write + '!', K.writeHow], assemble: ['Build your entry!', `Pick one ${K.one} and one ${K.label} from your hand.${S.kind === 'sweater' ? ' Then the colour and pattern.' : ''}`] };
    const [title, sub] = titles[S.phase];
    banner(title, sub, 104, 80);
    const d = demoArt()[S.kind], bob = Math.sin(T * 1.6) * 8;
    if (S.phase === 'draw') {
      Scene.entry(c, { kind: S.kind, label: '', colour: 0, layout: 'grid' }, d, 500, 210 + bob, 600, 440, { labels: false, s: 4 });
    } else if (S.phase === 'write') {
      const labels = { ornament: ['To Grandma, from the cat', 'Do not lick', 'Hang me higher'], sweater: ['Sleigh All Day', 'Nice-ish', 'Snow Problem'], cookie: ['The Crumbly Duke', 'Sir Sprinkles', 'Midnight Snackington'] }[S.kind];
      const lab = labels[Math.floor(t / 3) % 3];
      if (S.kind === 'ornament') Scene.tag(c, lab, 560, 400 + bob, 480, -.06);
      else if (S.kind === 'cookie') Scene.card(c, lab, 800, 620 + bob, 460);
      else { Scene.entry(c, { kind: 'sweater', label: lab, colour: 2, layout: 'grid' }, d, 450, 200 + bob, 700, 470, { s: 4 }); }
    } else {
      // drawing + words = entry
      const x0 = 260;
      Scene.entry(c, { kind: S.kind, label: '', colour: 0, layout: 'grid' }, d, x0, 250, 340, 340, { labels: false, s: 3 });
      text(c, '+', x0 + 400, 460, 120, GOLD, { stroke: [INK, 10] });
      Scene.tag(c, SAMPLE[S.kind], x0 + 480, 420, 300, .05);
      text(c, '=', x0 + 860, 460, 120, GOLD, { stroke: [INK, 10] });
      c.save(); c.translate(x0 + 1080, 420); const s = .9 + .1 * Math.sin(T * 3); c.scale(s, s); c.translate(-(x0 + 1080), -420);
      text(c, '?', x0 + 1080, 480, 200, CREAM, { stroke: [RED, 16] }); c.restore();
    }
    const ms = makers();
    const done = ms.filter((p) => p.done).length;
    text(c, `${done} of ${ms.length} done`, 800, 712, 34, '#F7D9A8', { f: 'hand' });
    playerLights(ms);
    candle(1490, 700);
    roomCode();
  }

  // ---------- showdown ----------
  function credits(e, x, y, w) {
    text(c, `drawn by ${e.artist}, written by ${e.writer}, put together by ${e.assembler}`, x, y, 25, '#F7D9A8', { f: 'hand', max: w });
  }
  function entryPanel(e, x, y, w, h, role, glow) {
    const d = art.get(e.drawing);
    c.save();
    if (glow) { c.shadowColor = 'rgba(255,220,110,.9)'; c.shadowBlur = 50 * glow; }
    panel(x, y, w, h, 'rgba(14,34,25,.88)');
    c.restore();
    c.save(); c.beginPath(); c.rect(x + 6, y + 6, w - 12, h - 12); c.clip();
    if (d) Scene.entry(c, e, d, x + 20, y + 30, w - 40, h - 140, { s: 6 });
    else block(c, 'Loading…', x + w / 2, y + h / 2 - 60, w - 60, 100, 40, CREAM, 'hand');
    c.restore();
    block(c, '“' + e.label + '”', x + w / 2, y + h - 74, w - 50, 70, 46, CREAM, 'hand', 1, ['rgba(0,0,0,.5)', 6]);
    credits(e, x + w / 2, y + h - 12, w - 40);
    if (role) {
      c.save(); c.translate(x + w / 2, y); c.rotate(role.rot || 0);
      c.fillStyle = role.col; Art.rr(c, -150, -26, 300, 52, 26); c.fill();
      text(c, role.text, 0, 16, 34, role.ink || '#fff', { max: 280 });
      c.restore();
    }
  }
  function showdown() {
    backdrop();
    const D = S.showdown, t = T - phaseAt, K = KINDS[S.kind];
    text(c, `${K.name.toUpperCase()} SHOWDOWN`, 800, 86, 50, GOLD, { stroke: ['#6E0A16', 10] });
    text(c, `Matchup ${D.index} of ${D.of}`, 800, 124, 30, '#F7D9A8', { f: 'hand' });
    const W = 690, H = 600, Y = 150;
    const champ = { text: D.streak ? `CHAMPION: ${D.streak} WIN${D.streak === 1 ? '' : 'S'}` : 'CHAMPION', col: '#B8860B', rot: -.03 }, chal = { text: 'CHALLENGER', col: RED, rot: .03 };
    let la = 0, lb = 0, ga = 0, gb = 0, ia = ease(t / .5), ib = ease((t - .25) / .5);
    if (D.stage === 'result') {
      ia = ib = 1;
      const tally = D.tally, most = Math.max(tally.a, tally.b), tt = t - .9, shown = Math.max(0, Math.min(most, Math.floor(tt / .4) + 1));
      la = Math.min(tally.a, tt > 0 ? shown : 0); lb = Math.min(tally.b, tt > 0 ? shown : 0);
      const reveal = .9 + most * .4 + .6 + (D.tie ? 2.6 : 0);
      if (t > reveal) { if (D.winner === 'a') ga = 1; else gb = 1; }
      revealAt = reveal;
    }
    const slideA = (1 - ia) * -900, slideB = (1 - ib) * 900;
    const sa = D.stage === 'result' && t > revealAt && D.winner !== 'a' ? .92 : 1, sb = D.stage === 'result' && t > revealAt && D.winner !== 'b' ? .92 : 1;
    c.save(); c.translate(60 + W / 2 + slideA, Y + H / 2); c.scale(sa + ga * .03 * Math.sin(T * 3), sa + ga * .03 * Math.sin(T * 3)); c.translate(-(60 + W / 2), -(Y + H / 2));
    if (sa < 1) c.globalAlpha = .55;
    entryPanel(D.a, 60, Y, W, H, champ, ga); c.restore();
    c.save(); c.translate(850 + W / 2 + slideB, Y + H / 2); c.scale(sb + gb * .03 * Math.sin(T * 3), sb + gb * .03 * Math.sin(T * 3)); c.translate(-(850 + W / 2), -(Y + H / 2));
    if (sb < 1) c.globalAlpha = .55;
    entryPanel(D.b, 850, Y, W, H, chal, gb); c.restore();
    // VS bauble
    c.save(); c.translate(800, Y + H / 2 - 40); const vs = pop(t - .4); c.scale(vs, vs);
    c.fillStyle = RED; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-18, -20, 16, 0, 7); c.fill();
    c.fillStyle = '#E3B341'; c.fillRect(-16, -72, 32, 18);
    text(c, 'VS', 0, 18, 54, '#fff'); c.restore();
    if (D.stage === 'vote') {
      const voters = D.voters || [];
      text(c, 'Vote on your phone!', 800, 800, 38, CREAM, { f: 'hand' });
      playerLights(voters, { y: 830, lit: (p) => p.voted, label: (p) => p.name });
      candle(1520, 860);
    } else {
      // Votes drop in as gold stars
      for (const [side, cx, n] of [['a', 60 + W / 2, la], ['b', 850 + W / 2, lb]]) {
        for (let i = 0; i < n; i++) { const sx = cx - (n - 1) * 30 + i * 60; star(sx, 808, 24, GOLD); }
        text(c, `${n} vote${n === 1 ? '' : 's'}`, cx, 878, 40, CREAM, { stroke: [INK, 8] });
      }
      if (D.tie && t > .9 + Math.max(D.tally.a, D.tally.b) * .4 + .4) santaVote(t - (.9 + Math.max(D.tally.a, D.tally.b) * .4 + .4), D.winner);
      if (t > revealAt) {
        const wx = D.winner === 'a' ? 60 + W / 2 : 850 + W / 2, a = t - revealAt;
        if (!winCued || winCued !== S.seq) { winCued = S.seq; Sound.play('win'); Sound.play('sparkle', .1); }
        c.save(); c.translate(wx, Y + 70); const s = pop(a); c.scale(s, s); c.rotate(-.05);
        c.fillStyle = GREEN; Art.rr(c, -170, -40, 340, 80, 20); c.fill();
        text(c, D.winner === 'a' ? 'DEFENDED!' : 'NEW CHAMPION!', 0, 18, 46, '#fff', { max: 320 }); c.restore();
        sparkles(wx, Y + 300, a);
      }
    }
    reactionsLayer();
  }
  let revealAt = 0, winCued = -1, santaCued = -1;
  function star(x, y, r, col) {
    c.save(); c.fillStyle = col; c.strokeStyle = '#8A6216'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  function sparkles(x, y, a, n = 18, spread = 320) {
    for (let i = 0; i < n; i++) {
      const ang = i / n * Math.PI * 2 + i, d = spread * ease(a / 1.2) * (.5 + (i % 3) * .25), life = 1 - Math.min(1, a / 2.2);
      if (life <= 0) return;
      c.globalAlpha = life; star(x + Math.cos(ang) * d, y + Math.sin(ang) * d * .7, 8 + (i % 3) * 4, i % 2 ? '#FFF3B0' : GOLD); c.globalAlpha = 1;
    }
  }
  // A tie: Santa's wax seal drops from the sky and stamps the winner
  function santaVote(a, winner) {
    if (santaCued !== S.seq) { santaCued = S.seq; Sound.play('sleigh'); Sound.play('crunch', 1.35); Sound.play('chime', 1.5); }
    const tx = winner === 'a' ? 405 : 1195, ty = 400;
    c.save();
    const dark = a < 2 ? Math.min(.55, a) : Math.max(0, .55 - (a - 2) * .9);
    c.fillStyle = `rgba(0,0,0,${dark})`; c.fillRect(0, 0, 1600, 900);
    if (a < 2.6) {
      c.globalAlpha = a < 2 ? 1 : Math.max(0, 1 - (a - 2) / .6);
      c.save(); c.translate(800, 250); const s = pop(a); c.scale(s, s); text(c, 'A TIE!', 0, 0, 110, CREAM, { stroke: [RED, 16] }); c.restore();
      if (a > .4) text(c, "Santa's casting vote...", 800, 320, 54, GOLD, { f: 'hand', stroke: [INK, 8] });
      c.globalAlpha = 1;
    }
    if (a > .7) {
      const fall = ease((a - .7) / .65), s = a < 1.35 ? 3 - 2 * fall : 1 + Math.max(0, .12 - (a - 1.35) * .4) * Math.sin((a - 1.35) * 40);
      c.translate(tx, ty); c.rotate(-.18); c.scale(s, s); c.globalAlpha = Math.min(1, (a - .7) * 3);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(6, 10, 96, 0, 7); c.fill();
      c.fillStyle = '#A50E22'; c.beginPath();
      for (let i = 0; i <= 40; i++) { const an = i / 40 * Math.PI * 2, r = 96 + Math.sin(an * 7) * 6 + Math.sin(an * 3) * 4; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      c.fill();
      c.fillStyle = '#C8102E'; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill();
      c.strokeStyle = '#7E0A1D'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.stroke();
      star(0, -6, 34, GOLD);
      text(c, "SANTA'S", 0, 40, 22, CREAM); text(c, 'PICK', 0, 62, 22, CREAM);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-36, -46, 22, 10, -.6, 0, 7); c.fill();
    }
    c.restore();
  }

  // ---------- end of a round ----------
  function roundEnd() {
    backdrop();
    const t = T - phaseAt, e = S.crowned, K = KINDS[S.kind];
    banner(`${K.name}: crowned!`, null, 96, 70);
    if (e) {
      c.save(); const s = pop(t - .2); c.translate(420, 470); c.scale(s, s); c.translate(-420, -470);
      c.save(); c.shadowColor = 'rgba(255,215,100,.8)'; c.shadowBlur = 50 + 15 * Math.sin(T * 2); panel(80, 160, 680, 640, 'rgba(14,34,25,.9)'); c.restore();
      const d = art.get(e.drawing);
      if (d) Scene.entry(c, e, d, 110, 200, 620, 450, { s: 6 });
      block(c, '“' + e.label + '”', 420, 700, 620, 64, 50, CREAM, 'hand');
      credits(e, 420, 770, 640);
      c.save(); c.translate(420, 168); c.rotate(-.03); c.fillStyle = '#B8860B'; Art.rr(c, -190, -32, 380, 64, 30); c.fill(); text(c, 'BEST IN SHOW', 0, 18, 42, '#fff'); c.restore();
      c.restore();
      sparkles(420, 420, t - .3, 24, 420);
    }
    scoreboard(S.standings, 880, 170, 640, t - .6, 'SCORES');
    candle(1520, 870);
  }
  function scoreboard(list, x, y, w, t, title) {
    panel(x, y, w, 640, CREAM);
    text(c, title, x + w / 2, y + 62, 44, RED);
    const n = list.length, row = Math.min(64, 540 / Math.max(1, n)), top = Math.max(...list.map((p) => p.score), 1);
    list.forEach((p, i) => {
      const yy = y + 100 + i * row, a = ease((t - i * .08) / 1.4), val = Math.round(p.before + (p.score - p.before) * a);
      c.fillStyle = 'rgba(42,26,16,.08)'; Art.rr(c, x + 24, yy, w - 48, row - 10, 12); c.fill();
      c.fillStyle = BULBS[p.n % BULBS.length]; Art.rr(c, x + 24, yy, Math.max(14, (w - 48) * (val / top) * .55), row - 10, 12); c.fill();
      text(c, `${i + 1}. ${p.name}`, x + 40, yy + row * .58, Math.min(34, row * .55), INK, { f: 'hand', align: 'left', max: 280 });
      text(c, val, x + w - 40, yy + row * .58, Math.min(36, row * .58), INK, { align: 'right' });
      if (p.score > p.before && a < 1 || (t > 1.4 && t < 5 && p.score > p.before)) text(c, `+${p.score - p.before}`, x + w - 150, yy + row * .58, Math.min(28, row * .5), GREEN, { align: 'right' });
    });
  }

  // ---------- podium ----------
  function podium(t) {
    const st = S.standings || [];
    c.save();
    text(c, 'FINAL SCORES', 800, 100, 80, GOLD, { stroke: ['#6E0A16', 14] });
    for (const [rank, x, top] of [[0, 800, 330], [1, 520, 420], [2, 1080, 490]]) {
      const p = st[rank]; if (!p) continue;
      const a = ease((t - (2 - rank) * .35) / .6), h = (780 - top) * a;
      c.fillStyle = ['#E3B341', '#C0C6CC', '#C98545'][rank]; Art.rr(c, x - 130, 780 - h, 260, h, 14); c.fill();
      text(c, rank + 1, x, 780 - h + 90, 90, 'rgba(255,255,255,.85)', { stroke: ['rgba(0,0,0,.25)', 8] });
      if (a > .9) {
        bulb(x, 780 - h - 140, 34, BULBS[p.n % BULBS.length], .9);
        text(c, p.name, x, 780 - h - 22, 46, CREAM, { f: 'hand', max: 250, stroke: [INK, 8] });
        text(c, p.score, x, 780 - h + 150, 40, INK);
        if (rank === 0) { c.save(); c.translate(x, 780 - h - 190); c.fillStyle = GOLD; c.beginPath(); c.moveTo(-40, 20); c.lineTo(-44, -20); c.lineTo(-20, 0); c.lineTo(0, -30); c.lineTo(20, 0); c.lineTo(44, -20); c.lineTo(40, 20); c.closePath(); c.fill(); c.restore(); }
      }
    }
    const rest = st.slice(3).map((p, i) => `${i + 4}. ${p.name} ${p.score}`).join('    ');
    if (rest) text(c, rest, 800, 830, 30, CREAM, { f: 'hand', max: 1400 });
    c.restore();
  }
  function podiumScreen() {
    backdrop();
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, 1600, 900);
    podium(T - phaseAt + 2);
    const vip = S.players.find((p) => p.vip);
    text(c, `${vip ? vip.name + ' (VIP)' : 'The VIP'} or Space: play again`, 800, 880, 30, '#F7D9A8', { f: 'hand' });
  }

  // ---------- the frame loop ----------
  function frame(ms) {
    T = ms / 1000;
    c.setTransform(k, 0, 0, k, 0, 0);
    if (!S) { c.fillStyle = '#0C1712'; c.fillRect(0, 0, 1600, 900); text(c, 'Tree Topper', 800, 450, 90, GOLD); }
    else {
      watchDone();
      try {
        if (S.phase === 'lobby') lobby();
        else if (S.phase === 'intro') intro();
        else if (S.phase === 'draw' || S.phase === 'write' || S.phase === 'assemble') step();
        else if (S.phase === 'showdown' && S.showdown) showdown();
        else if (S.phase === 'roundEnd') roundEnd();
        else if (S.phase === 'finale') { Finale.draw(c, S, art, (serverNow() - S.startedAt) / 1000, T); if ((serverNow() - S.startedAt) / 1000 > Finale.PODIUM) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, 1600, 900); podium((serverNow() - S.startedAt) / 1000 - Finale.PODIUM); } }
        else if (S.phase === 'podium') podiumScreen();
      } catch (err) { console.error(err); }
    }
    requestAnimationFrame(frame);
  }
  window.TV = { text, block, wrap, bulb, star, sparkles, panel };
  document.fonts?.load('40px TTCut').then(() => { room = null; });
  requestAnimationFrame(frame);
})();
