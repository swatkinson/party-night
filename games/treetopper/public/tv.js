// The TV. One canvas, redrawn every frame from the last state the server sent; it decides nothing.
// This file is the layout and the rules of each screen; the room, the players' tokens, the timer and
// the colours come from the theme (themes/<theme>/tv.js), the words from words.js.
(() => {
  const { text, block } = window.Scene;
  const cv = document.getElementById('stage'), c = cv.getContext('2d');
  const socket = PARTY.socket();
  const qr = new Image(); qr.src = 'qr.png';
  const art = new Map();
  let S = null, skew = 0, k = 1, T = 0, phaseAt = 0, lastSeq = -1, lastPhase = '', room = null;
  const serverNow = () => Date.now() + skew;
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) ** 3; };
  const back = (x) => { x = Math.max(0, Math.min(1, x)); const q = 1.7; return 1 + (q + 1) * (x - 1) ** 3 + q * (x - 1) ** 2; };
  const pop = (t) => Math.max(.001, back(t / .35));
  // Everything drawn in the room's style comes from Theme.look (themes/<theme>/tv.js); C is its colours
  const look = () => Theme.look;
  let C = look().col;
  const craft = () => Theme.kinds.KINDS[S.kind];
  const colourOf = (p) => look().players[p.n % look().players.length];
  const soundBtn = document.getElementById('sound');
  function dress() { C = look().col; room = null; soundBtn.textContent = Theme.words.sound; }
  Theme.onChange(dress); dress();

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
    if (Theme.set(s.theme) && prev) Sound.play('chime');
    S = s; skew = s.now - Date.now();
    if (s.seq !== lastSeq) { phaseAt = T; lastSeq = s.seq; cue(prev, s); }
    lastPhase = s.phase;
  });
  // Sounds for what just happened
  function cue(prev, s) {
    if (s.phase === 'intro') Sound.play('chime');
    else if (s.phase === 'draw' || s.phase === 'write' || s.phase === 'assemble') Sound.play('step');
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
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.repeat && S.phase === 'lobby') switchTheme();
    if ((e.key === 't' || e.key === 'T') && S.phase === 'lobby') socket.emit('relaxed', { on: !S.relaxed });
  });

  // ---------- the room ----------
  function backdrop() {
    if (!room) { room = Art.canvas(cv.width, cv.height); const x = room.getContext('2d'); x.scale(k, k); look().room(x); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(room, 0, 0); c.restore();
    look().alive(c, T);
  }

  // ---------- pieces every screen uses ----------
  function banner(title, sub, y = 104, size = 82) {
    const t = T - phaseAt;
    c.save(); c.translate(800, y); const s = pop(t); c.scale(s, s);
    text(c, title, 0, 0, size, C.cream, { max: 1300, stroke: [C.stroke, 14] });
    if (sub) text(c, sub, 0, size * .62, 34, C.sub, { f: 'hand', max: 1300 });
    c.restore();
  }
  // The theme's timer, standing on (x, y)
  function timer(x = 1480, y = 740) {
    if (!S || !S.ends) return;
    const left = Math.max(0, S.ends - serverNow());
    look().timer(c, x, y, left, Math.min(1, left / Math.max(1, S.ends - S.startedAt)), T);
  }
  // Players in a row along the bottom: bulbs or cupcakes, lit or iced when they've finished this step
  function playerRow(list, { y = 800, lit = (p) => p.done, label = (p) => p.name } = {}) {
    const n = list.length; if (!n) return;
    const span = Math.min(1180, n * 170), x0 = 800 - span / 2 + span / n / 2 - 60, step = span / n;
    c.save(); look().row(c, n, (i) => [x0 + i * step, y - 26 + (i % 2 ? 6 : 0)]);
    list.forEach((p, i) => {
      const x = x0 + i * step, on = lit(p), col = colourOf(p);
      look().token(c, x, y - 24 + (i % 2 ? 6 : 0), 16, col, on ? .8 + .2 * Math.sin(T * 4 + i) : 0, !on);
      c.globalAlpha = p.on === false ? .45 : 1;
      text(c, label(p), x, y + 46, 30, on ? C.cream : C.unlit, { f: 'hand', max: step - 12, stroke: ['rgba(0,0,0,.6)', 6] });
      c.globalAlpha = 1;
    });
    c.restore();
  }
  const makers = () => S.players.filter((p) => !p.aud);
  function roomCode() { text(c, `${S.joinUrl.replace(/^https?:\/\//, '')}`, 24, 884, 22, 'rgba(255,246,228,.55)', { f: 'hand', align: 'left' }); }
  function panel(x, y, w, h, col = C.cream, r = 22) { c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 24; c.shadowOffsetY = 10; c.fillStyle = col; Art.rr(c, x, y, w, h, r); c.fill(); c.restore(); }

  // ---------- reactions floating up ----------
  const reactions = [];
  function reactionsLayer() {
    for (let i = reactions.length - 1; i >= 0; i--) {
      const r = reactions[i], a = T - r.t;
      if (a > 3.2) { reactions.splice(i, 1); continue; }
      const x = r.x + Math.sin(a * 3 + r.wob) * 30, y = 880 - a * 260, s = 1 + a * .15;
      c.save(); c.globalAlpha = Math.min(1, (3.2 - a) * 1.5); c.translate(x, y); c.scale(s, s);
      icon(r.kind, colourOf(r));
      c.restore();
    }
  }
  function icon(kind, tint) {
    c.lineCap = 'round';
    if (look().icons[kind]) look().icons[kind](c);
    else if (kind === 'heart') { c.fillStyle = '#FF3B5C'; c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-34, -6, -18, -30, 0, -14); c.bezierCurveTo(18, -30, 34, -6, 0, 18); c.fill(); }
    else if (kind === 'cookie') { c.fillStyle = '#C98545'; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.fillStyle = '#5B3216'; for (const [a, b] of [[-7, -6], [6, -2], [-2, 8], [9, 9]]) { c.beginPath(); c.arc(a, b, 3.2, 0, 7); c.fill(); } }
    else { c.fillStyle = '#FFD23F'; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill(); c.strokeStyle = C.ink; c.lineWidth = 3.5; c.beginPath(); c.arc(-7, -5, 4, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(7, -5, 4, Math.PI, 0); c.stroke(); c.fillStyle = C.ink; c.beginPath(); c.arc(0, 4, 10, 0, Math.PI); c.fill(); c.fillStyle = '#7EC8FF'; c.beginPath(); c.ellipse(-15, 0, 3, 5, 0, 0, 7); c.fill(); }
    c.strokeStyle = tint; c.lineWidth = 3; c.globalAlpha *= .5; c.beginPath(); c.arc(0, 0, 28, 0, 7); c.stroke();
  }

  // ---------- lobby ----------
  function lobby() {
    const W = Theme.words;
    backdrop();
    c.save(); c.translate(800, 118);
    look().title(c, T);
    text(c, W.tagline, 0, 52, 36, C.cream, { f: 'hand' });
    c.restore();
    // Join card
    panel(110, 230, 420, 470, C.cream);
    if (qr.complete && qr.naturalWidth) c.drawImage(qr, 150, 258, 340, 340);
    text(c, 'Scan to join', 320, 650, 40, C.ink, { f: 'hand' });
    panel(570, 230, 400, 470, C.cream);
    text(c, 'ROOM CODE', 770, 300, 40, C.ink);
    text(c, S.room, 770, 432, 150, C.accent, { max: 360, stroke: ['#fff', 6] });
    text(c, 'or type it in at', 770, 500, 32, C.muted, { f: 'hand' });
    text(c, S.joinUrl.replace(/^https?:\/\//, '').replace(/\/[^/]+\/[^/]+$/, '/join'), 770, 546, 38, C.ink, { f: 'hand', max: 360 });
    text(c, `Timers: ${S.relaxed ? 'Relaxed' : 'Normal'}  (T to change)`, 770, 640, 28, C.muted, { f: 'hand', max: 360 });
    panel(1010, 230, 480, 470, C.dark);
    text(c, W.makers.heading, 1250, 290, 40, C.gold);
    const ps = S.players;
    if (!ps.length) block(c, 'Nobody yet. Grab a phone!', 1250, 470, 400, 200, 44, C.soft, 'hand');
    ps.slice(0, 12).forEach((p, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = 1140 + col * 220, y = 340 + row * 58, age = born('p' + p.name);
      c.save(); c.globalAlpha = p.on ? 1 : .4; c.translate(x, y - (1 - ease(age / .4)) * 60);
      look().chip(c, colourOf(p));
      text(c, (p.vip ? '★ ' : '') + p.name + (p.aud ? ' (watching)' : ''), 28, 30, 32, C.cream, { f: 'hand', align: 'left', max: 170 });
      c.restore();
    });
    const need = S.min - makers().length;
    const msg = need > 0 ? `Need ${need} more ${need === 1 ? W.makers.one : W.makers.many} to start` : `${S.players.find((p) => p.vip)?.name || 'The VIP'} starts the game, or press Space`;
    panel(400, 735, 800, 70, need > 0 ? C.dark2 : C.go, 35);
    text(c, msg, 800, 783, 38, C.cream, { f: 'hand', max: 760 });
    themeSwitch();
  }
  const births = new Map();
  const born = (key) => { if (!births.has(key)) births.set(key, T); return T - births.get(key); };

  // The Christmas mode switch: click it, or press C
  const SWITCH = { x: 600, y: 824, w: 400, h: 56 };
  function themeSwitch() {
    const { x, y, w, h } = SWITCH, on = Theme.name === 'christmas', mid = y + h / 2;
    c.fillStyle = C.dark2; Art.rr(c, x, y, w, h, h / 2); c.fill();
    c.strokeStyle = 'rgba(255,246,228,.35)'; c.lineWidth = 2; Art.rr(c, x, y, w, h, h / 2); c.stroke();
    c.fillStyle = 'rgba(255,246,228,.16)'; Art.rr(c, x + 16, mid - 17, 34, 34, 8); c.fill();
    text(c, 'C', x + 33, mid + 9, 24, C.cream);
    text(c, 'Christmas mode', x + 66, mid + 11, 32, C.cream, { f: 'hand', align: 'left' });
    text(c, on ? 'On' : 'Off', x + w - 88, mid + 10, 28, on ? C.gold : C.soft, { f: 'hand', align: 'right' });
    c.fillStyle = on ? C.go : '#8A8F96'; Art.rr(c, x + w - 78, mid - 16, 60, 32, 16); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + w - (on ? 34 : 62), mid, 12, 0, 7); c.fill();
  }
  const overSwitch = (e) => { if (S?.phase !== 'lobby') return false; const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 1600, y = (e.clientY - b.top) / b.height * 900; return x >= SWITCH.x && x <= SWITCH.x + SWITCH.w && y >= SWITCH.y && y <= SWITCH.y + SWITCH.h; };
  const switchTheme = () => socket.emit('theme', { theme: Theme.name === 'christmas' ? 'classic' : 'christmas' });
  cv.addEventListener('click', (e) => { if (overSwitch(e)) switchTheme(); });
  cv.addEventListener('pointermove', (e) => { cv.style.cursor = overSwitch(e) ? 'pointer' : ''; });

  // ---------- a round's how-to card ----------
  function intro() {
    backdrop();
    const t = T - phaseAt, K = craft(), how = Theme.words.how[S.kind];
    banner(`Round ${S.round + 1}: ${K.name}`, 'Here is how it works', 110, 76);
    const steps = [['1', 'DRAW', how[0]], ['2', 'WRITE', how[1]], ['3', 'BUILD', `You get other people's drawings and words. Put one of each together.${S.kind === 'sweater' ? ' Pick the colour and pattern too.' : ''}`], ['4', 'VOTE', 'Entries battle two at a time. The winner stays on. Last one standing is crowned.']];
    steps.forEach(([n, name, line], i) => {
      const a = t - .5 - i * .45; if (a < 0) return;
      const x = 80 + i * 370, s = pop(a);
      c.save(); c.translate(x + 170, 440); c.scale(s, s); c.rotate([-.02, .015, -.01, .02][i]);
      panel(-170, -200, 340, 400, C.cream);
      c.fillStyle = C.steps[i]; c.beginPath(); c.arc(0, -140, 44, 0, 7); c.fill();
      text(c, n, 0, -122, 54, '#fff');
      text(c, name, 0, -50, 54, C.ink);
      block(c, line, 0, 70, 290, 190, 36, '#4A3524', 'hand', 1.05);
      c.restore();
    });
    if (S.round === 0 && t > 2.6) {
      c.save(); c.globalAlpha = ease((t - 2.6) / .5);
      text(c, 'Votes score points for the artist and the writer. Building a winner scores too.', 800, 724, 34, C.sub, { f: 'hand', max: 1300 });
      c.restore();
    }
    timer(1500, 790);
    text(c, 'Space to start', 1480, 890, 24, 'rgba(255,246,228,.6)', { f: 'hand' });
    roomCode();
  }

  // ---------- working steps ----------
  function step() {
    backdrop();
    const K = craft(), t = T - phaseAt, samples = Theme.words.samples[S.kind];
    const titles = { draw: [`Draw ${S.kind === 'cookie' ? 'on your cookies' : 'your ' + K.one + 's'}!`, Theme.words.how[S.kind][0]], write: [K.write + '!', K.writeHow], assemble: ['Build your entry!', `Pick one ${K.one} and one ${K.label} from your hand.${S.kind === 'sweater' ? ' Then the colour and pattern.' : ''}`] };
    const [title, sub] = titles[S.phase];
    banner(title, sub, 104, 80);
    const d = look().demo[S.kind], bob = Math.sin(T * 1.6) * 8;
    if (S.phase === 'draw') {
      Scene.entry(c, { kind: S.kind, label: '', colour: 0, layout: 'grid' }, d, 500, 210 + bob, 600, 440, { labels: false, s: 4 });
    } else if (S.phase === 'write') {
      const lab = samples[Math.floor(t / 3) % 3];
      if (S.kind === 'ornament') Scene.tag(c, lab, 560, 400 + bob, 480, -.06);
      else if (S.kind === 'cookie') Scene.card(c, lab, 800, 620 + bob, 460);
      else { Scene.entry(c, { kind: 'sweater', label: lab, colour: 2, layout: 'grid' }, d, 450, 200 + bob, 700, 470, { s: 4 }); }
    } else {
      // drawing + words = entry
      const x0 = 260;
      Scene.entry(c, { kind: S.kind, label: '', colour: 0, layout: 'grid' }, d, x0, 250, 340, 340, { labels: false, s: 3 });
      text(c, '+', x0 + 400, 460, 120, C.gold, { stroke: [C.ink, 10] });
      Scene.tag(c, samples[0], x0 + 480, 420, 300, .05);
      text(c, '=', x0 + 860, 460, 120, C.gold, { stroke: [C.ink, 10] });
      c.save(); c.translate(x0 + 1080, 420); const s = .9 + .1 * Math.sin(T * 3); c.scale(s, s); c.translate(-(x0 + 1080), -420);
      text(c, '?', x0 + 1080, 480, 200, C.cream, { stroke: [C.accent, 16] }); c.restore();
    }
    const ms = makers();
    const done = ms.filter((p) => p.done).length;
    text(c, `${done} of ${ms.length} done`, 800, 712, 34, C.sub, { f: 'hand' });
    playerRow(ms);
    timer(1490, 700);
    roomCode();
  }

  // ---------- showdown ----------
  function credits(e, x, y, w) {
    text(c, `drawn by ${e.artist}, written by ${e.writer}, put together by ${e.assembler}`, x, y, 25, C.sub, { f: 'hand', max: w });
  }
  function entryPanel(e, x, y, w, h, role, glow) {
    const d = art.get(e.drawing);
    c.save();
    if (glow) { c.shadowColor = `rgba(${C.glow},.9)`; c.shadowBlur = 50 * glow; }
    panel(x, y, w, h, C.entry);
    c.restore();
    c.save(); c.beginPath(); c.rect(x + 6, y + 6, w - 12, h - 12); c.clip();
    if (d) Scene.entry(c, e, d, x + 20, y + 30, w - 40, h - 140, { s: 6 });
    else block(c, 'Loading…', x + w / 2, y + h / 2 - 60, w - 60, 100, 40, C.cream, 'hand');
    c.restore();
    block(c, '“' + e.label + '”', x + w / 2, y + h - 74, w - 50, 70, 46, C.cream, 'hand', 1, ['rgba(0,0,0,.5)', 6]);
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
    const D = S.showdown, t = T - phaseAt, K = craft();
    text(c, `${K.name.toUpperCase()} SHOWDOWN`, 800, 86, 50, C.gold, { stroke: [C.stroke, 10] });
    text(c, `Matchup ${D.index} of ${D.of}`, 800, 124, 30, C.sub, { f: 'hand' });
    const W = 690, H = 600, Y = 150;
    const champ = { text: D.streak ? `CHAMPION: ${D.streak} WIN${D.streak === 1 ? '' : 'S'}` : 'CHAMPION', col: C.champion, rot: -.03 }, chal = { text: 'CHALLENGER', col: C.accent, rot: .03 };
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
    // VS
    c.save(); c.translate(800, Y + H / 2 - 40); const vs = pop(t - .4); c.scale(vs, vs);
    look().versus(c);
    text(c, 'VS', 0, 18, 54, '#fff'); c.restore();
    if (D.stage === 'vote') {
      const voters = D.voters || [];
      text(c, 'Vote on your phone!', 800, 800, 38, C.cream, { f: 'hand' });
      playerRow(voters, { y: 830, lit: (p) => p.voted, label: (p) => p.name });
      timer(1520, 860);
    } else {
      // Votes drop in as gold stars
      for (const [side, cx, n] of [['a', 60 + W / 2, la], ['b', 850 + W / 2, lb]]) {
        for (let i = 0; i < n; i++) { const sx = cx - (n - 1) * 30 + i * 60; star(sx, 808, 24, C.gold); }
        text(c, `${n} vote${n === 1 ? '' : 's'}`, cx, 878, 40, C.cream, { stroke: [C.ink, 8] });
      }
      if (D.tie && t > .9 + Math.max(D.tally.a, D.tally.b) * .4 + .4) castingVote(t - (.9 + Math.max(D.tally.a, D.tally.b) * .4 + .4), D.winner);
      if (t > revealAt) {
        const wx = D.winner === 'a' ? 60 + W / 2 : 850 + W / 2, a = t - revealAt;
        if (!winCued || winCued !== S.seq) { winCued = S.seq; Sound.play('win'); Sound.play('sparkle', .1); }
        c.save(); c.translate(wx, Y + 70); const s = pop(a); c.scale(s, s); c.rotate(-.05);
        c.fillStyle = C.go; Art.rr(c, -170, -40, 340, 80, 20); c.fill();
        text(c, D.winner === 'a' ? 'DEFENDED!' : 'NEW CHAMPION!', 0, 18, 46, '#fff', { max: 320 }); c.restore();
        sparkles(wx, Y + 300, a);
      }
    }
    reactionsLayer();
  }
  let revealAt = 0, winCued = -1, castCued = -1;
  function star(x, y, r, col) {
    c.save(); c.fillStyle = col; c.strokeStyle = '#8A6216'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  function sparkles(x, y, a, n = 18, spread = 320) {
    for (let i = 0; i < n; i++) {
      const ang = i / n * Math.PI * 2 + i, d = spread * ease(a / 1.2) * (.5 + (i % 3) * .25), life = 1 - Math.min(1, a / 2.2);
      if (life <= 0) return;
      c.globalAlpha = life; star(x + Math.cos(ang) * d, y + Math.sin(ang) * d * .7, 8 + (i % 3) * 4, i % 2 ? '#FFF3B0' : C.gold); c.globalAlpha = 1;
    }
  }
  // A tie: somebody important drops their verdict from the sky onto the winner
  function castingVote(a, winner) {
    if (castCued !== S.seq) { castCued = S.seq; look().castingSounds(); }
    const tx = winner === 'a' ? 405 : 1195, ty = 400;
    c.save();
    const dark = a < 2 ? Math.min(.55, a) : Math.max(0, .55 - (a - 2) * .9);
    c.fillStyle = `rgba(0,0,0,${dark})`; c.fillRect(0, 0, 1600, 900);
    if (a < 2.6) {
      c.globalAlpha = a < 2 ? 1 : Math.max(0, 1 - (a - 2) / .6);
      c.save(); c.translate(800, 250); const s = pop(a); c.scale(s, s); text(c, 'A TIE!', 0, 0, 110, C.cream, { stroke: [C.accent, 16] }); c.restore();
      if (a > .4) text(c, Theme.words.tie.tv, 800, 320, 54, C.gold, { f: 'hand', stroke: [C.ink, 8] });
      c.globalAlpha = 1;
    }
    if (a > .7) {
      const fall = ease((a - .7) / .65), s = a < 1.35 ? 3 - 2 * fall : 1 + Math.max(0, .12 - (a - 1.35) * .4) * Math.sin((a - 1.35) * 40);
      c.translate(tx, ty); c.rotate(-.18); c.scale(s, s); c.globalAlpha = Math.min(1, (a - .7) * 3);
      look().casting(c, a - 1.35);
    }
    c.restore();
  }

  // ---------- end of a round ----------
  function roundEnd() {
    backdrop();
    const t = T - phaseAt, e = S.crowned, K = craft();
    banner(`${K.name}: crowned!`, null, 96, 70);
    if (e) {
      c.save(); const s = pop(t - .2); c.translate(420, 470); c.scale(s, s); c.translate(-420, -470);
      c.save(); c.shadowColor = `rgba(${C.glow},.8)`; c.shadowBlur = 50 + 15 * Math.sin(T * 2); panel(80, 160, 680, 640, C.crowned); c.restore();
      const d = art.get(e.drawing);
      if (d) Scene.entry(c, e, d, 110, 200, 620, 450, { s: 6 });
      block(c, '“' + e.label + '”', 420, 700, 620, 64, 50, C.cream, 'hand');
      credits(e, 420, 770, 640);
      c.save(); c.translate(420, 168); c.rotate(-.03); c.fillStyle = C.champion; Art.rr(c, -190, -32, 380, 64, 30); c.fill(); text(c, 'BEST IN SHOW', 0, 18, 42, '#fff'); c.restore();
      c.restore();
      sparkles(420, 420, t - .3, 24, 420);
    }
    scoreboard(S.standings, 880, 170, 640, t - .6, 'SCORES');
    timer(1520, 870);
  }
  function scoreboard(list, x, y, w, t, title) {
    panel(x, y, w, 640, C.cream);
    text(c, title, x + w / 2, y + 62, 44, C.accent);
    const n = list.length, row = Math.min(64, 540 / Math.max(1, n)), top = Math.max(...list.map((p) => p.score), 1);
    list.forEach((p, i) => {
      const yy = y + 100 + i * row, a = ease((t - i * .08) / 1.4), val = Math.round(p.before + (p.score - p.before) * a);
      c.fillStyle = 'rgba(42,26,16,.08)'; Art.rr(c, x + 24, yy, w - 48, row - 10, 12); c.fill();
      c.fillStyle = colourOf(p); Art.rr(c, x + 24, yy, Math.max(14, (w - 48) * (val / top) * .55), row - 10, 12); c.fill();
      text(c, `${i + 1}. ${p.name}`, x + 40, yy + row * .58, Math.min(34, row * .55), C.ink, { f: 'hand', align: 'left', max: 280 });
      text(c, val, x + w - 40, yy + row * .58, Math.min(36, row * .58), C.ink, { align: 'right' });
      if (p.score > p.before && a < 1 || (t > 1.4 && t < 5 && p.score > p.before)) text(c, `+${p.score - p.before}`, x + w - 150, yy + row * .58, Math.min(28, row * .5), C.go, { align: 'right' });
    });
  }

  // ---------- podium ----------
  function podium(t) {
    const st = S.standings || [];
    c.save();
    text(c, 'FINAL SCORES', 800, 100, 80, C.gold, { stroke: [C.stroke, 14] });
    for (const [rank, x, top] of [[0, 800, 330], [1, 520, 420], [2, 1080, 490]]) {
      const p = st[rank]; if (!p) continue;
      const a = ease((t - (2 - rank) * .35) / .6), h = (780 - top) * a;
      c.fillStyle = ['#E3B341', '#C0C6CC', '#C98545'][rank]; Art.rr(c, x - 130, 780 - h, 260, h, 14); c.fill();
      text(c, rank + 1, x, 780 - h + 90, 90, 'rgba(255,255,255,.85)', { stroke: ['rgba(0,0,0,.25)', 8] });
      if (a > .9) {
        look().token(c, x, 780 - h - 140, 34, colourOf(p), .9);
        text(c, p.name, x, 780 - h - 22, 46, C.cream, { f: 'hand', max: 250, stroke: [C.ink, 8] });
        text(c, p.score, x, 780 - h + 150, 40, C.ink);
        if (rank === 0) { c.save(); c.translate(x, 780 - h - 190); c.fillStyle = C.gold; c.beginPath(); c.moveTo(-40, 20); c.lineTo(-44, -20); c.lineTo(-20, 0); c.lineTo(0, -30); c.lineTo(20, 0); c.lineTo(44, -20); c.lineTo(40, 20); c.closePath(); c.fill(); c.restore(); }
      }
    }
    const rest = st.slice(3).map((p, i) => `${i + 4}. ${p.name} ${p.score}`).join('    ');
    if (rest) text(c, rest, 800, 830, 30, C.cream, { f: 'hand', max: 1400 });
    c.restore();
  }
  function podiumScreen() {
    backdrop();
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, 1600, 900);
    podium(T - phaseAt + 2);
    const vip = S.players.find((p) => p.vip);
    text(c, `${vip ? vip.name + ' (VIP)' : 'The VIP'} or Space: play again`, 800, 880, 30, C.sub, { f: 'hand' });
  }

  // ---------- the frame loop ----------
  function frame(ms) {
    T = ms / 1000;
    c.setTransform(k, 0, 0, k, 0, 0);
    if (!S) { c.fillStyle = C.before; c.fillRect(0, 0, 1600, 900); text(c, Theme.words.title, 800, 450, 90, C.gold); }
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
  window.TV = { text, block, star, sparkles, panel };
  document.fonts?.load('40px TTCut').then(() => { room = null; });
  requestAnimationFrame(frame);
})();
