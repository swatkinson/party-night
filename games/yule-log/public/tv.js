// Burn After Unwrapping, the TV: a fireplace that's always on. The server sends the room's state
// ('state') and things that happened ('fx'); this page only draws them. Everything is on one canvas
// on a 1600×900 stage, with the text (stockings, banners, the ticker) as HTML on top.
(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const cv = $('fire');
  const g = cv.getContext('2d');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = 1600, H = 900;
  const socket = PARTY.socket();
  const { ITEMS } = window.YULE;

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / W, innerHeight / H)})`; };
  addEventListener('resize', fit);
  fit();

  // ---------- the room's geometry ----------
  const OPEN = { x: 430, y: 390, w: 740, h: 440 }; // the firebox opening
  const FLOOR = 800; // where things come to rest inside
  const FIRE_X = 800;

  // ---------- pre-rendered layers ----------
  const layer = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), c); return c; };

  const bricks = (c, x0, y0, w, h, base, mortar, dark = 0) => {
    c.fillStyle = mortar; c.fillRect(x0, y0, w, h);
    const bw = 62, bh = 26;
    for (let r = 0, y = y0; y < y0 + h; r++, y += bh) {
      for (let x = x0 - (r % 2 ? bw / 2 : 0); x < x0 + w; x += bw) {
        const l = 40 + Math.random() * 14 - dark;
        c.fillStyle = `hsl(${base + rand(-6, 6)}, ${48 + rand(-8, 8)}%, ${Math.max(4, l * 0.62)}%)`;
        c.fillRect(Math.max(x0, x + 2), y + 2, Math.min(bw - 4, x0 + w - x - 2), bh - 4);
      }
    }
  };

  const BG = layer(W, H, (c) => {
    // Wallpaper: deep green with gold stripes and little diamonds
    c.fillStyle = '#163326'; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 80) { c.fillStyle = 'rgba(214,176,90,.08)'; c.fillRect(x, 0, 8, H); c.fillRect(x + 36, 0, 3, H); }
    c.fillStyle = 'rgba(214,176,90,.1)';
    for (let y = 30; y < 640; y += 70) for (let x = 58; x < W; x += 80) { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.fill(); }
    // Wainscot and floor
    c.fillStyle = '#3B2416'; c.fillRect(0, 640, W, 200);
    for (let x = 0; x < W; x += 120) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(x + 14, 660, 92, 150); }
    c.fillStyle = '#2A170D'; c.fillRect(0, 836, W, 64);
    for (let x = 0; x < W; x += 140) { c.fillStyle = 'rgba(255,200,140,.04)'; c.fillRect(x, 836, 70, 64); }
    // Inside the firebox: dark sooty bricks and a floor
    bricks(c, OPEN.x, OPEN.y, OPEN.w, OPEN.h, 12, '#120806', 22);
    const soot = c.createLinearGradient(0, OPEN.y, 0, OPEN.y + OPEN.h);
    soot.addColorStop(0, 'rgba(0,0,0,.95)'); soot.addColorStop(0.55, 'rgba(0,0,0,.7)'); soot.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = soot; c.fillRect(OPEN.x, OPEN.y, OPEN.w, OPEN.h);
    c.fillStyle = '#1A0E09';
    c.beginPath(); c.moveTo(OPEN.x, OPEN.y + OPEN.h); c.lineTo(OPEN.x + 70, FLOOR - 20); c.lineTo(OPEN.x + OPEN.w - 70, FLOOR - 20); c.lineTo(OPEN.x + OPEN.w, OPEN.y + OPEN.h); c.fill();
    // Ash bed
    c.fillStyle = 'rgba(120,110,100,.35)'; c.beginPath(); c.ellipse(FIRE_X, FLOOR + 18, 300, 22, 0, 0, Math.PI * 2); c.fill();
  });

  // The surround is drawn over whatever is in the fire, with the opening cut out
  const FG = layer(W, H, (c) => {
    const S = { x: 270, y: 300, w: 1060, h: 540 };
    bricks(c, S.x, S.y, S.w, S.h, 8, '#3A2A22');
    const shade = c.createLinearGradient(0, S.y, 0, S.y + S.h); shade.addColorStop(0, 'rgba(0,0,0,.25)'); shade.addColorStop(1, 'rgba(0,0,0,.05)');
    c.fillStyle = shade; c.fillRect(S.x, S.y, S.w, S.h);
    // Arch-topped opening
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    c.beginPath(); c.moveTo(OPEN.x, OPEN.y + OPEN.h); c.lineTo(OPEN.x, OPEN.y + 60); c.quadraticCurveTo(OPEN.x, OPEN.y, OPEN.x + 90, OPEN.y);
    c.lineTo(OPEN.x + OPEN.w - 90, OPEN.y); c.quadraticCurveTo(OPEN.x + OPEN.w, OPEN.y, OPEN.x + OPEN.w, OPEN.y + 60); c.lineTo(OPEN.x + OPEN.w, OPEN.y + OPEN.h); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
    // Keystone trim around the opening
    c.strokeStyle = '#6E5243'; c.lineWidth = 14;
    c.beginPath(); c.moveTo(OPEN.x - 7, OPEN.y + OPEN.h); c.lineTo(OPEN.x - 7, OPEN.y + 60); c.quadraticCurveTo(OPEN.x - 7, OPEN.y - 7, OPEN.x + 90, OPEN.y - 7);
    c.lineTo(OPEN.x + OPEN.w - 90, OPEN.y - 7); c.quadraticCurveTo(OPEN.x + OPEN.w + 7, OPEN.y - 7, OPEN.x + OPEN.w + 7, OPEN.y + 60); c.lineTo(OPEN.x + OPEN.w + 7, OPEN.y + OPEN.h); c.stroke();
    // Hearth stone
    c.fillStyle = '#5B4A42'; c.fillRect(220, 826, 1160, 30); c.fillStyle = '#6E5A50'; c.fillRect(220, 826, 1160, 8);
    // Mantel shelf
    const m = c.createLinearGradient(0, 250, 0, 312); m.addColorStop(0, '#6B3A1F'); m.addColorStop(1, '#3E200F');
    c.fillStyle = m; c.fillRect(230, 262, 1140, 50);
    c.fillStyle = '#7E4A2A'; c.fillRect(214, 248, 1172, 22); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(214, 248, 1172, 4);
    for (let x = 300; x < 1340; x += 200) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, 278, 120, 22); }
    // Iron grate in front of the logs
    c.strokeStyle = '#1B1B1E'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(540, 812); c.lineTo(1060, 812); c.stroke();
    for (let x = 560; x <= 1040; x += 40) { c.beginPath(); c.moveTo(x, 812); c.lineTo(x - 6, 770); c.stroke(); }
    c.fillStyle = '#1B1B1E'; for (const x of [548, 1052]) { c.beginPath(); c.arc(x, 770, 12, 0, Math.PI * 2); c.fill(); }
  });

  // Mantel decorations: garland, candles, a clock
  const DECOR = layer(W, 300, (c) => {
    for (let i = 0; i < 70; i++) {
      const x = 222 + i * 16.6, y = 252 + Math.sin(i * 0.35) * 5;
      c.fillStyle = `hsl(${130 + rand(-10, 10)}, 45%, ${18 + rand(0, 12)}%)`;
      c.beginPath(); c.ellipse(x, y, 16, 9, rand(-1, 1), 0, Math.PI * 2); c.fill();
      if (i % 5 === 2) { c.fillStyle = pick(['#C8312F', '#F2C230', '#C8312F']); c.beginPath(); c.arc(x, y + 2, 5, 0, Math.PI * 2); c.fill(); }
    }
    for (const x of [300, 1300]) {
      c.fillStyle = '#F4EEE0'; c.fillRect(x - 13, 160, 26, 90); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + 4, 160, 9, 90);
      c.fillStyle = '#B8902F'; c.fillRect(x - 22, 242, 44, 10);
    }
  });

  // Soft round sprites for flames, embers and smoke, tinted once
  const blob = (r, g2, b, size = 64) => layer(size, size, (c) => {
    const gr = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, `rgba(${r},${g2},${b},1)`); gr.addColorStop(0.35, `rgba(${r},${g2},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g2},${b},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, size, size);
  });
  const TINT = {
    core: blob(255, 240, 190), yellow: blob(255, 196, 70), orange: blob(255, 120, 30), red: blob(200, 40, 10),
    pink: blob(255, 120, 190), white: blob(255, 255, 255), blue: blob(90, 160, 255), green: blob(110, 230, 120),
    purple: blob(190, 110, 255), gold: blob(255, 215, 90), smoke: blob(70, 64, 60), steam: blob(230, 236, 245),
  };
  const RAINBOW = ['pink', 'blue', 'green', 'purple', 'gold', 'yellow'];
  const GLOW = blob(255, 140, 50, 512);

  // ---------- logs ----------
  const LOG = layer(300, 70, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 70); gr.addColorStop(0, '#5A3620'); gr.addColorStop(1, '#24140A');
    c.fillStyle = gr; c.beginPath(); c.roundRect(10, 8, 270, 54, 26); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(30 + i * 40, 14); c.lineTo(60 + i * 40, 56); c.stroke(); }
    c.fillStyle = '#B8875A'; c.beginPath(); c.ellipse(270, 35, 18, 26, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7A5230'; c.lineWidth = 2; for (const r of [6, 12, 18]) { c.beginPath(); c.ellipse(270, 35, r * 0.7, r, 0, 0, Math.PI * 2); c.stroke(); }
  });
  const logs = [{ x: 690, y: 785, a: 0.08, f: 1 }, { x: 910, y: 788, a: -0.1, f: -1 }, { x: 800, y: 755, a: 0.02, f: 1 }];

  // ---------- state ----------
  let state = null;
  let heat = 0.5; // how big the fire is right now
  let boost = 0; // stoke, whoosh and the like, decays
  let damp = 0; // steam and snow, pushes it down for a moment
  let shake = 0;
  let flash = 0, flashTint = '255,180,80';
  const parts = []; // particles
  const things = []; // items flying or burning
  const bubbles = []; // speech bubbles
  const debris = []; // leftovers, like a snowman's carrot
  let tPrev = performance.now();
  const startedAt = Date.now();

  function spawn(p) { if (parts.length < 900) parts.push(p); }
  function flame(x, y, tint, s = 1, vx = 0, vy = 0) {
    spawn({ k: 'flame', x, y, vx: vx + rand(-12, 12), vy: vy - rand(60, 120) * s, life: 0, max: rand(0.5, 1.0), size: rand(34, 60) * s, tint });
  }
  function ember(x, y, s = 1, tint = 'yellow') { spawn({ k: 'ember', x, y, vx: rand(-60, 60) * s, vy: -rand(60, 220) * s, life: 0, max: rand(0.8, 2.2), size: rand(3, 6), tint, wob: rand(0, 6) }); }
  function smoke(x, y, s = 1, tint = 'smoke') { spawn({ k: 'smoke', x, y, vx: rand(-15, 15), vy: -rand(30, 70), life: 0, max: rand(1.8, 3.2), size: rand(40, 80) * s, tint }); }
  function spark(x, y, speed, tint, max = 1.2) { const a = rand(0, Math.PI * 2); spawn({ k: 'spark', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - speed * 0.3, life: 0, max: rand(max * 0.5, max), size: rand(4, 8), tint }); }
  function bit(x, y, color, speed = 300) { const a = rand(-Math.PI, 0); spawn({ k: 'bit', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0, max: rand(1, 2), size: rand(5, 10), color, rot: rand(0, 6), vr: rand(-10, 10) }); }

  // ---------- items: sprite, burn mask, life ----------
  const RES = 1.25; // sprite resolution
  function makeSprite(id, extra) {
    const it = ITEMS[id] || ITEMS.coal;
    const [w, h] = it.size;
    const pad = 30;
    const cw = Math.ceil((w + pad * 2) * RES), ch = Math.ceil((h + pad * 2) * RES);
    const src = layer(cw, ch, (c) => { c.scale(RES, RES); c.translate(w / 2 + pad, h / 2 + pad); it.draw(c, 0, extra || {}); });
    const data = src.getContext('2d').getImageData(0, 0, cw, ch);
    // Value noise with a pull towards the bottom, so things burn from below
    const gs = 9, grid = [];
    for (let i = 0; i < (gs + 1) * (gs + 1); i++) grid.push(Math.random());
    const gs2 = 23, grid2 = [];
    for (let i = 0; i < (gs2 + 1) * (gs2 + 1); i++) grid2.push(Math.random());
    const sm = (t) => t * t * (3 - 2 * t);
    const vn = (gr, n, u, v) => {
      const x = u * n, y = v * n, xi = Math.min(n - 1, Math.floor(x)), yi = Math.min(n - 1, Math.floor(y)), fx = sm(x - xi), fy = sm(y - yi);
      const a = gr[yi * (n + 1) + xi], b = gr[yi * (n + 1) + xi + 1], c = gr[(yi + 1) * (n + 1) + xi], d = gr[(yi + 1) * (n + 1) + xi + 1];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    };
    const noise = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      noise[y * cw + x] = clamp(0.45 * vn(grid, gs, x / cw, y / ch) + 0.18 * vn(grid2, gs2, x / cw, y / ch) + 0.42 * (1 - y / ch) - 0.02, 0, 1);
    }
    const out = layer(cw, ch, () => {});
    out.getContext('2d').drawImage(src, 0, 0);
    return { src, orig: data.data, noise, out, octx: out.getContext('2d'), img: out.getContext('2d').createImageData(cw, ch), cw, ch, w: w + pad * 2, h: h + pad * 2, lastP: -1 };
  }

  function updateBurn(sp, p, glowy = 0) {
    if (Math.abs(p - sp.lastP) < 0.004 && !glowy) return;
    sp.lastP = p;
    const o = sp.orig, n = sp.noise, d = sp.img.data;
    const thr = p * 1.12;
    const heatTint = Math.min(0.55, p * 0.7);
    for (let i = 0, j = 0; i < n.length; i++, j += 4) {
      const a = o[j + 3];
      if (!a) { d[j + 3] = 0; continue; }
      const v = n[i];
      if (v < thr - 0.09) { d[j + 3] = 0; continue; }
      if (v < thr - 0.035) { // glowing edge
        const k = (v - (thr - 0.09)) / 0.055;
        d[j] = 255; d[j + 1] = 90 + k * 140; d[j + 2] = 20 + k * 60; d[j + 3] = a; continue;
      }
      if (v < thr + 0.07) { // char
        const k = (v - (thr - 0.035)) / 0.105;
        d[j] = 20 + k * 40; d[j + 1] = 12 + k * 22; d[j + 2] = 8 + k * 14; d[j + 3] = a; continue;
      }
      const f = 1 - heatTint;
      d[j] = o[j] * f + 60 * heatTint; d[j + 1] = o[j + 1] * f + 20 * heatTint; d[j + 2] = o[j + 2] * f; d[j + 3] = a;
    }
    sp.octx.putImageData(sp.img, 0, 0);
  }

  // Throw an item into the fire. e: the 'fx' throw event from the server
  function throwIn(e, already = 0) {
    const it = ITEMS[e.item] || ITEMS.coal;
    const sp = makeSprite(e.item, { text: e.text, drawing: e.drawing, verdict: e.verdict });
    const landX = clamp(FIRE_X + e.x * 300 + rand(-30, 30), OPEN.x + 110, OPEN.x + OPEN.w - 110);
    const scale = 0.82;
    const th = {
      e, it, sp, fx: e.fx, by: e.by, color: e.color,
      x0: FIRE_X + e.x * 520, y0: H + 160, s0: 1.7,
      x: landX, y: FLOOR - (it.size[1] * scale) / 2 + 6 + rand(-8, 8), s: scale,
      arc: 160 + (e.power ?? 0.6) * 260, rot0: rand(-1.4, 1.4), rot: rand(-0.25, 0.25),
      t: already ? 1 : 0, fly: 0.85 + (1 - (e.power ?? 0.6)) * 0.35,
      age: already, burn: e.burn, landed: !!already, bounce: 0, done: false, gone: 0,
      fxState: {}, spin: rand(-6, 6),
    };
    if (!already) SFX.whoosh();
    else th.landed = true;
    things.push(th);
    return th;
  }

  // Each special effect: on landing, every frame while burning (p from 0 to 1), and when it's done
  const say = (th, text, dur = 2.6, big = false) => bubbles.push({ th, text, life: 0, max: dur, big });
  const FX = {
    stubborn: { prog: (p) => Math.min(0.24, p * 0.5), tick(th, dt, p) { if (Math.random() < dt * 0.6) smoke(th.x, th.y - 40, 0.8); if (p > 0.6 && !th.fxState.said) { th.fxState.said = 1; say(th, pick(['...', 'Is that all you\'ve got?', 'I have survived worse.', 'I am eternal.']), 3); } } },
    wool: { tick(th, dt, p) { if (Math.random() < dt * 5) smoke(th.x + rand(-60, 60), th.y - 20, 1); } },
    peppermint: { tint: 'pink', tick(th, dt) { if (Math.random() < dt * 14) flame(th.x + rand(-40, 40), th.y, pick(['pink', 'white', 'pink']), 0.8); } },
    coal: { prog: () => 0, glow: true, tick(th, dt) { if (Math.random() < dt * 2) ember(th.x + rand(-40, 40), th.y - 20, 0.6, 'orange'); } },
    pop: {
      tick(th, dt, p) {
        if (Math.random() < dt * 2.2 * (p > 0.1)) {
          SFX.pop(); for (let i = 0; i < 8; i++) spark(th.x + rand(-40, 40), th.y - 20, 300, 'yellow', 0.5);
          bit(th.x, th.y - 30, '#6E3B1E', 500);
          popText(th.x + rand(-60, 60), th.y - 100, pick(['POP!', 'POP', 'pop!', 'BANG!']));
        }
        if (p > 0.45 && !th.fxState.bonk) { th.fxState.bonk = 1; bonk(th); }
      },
    },
    sparkle: { tint: 'gold', land() { SFX.sparkle(); }, tick(th, dt) { if (Math.random() < dt * 30) spark(th.x + rand(-90, 90), th.y + rand(-50, 30), rand(60, 200), pick(RAINBOW), 1.2); } },
    paper: { tick(th, dt) { if (Math.random() < dt * 6) ember(th.x + rand(-60, 60), th.y - 40, 0.5, 'orange'); if (Math.random() < dt * 2) ash(th.x + rand(-60, 60), th.y - 40); } },
    letter: {
      land(th) { if (th.e.verdict) say(th, th.e.verdict === 'nice' ? pick(['Santa says: NICE. Aww.', 'NICE list. Well done.', 'Santa approves. Nice.']) : pick(['Santa says: NAUGHTY.', 'Straight to the naughty list.', 'Santa has read this. NAUGHTY.']), 2.8, th.e.verdict === 'naughty'); },
      tick(th, dt, p) { FX.paper.tick(th, dt); if (p > 0.45 && !th.fxState.sent) { th.fxState.sent = 1; say(th, 'To: North Pole (via chimney)', 2.4); } },
    },
    leafy: { tick(th, dt) { if (Math.random() < dt * 10) spark(th.x + rand(-40, 40), th.y - 30, 160, 'green', 0.8); } },
    scream: {
      land(th) { SFX.scream(); say(th, pick(['NOT THE GUMDROP BUTTONS!', 'I HAVE A FAMILY! THEY\'RE IN A TIN!', 'I\'M NOT DONE! I\'M BAKED!', 'AAAAAAAAAAA']), 2.4, true); },
      tick(th, dt, p) { if (p > 0.5 && !th.fxState.two) { th.fxState.two = 1; SFX.scream(); say(th, pick(['tell my cookies... I love them', 'Run, run, as fast as I... can\'t', 'it\'s getting crunchy in here']), 2.6); } },
    },
    steam: {
      land(th) { SFX.hiss(3); damp = 1.1; for (let i = 0; i < 26; i++) smoke(th.x + rand(-80, 80), th.y, 1.4, 'steam'); say(th, 'The tiny village has been evacuated.', 2.6); },
      tick(th, dt) { if (Math.random() < dt * 8) smoke(th.x + rand(-50, 50), th.y - 20, 1, 'steam'); },
      end(th) { for (let i = 0; i < 20; i++) bit(th.x, th.y, pick(['#BFE1FF', '#ffffff', '#9ACBF0']), 350); SFX.pop(); },
    },
    hoho: { land(th) { SFX.hoho(); say(th, 'Ho ho h... HO HO NOOOO', 2.6, true); }, tick(th, dt, p) { if (p > 0.6 && !th.fxState.two) { th.fxState.two = 1; say(th, 'I\'m on the wrong side of the chimney!', 2.6); } } },
    sing: {
      land(th) { th.fxState.song = SFX.singer(); },
      tick(th, dt, p) { if (th.fxState.song) th.fxState.song.progress = p; if (Math.random() < dt * 3) notes(th.x + rand(-40, 40), th.y - 60, p); },
      end(th) { th.fxState.song?.stop(); },
    },
    lights: { tick(th, dt, p) { if (Math.random() < dt * 4) { const x = th.x + rand(-70, 70), y = th.y + rand(-50, 40); for (let i = 0; i < 10; i++) spark(x, y, 220, pick(['red', 'green', 'gold', 'blue', 'pink']), 0.6); if (Math.random() < 0.3) SFX.pop(); } } },
    whoosh: {
      land(th) { SFX.roar(); boost = Math.max(boost, 2.6); flash = 0.9; flashTint = '120,170,255'; shake = 10; for (let i = 0; i < 80; i++) flame(th.x + rand(-160, 160), th.y, pick(['blue', 'blue', 'core', 'yellow']), 2.2, 0, -rand(100, 300)); say(th, pick(['Eyebrows: gone.', 'Uncle Rick would be proud.', 'That was mostly rum.']), 2.6); },
    },
    boom: {
      land(th) {
        setTimeout(() => {
          SFX.boom(); shake = 26; flash = 1; flashTint = '255,230,160'; boost = Math.max(boost, 2);
          for (let i = 0; i < 160; i++) spark(th.x, th.y - 30, rand(200, 900), pick(['gold', 'red', 'blue', 'green', 'white', 'purple']), 1.8);
          for (let i = 0; i < 6; i++) rocket(th.x + rand(-60, 60), th.y - 40, i * 0.25);
          popText(th.x, th.y - 160, 'KABOOM!', true);
        }, 700);
      },
    },
    melt: {
      prog: () => 0,
      squash: true,
      land(th) { say(th, pick(['I knew this was coming.', 'Warm. Too warm.', 'Tell the kids I said hi.']), 2.6); },
      tick(th, dt, p) { if (Math.random() < dt * 10) smoke(th.x + rand(-50, 50), th.y - 40 + p * 60, 1, 'steam'); damp = Math.max(damp, 0.35); if (p > 0.7 && !th.fxState.said) { th.fxState.said = 1; say(th, 'worth it', 2); } },
      end(th) { SFX.hiss(1.2); debris.push({ x: th.x - 20, y: FLOOR + 6, kind: 'carrot', life: 0, max: 30 }, { x: th.x + 26, y: FLOOR + 10, kind: 'coal', life: 0, max: 30 }, { x: th.x + 6, y: FLOOR + 2, kind: 'hat', life: 0, max: 30 }); },
    },
    watch: {
      eyes: true,
      land(th) { say(th, pick(['I see you.', 'I\'m telling Santa.', 'Noted.']), 2.4); },
      tick(th, dt, p) { if (p > 0.75 && !th.fxState.said) { th.fxState.said = 1; say(th, 'still watching', 2.4); } },
    },
    inflate: {
      prog: () => 0,
      puff: true,
      land(th) { SFX.squeal(); },
      tick(th, dt, p) { if (p > 0.92 && !th.fxState.popped) { th.fxState.popped = 1; th.age = th.burn; } },
      end(th) { SFX.bang(); shake = 14; popText(th.x, th.y - 180, 'POP!', true); for (let i = 0; i < 60; i++) bit(th.x, th.y - 60, pick(['#ffffff', '#E8EEF8', '#3FA34D', '#C8312F']), rand(300, 800)); },
    },
    tree: {
      land() { boost = Math.max(boost, 1.4); },
      tick(th, dt, p) {
        if (Math.random() < dt * 30) flame(th.x + rand(-90, 90), th.y + rand(-80, 60), pick(['yellow', 'orange', 'core']), 1.5);
        if (Math.random() < dt * 3) { SFX.pop(); for (let i = 0; i < 12; i++) spark(th.x + rand(-60, 60), th.y + rand(-60, 40), 260, pick(['red', 'gold', 'blue', 'purple', 'pink']), 0.7); }
        if (p > 0.8 && !th.fxState.star) { th.fxState.star = 1; star(th); }
      },
    },
  };

  function ash(x, y) { spawn({ k: 'ash', x, y, vx: rand(-20, 20), vy: -rand(40, 90), life: 0, max: rand(2, 4), size: rand(4, 9), rot: rand(0, 6), vr: rand(-3, 3) }); }
  function notes(x, y, p) { spawn({ k: 'note', x, y, vx: rand(-20, 20), vy: -rand(40, 70) * (1 - p * 0.6), life: 0, max: 2, size: 36 - p * 10, ch: pick(['♪', '♫', '♩']), hue: p }); }
  function popText(x, y, text, big) { spawn({ k: 'text', x, y, vx: 0, vy: -50, life: 0, max: 1.1, size: big ? 110 : 44, text }); }
  function rocket(x, y, delay) { setTimeout(() => { SFX.whistle(); spawn({ k: 'rocket', x, y, vx: rand(-260, 260), vy: -rand(700, 950), life: 0, max: rand(0.7, 1.1), size: 6, tint: pick(['gold', 'red', 'blue', 'green', 'pink']) }); }, delay * 1000); }
  function star(th) { spawn({ k: 'star', x: th.x, y: th.y - 110, vx: rand(-40, 40), vy: -520, life: 0, max: 1.6, size: 40, rot: 0, vr: 9 }); popText(th.x, th.y - 220, 'The star has left the building', false); }
  // A chestnut leaves the fireplace and hits the screen
  function bonk(th) { spawn({ k: 'bonk', x: th.x, y: th.y - 40, tx: rand(500, 1100), ty: rand(380, 560), life: 0, max: 1.6 }); }

  // ---------- frame loop ----------
  function frame(now) {
    const dt = Math.min(0.05, (now - tPrev) / 1000);
    tPrev = now;
    const T = now / 1000;

    // Fire size: a cozy base, plus whatever is burning, plus stoking, minus steam
    let target = 0.55;
    for (const th of things) if (th.landed && !th.done) target += th.fx === 'tree' ? 0.7 : th.fx === 'coal' ? 0.15 : 0.22;
    target = Math.min(2.2, target) + boost - damp * 0.7;
    target = Math.max(0.12, target);
    heat += (target - heat) * Math.min(1, dt * 2.5);
    boost = Math.max(0, boost - dt * 0.9);
    damp = Math.max(0, damp - dt * 0.5);
    shake = Math.max(0, shake - dt * 40);
    flash = Math.max(0, flash - dt * 1.6);
    SFX.setHeat(heat);

    g.save();
    if (shake) g.translate(rand(-shake, shake), rand(-shake, shake));
    g.drawImage(BG, 0, 0);

    // Logs, glowing with the heat
    for (const l of logs) {
      g.save(); g.translate(l.x, l.y); g.rotate(l.a); g.scale(l.f, 1); g.drawImage(LOG, -150, -35); g.restore();
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(0.25 + heat * 0.25 + Math.sin(T * 7) * 0.05, 0, 0.8);
    g.drawImage(TINT.red, 560, 720, 480, 110); g.restore();

    // The base fire
    const rate = 50 * heat;
    for (let i = 0; i < rate * dt * 3; i++) {
      const x = FIRE_X + rand(-210, 210) * (0.7 + Math.min(1, heat) * 0.3);
      flame(x, 770 + rand(-15, 15), Math.random() < 0.25 ? 'core' : 'yellow', 0.7 + heat * 0.45);
    }
    if (Math.random() < dt * (1.5 + heat * 3)) ember(FIRE_X + rand(-200, 200), 760, 0.8 + heat * 0.5);
    if (Math.random() < dt * 0.04) logShift();

    // Things in the fire
    for (const th of things) stepThing(th, dt, T);
    for (let i = things.length - 1; i >= 0; i--) if (things[i].gone > 1) things.splice(i, 1);
    for (const th of things) if (th.landed) drawThing(th, T);

    // Debris (a snowman's carrot, and so on)
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i]; d.life += dt; if (d.life > d.max) { debris.splice(i, 1); continue; }
      g.save(); g.globalAlpha = clamp(d.max - d.life, 0, 1); g.translate(d.x, d.y);
      if (d.kind === 'carrot') { g.rotate(0.3); g.fillStyle = '#F28C38'; g.beginPath(); g.moveTo(0, -6); g.lineTo(44, 0); g.lineTo(0, 6); g.fill(); }
      else if (d.kind === 'coal') { g.fillStyle = '#222'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.arc(22, 2, 8, 0, 7); g.fill(); }
      else { g.rotate(-0.4); g.fillStyle = '#222'; g.fillRect(-18, -4, 36, 8); g.fillRect(-12, -30, 24, 28); }
      g.restore();
    }

    drawParticles(dt, 'back');
    g.drawImage(FG, 0, 0);
    g.drawImage(DECOR, 0, 0);
    // Candle flames on the mantel
    for (const x of [300, 1300]) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const f = 1 + Math.sin(T * 13 + x) * 0.08;
      g.drawImage(TINT.yellow, x - 14 * f, 128, 28 * f, 40 * f); g.drawImage(TINT.core, x - 7, 140, 14, 22);
      g.globalAlpha = 0.25; g.drawImage(TINT.orange, x - 70, 90, 140, 140); g.restore();
    }
    drawParticles(dt, 'front');
    for (const th of things) if (!th.landed) drawThing(th, T);
    drawBubbles(dt);

    // The room lit by the fire
    g.save(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = clamp(0.16 + heat * 0.12 + Math.sin(T * 5.3) * 0.02 + Math.sin(T * 11.7) * 0.015, 0, 0.6);
    g.drawImage(GLOW, FIRE_X - 900, 820 - 700, 1800, 1300);
    g.restore();
    if (flash) { g.fillStyle = `rgba(${flashTint},${flash * 0.6})`; g.fillRect(0, 0, W, H); }
    const vig = g.createRadialGradient(FIRE_X, 600, 300, FIRE_X, 500, 1100);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, `rgba(0,0,0,${0.55 - Math.min(0.25, heat * 0.1)})`);
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
    g.restore();
    requestAnimationFrame(frame);
  }

  function logShift() {
    SFX.thud(2);
    for (let i = 0; i < 40; i++) ember(FIRE_X + rand(-150, 150), 760, 1.6);
    logs[2].a = rand(-0.06, 0.08);
  }

  function stepThing(th, dt, T) {
    if (!th.landed) {
      th.t += dt / th.fly;
      if (th.t >= 1) {
        th.landed = true; th.bounce = 1;
        SFX.thud(th.it.mass);
        for (let i = 0; i < 18 + th.it.mass * 10; i++) ember(th.x + rand(-60, 60), FLOOR - 20, 1.2 + th.it.mass * 0.3);
        boost = Math.max(boost, 0.25);
        FX[th.fx]?.land?.(th);
      }
      return;
    }
    th.bounce = Math.max(0, th.bounce - dt * 3);
    if (th.done) { th.gone += dt * 1.2; return; }
    th.age += dt;
    const raw = clamp(th.age / th.burn, 0, 1);
    const fx = FX[th.fx] || {};
    th.p = fx.prog ? fx.prog(raw) : raw;
    th.raw = raw;
    fx.tick?.(th, dt, raw);
    // Flames lick up off whatever is burning
    const n = (fx.prog && fx.prog(raw) === 0 ? 4 : 18) * dt * (0.4 + Math.sin(raw * Math.PI));
    for (let i = 0; i < n; i++) flame(th.x + rand(-th.it.size[0], th.it.size[0]) * 0.35 * th.s, th.y + rand(-th.it.size[1] * 0.3, th.it.size[1] * 0.35) * th.s, fx.tint && Math.random() < 0.6 ? fx.tint : 'orange', 0.75);
    if (Math.random() < dt * 1.2) smoke(th.x, th.y - 60, 0.7);
    if (raw >= 1) { th.done = true; fx.end?.(th); for (let i = 0; i < 14; i++) ash(th.x + rand(-60, 60), th.y); }
  }

  function drawThing(th, T) {
    const sp = th.sp;
    let x, y, s, r;
    if (!th.landed) {
      const k = th.t, e = 1 - Math.pow(1 - k, 2);
      x = th.x0 + (th.x - th.x0) * e;
      y = th.y0 + (th.y - th.y0) * k - Math.sin(k * Math.PI) * th.arc;
      s = th.s0 + (th.s - th.s0) * e;
      r = th.rot0 * (1 - k) + th.rot + th.spin * (1 - k) * 0.3;
    } else {
      x = th.x; y = th.y - Math.sin(th.bounce * Math.PI) * 20 * th.bounce / Math.max(0.5, th.it.mass);
      s = th.s; r = th.rot;
    }
    const fx = FX[th.fx] || {};
    const raw = th.raw || 0;
    if (th.landed) updateBurn(sp, th.p || 0);
    g.save();
    g.translate(x, y); g.rotate(r);
    let sx = s, sy = s, oy = 0;
    if (fx.squash && th.landed) { sy = s * (1 - raw * 0.85); sx = s * (1 + raw * 0.25); oy = (sp.h * s - sp.h * sy) / 2; }
    if (fx.puff && th.landed) { const k = 1 + raw * 1.3 + Math.sin(T * 9) * 0.03 * raw; sx = s * k; sy = s * k; oy = -(sp.h * sy - sp.h * s) / 2; }
    g.globalAlpha = clamp(1 - th.gone, 0, 1);
    g.drawImage(th.landed ? sp.out : sp.src, -sp.w * sx / 2, -sp.h * sy / 2 + oy, sp.w * sx, sp.h * sy);
    if (fx.glow && th.landed) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + Math.sin(T * 3 + th.x) * 0.15; g.drawImage(TINT.orange, -sp.w * s * 0.4, -sp.h * s * 0.35, sp.w * s * 0.8, sp.h * s * 0.7); }
    if (fx.eyes && th.landed && th.gone < 1) {
      // The elf's eyes outlast the elf
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(1 - th.gone * 0.6, 0, 1);
      for (const sd of [-1, 1]) {
        const ex = sd * 11 * s, ey = -36 * s;
        g.fillStyle = raw > 0.5 ? `rgba(255,${Math.round(240 - raw * 200)},${Math.round(200 - raw * 180)},1)` : '#fff';
        g.beginPath(); g.arc(ex, ey, 8 * s, 0, 7); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.arc(ex + Math.sin(T * 0.8) * 2 * s, ey + s, 4.5 * s, 0, 7); g.fill();
      }
    }
    g.restore();
  }

  function drawParticles(dt, pass) {
    g.save();
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const front = p.k === 'spark' || p.k === 'text' || p.k === 'bonk' || p.k === 'rocket' || p.k === 'star' || p.k === 'bit' || p.k === 'note';
      if ((pass === 'front') !== front) continue;
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const k = p.life / p.max;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'flame') {
        p.vy -= 40 * dt; p.vx *= 0.97;
        // Flames past the top of the opening go up the chimney
        if (p.y < OPEN.y + 20) { parts.splice(i, 1); continue; }
        const sz = p.size * (1 - k * 0.6);
        const tint = p.tint === 'core' ? (k < 0.3 ? 'core' : 'yellow') : p.tint === 'yellow' ? (k < 0.35 ? 'yellow' : k < 0.7 ? 'orange' : 'red') : p.tint === 'orange' ? (k < 0.5 ? 'orange' : 'red') : p.tint;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - k) * 0.55;
        g.drawImage(TINT[tint], p.x - sz / 2, p.y - sz * 0.65, sz, sz * 1.3);
      } else if (p.k === 'ember') {
        p.vx += Math.sin(p.life * 6 + p.wob) * 60 * dt; p.vy += 20 * dt;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k;
        g.drawImage(TINT[p.tint] || TINT.yellow, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.k === 'smoke') {
        if (p.y < OPEN.y - 10) { parts.splice(i, 1); continue; }
        p.vx += rand(-10, 10) * dt;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.sin(k * Math.PI) * (p.tint === 'steam' ? 0.5 : 0.35);
        const sz = p.size * (1 + k);
        g.drawImage(TINT[p.tint], p.x - sz / 2, p.y - sz / 2, sz, sz);
      } else if (p.k === 'ash') {
        p.vx += Math.sin(p.life * 3) * 10 * dt; p.rot += p.vr * dt;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = (1 - k) * 0.8;
        g.fillStyle = k < 0.2 ? '#FF9A40' : '#888'; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore();
      } else if (p.k === 'spark') {
        p.vy += 300 * dt; p.vx *= 0.99;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k;
        g.drawImage(TINT[p.tint] || TINT.gold, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
      } else if (p.k === 'bit') {
        p.vy += 700 * dt; p.rot += p.vr * dt;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * k;
        g.fillStyle = p.color; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); g.restore();
      } else if (p.k === 'rocket') {
        p.vy += 400 * dt;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1;
        g.drawImage(TINT[p.tint], p.x - 10, p.y - 10, 20, 20);
        spawn({ k: 'spark', x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0, max: 0.4, size: 4, tint: 'gold' });
        if (p.life + dt >= p.max) { SFX.bang(); for (let j = 0; j < 50; j++) spark(p.x, p.y, rand(150, 420), p.tint, 1.4); }
      } else if (p.k === 'note') {
        p.vx += Math.sin(p.life * 4) * 30 * dt;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k;
        g.fillStyle = `hsl(${50 - p.hue * 50}, 90%, 65%)`; g.font = `bold ${p.size}px system-ui, sans-serif`; g.textAlign = 'center';
        g.fillText(p.ch, p.x, p.y);
      } else if (p.k === 'text') {
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * k;
        const sz = p.size * (k < 0.15 ? 0.6 + k * 2.6 : 1);
        g.font = `${sz}px YuleCut, Impact, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
        g.lineWidth = sz * 0.14; g.strokeStyle = '#3A1206'; g.strokeText(p.text, p.x, p.y); g.fillStyle = '#FFE08A'; g.fillText(p.text, p.x, p.y);
      } else if (p.k === 'star') {
        p.rot += p.vr * dt;
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * k;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath();
        for (let j = 0; j < 10; j++) { const r = j % 2 ? 16 : 40, a = -Math.PI / 2 + j * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fillStyle = '#FFD84A'; g.fill(); g.restore();
        spark(p.x, p.y, 80, 'gold', 0.6);
      } else if (p.k === 'bonk') {
        // Flies at the camera, grows, hits the glass
        const e = Math.min(1, k / 0.35);
        const x = p.x + (p.tx - p.x) * e, y = p.y + (p.ty - p.y) * e - Math.sin(e * Math.PI) * 140;
        const sz = 30 + e * e * 320;
        if (e >= 1 && !p.hit) { p.hit = true; SFX.bonk(); shake = 12; popText(p.tx, p.ty - 200, 'BONK', true); }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = k < 0.35 ? 1 : clamp(1 - (k - 0.35) / 0.65, 0, 1);
        g.save(); g.translate(x, y + (e >= 1 ? (k - 0.35) * 400 : 0)); g.rotate(k * 8);
        g.fillStyle = '#6E3B1E'; g.beginPath(); g.ellipse(0, 0, sz / 2, sz / 2.3, 0, 0, 7); g.fill();
        g.fillStyle = '#D8B98A'; g.beginPath(); g.ellipse(0, sz * 0.25, sz * 0.4, sz * 0.15, 0, 0, Math.PI); g.fill();
        g.restore();
        if (e >= 1) { // A crack in the "glass"
          g.globalAlpha *= 0.8; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
          for (let j = 0; j < 7; j++) { const a = j * 0.9; g.beginPath(); g.moveTo(p.tx, p.ty); g.lineTo(p.tx + Math.cos(a) * 90, p.ty + Math.sin(a) * 90); g.lineTo(p.tx + Math.cos(a + 0.2) * 160, p.ty + Math.sin(a + 0.2) * 160); g.stroke(); }
        }
      }
    }
    g.restore();
  }

  function drawBubbles(dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.life += dt;
      if (b.life > b.max) { bubbles.splice(i, 1); continue; }
      const th = b.th;
      const k = b.life / b.max;
      const pop = b.life < 0.15 ? b.life / 0.15 : 1;
      g.save();
      g.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
      g.font = `${b.big ? 40 : 30}px YuleCut, Impact, sans-serif`;
      const tw = Math.min(560, g.measureText(b.text).width);
      const bx = clamp(th.x, tw / 2 + 60, W - tw / 2 - 60), by = Math.max(360, th.y - 170 - (b.big ? 20 : 0));
      g.translate(bx, by); g.scale(pop, pop);
      g.fillStyle = '#FFFDF6'; g.strokeStyle = '#2B1A10'; g.lineWidth = 4;
      g.beginPath(); g.roundRect(-tw / 2 - 22, -34, tw + 44, b.big ? 72 : 60, 30); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(th.x - bx - 14, b.big ? 36 : 24); g.lineTo(th.x - bx, 80); g.lineTo(th.x - bx + 16, b.big ? 36 : 24); g.fill();
      g.fillStyle = b.big ? '#C8312F' : '#2B1A10'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(b.text, 0, b.big ? 3 : -3, 560);
      g.restore();
    }
  }

  requestAnimationFrame(frame);

  // ---------- HTML overlays: stockings, join card, board, ticker, banners ----------
  const stockingEls = new Map();
  function renderStockings(players) {
    const box = $('stockings');
    const shown = players.filter((p) => p.connected || p.burned);
    const gap = Math.min(96, 1040 / Math.max(1, shown.length));
    const left = 800 - (gap * (shown.length - 1)) / 2;
    const keep = new Set();
    shown.forEach((p, i) => {
      keep.add(p.id);
      let el = stockingEls.get(p.id);
      if (!el) {
        el = document.createElement('div'); el.className = 'stocking drop';
        el.innerHTML = `<svg viewBox="0 0 70 120"><path class="sock" d="M10 22 h44 v50 q0 8 6 14 l6 6 q6 8 -2 16 q-8 8 -20 2 l-26 -16 q-8 -6 -8 -16 z"/><path class="toe" d="M60 86 l6 6 q6 8 -2 16 q-8 8 -20 2 l-6 -4 q12 -6 22 -20 z"/><rect class="cuff" x="4" y="4" width="56" height="24" rx="8"/></svg><div class="nm"></div><div class="cl"></div>`;
        box.appendChild(el);
        stockingEls.set(p.id, el);
        setTimeout(() => el.classList.remove('drop'), 900);
      }
      el.style.left = `${left + i * gap - 35}px`;
      el.style.setProperty('--c', p.color);
      el.classList.toggle('off', !p.connected);
      el.querySelector('.nm').textContent = p.name;
      const cl = el.querySelector('.cl');
      if (cl.dataset.v !== String(p.coal)) {
        const before = Number(cl.dataset.v);
        cl.dataset.v = p.coal; cl.innerHTML = `<i></i>${p.coal}`;
        if (Number.isFinite(before) && p.coal > before) { wiggle(el); floatUp(el, `+${p.coal - before}`); }
      }
      el.dataset.name = p.name;
    });
    for (const [id, el] of stockingEls) if (!keep.has(id)) { el.remove(); stockingEls.delete(id); }
  }
  const wiggle = (el) => { el.classList.remove('wig'); void el.offsetWidth; el.classList.add('wig'); };
  function floatUp(el, text) {
    const f = document.createElement('div'); f.className = 'floater'; f.textContent = text;
    f.style.left = `${parseFloat(el.style.left) + 35}px`;
    $('pops').appendChild(f); setTimeout(() => f.remove(), 1600);
  }

  let lastJoinKey = '';
  function renderJoin(s) {
    const key = `${s.showJoin}|${s.players.length}|${s.room}`;
    if (key === lastJoinKey) return;
    lastJoinKey = key;
    const j = $('join');
    j.classList.toggle('hidden', !s.showJoin);
    j.innerHTML = `<div class="jt">${s.players.length ? 'Join the fire' : 'Got something to burn?'}</div>
      <div class="qr"><img src="qr.png" alt="Scan to join"></div>
      <div class="code">${esc(s.room)}</div>
      <div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div>`;
    $('bugroom').textContent = s.room;
  }

  function renderBoard(s) {
    const nextAt = [null, 2, 5][s.tier] ?? null;
    $('board').innerHTML = `<div class="bt">Combos</div><div class="bn">${s.found}<small>/${s.combos}</small></div>
      <div class="bl">${s.burned} thing${s.burned === 1 ? '' : 's'} burned</div>
      <div class="bl">Catalog: page ${s.tier} of 3</div>
      ${!s.players.length ? '<div class="bh">Phones buy things.<br>Phones flick them in.<br>The fire does the rest.</div>' : ''}`;
  }

  // The ticker shows each new line as it happens, and fills quiet time with channel chatter
  const FILLER = [
    'Weather: cold outside, warm in here.', 'Coming up next: more fire.', 'This is a fireplace. You are watching a fireplace.',
    'Reminder: the Krampus & Daughters catalog accepts payment in coal only.', 'Fire safety tip: do not put fireworks in the fire. (Please put fireworks in the fire.)',
    'Breaking: local fireplace still on fire.', 'Our top story tonight: wood. What is it hiding?', 'The yule log would like some privacy.',
    'Stockings may be checked for coal at any time.', 'Have you tried burning two things at once?', 'Santa\'s sleigh tracker: currently stuck behind a reindeer.',
    'Scan the code on the left to throw things in the fire.', 'No yule logs were harmed in the making of this broadcast. Several were burned.',
  ];
  let tickQueue = [];
  let tickTimer = 0;
  function ticker(line, urgent) {
    if (urgent) tickQueue.unshift(line); else tickQueue.push(line);
    tickQueue.length = Math.min(tickQueue.length, 4); // a busy room shows the newest lines, not a backlog
    if (!tickTimer) nextTick();
  }
  function nextTick() {
    const up = Math.floor((Date.now() - startedAt) / 60000);
    const line = tickQueue.shift() || (Math.random() < 0.25 ? `This fireplace has been burning for ${up < 60 ? up + ' minute' + (up === 1 ? '' : 's') : Math.floor(up / 60) + ' h ' + (up % 60) + ' min'}.` : pick(FILLER));
    const el = $('tick');
    el.classList.remove('in'); void el.offsetWidth;
    el.textContent = line; el.classList.add('in');
    tickTimer = setTimeout(nextTick, tickQueue.length ? 6500 : 11000);
  }
  nextTick();

  const banners = [];
  let bannerBusy = false;
  function banner(html, cls, dur = 5600) { banners.push({ html, cls, dur }); if (!bannerBusy) nextBanner(); }
  function nextBanner() {
    const b = banners.shift();
    const el = $('banner');
    if (!b) { bannerBusy = false; el.className = 'banner'; return; }
    bannerBusy = true;
    el.className = 'banner'; void el.offsetWidth;
    el.innerHTML = b.html; el.className = `banner show ${b.cls || ''}`;
    setTimeout(() => { el.classList.remove('show'); setTimeout(nextBanner, 500); }, b.dur);
  }

  // ---------- sockets ----------
  let hadState = false;
  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('state', (s) => {
    const first = !hadState;
    hadState = true;
    state = s;
    renderStockings(s.players);
    renderJoin(s);
    renderBoard(s);
    SFX.setMusic(s.music);
    // A reloaded TV puts back what was still burning
    if (first) for (const f of s.fire) if (ITEMS[f.item]) throwIn({ item: f.item, x: rand(-0.8, 0.8), fx: f.fx, burn: Math.max(1, f.left / 1000), by: '' }, 0.01);
  });

  socket.on('fx', (e) => {
    if (e.type === 'throw') {
      throwIn(e);
      ticker(e.line, true);
      const el = [...stockingEls.values()].find((x) => x.dataset.name === e.by);
      if (el) wiggle(el);
    } else if (e.type === 'combo') {
      SFX.jingle();
      flash = 0.5; flashTint = '255,215,120'; boost = Math.max(boost, 1.2);
      for (let i = 0; i < 120; i++) spark(rand(500, 1100), rand(450, 750), rand(100, 500), pick(['gold', 'white', 'red', 'green']), 1.6);
      banner(`<div class="bk">${e.first ? 'New combo!' : 'Combo again!'}</div><div class="bname">${esc(e.name)}</div>
        <div class="bline">${esc(e.line)}</div><div class="bby">+${e.bonus} coal to ${esc(listNames(e.by))}</div>`, e.first ? 'gold' : '');
      if (e.first) ticker(`COMBO FOUND: ${e.name}.`, false);
    } else if (e.type === 'unlock') {
      SFX.unlock();
      banner(`<div class="bk">New in the catalog</div><div class="bname">Page ${e.tier}</div><div class="bline">${esc(e.items.join(' · '))}</div>`, 'green', 6500);
    } else if (e.type === 'stoke') {
      boost = Math.max(boost, 0.9); SFX.puff();
      for (let i = 0; i < 40; i++) ember(FIRE_X + rand(-200, 200), 770, 2);
      for (let i = 0; i < 30; i++) flame(FIRE_X + rand(-200, 200), 780, 'yellow', 1.3, 0, -100);
      popText(FIRE_X + rand(-200, 200), 560, `${e.by} stoked the fire`, false);
    }
  });
  const listNames = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  // ---------- clock, keys, sound ----------
  setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }, 1000);
  const enableSound = () => { SFX.start(); setTimeout(() => $('sound').classList.toggle('gone', SFX.on), 300); };
  addEventListener('pointerdown', enableSound);
  addEventListener('keydown', (e) => {
    enableSound();
    const k = e.key.toLowerCase();
    if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); }
    else if (k === 'm' && state) socket.emit('settings', { music: !state.music });
    else if (k === 'q' && state) socket.emit('settings', { showJoin: !state.showJoin });
    else if (k === ' ') { boost = Math.max(boost, 0.7); SFX.puff(); for (let i = 0; i < 30; i++) ember(FIRE_X + rand(-200, 200), 770, 2); }
  });
})();
