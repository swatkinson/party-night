// The TV. One canvas, redrawn every frame from the last state the server sent; nothing is decided
// here except how long the gallery's animation takes.
(() => {
  const P = window.Paper, V = window.Voice, { INK, CREAM, RED, GREEN, GOLD } = P;
  const canvas = document.getElementById('stage'), c = canvas.getContext('2d');
  const socket = PARTY.socket();
  const qr = new Image(); qr.src = 'qr.png';
  let S = null, skew = 0, k = 1, grain = null, T = 0; // T: seconds, for animation
  const serverNow = () => Date.now() + skew;
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return 1 - (1 - x) ** 3; };
  const back = (x) => { x = Math.max(0, Math.min(1, x)); const q = 1.9; return 1 + (q + 1) * (x - 1) ** 3 + q * (x - 1) ** 2; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const pop = (t) => Math.max(.001, back(t / .32)); // scale of something that just appeared t seconds ago

  function fit() {
    const f = Math.min(innerWidth / 1600, innerHeight / 900);
    k = Math.min(2.4, f * (window.devicePixelRatio || 1));
    canvas.width = Math.round(1600 * k); canvas.height = Math.round(900 * k);
    canvas.style.width = 1600 * f + 'px'; canvas.style.height = 900 * f + 'px';
    grain = P.grain(canvas.width, canvas.height);
    still.clear();
  }
  // Backgrounds never change, so each is drawn once
  const still = new Map();
  function backdrop(name, draw) {
    let b = still.get(name);
    if (!b) { b = document.createElement('canvas'); b.width = canvas.width; b.height = canvas.height; const x = b.getContext('2d'); x.scale(k, k); draw(x); still.set(name, b); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(b, 0, 0); c.restore();
  }
  const sheets = new WeakMap(); // drawings are rendered once per toy
  const sheetOf = (toy, painted) => { let e = sheets.get(toy); if (!e) sheets.set(toy, e = {}); return painted ? (e.p ||= Art.sheet(toy.sketch, toy.paint)) : (e.s ||= Art.sheet(toy.sketch)); };

  // Mouths: how open a head is right now
  const talkFlap = (t, seed = 0) => Math.max(0, Math.sin(t * 13 + seed)) * 26 + Math.max(0, Math.sin(t * 7.3 + seed)) * 6;
  const yellFlap = (t, seed = 0) => 16 + Math.abs(Math.sin(t * 15 + seed)) * 20;
  const idleFlap = (t, seed = 0) => { const q = (t + seed * 1.7) % 7; return q < .5 ? Math.max(0, Math.sin(q / .5 * Math.PI * 2)) * 14 : 0; };

  // ---------- backdrops ----------
  function factoryWall(x) {
    P.rect(x, 0, 0, 1600, 900, '#C39A68', { shadow: false, jit: 0 });
    for (let i = 0; i < 5; i++) P.rect(x, 0, 86 + i * 92, 1600, 4, '#A98052', { shadow: false });
  }
  // The workshop floor: a column per station, and Santa's end of the room on the right
  const STATION = {
    draw: { x: 20, name: 'DRAW', verb: 'drawing', colour: RED }, paint: { x: 462, name: 'PAINT', verb: 'painting', colour: '#2F7FC1' }, wrap: { x: 904, name: 'WRAP', verb: 'wrapping', colour: GREEN },
  };
  const COL = 428, STOCK = [196, 592], BENCH = 792;
  function shiftBack(x) {
    factoryWall(x);
    for (const { x: l, colour } of Object.values(STATION)) {
      P.rect(x, l, 60, COL, 770, '#94643B');
      P.rect(x, l + 8, 98, COL - 16, STOCK[1] - 98, '#A87646', { shadow: false });
      P.rect(x, l + 8, STOCK[1] + 12, COL - 16, 212, P.shade(colour, -.45), { shadow: false });
    }
    P.rect(x, -10, 832, 1620, 80, '#6E4626');
  }
  function room(x, night) {
    const w = night ? ['#6F4A3A', '#654233', '#4A3022', '#38231A'] : ['#B5493C', '#A94236', '#8A5A34', '#6E4626'];
    P.rect(x, 0, 0, 1600, 900, w[0], { shadow: false, jit: 0 });
    for (let i = 0; i < 14; i++) P.rect(x, i * 120, 0, 56, 660, w[1], { shadow: false });
    P.rect(x, -10, 640, 1620, 270, w[2]); P.rect(x, 0, 654, 1600, 6, w[3], { shadow: false });
  }
  function fireplace(x, cx, y) {
    P.rect(x, cx - 170, y - 300, 340, 300, '#8B8378');
    for (let r = 0; r < 7; r++) for (let i = 0; i < 4; i++) P.rect(x, cx - 164 + i * 84, y - 294 + r * 42, 76, 34, (r + i) % 2 ? '#9A9287' : '#7C7469', { shadow: false });
    P.rect(x, cx - 195, y - 326, 390, 38, '#5A3418'); P.rect(x, cx - 108, y - 200, 216, 200, '#1C0F0A');
  }
  function tree(x, tx, y) {
    P.rect(x, tx - 20, y - 60, 40, 64, '#5A3418');
    [[150, 0], [120, -100], [88, -190]].forEach(([w, d], i) => P.poly(x, [tx - w, y - 50 + d, tx, y - 220 + d, tx + w, y - 50 + d], i % 2 ? '#37985A' : '#287A45'));
    [[-70, -75, RED], [40, -90, GOLD], [-30, -170, '#3F94CF'], [55, -190, RED], [0, -280, GOLD]].forEach(([a, b, q]) => P.circ(x, tx + a, y + b, 13, q));
    P.star(x, tx, y - 412, 34, GOLD);
  }
  function flames(cx, y) {
    for (const [w, h, col, q] of [[74, 128, '#EE8A2A', 5], [42, 70, '#FFD34A', 7]]) {
      c.save(); c.translate(cx, y); c.scale(1, .88 + .1 * Math.sin(T * q) + .05 * Math.sin(T * q * 2.7));
      P.poly(c, [-w, 0, -w * .8, -h * .62, -w * .4, -h * .36, 0, -h, w * .4, -h * .4, w * .78, -h * .7, w, 0], col, { shadow: false }); c.restore();
    }
  }
  const hanging = (x1, x2, y) => { P.line(c, [x1, 0, x1, y + 8], INK, 4); P.line(c, [x2, 0, x2, y + 8], INK, 4); };
  const roomCode = () => { P.rect(c, 18, 846, 264, 42, CREAM); P.text(c, 'JOIN: ' + S.room, 150, 877, 28, INK); };

  // ---------- lobby ----------
  function lobby() {
    backdrop('lobby', (x) => { factoryWall(x); P.rect(x, 0, 700, 1600, 200, '#94643B'); P.rect(x, -10, 700, 1620, 20, '#6E4626'); });
    hanging(300, 1300, 30);
    P.rect(c, 210, 26, 1180, 176, RED);
    P.text(c, "Santa's Sweatshop", 800, 148, 116, '#fff', { max: 1090 });
    const need = S.min - S.players.length;
    P.rect(c, 500, 188, 600, 46, CREAM); P.text(c, need > 0 ? `NOW HIRING: ${need} MORE ${need === 1 ? 'ELF' : 'ELVES'} NEEDED` : `${S.players.find((p) => p.vip)?.name || 'The VIP'} can open the workshop`, 800, 222, 31, INK, { max: 560 });
    P.at(c, 270, 452, 1, -1.5, () => { P.rect(c, -170, -190, 340, 392, CREAM); if (qr.complete && qr.naturalWidth) c.drawImage(qr, -148, -172, 296, 296); P.text(c, 'Scan to clock in', 0, 172, 34, INK, { f: 'Hand' }); });
    P.at(c, 690, 452, 1, 1, () => {
      P.rect(c, -205, -190, 410, 392, CREAM);
      P.text(c, 'ROOM CODE', 0, -132, 34, INK); P.text(c, S.room, 0, 4, 128, RED, { max: 360 });
      P.text(c, 'Type it in at', 0, 74, 32, '#6B4A2E', { f: 'Hand' });
      P.text(c, S.joinUrl.replace(/^https?:\/\//, '').replace(/\/[^/]+\/[^/]+$/, '/join'), 0, 118, 38, INK, { f: 'Hand', max: 380 });
      P.text(c, S.tts ? 'Voices: talking' : 'Voices: just babbling', 0, 172, 28, '#6B4A2E', { f: 'Hand' });
    });
    P.at(c, 1220, 452, 1, -1, () => {
      P.rect(c, -260, -190, 520, 392, '#FFFDF6');
      P.text(c, 'HOW MANY TOY IDEAS?', 0, -132, 34, INK); P.text(c, S.ideas, 0, 28, 150, GREEN);
      P.block(c, 'Type ridiculous toys into your phone. Kids will order them.', 0, 118, 450, 100, 34, '#6B4A2E', 'Hand', 1.1);
    });
    for (let i = 0; i < 8; i++) {
      const x = 130 + i * 191, p = S.players[i];
      if (!p) { c.globalAlpha = .22; P.rect(c, x - 40, 745, 80, 80, '#5A3418', { shadow: false }); P.poly(c, [x - 40, 745, x + 14, 690, x + 40, 745], '#5A3418', { shadow: false }); c.globalAlpha = 1; continue; }
      const age = born('elf' + p.n);
      c.globalAlpha = p.on ? 1 : .4;
      P.person(c, { x, y: 838 - Math.abs(Math.sin(T * 2 + i)) * 5 + (1 - ease(age / .5)) * 220, s: .58, look: P.elfLook(p.n), open: age < 1.2 ? yellFlap(T, i) : Math.max(idleFlap(T, i), 0), mood: age < 1.6 ? 'happy' : 'normal' });
      P.rect(c, x - 84, 844, 168, 40, CREAM); P.rect(c, x - 84, 879, 168, 6, P.ELVES[p.n], { shadow: false });
      P.text(c, (p.vip ? '★ ' : '') + p.name, x, 873, 30, INK, { f: 'Hand', max: 156 });
      c.globalAlpha = 1;
    }
  }
  const births = new Map(); // when something was first seen, for entrance animations
  const born = (key) => { if (!births.has(key)) births.set(key, T); return T - births.get(key); };

  // ---------- intro ----------
  function intro() {
    backdrop('lobby', (x) => { factoryWall(x); P.rect(x, 0, 700, 1600, 200, '#94643B'); P.rect(x, -10, 700, 1620, 20, '#6E4626'); });
    const t = T - phaseAt, left = Math.max(0, Math.ceil((S.ends - serverNow()) / 1000));
    P.at(c, 800, 130, pop(t), -1, () => { P.rect(c, -440, -92, 880, 184, RED); P.text(c, S.shiftName, 0, 30, 106, '#fff', { max: 800 }); P.text(c, `SHIFT ${S.shift + 1} OF ${S.shifts}`, 0, 74, 30, '#FFE3C2'); });
    if (S.shift === 0) {
      const steps = [['DRAW', RED, 'You see the letter. Black pen only.', 'draw'], ['PAINT', '#2F7FC1', 'Soggy letter, no black. Colour is your only clue.', 'paint'], ['WRAP', GREEN, 'No letter at all. What IS this thing?', 'wrap']];
      steps.forEach(([name, col, line, kind], i) => {
        const a = t - .7 - i * .9; if (a < 0) return;
        P.at(c, 290 + i * 510, 430, pop(a), [-2, 1, -1][i], () => {
          P.rect(c, -215, -185, 430, 370, CREAM); P.rect(c, -190, -162, 380, 84, col); P.text(c, `${i + 1}. ${name}`, 0, -98, 62, '#fff');
          P.sheet(c, kind, 0, 0, 1.15, -3); P.block(c, line, 0, 122, 380, 90, 38, INK, 'Hand', 1);
        });
        if (i < 2) P.poly(c, [520 + i * 510, 415, 548 + i * 510, 415, 548 + i * 510, 396, 584 + i * 510, 430, 548 + i * 510, 464, 548 + i * 510, 445, 520 + i * 510, 445], GOLD);
      });
      if (t > 3.6) P.at(c, 800, 756, pop(t - 3.6), 0, () => { P.rect(c, -610, -52, 1220, 104, INK); P.text(c, "HOUSE RULES: no writing words in the drawings, and you can't work on the same toy twice.", 0, 14, 38, GOLD, { f: 'Hand', max: 1160 }); });
    } else {
      const lines = S.shift === 1 ? ['The kids are getting impatient.', 'And it snowed on the letters.'] : ['Every kid in the world wants their toy NOW.', 'The letters are basically soup.', 'Good luck.'];
      lines.forEach((l, i) => { const a = t - .8 - i * .9; if (a > 0) P.at(c, 800, 340 + i * 130, pop(a), i % 2 ? 1 : -1, () => { P.rect(c, -520, -52, 1040, 104, CREAM); P.text(c, l, 0, 20, 58, INK, { max: 980 }); }); });
    }
    P.circ(c, 1500, 830, 54, CREAM); P.text(c, left, 1500, 852, 62, RED);
  }

  // ---------- a shift ----------
  // Every kid stands wherever their present is: on the shelves of a station while it waits, down at
  // the bench beside the elf who's working on it, and off past Santa when it's done.
  let people = new Map(); // order id → { x, y, s, look, exit, mood }
  let elfAt = new Map(); // player n → { x, y }
  let packed = {}; // station → how tightly its shelves are packed
  const SHELVES = [[3, 2], [4, 3], [5, 4], [6, 5]]; // [kids across, shelves]
  function shelvesFor(st, n) {
    let i = packed[st] || 0;
    while (i < SHELVES.length - 1 && n > SHELVES[i][0] * SHELVES[i][1]) i++;
    while (i > 0 && n <= SHELVES[i - 1][0] * SHELVES[i - 1][1] - 2) i--; // with some slack, so one kid can't make it flicker
    packed[st] = i;
    const [across, rows] = SHELVES[i], w = (COL - 28) / across, h = (STOCK[1] - STOCK[0]) / rows;
    return { across, rows, w, h, s: Math.min(w / 156, h / 304) };
  }
  function patience(x, y, w, h, p) {
    P.rect(c, x - w / 2, y, w, h, p < .36 ? (T % .6 < .3 && p < .15 ? '#FF6A50' : '#C22A20') : '#5A3418', { shadow: false });
    const e = Math.max(2, h * .16), full = (w - 2 * e) * Math.max(0, Math.min(1, p));
    c.save(); c.beginPath(); c.rect(x - w / 2 + e, y + e, full, h - 2 * e); c.clip();
    c.fillStyle = '#fff'; c.fillRect(x - w / 2, y, w, h); c.fillStyle = '#D23A35';
    for (let z = x - w / 2 - h; z < x + w / 2; z += h) { c.beginPath(); c.moveTo(z, y + h); c.lineTo(z + h / 2, y + h); c.lineTo(z + h * 1.1, y); c.lineTo(z + h * .6, y); c.fill(); }
    c.restore();
  }
  function shiftScene() {
    backdrop('shift', shiftBack);
    const now = serverNow(), dt = Math.min(.05, frameDt), late = (o) => (o.expires - now) / (o.expires - o.arrived);
    const kids = [], walkers = [], bubbles = [];
    const go = (e, x, y, speed) => { const d = Math.hypot(x - e.x, y - e.y), m = Math.min(1, speed * dt / (d || 1)); e.x += (x - e.x) * m; e.y += (y - e.y) * m; return d > 5; };

    // Who goes where
    const elves = { draw: [], paint: [], wrap: [] }, idle = [];
    for (const p of S.players) if (p.on || p.at) (elves[p.at] || idle).push(p);
    for (const st of Object.keys(STATION)) {
      const L = STATION[st].x, waiting = S.orders.filter((o) => o.stage === st && o.by === null).sort((a, b) => a.expires - b.expires || a.id - b.id);
      const { across, rows, w, h, s } = shelvesFor(st, waiting.length);
      for (let r = 0; r < rows; r++) { const y = STOCK[0] + (r + 1) * h; P.rect(c, L + 6, y - 60 * s, COL - 12, 60 * s - 2, '#6E4626'); }
      waiting.slice(0, across * rows).forEach((o, i) => kids.push({ o, i, x: L + 14 + w * (i % across + .5), y: STOCK[0] + (Math.floor(i / across) + 1) * h, s, bar: [w * .84, Math.min(26, 40 * s)] }));

      // The bench: each elf with the kid whose present they've got
      const team = elves[st], lines = team.length > 4 ? 2 : 1, per = Math.ceil(team.length / lines);
      team.forEach((p, i) => {
        const row = Math.floor(i / per), n = row ? team.length - per : per, cw = (COL - 20) / Math.max(n, 2), size = Math.min(lines > 1 ? .3 : .56, cw / 300);
        const x = L + COL / 2 + (i % per - (n - 1) / 2) * cw, y = lines > 1 ? 690 + row * 100 : BENCH - 8, o = S.orders.find((q) => q.stage === st && q.by === p.n);
        let e = elfAt.get(p.n); if (!e) elfAt.set(p.n, e = { x, y });
        go(e, x + cw * .23, y, 1300);
        walkers.push(() => {
          P.person(c, { x: e.x, y: e.y - Math.abs(Math.sin(T * 8 + p.n)) * 6, s: size, look: P.elfLook(p.n), open: idleFlap(T * 1.6, p.n), mirror: true });
          const tag = lines > 1 ? 21 : 28; P.rect(c, x - cw * .46, y - tag + 6, cw * .92, tag, CREAM); P.rect(c, x - cw * .46, y + 3, cw * .92, 4, P.ELVES[p.n], { shadow: false });
          P.text(c, n > 2 ? p.name : `${p.name} is ${STATION[st].verb}`, x, y - 1, lines > 1 ? 18 : 24, INK, { f: 'Hand', max: cw * .86 });
        });
        if (o) kids.push({ o, i: 99, x: x - cw * .23, y, s: size, bench: true, bar: [cw * .44, lines > 1 ? 13 : 22] });
      });

      // The sign shouts when there's a pile and nobody's on it
      const n = waiting.length, alone = n >= 3 && !team.length, hot = n >= 5, on = alone && T % 1 < .55;
      P.at(c, L + COL / 2, 50, alone ? 1 + .02 * Math.sin(T * 9) : 1, alone ? Math.sin(T * 6) * .8 : 0, () => {
        P.rect(c, -COL / 2, -38, COL, 76, on ? GOLD : STATION[st].colour);
        P.text(c, alone ? `SOMEONE ${STATION[st].name}!` : STATION[st].name, -34, 19, alone ? 46 : 56, on ? INK : '#fff', { max: 310 });
        P.circ(c, 166, 0, 42, hot ? '#E0302A' : CREAM); P.text(c, n, 166, 19, 52, hot ? '#fff' : INK);
      });
      if (alone) once(`alone${S.shift}${st}${Math.floor(T / 12)}`, () => V.babble(9, { kind: 'elf', seed: L }));
      if (!n && !team.length) P.text(c, 'Nothing here yet', L + COL / 2, 310, 34, '#6E4626', { f: 'Hand' });
      if (st !== 'wrap') P.poly(c, [L + COL - 8, 24, L + COL + 24, 50, L + COL - 8, 76], GOLD);
    }

    // The kids. Standing ones first; anyone on the move is drawn over the top.
    const placed = new Map(kids.map((k) => [k.o.id, k])), nag = {};
    for (const o of S.orders) {
      const k = placed.get(o.id), p = late(o);
      let q = people.get(o.id);
      if (!q) people.set(o.id, q = { x: -90, y: k?.y ?? 400, s: k?.s ?? .4, look: P.kidLook(o.kid.look), exit: null });
      if (o.stage === 'sack' || o.stage === 'coal') {
        const coal = o.stage === 'coal';
        if (q.exit === null) { q.exit = T; V.sfx(coal ? 'left' : 'gift'); if (coal) V.babble(10, { seed: o.kid.look }); }
        const a = T - q.exit; if (a > 6 || q.x > 1700) continue;
        q.s += (.5 - q.s) * Math.min(1, dt * 6);
        if (a > .9) go(q, 1760, coal ? 860 : 640, 850);
        walkers.push(() => {
          P.person(c, { x: q.x, y: q.y - Math.abs(Math.sin(a * 9)) * (coal ? 8 : 26), s: q.s, look: q.look, mood: coal ? 'furious' : 'happy', open: a < 1.3 ? yellFlap(T) : 0, shake: coal ? 3 : 0, t: T * 1000, hold: () => (coal ? P.coal(c, 0, -52, .8) : P.gift(c, 0, -22, 1.3, P.ELVES[o.id % P.ELVES.length], GOLD)) });
          if (a < 1.6) P.bubble(c, o.lines[coal ? 'boo' : 'yay'], q.x, q.y - 290 * q.s, { size: 26, w: 260, lo: 8 });
        });
        continue;
      }
      if (!k) continue;
      const moving = go(q, k.x, k.y, 950), mood = p < .15 ? 'furious' : p < .36 ? 'angry' : 'normal';
      q.s += (k.s - q.s) * Math.min(1, dt * 9);
      if (mood !== q.mood) { if (q.mood) V.babble(mood === 'furious' ? 16 : 7, { seed: o.kid.look }); q.mood = mood; }
      const moan = mood !== 'normal' && !moving && !k.bench && k.i < SHELVES[packed[o.stage]][0];
      if (moan) (nag[o.stage] ||= []).push([o.lines[mood === 'furious' ? 'furious' : 'grumpy'], q, o.id]);
      const body = () => {
        P.person(c, { x: q.x, y: q.y - (moving ? Math.abs(Math.sin(T * 12)) * 9 : 0), s: q.s, look: q.look, mood, t: T * 1000, shake: mood === 'furious' ? 2 : 0, open: mood === 'furious' ? yellFlap(T, o.id) : idleFlap(T, o.id), hold: moving ? () => P.sheet(c, o.stage, 0, -60, .9, 0) : null });
        if (!moving && !k.bench) P.rect(c, q.x - k.bar[0] * .56, q.y - 60 * q.s, k.bar[0] * 1.12, 62 * q.s + 4, '#6E4626', { shadow: false, jit: 0 });
        if (!moving) patience(q.x, k.bench ? q.y - 34 - k.bar[1] : q.y - 50 * q.s, k.bar[0], k.bar[1], p);
      };
      if (moving) walkers.push(body); else body();
    }
    // One kid per station speaks for the front shelf, taking turns
    for (const [st, all] of Object.entries(nag)) {
      const [line, q] = all[Math.floor(T / 2.4) % all.length], L = STATION[st].x;
      bubbles.push(() => P.bubble(c, line, q.x, q.y - 296 * q.s, { size: 27, w: COL - 10, lo: L, hi: L + COL }));
    }

    // Santa's end: the shift, the clock, the coal and the sack
    P.rect(c, 1350, 14, 234, 74, RED); P.text(c, S.shiftName, 1467, 53, 34, '#fff', { max: 214 }); P.text(c, `SHIFT ${S.shift + 1} OF ${S.shifts}`, 1467, 78, 21, '#FFE3C2');
    const left = Math.max(0, Math.ceil((S.ends - now) / 1000));
    if (left > 0 && S.phase === 'shift') {
      P.rect(c, 1350, 98, 234, 116, CREAM); P.text(c, 'LETTERS STOP IN', 1467, 130, 26, INK, { max: 210 });
      P.text(c, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 1467, 201, left <= 10 && T % 1 < .5 ? 76 : 68, RED);
      if (left <= 10) once('tick' + S.shift + left, () => V.sfx('tick'));
    } else { P.at(c, 1467, 156, 1, Math.sin(T * 2) * 1.2, () => { P.rect(c, -117, -58, 234, 116, INK); P.text(c, 'NO MORE', 0, -8, 40, GOLD); P.text(c, 'LETTERS!', 0, 36, 40, GOLD); }); once('closed' + S.shift, () => V.sfx('whistle')); }
    const lumps = S.orders.filter((o) => o.stage === 'coal').length, made = S.orders.filter((o) => o.stage === 'sack').length;
    if (lumps) { P.rect(c, 1350, 226, 234, 84, '#F0DDBE'); P.coal(c, 1400, 270, .75); P.text(c, lumps, 1467, 286, 52, INK, { max: 56 }); P.text(c, 'GOT', 1538, 264, 24, INK); P.text(c, 'COAL', 1538, 290, 24, INK); }
    P.person(c, { x: 1480, y: 772, s: 1.05, look: P.SANTA, mirror: true, open: idleFlap(T, 3), t: T * 1000 });
    if (made) [[1410, -14, '#3F94CF'], [1466, 4, RED], [1516, 15, '#7B4BB3']].slice(0, made).forEach(([x, r, q]) => P.gift(c, x, 676, 1, q, GOLD, r));
    P.poly(c, [1376, 664, 1465, 684, 1558, 660, 1556, 706, 1580, 770, 1588, 826, 1550, 856, 1386, 856, 1344, 830, 1352, 770, 1380, 706], '#8C2F2A');
    P.line(c, [1382, 690, 1465, 710, 1554, 688], GOLD, 8);
    P.text(c, made, 1466, 800, 84, CREAM); P.text(c, 'IN THE SACK', 1466, 830, 22, CREAM);

    // Elves with nothing to do stand about in front
    idle.forEach((p, i) => {
      let e = elfAt.get(p.n); if (!e) elfAt.set(p.n, e = { x: 360 + i * 122, y: 930 });
      go(e, 360 + i * 122, 930, 1300);
      walkers.push(() => {
        P.person(c, { x: e.x, y: e.y, s: .36, look: P.elfLook(p.n), open: idleFlap(T, p.n) });
        P.rect(c, e.x - 50, 873, 100, 26, CREAM); P.text(c, p.name, e.x, 893, 21, INK, { f: 'Hand', max: 90 });
      });
    });
    walkers.forEach((f) => f()); bubbles.forEach((f) => f());
    roomCode();
  }
  function closing() {
    shiftScene();
    const t = T - phaseAt;
    P.at(c, 800, lerp(-160, 400, back(t / .6)), 1, -2, () => { P.rect(c, -430, -110, 860, 220, INK); P.text(c, 'SHIFT OVER!', 0, 16, 120, GOLD, { max: 780 }); P.text(c, 'Loading the sleigh...', 0, 74, 44, CREAM, { f: 'Hand' }); });
  }

  // ---------- gallery ----------
  // One toy plays as beats: 0 kid asks, 1 elf delivers, 2 the drawing pops out as the elf says its
  // caption, 3 the reaction (and everything on screen). Skip jumps to beat 3. When beat 3's animation ends, the TV tells the server.
  let show = null; // { key, item, beat, at, talking }
  async function perform(item, step, quick) {
    const me = show = { key: step, item, beat: 0, at: T, talking: null, started: T };
    const mine = () => show === me;
    const beat = (n) => { me.beat = n; me.at = T; };
    const pause = (s) => new Promise((r) => setTimeout(r, s * 1000));
    const speak = async (who, words, o) => { me.talking = who; await V.say(words, { tts: S.tts, ...o }); if (mine()) me.talking = null; };
    const done = () => { if (mine()) socket.emit('tv:played', { step }); };
    if (item.type === 'toy') {
      const kid = { kind: 'kid', seed: item.kid.look }, elf = { kind: 'elf', seed: item.workers.wrap.n };
      if (!quick) {
        await pause(.25); if (!mine()) return;
        await speak('kid', item.ask, kid); if (!mine()) return;
        beat(1); V.sfx('roll'); await pause(.5); if (!mine()) return;
        await speak('elf', item.give, { ...elf, at: item.reveal, reach: () => { if (mine()) { beat(2); V.sfx('rip'); } } }); if (!mine()) return;
        await pause(.6); if (!mine()) return; // a moment to take the drawing in
      }
      beat(3); V.sfx('slam', .25); V.sfx(item.rating, .4);
      await speak('kid', item.react.say || item.react.act, { ...kid, act: !!item.react.act }); if (!mine()) return;
      await pause(.2); done();
    } else if (item.type === 'coal') {
      if (quick) { me.at = -99; me.beat = item.kids.length; me.over = T; V.sfx('coal'); return; }
      await pause(.2);
      for (let i = 0; i < item.kids.length; i++) {
        if (!mine()) return;
        beat(i + 1); V.sfx('coal'); me.talking = i;
        // Speech for the first few; a long queue of misery goes by in mumbles
        const long = item.kids.length > 5;
        await V.say(long ? item.kids[i].line.slice(0, 14) : item.kids[i].line, { tts: S.tts && !long, kind: 'kid', seed: item.kids[i].kid.look });
        if (mine()) me.talking = null;
        if ((i + 1) % perPage(item.kids) === 0 && i + 1 < item.kids.length) await pause(1.8); // look at the page before it turns
      }
      await pause(.6); if (!mine()) return;
      if (pagesOf(item.kids) > 1) { await pause(1.2); if (!mine()) return; me.over = T; }
      done();
    } else {
      if (!quick) { for (let i = 1; i <= 4; i++) { await pause(.25); if (!mine()) return; beat(i); V.sfx('drop'); } await pause(.3); if (!mine()) return; }
      beat(5); V.sfx(item.points > 0 ? 'great' : 'bad');
      await speak('santa', item.santa, { kind: 'santa' }); if (!mine()) return;
      done();
    }
  }
  const STAMP = { great: ['GREAT', GREEN, 3], okay: ['OKAY', '#C9801B', 2], bad: ['BAD', RED, 1] };
  function present(toy, x, y, open, rise) {
    const wrapCol = P.shade(P.ELVES[toy.workers.wrap.n], -.12), rib = wrapCol === P.shade(GOLD, -.12) ? RED : GOLD;
    P.rect(c, x - 245, y - 40, 490, 20, '#6B7680');
    for (const q of [-175, 175]) { P.circ(c, x + q, y - 8, 20, INK); P.circ(c, x + q, y - 8, 7, '#9A8D80', { shadow: false }); }
    if (!open) {
      P.rect(c, x - 165, y - 312, 330, 272, wrapCol); P.rect(c, x - 23, y - 312, 46, 272, rib, { shadow: false });
      P.poly(c, [x, y - 310, x - 110, y - 390, x - 90, y - 292], rib); P.poly(c, [x, y - 310, x + 110, y - 390, x + 90, y - 292], rib);
    } else {
      P.at(c, x, y - 372 + (1 - rise) * 330, 1, -1.5, () => { P.rect(c, -262, -208, 524, 416, '#FFFDF6'); sheetOf(toy, true).drawTo(c, -255, -204, 510, 408); });
      P.rect(c, x - 165, y - 172, 330, 132, wrapCol); P.rect(c, x - 23, y - 172, 46, 132, rib, { shadow: false });
      P.poly(c, [x - 165, y - 172, x - 253, y - 146, x - 239, y - 106, x - 165, y - 132], P.shade(wrapCol, -.2)); P.poly(c, [x + 165, y - 172, x + 253, y - 152, x + 243, y - 110, x + 165, y - 132], P.shade(wrapCol, -.2));
      P.at(c, x, y - 104, Math.max(.001, rise), -2, () => { P.poly(c, [-190, -56, 172, -56, 200, 0, 172, 56, -190, 56], CREAM); P.block(c, toy.tag || '???', -8, 0, 340, 98, 40, INK, 'Hand', 1); });
    }
  }
  function chain(toy, t) {
    P.rect(c, -10, lerp(910, 738, ease(t / .35)), 1620, 180, '#3D2517');
    const cards = [['THE LETTER'], ['draw', 'DREW IT'], ['paint', 'PAINTED IT'], ['wrap', 'WRAPPED IT']];
    cards.forEach(([w, verb], i) => {
      const a = t - .2 - i * .1; if (a < 0) return;
      const x = 215 + i * 390;
      P.at(c, x, 806, pop(a), [-2, 1.5, -1, 2][i], () => {
        P.rect(c, -130, -60, 260, 120, i ? '#FFFDF6' : '#FDF0C8');
        if (i === 0) P.block(c, toy.toy, 0, 0, 236, 104, 34, INK, 'Hand', 1);
        if (i === 1) sheetOf(toy).drawTo(c, -70, -56, 140, 112);
        if (i === 2) { sheetOf(toy, true).drawTo(c, -52, -58, 104, 83); const long = toy.toy.length; P.smudged(c, toy.smudge, 0, 49, Math.min(22, 470 / long), 400); }
        if (i === 3) P.block(c, toy.tag ? `“${toy.tag}”` : '(left it blank)', 0, 0, 236, 104, 36, INK, 'Hand', 1);
      });
      const who = toy.workers[w];
      P.text(c, who ? `${who.name} ${verb}` : 'THE LETTER', x, 891, 24, who ? P.shade(P.ELVES[who.n], .45) : CREAM, { max: 330 });
      if (i < 3) P.poly(c, [x + 160, 796, x + 194, 796, x + 194, 780, x + 230, 808, x + 194, 836, x + 194, 820, x + 160, 820], GOLD);
    });
  }
  function counter() { P.rect(c, 1330, 18, 252, 46, CREAM); P.text(c, `TOY ${S.step + 1} OF ${S.toys}`, 1456, 51, 28, INK, { max: 230 }); }
  function toyScene() {
    backdrop('room', (x) => { room(x); fireplace(x, 230, 656); tree(x, 1430, 672); });
    flames(230, 656);
    const { item: toy, beat, at, talking } = show, t = T - at, look = P.kidLook(toy.kid.look), seed = toy.kid.look % 9;
    const mood = beat < 3 ? 'normal' : { great: 'happy', okay: 'sad', bad: 'furious' }[toy.rating];
    const kidTalks = talking === 'kid', kx = lerp(-200, 290, ease((T - show.started) / .25));
    const hop = beat === 3 && toy.rating === 'great' ? Math.abs(Math.sin(T * 8)) * 30 : 0;
    P.person(c, { x: beat === 0 ? kx : 290, y: 712 - hop, s: 1.42, look, mood, t: T * 1000, shake: beat === 3 && toy.rating === 'bad' && t < 3.5 ? 4 : 0, open: kidTalks ? (toy.rating === 'bad' && beat === 3 ? yellFlap(T) : talkFlap(T, seed)) : beat === 2 && t > .15 ? 13 : 0 });
    if (beat >= 1) {
      const dx = beat === 1 ? (1 - ease(t / .5)) * 1000 : 0;
      P.person(c, { x: 1245 + dx, y: 712 - (beat === 1 && t < .5 ? Math.abs(Math.sin(T * 12)) * 12 : 0), s: 1.1, look: P.elfLook(toy.workers.wrap.n), mirror: true, open: talking === 'elf' ? talkFlap(T) : 0, mood: beat === 3 && toy.rating === 'great' ? 'happy' : 'normal' });
      P.line(c, [1090 + dx, 690, 1176 + dx, 580], INK, 10);
      present(toy, 855 + dx, 712, beat >= 2, beat === 2 ? back(t / .3) : 1);
      // Only the lead-in is in the bubble. The caption is on the box's tag, which arrives with the drawing
      if (beat === 1 && t > .5) { const lead = toy.give.slice(0, toy.reveal).trim(); P.bubble(c, /[.!?]$/.test(lead) ? lead : lead + '...', 1235, 318, { size: 42, w: 700 }); }
    }
    if (beat === 0 && T - show.started > .25) P.bubble(c, toy.ask, 330, 318, { size: 44, w: 760 });
    if (beat === 3) {
      chain(toy, t);
      P.bubble(c, toy.react.say || toy.react.act, 330, 318, { size: 44, w: 540, act: !!toy.react.act });
      const a = (t - .25) / .15;
      if (a > 0) P.at(c, 1165, 150, a < 1 ? lerp(3.4, .92, a) : .92, 9, () => {
        const [word, col, n] = STAMP[toy.rating];
        P.rect(c, -155, -80, 310, 160, col); c.strokeStyle = '#fff'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(-141, -66, 282, 132); c.setLineDash([]);
        P.text(c, word, 0, 12, 72, '#fff', { max: 260 }); for (let i = 0; i < 3; i++) P.star(c, -46 + i * 46, 38, 17, i < n ? GOLD : P.shade(col, -.35), { shadow: false });
      });
      if (t > .6) P.at(c, 1330, 250, pop(t - .6), 6, () => { P.circ(c, 0, 0, 46, CREAM); P.text(c, `+${toy.points}`, 0, 16, 44, INK); });
    }
    counter();
  }
  // Kids who got coal, eight to a page, each with whatever had been made of their toy
  const PAGE = 8, pagesOf = (kids) => Math.ceil(kids.length / PAGE), perPage = (kids) => Math.ceil(kids.length / pagesOf(kids));
  const thumbs = new WeakMap(); // small copies: a big pile of full-size drawings would be slow
  let thumbAt = -1;
  function thumb(q) {
    let v = thumbs.get(q);
    if (!v) {
      if (thumbAt === T) return null; // at most one per frame, so skipping ahead doesn't stutter
      thumbAt = T;
      v = document.createElement('canvas'); v.width = 460; v.height = 368;
      Art.sheet(q.sketch, q.paint || []).drawTo(v.getContext('2d'), 0, 0, 460, 368); thumbs.set(q, v);
    }
    return v;
  }
  const howFar = ({ reached, sketch, paint, by }) => {
    if (reached === 'draw') return sketch?.length ? `HALF DRAWN BY ${by.name}` : by ? `${by.name} WAS THINKING` : 'NEVER EVEN DRAWN';
    if (reached === 'paint') return by ? (paint?.length ? `HALF PAINTED BY ${by.name}` : `${by.name} WAS THINKING`) : 'NEVER PAINTED';
    return by ? `${by.name} WAS WRAPPING IT` : 'NEVER WRAPPED';
  };
  function coalScene() {
    backdrop('night', (x) => room(x, true));
    const { kids } = show.item, pages = pagesOf(kids), per = perPage(kids);
    // While it plays, the page with the newest kid; afterwards, round and round until the VIP moves on
    const page = show.over ? Math.floor((T - show.over) / 6) % pages : Math.max(0, Math.floor((show.beat - 1) / per));
    hanging(470, 1130, 20); P.rect(c, 420, 12, 760, 78, '#2A2624'); P.text(c, 'MEANWHILE, NO TOYS FOR...', 800, 70, 46, CREAM, { max: 720 });
    if (pages > 1) { P.rect(c, 1400, 18, 180, 46, CREAM); P.text(c, `${page + 1} OF ${pages}`, 1490, 51, 28, INK); }
    const here = kids.slice(page * per, (page + 1) * per), rows = here.length > 3 ? 2 : 1, wide = Math.ceil(here.length / rows);
    const k = rows > 1 ? 1 : Math.min(1.45, 1560 / wide / 392), gap = 392 * k;
    const drawn = here.map((q, j) => {
      const i = page * per + j; if (i >= show.beat) return null;
      const row = Math.floor(j / wide), n = row ? here.length - wide : wide, age = i === show.beat - 1 && !show.over ? T - show.at : 9;
      return { q, i, age, x: 800 + (j % wide - (n - 1) / 2) * gap, y: rows > 1 ? 488 + row * 396 : 800 };
    }).filter(Boolean);
    for (const { q, i, age, x, y } of drawn) P.at(c, x, y - (1 - ease(age / .25)) * 300, k, 0, () => {
      const talking = show.talking === i, any = q.sketch?.length;
      P.person(c, { x: -112, y: -66, s: .66, look: P.kidLook(q.kid.look), mood: ['sad', 'furious', 'angry'][i % 3], t: T * 1000, shake: talking ? 2 : 0, open: talking ? yellFlap(T, i) : idleFlap(T, i), hold: () => P.coal(c, 0, -62, .95) });
      P.at(c, 72, -176, 1, [2, -2, 1.5, -1.5][i % 4], () => {
        P.rect(c, -112, -92, 224, 184, '#FFFDF6');
        const pic = any && thumb(q);
        if (pic) c.drawImage(pic, -106, -85, 212, 170); else if (!any) P.text(c, '?', 0, 44, 130, '#D9CDB8');
      });
      P.at(c, 72, -84, 1, [-3, 2, -2, 3][i % 4], () => { P.rect(c, -114, -19, 228, 38, RED); P.text(c, howFar(q).toUpperCase(), 0, 9, 24, '#fff', { max: 212 }); });
      P.rect(c, -188, -58, 376, 58, '#FDF0C8'); P.block(c, q.toy, 0, -28, 356, 52, 31, INK, 'Hand', 1);
    });
    for (const { q, i, age, x, y } of drawn) if (show.talking === i || age < 1.5 || (show.talking === null && i % 4 === Math.floor(T / 3) % 4)) P.bubble(c, q.line, x - 112 * k, y - 262 * k, { size: 27, w: 380, lo: 8 });
  }
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  const plain = (n) => (n < 0 ? '−' : '') + Math.abs(n);
  function scoreScene() {
    backdrop('office', (x) => { room(x); fireplace(x, 1330, 656); });
    flames(1330, 656);
    const { item: r, beat } = show;
    P.person(c, { x: 330, y: 850, s: 1.75, look: P.SANTA, mood: r.points > 0 ? 'normal' : 'angry', open: show.talking === 'santa' ? talkFlap(T) : 0 });
    if (beat >= 5) P.bubble(c, r.santa, 400, 318, { size: 42, w: 620 });
    P.at(c, 1090, 470, 1, 1, () => {
      P.rect(c, -330, -330, 660, 660, '#FFFDF6'); P.rect(c, -330, -330, 660, 92, RED); P.text(c, r.name, 0, -266, 58, '#fff', { max: 600 });
      const rows = [['Great toys', r.great, 10, GREEN], ['Okay toys', r.okay, 5, '#C9801B'], ['Bad toys', r.bad, 1, RED], ['Lumps of coal', r.coal, -7, '#2A2624']];
      rows.forEach(([l, n, pts, col], i) => { if (beat <= i) return; const y = -158 + i * 78; P.circ(c, -262, y - 16, 31, col); P.text(c, n, -262, y, 38, '#fff'); P.text(c, l, -212, y, 46, INK, { f: 'Hand', align: 'left' }); P.text(c, signed(n * pts), 285, y, 46, n * pts < 0 ? RED : INK, { align: 'right' }); });
      if (beat >= 5) { P.line(c, [-290, 130, 290, 130], INK, 5); P.text(c, 'This shift', -285, 192, 50, INK, { align: 'left' }); P.text(c, signed(r.points) || '0', 285, 192, 62, r.points < 0 ? RED : GREEN, { align: 'right' }); P.text(c, 'Total', -285, 276, 62, INK, { align: 'left' }); P.text(c, plain(r.total), 285, 276, 78, r.total < 0 ? RED : INK, { align: 'right' }); }
    });
  }

  // ---------- final ----------
  function final() {
    const f = S.final, t = T - phaseAt;
    backdrop('end', (x) => { room(x); tree(x, 1480, 690); });
    const good = f.total > f.best * .4;
    P.person(c, { x: 190, y: 790, s: 1.4, look: P.SANTA, mood: good ? 'happy' : 'angry', open: finalTalk ? talkFlap(T) : 0 });
    P.at(c, 800, 118, pop(t), -1, () => { P.rect(c, -560, -92, 1120, 184, good ? GREEN : RED); P.text(c, f.title, 0, 26, 100, '#fff', { max: 1040 }); P.text(c, `FINAL SCORE ${plain(f.total)} (a perfect night was ${f.best})`, 0, 72, 30, '#FFE9C9', { max: 1000 }); });
    if (t > .8) P.bubble(c, f.line, 230, 372, { size: 34, w: 400 });
    P.at(c, 700, 420, 1, .6, () => {
      P.rect(c, -260, -178, 520, 356, '#FFFDF6');
      ['Great', 'Okay', 'Bad', 'Coal', 'Pts'].forEach((h, i) => P.text(c, h, -52 + i * 66, -126, 23, [GREEN, '#C9801B', RED, '#2A2624', INK][i]));
      f.shifts.forEach((r, j) => { const y = -62 + j * 72; P.text(c, r.name, -242, y, 28, INK, { f: 'Hand', align: 'left', max: 150 }); [r.great, r.okay, r.bad, r.coal, plain(r.points)].forEach((v, i) => P.text(c, v, -52 + i * 66, y, 34, i === 4 && r.points < 0 ? RED : INK)); });
      P.line(c, [-240, 112, 240, 112], INK, 4); P.text(c, 'Total', -242, 156, 36, INK, { align: 'left' }); P.text(c, plain(f.total), 236, 158, 46, f.total < 0 ? RED : GREEN, { align: 'right' });
    });
    [[f.top, 'TOY OF THE YEAR', GOLD, 1130, 385, 2], [f.flop, 'NIGHTMARE FUEL', RED, 1418, 610, -3]].forEach(([toy, label, col, x, y, rot], i) => {
      if (!toy || t < 1.2 + i * .7) return;
      P.at(c, x, y, .85 * pop(t - 1.2 - i * .7), rot, () => {
        P.rect(c, -170, -172, 340, 344, '#FFFDF6'); sheetOf(toy, true).drawTo(c, -150, -122, 300, 240);
        P.rect(c, -170, -172, 340, 46, col); P.text(c, label, 0, -139, 28, col === GOLD ? INK : '#fff');
        P.block(c, toy.tag ? `“${toy.tag}”` : '(no name)', 0, 126, 320, 36, 29, INK, 'Hand', 1); P.text(c, `they wanted ${Paper_a(toy.toy)}`, 0, 163, 23, '#8A6A45', { f: 'Hand', max: 325 });
      });
    });
    P.rect(c, 390, 624, 800, 156, '#FDF0C8');
    f.elves.forEach((e, i) => { const x = 492 + (i % 4) * 199, y = 662 + Math.floor(i / 4) * 70; P.text(c, e.name, x, y, 31, P.shade(P.ELVES[e.n], -.3), { f: 'Hand', max: 188 }); P.text(c, `${e.draw + e.paint + e.wrap} job${e.draw + e.paint + e.wrap === 1 ? '' : 's'} done`, x, y + 27, 24, '#6B4A2E', { f: 'Hand', max: 188 }); });
    P.rect(c, 400, 812, 800, 56, INK); P.text(c, `${S.players.find((p) => p.vip)?.name || 'The VIP'} can start another game`, 800, 850, 32, CREAM, { max: 760 });
  }
  const Paper_a = (s) => (/^(a|an|the|some|my)\s/i.test(s) ? s[0].toLowerCase() + s.slice(1) : 'a ' + s);
  let finalTalk = false;

  // ---------- loop ----------
  let phaseAt = 0, frameDt = .016, last = performance.now();
  const did = new Set();
  const once = (key, fn) => { if (!did.has(key)) { did.add(key); fn(); } };
  const SCENES = { lobby, intro, shift: shiftScene, closing, gallery: () => show && ({ toy: toyScene, coal: coalScene, score: scoreScene })[show.item.type](), final };
  function frame(ms) {
    frameDt = (ms - last) / 1000; last = ms; T = ms / 1000;
    if (S) {
      c.setTransform(k, 0, 0, k, 0, 0);
      SCENES[S.phase]?.();
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(grain, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  const MUSIC = { lobby: { bpm: 92, vol: .1 }, intro: { bpm: 104, vol: .12 }, closing: null, gallery: { bpm: 80, vol: .035 }, final: { bpm: 100, vol: .08 } };
  let quiet = false;
  function onState(s) {
    const old = S; S = s; skew = s.now - Date.now();
    if (!old || old.phase !== s.phase || old.shift !== s.shift) {
      phaseAt = T;
      if (s.phase !== 'gallery') { show = null; V.hush(); }
      if (s.phase === 'intro') { people = new Map(); elfAt = new Map(); packed = {}; V.sfx('start'); }
      if (s.phase === 'lobby') { births.clear(); did.clear(); }
      if (s.phase === 'closing') V.sfx('whistle');
      if (s.phase === 'final') { V.sfx(s.final.total > s.final.best * .4 ? 'great' : 'bad'); setTimeout(async () => { if (S.phase !== 'final') return; finalTalk = true; await V.say(s.final.line, { kind: 'santa', tts: S.tts }); finalTalk = false; }, 1000); }
      V.music(quiet ? null : s.phase === 'shift' ? { bpm: 108 + s.shift * 14, vol: .11 } : MUSIC[s.phase]);
    }
    if (old && old.phase === 'lobby' && s.phase === 'lobby') {
      if (s.players.length > old.players.length) { V.sfx('bell'); V.babble(5, { kind: 'elf', seed: s.players.length }); }
      if (s.ideas > old.ideas) V.sfx('paper');
      if (s.tts !== old.tts) V.say(s.tts ? 'Voices are on! This is what we sound like.' : 'Blah blah blah blah', { kind: 'elf', seed: 1, tts: s.tts });
    }
    // Work moving down the line
    if (s.phase === 'shift' && old?.orders) {
      const before = new Map(old.orders.map((o) => [o.id, o]));
      for (const o of s.orders) {
        const b = before.get(o.id);
        if (!b) V.sfx('bell'); else if (b.stage !== o.stage && !['coal', 'sack'].includes(o.stage)) V.sfx('drop'); else if (!b.by && o.by !== null && b.by !== o.by) V.sfx('paper');
      }
    }
    if (s.phase === 'gallery') {
      if (!show || show.key !== s.step || old?.phase !== 'gallery') { V.hush(); perform(s.item, s.step, s.stage === 'done'); } else if (s.stage === 'done' && old.stage === 'playing') {
        // Skipped, or our own "played" coming back: only a skip leaves something still to jump to
        const end = { toy: 3, coal: s.item.kids?.length, score: 5 }[s.item.type];
        if (show.beat < end || (s.item.type === 'coal' && !show.over && pagesOf(s.item.kids) > 1)) { V.hush(); perform(s.item, s.step, true); }
      }
    }
  }

  socket.on('connect', () => { document.getElementById('off').hidden = true; socket.emit('tv:hello', { voices: V.count() }); });
  socket.on('disconnect', () => { document.getElementById('off').hidden = false; });
  socket.on('state', onState);
  V.onvoices = (n) => socket.emit('tv:hello', { voices: n });

  const btn = document.getElementById('sound');
  const unlock = () => { const was = V.live(); V.unlock(); btn.hidden = true; return was; };
  btn.onclick = (e) => { e.stopPropagation(); unlock(); btn.blur(); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); return; }
    if (e.key === 'm' || e.key === 'M') { quiet = !quiet; V.music(quiet ? null : S.phase === 'shift' ? { bpm: 108 + S.shift * 14, vol: .11 } : MUSIC[S.phase]); return; }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!unlock() || !S) return; // the first press only turns the sound on
    if (S.phase === 'lobby') { if (S.players.length >= S.min) socket.emit('start', {}); } else if (S.phase === 'intro') socket.emit('advance', {});
    else if (S.phase === 'gallery') socket.emit('advance', { step: S.step, stage: S.stage }); else if (S.phase === 'final') socket.emit('lobby', {});
  });
  addEventListener('resize', fit);
  P.fonts.then(() => { still.clear(); });
  fit();
  requestAnimationFrame(frame);
})();
