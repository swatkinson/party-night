// The TV. One canvas, redrawn every frame from the last state the server sent; nothing is decided
// here except how long the gallery's animation takes.
(() => {
  const P = window.Paper, V = window.Voice;
  let TH = null, K = null, W = null; // the theme on screen (themes/), its colours and the TV's words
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
    document.documentElement.style.setProperty('--f', f);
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

  // ---------- the stage ----------
  // The factory floor: a column per station, and the boss's end of the room on the right
  const STATION = { draw: { x: 20 }, paint: { x: 462 }, wrap: { x: 904 } };
  const COL = 428, STOCK = [196, 592], BENCH = 792;
  const scenery = (name) => backdrop(name, TH.back[name]);
  const hanging = (x1, x2, y) => { P.line(c, [x1, 0, x1, y + 8], K.ink, 4); P.line(c, [x2, 0, x2, y + 8], K.ink, 4); };
  const roomCode = () => { P.rect(c, 18, 846, 264, 42, K.cream); P.text(c, 'JOIN: ' + S.room, 150, 877, 28, K.ink); };

  // ---------- lobby ----------
  function lobby() {
    scenery('lobby'); TH.live.lobby?.(c, T);
    hanging(300, 1300, 30);
    TH.banner(c, 210, 26, 1180, 176, K.sign);
    P.text(c, TH.title, 800, 148, 116, K.signText, { max: 1090 });
    const need = S.min - S.players.length;
    P.rect(c, 500, 188, 600, 46, K.cream); P.text(c, need > 0 ? W.hiring(need) : W.ready(S.players.find((p) => p.vip)?.name || 'The VIP'), 800, 222, 31, K.ink, { max: 560 });
    P.at(c, 270, 452, 1, -1.5, () => { P.rect(c, -170, -190, 340, 392, K.cream); if (qr.complete && qr.naturalWidth) c.drawImage(qr, -148, -172, 296, 296); P.text(c, 'Scan to clock in', 0, 172, 34, K.ink, { f: 'Hand' }); });
    P.at(c, 690, 452, 1, 1, () => {
      P.rect(c, -205, -190, 410, 392, K.cream);
      P.text(c, 'ROOM CODE', 0, -132, 34, K.ink); P.text(c, S.room, 0, 4, 128, K.loud, { max: 360 });
      P.text(c, 'Type it in at', 0, 74, 32, K.soft, { f: 'Hand' });
      P.text(c, S.joinUrl.replace(/^https?:\/\//, '').replace(/\/[^/]+\/[^/]+$/, '/join'), 0, 118, 38, K.ink, { f: 'Hand', max: 380 });
      P.text(c, S.tts ? 'Voices: talking' : 'Voices: just babbling', 0, 172, 28, K.soft, { f: 'Hand' });
    });
    P.at(c, 1220, 452, 1, -1, () => {
      P.rect(c, -260, -190, 520, 392, '#FFFDF6');
      P.text(c, 'HOW MANY TOY IDEAS?', 0, -132, 34, K.ink); P.text(c, S.ideas, 0, 28, 150, K.count);
      P.block(c, W.ideas, 0, 118, 450, 100, 34, K.soft, 'Hand', 1.1);
    });
    for (let i = 0; i < 8; i++) {
      const x = 130 + i * 191, p = S.players[i];
      if (!p) { TH.vacancy(c, x); continue; }
      const age = born('player' + p.n);
      c.globalAlpha = p.on ? 1 : .4;
      P.person(c, { x, y: 838 - Math.abs(Math.sin(T * 2 + i)) * 5 + (1 - ease(age / .5)) * 220, s: .58, look: TH.cast.worker(p.n), open: age < 1.2 ? yellFlap(T, i) : Math.max(idleFlap(T, i), 0), mood: age < 1.6 ? 'happy' : 'normal' });
      P.rect(c, x - 84, 844, 168, 40, K.cream); P.rect(c, x - 84, 879, 168, 6, P.PLAYERS[p.n], { shadow: false });
      P.text(c, (p.vip ? '★ ' : '') + p.name, x, 873, 30, K.ink, { f: 'Hand', max: 156 });
      c.globalAlpha = 1;
    }
  }
  const births = new Map(); // when something was first seen, for entrance animations
  const born = (key) => { if (!births.has(key)) births.set(key, T); return T - births.get(key); };

  // ---------- intro ----------
  function intro() {
    scenery('lobby'); TH.live.lobby?.(c, T);
    const t = T - phaseAt, left = Math.max(0, Math.ceil((S.ends - serverNow()) / 1000));
    P.at(c, 800, 130, pop(t), -1, () => { TH.banner(c, -440, -92, 880, 184, K.sign); P.text(c, S.shiftName, 0, 30, 106, K.signText, { max: 800 }); P.text(c, `SHIFT ${S.shift + 1} OF ${S.shifts}`, 0, 74, 30, K.signNote); });
    if (S.shift === 0) {
      Object.entries(TH.stations).forEach(([kind, { name, colour }], i) => {
        const a = t - .7 - i * .9; if (a < 0) return;
        P.at(c, 290 + i * 510, 430, pop(a), [-2, 1, -1][i], () => {
          P.rect(c, -215, -185, 430, 370, K.cream); P.rect(c, -190, -162, 380, 84, colour); P.text(c, `${i + 1}. ${name}`, 0, -98, 62, '#fff');
          P.sheet(c, kind, 0, 0, 1.15, -3, TH.order); P.block(c, W.steps[kind], 0, 122, 380, 90, 38, K.ink, 'Hand', 1);
        });
        if (i < 2) P.poly(c, [520 + i * 510, 415, 548 + i * 510, 415, 548 + i * 510, 396, 584 + i * 510, 430, 548 + i * 510, 464, 548 + i * 510, 445, 520 + i * 510, 445], K.gold);
      });
      if (t > 3.6) P.at(c, 800, 756, pop(t - 3.6), 0, () => { P.rect(c, -610, -52, 1220, 104, K.ink); P.text(c, "HOUSE RULES: no writing words in the drawings, and you can't work on the same toy twice.", 0, 14, 38, K.gold, { f: 'Hand', max: 1160 }); });
    } else {
      W.news[S.shift].forEach((l, i) => { const a = t - .8 - i * .9; if (a > 0) P.at(c, 800, 340 + i * 130, pop(a), i % 2 ? 1 : -1, () => { P.rect(c, -520, -52, 1040, 104, K.cream); P.text(c, l, 0, 20, 58, K.ink, { max: 980 }); }); });
    }
    P.circ(c, 1500, 830, 54, K.cream); P.text(c, left, 1500, 852, 62, K.loud);
  }

  // ---------- a shift ----------
  // Every kid stands wherever their toy is: on the shelves of a station while it waits, down at
  // the bench beside whoever is working on it, and off past the boss when it's done.
  let people = new Map(); // order id → { x, y, s, look, exit, mood }
  let workerAt = new Map(); // player n → { x, y }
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
    P.rect(c, x - w / 2, y, w, h, p < .36 ? (T % .6 < .3 && p < .15 ? K.lower : K.low) : K.bench, { shadow: false });
    const e = Math.max(2, h * .16), full = (w - 2 * e) * Math.max(0, Math.min(1, p));
    c.save(); c.beginPath(); c.rect(x - w / 2 + e, y + e, full, h - 2 * e); c.clip();
    [c.fillStyle] = K.stripes; c.fillRect(x - w / 2, y, w, h); [, c.fillStyle] = K.stripes;
    for (let z = x - w / 2 - h; z < x + w / 2; z += h) { c.beginPath(); c.moveTo(z, y + h); c.lineTo(z + h / 2, y + h); c.lineTo(z + h * 1.1, y); c.lineTo(z + h * .6, y); c.fill(); }
    c.restore();
  }
  function shiftScene() {
    backdrop('shift', (x) => TH.back.shift(x, { columns: Object.entries(STATION).map(([st, q]) => ({ x: q.x, colour: TH.stations[st].colour })), width: COL, stock: STOCK }));
    const now = serverNow(), dt = Math.min(.05, frameDt), late = (o) => (o.expires - now) / (o.expires - o.arrived);
    const kids = [], walkers = [], bubbles = [];
    const go = (e, x, y, speed) => { const d = Math.hypot(x - e.x, y - e.y), m = Math.min(1, speed * dt / (d || 1)); e.x += (x - e.x) * m; e.y += (y - e.y) * m; return d > 5; };

    // Who goes where
    const teams = { draw: [], paint: [], wrap: [] }, idle = [];
    for (const p of S.players) if (p.on || p.at) (teams[p.at] || idle).push(p);
    for (const st of Object.keys(STATION)) {
      const L = STATION[st].x, { name, verb, colour } = TH.stations[st], waiting = S.orders.filter((o) => o.stage === st && o.by === null).sort((a, b) => a.expires - b.expires || a.id - b.id);
      const { across, rows, w, h, s } = shelvesFor(st, waiting.length);
      for (let r = 0; r < rows; r++) { const y = STOCK[0] + (r + 1) * h; P.rect(c, L + 6, y - 60 * s, COL - 12, 60 * s - 2, K.shelf); }
      waiting.slice(0, across * rows).forEach((o, i) => kids.push({ o, i, x: L + 14 + w * (i % across + .5), y: STOCK[0] + (Math.floor(i / across) + 1) * h, s, bar: [w * .84, Math.min(26, 40 * s)] }));

      // The bench: each worker with the kid whose toy they've got
      const team = teams[st], lines = team.length > 4 ? 2 : 1, per = Math.ceil(team.length / lines);
      team.forEach((p, i) => {
        const row = Math.floor(i / per), n = row ? team.length - per : per, cw = (COL - 20) / Math.max(n, 2), size = Math.min(lines > 1 ? .3 : .56, cw / 300);
        const x = L + COL / 2 + (i % per - (n - 1) / 2) * cw, y = lines > 1 ? 690 + row * 100 : BENCH - 8, o = S.orders.find((q) => q.stage === st && q.by === p.n);
        let e = workerAt.get(p.n); if (!e) workerAt.set(p.n, e = { x, y });
        go(e, x + cw * .23, y, 1300);
        walkers.push(() => {
          P.person(c, { x: e.x, y: e.y - Math.abs(Math.sin(T * 8 + p.n)) * 6, s: size, look: TH.cast.worker(p.n), open: idleFlap(T * 1.6, p.n), mirror: true });
          const tag = lines > 1 ? 21 : 28; P.rect(c, x - cw * .46, y - tag + 6, cw * .92, tag, K.cream); P.rect(c, x - cw * .46, y + 3, cw * .92, 4, P.PLAYERS[p.n], { shadow: false });
          P.text(c, n > 2 ? p.name : `${p.name} is ${verb}`, x, y - 1, lines > 1 ? 18 : 24, K.ink, { f: 'Hand', max: cw * .86 });
        });
        if (o) kids.push({ o, i: 99, x: x - cw * .23, y, s: size, bench: true, bar: [cw * .44, lines > 1 ? 13 : 22] });
      });

      // The sign shouts when there's a pile and nobody's on it
      const n = waiting.length, alone = n >= 3 && !team.length, hot = n >= 5, on = alone && T % 1 < .55;
      P.at(c, L + COL / 2, 50, alone ? 1 + .02 * Math.sin(T * 9) : 1, alone ? Math.sin(T * 6) * .8 : 0, () => {
        P.rect(c, -COL / 2, -38, COL, 76, on ? K.gold : colour);
        P.text(c, alone ? `SOMEONE ${name}!` : name, -34, 19, alone ? 46 : 56, on ? K.ink : '#fff', { max: 310 });
        P.circ(c, 166, 0, 42, hot ? K.hot : K.cream); P.text(c, n, 166, 19, 52, hot ? '#fff' : K.ink);
      });
      if (alone) once(`alone${S.shift}${st}${Math.floor(T / 12)}`, () => V.babble(9, { kind: 'worker', seed: L }));
      if (!n && !team.length) P.text(c, 'Nothing here yet', L + COL / 2, 310, 34, K.shelf, { f: 'Hand' });
      if (st !== 'wrap') P.poly(c, [L + COL - 8, 24, L + COL + 24, 50, L + COL - 8, 76], K.gold);
    }

    // The kids. Standing ones first; anyone on the move is drawn over the top.
    const placed = new Map(kids.map((k) => [k.o.id, k])), nag = {};
    for (const o of S.orders) {
      const k = placed.get(o.id), p = late(o);
      let q = people.get(o.id);
      if (!q) people.set(o.id, q = { x: -90, y: k?.y ?? 400, s: k?.s ?? .4, look: TH.cast.kid(o.kid.look), exit: null });
      if (o.stage === 'sack' || o.stage === 'coal') {
        const coal = o.stage === 'coal';
        if (q.exit === null) { q.exit = T; V.sfx(coal ? 'left' : 'done'); if (coal) V.babble(10, { seed: o.kid.look }); }
        const a = T - q.exit; if (a > 6 || q.x > 1700) continue;
        q.s += (.5 - q.s) * Math.min(1, dt * 6);
        if (a > .9) go(q, 1760, coal ? 860 : 640, 850);
        walkers.push(() => {
          P.person(c, { x: q.x, y: q.y - Math.abs(Math.sin(a * 9)) * (coal ? 8 : 26), s: q.s, look: q.look, mood: coal ? 'furious' : 'happy', open: a < 1.3 ? yellFlap(T) : 0, shake: coal ? 3 : 0, t: T * 1000, hold: () => (coal ? TH.dud(c, 0, -52, .8) : TH.parcel(c, 0, -22, 1.3, P.PLAYERS[o.id % P.PLAYERS.length])) });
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
        P.person(c, { x: q.x, y: q.y - (moving ? Math.abs(Math.sin(T * 12)) * 9 : 0), s: q.s, look: q.look, mood, t: T * 1000, shake: mood === 'furious' ? 2 : 0, open: mood === 'furious' ? yellFlap(T, o.id) : idleFlap(T, o.id), hold: moving ? () => P.sheet(c, o.stage, 0, -60, .9, 0, TH.order) : null });
        if (!moving && !k.bench) P.rect(c, q.x - k.bar[0] * .56, q.y - 60 * q.s, k.bar[0] * 1.12, 62 * q.s + 4, K.shelf, { shadow: false, jit: 0 });
        if (!moving) patience(q.x, k.bench ? q.y - 34 - k.bar[1] : q.y - 50 * q.s, k.bar[0], k.bar[1], p);
      };
      if (moving) walkers.push(body); else body();
    }
    // One kid per station speaks for the front shelf, taking turns
    for (const [st, all] of Object.entries(nag)) {
      const [line, q] = all[Math.floor(T / 2.4) % all.length], L = STATION[st].x;
      bubbles.push(() => P.bubble(c, line, q.x, q.y - 296 * q.s, { size: 27, w: COL - 10, lo: L, hi: L + COL }));
    }

    // The boss's end: the shift, the clock, the coal and the finished toys
    P.rect(c, 1350, 14, 234, 74, K.sign); P.text(c, S.shiftName, 1467, 53, 34, K.signText, { max: 214 }); P.text(c, `SHIFT ${S.shift + 1} OF ${S.shifts}`, 1467, 78, 21, K.signNote);
    const left = Math.max(0, Math.ceil((S.ends - now) / 1000));
    if (left > 0 && S.phase === 'shift') {
      P.rect(c, 1350, 98, 234, 116, K.cream); P.text(c, W.clock, 1467, 130, 26, K.ink, { max: 210 });
      P.text(c, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 1467, 201, left <= 10 && T % 1 < .5 ? 76 : 68, K.loud);
      if (left <= 10) once('tick' + S.shift + left, () => V.sfx('tick'));
    } else { P.at(c, 1467, 156, 1, Math.sin(T * 2) * 1.2, () => { P.rect(c, -117, -58, 234, 116, K.ink); W.closed.forEach((l, i) => P.text(c, l, 0, -8 + i * 44, 40, K.gold, { max: 210 })); }); once('closed' + S.shift, () => V.sfx('whistle')); }
    const lumps = S.orders.filter((o) => o.stage === 'coal').length, made = S.orders.filter((o) => o.stage === 'sack').length;
    if (lumps) { P.rect(c, 1350, 226, 234, 84, K.tally); TH.dud(c, 1400, 270, .75); P.text(c, lumps, 1467, 286, 52, K.ink, { max: 56 }); W.got.forEach((l, i) => P.text(c, l, 1538, 264 + i * 26, 24, K.ink, { max: 84 })); }
    P.person(c, { x: 1480, y: 772, s: 1.05, look: TH.cast.boss, mirror: true, open: idleFlap(T, 3), t: T * 1000 });
    TH.store(c, made);

    // Workers with nothing to do stand about in front
    idle.forEach((p, i) => {
      let e = workerAt.get(p.n); if (!e) workerAt.set(p.n, e = { x: 360 + i * 122, y: 930 });
      go(e, 360 + i * 122, 930, 1300);
      walkers.push(() => {
        P.person(c, { x: e.x, y: e.y, s: .36, look: TH.cast.worker(p.n), open: idleFlap(T, p.n) });
        P.rect(c, e.x - 50, 873, 100, 26, K.cream); P.text(c, p.name, e.x, 893, 21, K.ink, { f: 'Hand', max: 90 });
      });
    });
    walkers.forEach((f) => f()); bubbles.forEach((f) => f());
    roomCode();
  }
  function closing() {
    shiftScene();
    const t = T - phaseAt;
    P.at(c, 800, lerp(-160, 400, back(t / .6)), 1, -2, () => { P.rect(c, -430, -110, 860, 220, K.ink); P.text(c, 'SHIFT OVER!', 0, 16, 120, K.gold, { max: 780 }); P.text(c, W.over, 0, 74, 44, K.cream, { f: 'Hand' }); });
  }

  // ---------- gallery ----------
  // One toy plays as beats: 0 kid asks, 1 the packer delivers, 2 the drawing pops out as they say its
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
      const kid = { kind: 'kid', seed: item.kid.look }, packer = { kind: 'worker', seed: item.workers.wrap.n };
      if (!quick) {
        await pause(.25); if (!mine()) return;
        await speak('kid', item.ask, kid); if (!mine()) return;
        beat(1); V.sfx('roll'); await pause(.5); if (!mine()) return;
        await speak('packer', item.give, { ...packer, at: item.reveal, reach: () => { if (mine()) { beat(2); V.sfx('rip'); } } }); if (!mine()) return;
        await pause(.6); if (!mine()) return; // a moment to take the drawing in
      }
      beat(3); V.sfx('slam', .25); V.sfx(item.rating, .4);
      await speak('kid', item.react.say || item.react.act, { ...kid, act: !!item.react.act }); if (!mine()) return;
      await pause(.2); done();
    } else if (item.type === 'coal') {
      if (quick) { me.at = -99; me.beat = item.kids.length; me.over = T; V.sfx('dud'); return; }
      await pause(.2);
      for (let i = 0; i < item.kids.length; i++) {
        if (!mine()) return;
        beat(i + 1); V.sfx('dud'); me.talking = i;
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
      await speak('boss', item.boss, { kind: 'boss' }); if (!mine()) return;
      done();
    }
  }
  const STAMP = { great: ['GREAT', 3], okay: ['OKAY', 2], bad: ['BAD', 1] };
  function present(toy, x, y, open, rise) {
    const colour = P.PLAYERS[toy.workers.wrap.n];
    P.rect(c, x - 245, y - 40, 490, 20, '#6B7680');
    for (const q of [-175, 175]) { P.circ(c, x + q, y - 8, 20, K.ink); P.circ(c, x + q, y - 8, 7, '#9A8D80', { shadow: false }); }
    if (!open) {
      TH.shut(c, x, y, colour);
    } else {
      P.at(c, x, y - 372 + (1 - rise) * 330, 1, -1.5, () => { P.rect(c, -262, -208, 524, 416, '#FFFDF6'); sheetOf(toy, true).drawTo(c, -255, -204, 510, 408); });
      TH.opened(c, x, y, colour);
      P.at(c, x, y - 104, Math.max(.001, rise), -2, () => { P.poly(c, [-190, -56, 172, -56, 200, 0, 172, 56, -190, 56], K.cream); P.block(c, toy.tag || '???', -8, 0, 340, 98, 40, K.ink, 'Hand', 1); });
    }
  }
  function chain(toy, t) {
    P.rect(c, -10, lerp(910, 738, ease(t / .35)), 1620, 180, K.strip);
    ['', 'draw', 'paint', 'wrap'].forEach((w, i) => {
      const a = t - .2 - i * .1; if (a < 0) return;
      const x = 215 + i * 390;
      P.at(c, x, 806, pop(a), [-2, 1.5, -1, 2][i], () => {
        P.rect(c, -130, -60, 260, 120, i ? '#FFFDF6' : K.slip);
        if (i === 0) P.block(c, toy.toy, 0, 0, 236, 104, 34, K.ink, 'Hand', 1);
        if (i === 1) sheetOf(toy).drawTo(c, -70, -56, 140, 112);
        if (i === 2) { sheetOf(toy, true).drawTo(c, -52, -58, 104, 83); const long = toy.toy.length; P.smudged(c, toy.smudge, 0, 49, Math.min(22, 470 / long), 400, TH.blot); }
        if (i === 3) P.block(c, toy.tag ? `“${toy.tag}”` : '(left it blank)', 0, 0, 236, 104, 36, K.ink, 'Hand', 1);
      });
      const who = toy.workers[w];
      P.text(c, who ? `${who.name} ${W.chain[i]}` : W.chain[0], x, 891, 24, who ? P.shade(P.PLAYERS[who.n], .45) : K.cream, { max: 330 });
      if (i < 3) P.poly(c, [x + 160, 796, x + 194, 796, x + 194, 780, x + 230, 808, x + 194, 836, x + 194, 820, x + 160, 820], K.gold);
    });
  }
  function counter() { P.rect(c, 1330, 18, 252, 46, K.cream); P.text(c, `TOY ${S.step + 1} OF ${S.toys}`, 1456, 51, 28, K.ink, { max: 230 }); }
  function toyScene() {
    scenery('counter'); TH.live.counter?.(c, T);
    const { item: toy, beat, at, talking } = show, t = T - at, look = TH.cast.kid(toy.kid.look), seed = toy.kid.look % 9;
    const mood = beat < 3 ? 'normal' : { great: 'happy', okay: 'sad', bad: 'furious' }[toy.rating];
    const kidTalks = talking === 'kid', kx = lerp(-200, 290, ease((T - show.started) / .25));
    const hop = beat === 3 && toy.rating === 'great' ? Math.abs(Math.sin(T * 8)) * 30 : 0;
    P.person(c, { x: beat === 0 ? kx : 290, y: 712 - hop, s: 1.42, look, mood, t: T * 1000, shake: beat === 3 && toy.rating === 'bad' && t < 3.5 ? 4 : 0, open: kidTalks ? (toy.rating === 'bad' && beat === 3 ? yellFlap(T) : talkFlap(T, seed)) : beat === 2 && t > .15 ? 13 : 0 });
    if (beat >= 1) {
      const dx = beat === 1 ? (1 - ease(t / .5)) * 1000 : 0;
      P.person(c, { x: 1245 + dx, y: 712 - (beat === 1 && t < .5 ? Math.abs(Math.sin(T * 12)) * 12 : 0), s: 1.1, look: TH.cast.worker(toy.workers.wrap.n), mirror: true, open: talking === 'packer' ? talkFlap(T) : 0, mood: beat === 3 && toy.rating === 'great' ? 'happy' : 'normal' });
      P.line(c, [1090 + dx, 690, 1176 + dx, 580], K.ink, 10);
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
        const [word, n] = STAMP[toy.rating], col = K[toy.rating === 'great' ? 'good' : toy.rating];
        P.rect(c, -155, -80, 310, 160, col); c.strokeStyle = '#fff'; c.lineWidth = 5; c.setLineDash([14, 10]); c.strokeRect(-141, -66, 282, 132); c.setLineDash([]);
        P.text(c, word, 0, 12, 72, '#fff', { max: 260 }); for (let i = 0; i < 3; i++) P.star(c, -46 + i * 46, 38, 17, i < n ? K.gold : P.shade(col, -.35), { shadow: false });
      });
      if (t > .6) P.at(c, 1330, 250, pop(t - .6), 6, () => { P.circ(c, 0, 0, 46, K.cream); P.text(c, `+${toy.points}`, 0, 16, 44, K.ink); });
    }
    counter();
  }
  // Kids who got coal (or a rock), eight to a page, each with whatever had been made of their toy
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
    return by ? `${by.name} ${W.packing}` : W.unpacked;
  };
  function coalScene() {
    scenery('night'); TH.live.night?.(c, T);
    const { kids } = show.item, pages = pagesOf(kids), per = perPage(kids);
    // While it plays, the page with the newest kid; afterwards, round and round until the VIP moves on
    const page = show.over ? Math.floor((T - show.over) / 6) % pages : Math.max(0, Math.floor((show.beat - 1) / per));
    hanging(470, 1130, 20); P.rect(c, 420, 12, 760, 78, K.night); P.text(c, 'MEANWHILE, NO TOYS FOR...', 800, 70, 46, K.cream, { max: 720 });
    if (pages > 1) { P.rect(c, 1400, 18, 180, 46, K.cream); P.text(c, `${page + 1} OF ${pages}`, 1490, 51, 28, K.ink); }
    const here = kids.slice(page * per, (page + 1) * per), rows = here.length > 3 ? 2 : 1, wide = Math.ceil(here.length / rows);
    const k = rows > 1 ? 1 : Math.min(1.45, 1560 / wide / 392), gap = 392 * k;
    const drawn = here.map((q, j) => {
      const i = page * per + j; if (i >= show.beat) return null;
      const row = Math.floor(j / wide), n = row ? here.length - wide : wide, age = i === show.beat - 1 && !show.over ? T - show.at : 9;
      return { q, i, age, x: 800 + (j % wide - (n - 1) / 2) * gap, y: rows > 1 ? 488 + row * 396 : 800 };
    }).filter(Boolean);
    for (const { q, i, age, x, y } of drawn) P.at(c, x, y - (1 - ease(age / .25)) * 300, k, 0, () => {
      const talking = show.talking === i, any = q.sketch?.length;
      P.person(c, { x: -112, y: -66, s: .66, look: TH.cast.kid(q.kid.look), mood: ['sad', 'furious', 'angry'][i % 3], t: T * 1000, shake: talking ? 2 : 0, open: talking ? yellFlap(T, i) : idleFlap(T, i), hold: () => TH.dud(c, 0, -62, .95) });
      P.at(c, 72, -176, 1, [2, -2, 1.5, -1.5][i % 4], () => {
        P.rect(c, -112, -92, 224, 184, '#FFFDF6');
        const pic = any && thumb(q);
        if (pic) c.drawImage(pic, -106, -85, 212, 170); else if (!any) P.text(c, '?', 0, 44, 130, K.ghost);
      });
      P.at(c, 72, -84, 1, [-3, 2, -2, 3][i % 4], () => { P.rect(c, -114, -19, 228, 38, K.bad); P.text(c, howFar(q).toUpperCase(), 0, 9, 24, '#fff', { max: 212 }); });
      P.rect(c, -188, -58, 376, 58, K.slip); P.block(c, q.toy, 0, -28, 356, 52, 31, K.ink, 'Hand', 1);
    });
    for (const { q, i, age, x, y } of drawn) if (show.talking === i || age < 1.5 || (show.talking === null && i % 4 === Math.floor(T / 3) % 4)) P.bubble(c, q.line, x - 112 * k, y - 262 * k, { size: 27, w: 380, lo: 8 });
  }
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  const plain = (n) => (n < 0 ? '−' : '') + Math.abs(n);
  function scoreScene() {
    scenery('office'); TH.live.office?.(c, T);
    const { item: r, beat } = show;
    P.person(c, { x: 330, y: 850, s: 1.75, look: TH.cast.boss, mood: r.points > 0 ? 'normal' : 'angry', open: show.talking === 'boss' ? talkFlap(T) : 0 });
    if (beat >= 5) P.bubble(c, r.boss, 400, 318, { size: 42, w: 620 });
    P.at(c, 1090, 470, 1, 1, () => {
      P.rect(c, -330, -330, 660, 660, '#FFFDF6'); TH.banner(c, -330, -330, 660, 92, K.sign); P.text(c, r.name, 0, -266, 58, K.signText, { max: 600 });
      const rows = [['Great toys', r.great, 10, K.good], ['Okay toys', r.okay, 5, K.okay], ['Bad toys', r.bad, 1, K.bad], [W.duds, r.coal, -7, K.dud]];
      rows.forEach(([l, n, pts, col], i) => { if (beat <= i) return; const y = -158 + i * 78; P.circ(c, -262, y - 16, 31, col); P.text(c, n, -262, y, 38, '#fff'); P.text(c, l, -212, y, 46, K.ink, { f: 'Hand', align: 'left' }); P.text(c, signed(n * pts), 285, y, 46, n * pts < 0 ? K.bad : K.ink, { align: 'right' }); });
      if (beat >= 5) { P.line(c, [-290, 130, 290, 130], K.ink, 5); P.text(c, 'This shift', -285, 192, 50, K.ink, { align: 'left' }); P.text(c, signed(r.points) || '0', 285, 192, 62, r.points < 0 ? K.bad : K.good, { align: 'right' }); P.text(c, 'Total', -285, 276, 62, K.ink, { align: 'left' }); P.text(c, plain(r.total), 285, 276, 78, r.total < 0 ? K.bad : K.ink, { align: 'right' }); }
    });
  }

  // ---------- final ----------
  function final() {
    const f = S.final, t = T - phaseAt;
    scenery('end'); TH.live.end?.(c, T);
    const good = f.total > f.best * .4;
    P.person(c, { x: 190, y: 790, s: 1.4, look: TH.cast.boss, mood: good ? 'happy' : 'angry', open: finalTalk ? talkFlap(T) : 0 });
    P.at(c, 800, 118, pop(t), -1, () => { TH.banner(c, -560, -92, 1120, 184, good ? K.good : K.bad); P.text(c, f.title, 0, 26, 100, '#fff', { max: 1040 }); P.text(c, `FINAL SCORE ${plain(f.total)} (${W.perfect(f.best)})`, 0, 72, 30, K.finalNote, { max: 1000 }); });
    if (t > .8) P.bubble(c, f.line, 230, 372, { size: 34, w: 400 });
    P.at(c, 700, 420, 1, .6, () => {
      P.rect(c, -260, -178, 520, 356, '#FFFDF6');
      ['Great', 'Okay', 'Bad', W.dud, 'Pts'].forEach((h, i) => P.text(c, h, -52 + i * 66, -126, 23, [K.good, K.okay, K.bad, K.dud, K.ink][i]));
      f.shifts.forEach((r, j) => { const y = -62 + j * 72; P.text(c, r.name, -242, y, 28, K.ink, { f: 'Hand', align: 'left', max: 150 }); [r.great, r.okay, r.bad, r.coal, plain(r.points)].forEach((v, i) => P.text(c, v, -52 + i * 66, y, 34, i === 4 && r.points < 0 ? K.bad : K.ink)); });
      P.line(c, [-240, 112, 240, 112], K.ink, 4); P.text(c, 'Total', -242, 156, 36, K.ink, { align: 'left' }); P.text(c, plain(f.total), 236, 158, 46, f.total < 0 ? K.bad : K.good, { align: 'right' });
    });
    [[f.top, 'TOY OF THE YEAR', K.gold, 1130, 385, 2], [f.flop, 'NIGHTMARE FUEL', K.bad, 1418, 610, -3]].forEach(([toy, label, col, x, y, rot], i) => {
      if (!toy || t < 1.2 + i * .7) return;
      P.at(c, x, y, .85 * pop(t - 1.2 - i * .7), rot, () => {
        P.rect(c, -170, -172, 340, 344, '#FFFDF6'); sheetOf(toy, true).drawTo(c, -150, -122, 300, 240);
        P.rect(c, -170, -172, 340, 46, col); P.text(c, label, 0, -139, 28, col === K.gold ? K.ink : '#fff');
        P.block(c, toy.tag ? `“${toy.tag}”` : '(no name)', 0, 126, 320, 36, 29, K.ink, 'Hand', 1); P.text(c, `they wanted ${Paper_a(toy.toy)}`, 0, 163, 23, K.faint, { f: 'Hand', max: 325 });
      });
    });
    P.rect(c, 390, 624, 800, 156, K.slip);
    f.crew.forEach((e, i) => { const x = 492 + (i % 4) * 199, y = 662 + Math.floor(i / 4) * 70; P.text(c, e.name, x, y, 31, P.shade(P.PLAYERS[e.n], -.3), { f: 'Hand', max: 188 }); P.text(c, `${e.draw + e.paint + e.wrap} job${e.draw + e.paint + e.wrap === 1 ? '' : 's'} done`, x, y + 27, 24, K.soft, { f: 'Hand', max: 188 }); });
    P.rect(c, 400, 812, 800, 56, K.ink); P.text(c, `${S.players.find((p) => p.vip)?.name || 'The VIP'} can start another game`, 800, 850, 32, K.cream, { max: 760 });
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
    if (S && TH) {
      c.setTransform(k, 0, 0, k, 0, 0);
      SCENES[S.phase]?.();
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(grain, 0, 0);
    }
    requestAnimationFrame(frame);
  }

  const MUSIC = { lobby: { bpm: 92, vol: .1 }, intro: { bpm: 104, vol: .12 }, closing: null, gallery: { bpm: 80, vol: .035 }, final: { bpm: 100, vol: .08 } };
  let quiet = false;
  const tune = () => V.music(quiet || !S ? null : S.phase === 'shift' ? { bpm: 108 + S.shift * 14, vol: .11 } : MUSIC[S.phase]);
  // Everything on screen and in the speakers changes together
  const festive = document.getElementById('xmas');
  function wear(name) {
    if (TH === Themes[name] || !Themes[name]) return;
    TH = Themes[name]; K = TH.colours; W = TH.words.tv;
    document.title = TH.tvTitle; document.documentElement.dataset.theme = name;
    festive.setAttribute('aria-checked', name === 'christmas');
    still.clear(); V.hush(); V.theme(TH.sound);
  }
  function toggleTheme() { if (S?.phase === 'lobby') socket.emit('theme', { theme: S.theme === 'christmas' ? 'classic' : 'christmas' }); }
  function onState(s) {
    const old = S; S = s; skew = s.now - Date.now();
    wear(s.theme); festive.hidden = s.phase !== 'lobby';
    if (!old || old.phase !== s.phase || old.shift !== s.shift) {
      phaseAt = T;
      if (s.phase !== 'gallery') { show = null; V.hush(); }
      if (s.phase === 'intro') { people = new Map(); workerAt = new Map(); packed = {}; V.sfx('start'); }
      if (s.phase === 'lobby') { births.clear(); did.clear(); }
      if (s.phase === 'closing') V.sfx('whistle');
      if (s.phase === 'final') { V.sfx(s.final.total > s.final.best * .4 ? 'great' : 'bad'); setTimeout(async () => { if (S.phase !== 'final') return; finalTalk = true; await V.say(s.final.line, { kind: 'boss', tts: S.tts }); finalTalk = false; }, 1000); }
      tune();
    }
    if (old && old.phase === 'lobby' && s.phase === 'lobby') {
      if (s.theme !== old.theme) V.sfx('start');
      if (s.players.length > old.players.length) { V.sfx('bell'); V.babble(5, { kind: 'worker', seed: s.players.length }); }
      if (s.ideas > old.ideas) V.sfx('paper');
      if (s.tts !== old.tts) V.say(s.tts ? 'Voices are on! This is what we sound like.' : 'Blah blah blah blah', { kind: 'worker', seed: 1, tts: s.tts });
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
  socket.on('theme', ({ theme }) => wear(theme));
  socket.on('state', onState);
  V.onvoices = (n) => socket.emit('tv:hello', { voices: n });

  const btn = document.getElementById('sound');
  const unlock = () => { const was = V.live(); V.unlock(); btn.hidden = true; return was; };
  btn.onclick = (e) => { e.stopPropagation(); unlock(); btn.blur(); };
  festive.onclick = () => { toggleTheme(); festive.blur(); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); return; }
    if (e.key === 'm' || e.key === 'M') { quiet = !quiet; tune(); return; }
    if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) { toggleTheme(); return; }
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
