// The classic theme on screen: Toy Sweatshop, Mr. Skimp's grimy toy factory. themes/christmas.js has
// the same shape; see README.md for what each part is.
(() => {
  const P = window.Paper, { rect, poly, circ, star, line, shade, text, at } = P;
  const INK = '#232A30', CREAM = '#FFF6E4', ORANGE = '#DF5B25', TEAL = '#12867F', YELLOW = '#F6BE1F', BLUE = '#2C74B3', PLUM = '#85509E', RUST = '#B8371F', STEEL = '#6F868A', IRON = '#3A464C';
  const TOP = P.HEAD_TOP, W = P.HEAD_W, HY = P.JAW, flat = { shadow: false };

  // ---------- bits of factory ----------
  const bolt = (c, x, y, r = 6) => { circ(c, x, y, r, '#A7B4B5', { jit: .3 }); line(c, [x - r * .5, y - r * .4, x + r * .5, y + r * .4], IRON, 2); };
  // Black and yellow warning tape, w long and h high
  function hazard(c, x, y, w, h) {
    rect(c, x, y, w, h, YELLOW);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = INK;
    for (let z = x - h; z < x + w; z += h * 2.2) { c.beginPath(); c.moveTo(z, y + h); c.lineTo(z + h * 1.1, y + h); c.lineTo(z + h * 2.1, y); c.lineTo(z + h, y); c.fill(); }
    c.restore();
  }
  function gear(c, x, y, r, colour, turn) {
    at(c, x, y, r / 100, turn, () => {
      const pts = [];
      for (let i = 0; i < 10; i++) for (const [d, a] of [[82, -.2], [104, -.12], [104, .12], [82, .2]]) { const q = i * Math.PI / 5 + a; pts.push(+(d * Math.cos(q)).toFixed(1), +(d * Math.sin(q)).toFixed(1)); }
      poly(c, pts, colour); circ(c, 0, 0, 58, shade(colour, -.22), flat); circ(c, 0, 0, 20, IRON);
      for (let i = 0; i < 5; i++) circ(c, +(40 * Math.cos(i * 1.2566)).toFixed(1), +(40 * Math.sin(i * 1.2566)).toFixed(1), 9, shade(colour, -.5), flat);
    });
  }
  function pipe(c, pts, w, colour = '#8A6B4C') {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x1, y1, x2, y2] = pts.slice(i, i + 4), across = y1 === y2, lo = across ? Math.min(x1, x2) : Math.min(y1, y2), len = across ? Math.abs(x2 - x1) : Math.abs(y2 - y1);
      if (across) { rect(c, lo - w / 2, y1 - w / 2, len + w, w, colour); rect(c, lo - w / 2, y1 - w / 4, len + w, w * .16, shade(colour, .3), flat); } else { rect(c, x1 - w / 2, lo - w / 2, w, len + w, colour); rect(c, x1 - w / 4, lo - w / 2, w * .16, len + w, shade(colour, .3), flat); }
    }
    for (let i = 0; i < pts.length; i += 2) rect(c, pts[i] - w * .7, pts[i + 1] - w * .7, w * 1.4, w * 1.4, shade(colour, -.25));
  }
  // A window nobody has washed since it was put in
  function pane(c, x, y, w, h, across, down, lit = '#C7C79A') {
    rect(c, x - 9, y - 9, w + 18, h + 18, IRON);
    const cw = w / across, ch = h / down;
    for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) rect(c, x + i * cw + 3, y + j * ch + 3, cw - 6, ch - 6, (i * 3 + j * 5) % 7 === 2 ? shade(lit, -.35) : (i + j) % 3 ? lit : shade(lit, -.12), flat);
  }
  function carton(c, x, y, w, h, colour, label) {
    rect(c, x, y, w, h, colour); rect(c, x, y, w, h * .14, shade(colour, -.14), flat); rect(c, x + w * .42, y, w * .16, h * .34, shade(colour, .35), flat);
    if (label) text(c, label, x + w / 2, y + h * .72, Math.min(26, h * .3), shade(colour, -.55), { max: w * .84 });
  }

  // ---------- the cast ----------
  const hardHat = (c, t, h) => { poly(c, [-W - 2, t + 14, -W + 6, t - 18, -34, t - 40, 34, t - 40, W - 6, t - 18, W + 2, t + 14], h); poly(c, [-12, t - 50, 12, t - 50, 16, t + 8, -16, t + 8], shade(h, .28), flat); rect(c, -W - 10, t + 8, 2 * W + 34, 15, shade(h, -.2)); };
  const HATS = {
    hard: hardHat,
    lamp(c, t, h) { hardHat(c, t, h); circ(c, 0, t - 14, 19, '#C9D2D0'); circ(c, 0, t - 14, 12, '#FFF3B0', flat); },
    // Hair squashed under a net, with the bun hanging off the back
    net(c, t, h, k) {
      circ(c, -W - 4, t - 4, 25, k.hair); poly(c, [-W - 4, t + 14, -W - 1, t - 10, -44, t - 26, 40, t - 26, W, t - 10, W + 4, t + 14], k.hair);
      const net = 'rgba(255,255,255,.3)';
      for (let i = -3; i <= 3; i++) { line(c, [i * 18 - 9, t + 6, i * 15 + 9, t - 23], net, 2); line(c, [i * 18 + 9, t + 6, i * 15 - 9, t - 23], net, 2); }
      for (const d of [-10, 2]) { line(c, [-W - 20, t + d - 9, -W + 4, t + d + 5], net, 2); line(c, [-W - 20, t + d + 5, -W + 4, t + d - 9], net, 2); }
      rect(c, -W - 5, t + 5, 2 * W + 10, 13, h);
    },
    rag(c, t, h) { poly(c, [-W - 5, t + 22, -W, t - 18, -24, t - 34, 34, t - 32, W, t - 16, W + 5, t + 22], h); poly(c, [6, t - 26, -22, t - 66, -34, t - 36], shade(h, -.15)); poly(c, [6, t - 26, 40, t - 64, 48, t - 32], shade(h, -.15)); circ(c, 6, t - 26, 13, shade(h, .2)); for (const [x, y] of [[-44, 2], [-22, -14], [24, -8], [46, 4]]) circ(c, x, t + y, 5, '#fff', flat); },
    beanie(c, t, h, k) { poly(c, [-W - 3, t + 20, -W, t - 8, -38, t - 28, 38, t - 28, W, t - 8, W + 3, t + 20], h); poly(c, [-20, t + 18, -14, t - 28, 14, t - 28, 20, t + 18], k.trim, flat); rect(c, -4, t - 46, 8, 20, INK); poly(c, [0, t - 48, -38, t - 57, -40, t - 43], '#F6BE1F'); poly(c, [0, t - 48, 38, t - 55, 40, t - 41], ORANGE); circ(c, 0, t - 48, 6, INK); },
  };
  const hat = (c, k) => HATS[k.top]?.(c, TOP, k.hat, k);
  const stripes = (c, k) => { for (const y of [-92, -66, -40]) rect(c, -50, y, 100, 11, k.trim, flat); };
  // Overalls over a shirt in the player's colour
  function overalls(c, k) {
    const d = k.trousers;
    rect(c, -50, -52, 100, 40, d); rect(c, -36, -86, 72, 44, d);
    for (const x of [-40, 24]) { rect(c, x, -108, 16, 30, shade(d, -.18), flat); circ(c, x + 8, -78, 6, YELLOW, { jit: .3 }); }
    rect(c, -18, -68, 36, 24, shade(d, -.2), flat); poly(c, [4, -68, 8, -84, 14, -84, 12, -68], '#C9D2D0', flat);
    for (const x of [-69, 47]) rect(c, x, -52, 22, 16, k.skin);
  }
  // Nobody here has slept
  const FACES = {
    tired(c, k) { for (const x of [-14, 30]) line(c, [x - 12, -162, x, -157, x + 12, -162], shade(k.skin, -.3), 4.5); },
    tash(c, k) { poly(c, [8, -160, 38, -157, 52, -146, 30, -150, 8, -151, -14, -150, -36, -146, -22, -157], k.hair); },
    walrus(c, k) { poly(c, [8, -162, 44, -158, 48, -139, 24, -148, 8, -146, -8, -148, -32, -139, -28, -158], k.hair); },
    goggles(c) { rect(c, -W, -186, 2 * W, 9, INK, flat); c.strokeStyle = '#E9EEEC'; c.lineWidth = 7; c.strokeRect(-33, -200, 39, 38); c.strokeRect(11, -200, 39, 38); },
    lashes(c) { for (const x of [-14, 30]) { line(c, [x + 11, -193, x + 21, -201], '#111', 4.5); line(c, [x - 11, -193, x - 20, -200], '#111', 4.5); } },
  };
  const CHINS = {
    stubble(c, k) { poly(c, [-W + 2, HY + 24, W - 2, HY + 24, W - 4, HY + 48, -W + 4, HY + 48], shade(k.skin, -.24), flat); c.fillStyle = shade(k.skin, -.5); for (let i = 0; i < 26; i++) c.fillRect(-58 + (i * 37 % 116), HY + 18 + (i * 13 % 28), 3.5, 5); },
    beard(c, k) { poly(c, [-W - 2, HY + 12, W + 2, HY + 12, W - 8, HY + 58, 14, HY + 74, -20, HY + 72, -W + 8, HY + 56], k.hair); },
    lips(c) { rect(c, -6, HY + 6, 34, 8, '#B03A4E', flat); },
  };
  const chin = (c, k) => k.chin && CHINS[k.chin](c, k), face = (c, k) => { FACES.tired(c, k); for (const f of k.face || []) FACES[f](c, k); };
  // Eight grown adults, one for each player's colour
  const CREW = [
    { top: 'hard', skin: '#E9B48A', hair: '#5B3A20', chin: 'stubble' }, { top: 'net', skin: '#8A5638', hair: '#1D1D24', chin: 'lips', face: ['lashes'] },
    { top: 'lamp', skin: '#F1C6A6', hair: '#8D8D8A', face: ['walrus'] }, { top: 'rag', skin: '#C98F62', hair: '#2B1A10', chin: 'lips', face: ['lashes'] },
    { top: 'hard', skin: '#6B432D', hair: '#1D1D24', chin: 'beard' }, { top: 'net', skin: '#F4C9A0', hair: '#A8542A', chin: 'stubble', face: ['tash'] },
    { top: 'lamp', skin: '#F6D3B3', hair: '#E9C46A', chin: 'lips', face: ['goggles'] }, { top: 'rag', skin: '#B77A4F', hair: '#4A4A4C', chin: 'stubble', face: ['walrus'] },
  ];
  // Mr. Skimp: cheap suit, four hairs, and a moustache that costs more than the factory
  const skimp = {
    coat(c) {
      rect(c, -60, -104, 120, 92, '#7B5B46'); poly(c, [-26, -108, 26, -108, 0, -34], '#F3E9CF', flat); poly(c, [-8, -100, 8, -100, 13, -56, 0, -40, -13, -56], ORANGE, flat);
      poly(c, [-30, -108, -10, -108, -4, -40, -34, -70], '#644835', flat); poly(c, [30, -108, 10, -108, 4, -40, 34, -70], '#644835', flat);
      for (const y of [-34, -20]) circ(c, 0, y, 4, YELLOW, flat);
      rect(c, 28, -72, 26, 5, '#4B3427', flat); poly(c, [32, -72, 35, -90, 50, -88, 50, -72], '#9DB98A', flat); line(c, [38, -84, 46, -83], '#6C8A5A', 3);
    },
    back(c, k) { circ(c, -W - 4, -176, 17, shade(k.skin, -.1)); circ(c, W + 4, -176, 17, shade(k.skin, -.1)); },
    hat(c, k) {
      poly(c, [-W, TOP + 12, -52, TOP - 20, -20, TOP - 33, 24, TOP - 33, 54, TOP - 19, W, TOP + 12], k.skin, flat); rect(c, -W + 2, TOP + 2, 2 * W - 4, 14, k.skin, flat);
      poly(c, [-W - 5, TOP + 44, -W - 9, TOP + 10, -W + 6, TOP + 8, -W + 9, TOP + 40], k.hair); poly(c, [W + 5, TOP + 44, W + 9, TOP + 10, W - 6, TOP + 8, W - 9, TOP + 40], k.hair);
      for (let i = 0; i < 4; i++) line(c, [-W + 2, TOP + 10 - i * 5, -34, TOP - 21 - i * 5, 16 + i * 4, TOP - 26 - i * 4, 52 - i * 3, TOP - 4 - i * 6], k.hair, 4.5);
      poly(c, [26, TOP - 22, 42, TOP - 15, 38, TOP - 9, 26, TOP - 15], shade(k.skin, .55), flat);
    },
    face(c, k) {
      const cross = k.mood === 'angry' || k.mood === 'furious' ? 8 : 0; // the brows meet in the middle
      for (const [a, b, d] of [[-34, 4, cross], [13, 51, -cross]]) poly(c, [a, -207 - d, b, -209 + d, b, -194 + d, a, -193 - d], k.hair, { jit: 2 });
      circ(c, 8, -168, 14, '#E08A6E');
      poly(c, [8, -161, 40, -163, 66, -154, 90, -172, 84, -142, 56, -132, 26, -139, 8, -148, -10, -139, -40, -132, -68, -142, -74, -172, -50, -154, -24, -163], k.hair);
    },
    chin(c, k) { rect(c, -44, HY + 40, 88, 16, shade(k.skin, -.12)); },
  };
  const cast = {
    kid(seed) { const k = P.kidLook(seed, 'beanie'), trim = shade(k.coat, .55); return { ...k, trim: k.top === 'beanie' ? shade(k.hat, .5) : trim, parts: { hat, coat: k.extra ? (c) => stripes(c, { trim }) : null } }; },
    worker(n) { const q = CREW[n % CREW.length], shirt = P.PLAYERS[n % P.PLAYERS.length]; return { ...q, coat: shirt, sleeves: shade(shirt, -.2), hat: shirt, trousers: '#41586E', legs: 34, parts: { hat, coat: overalls, chin, face } }; },
    boss: { skin: '#EDB793', coat: '#7B5B46', sleeves: '#644835', hair: '#3B2A22', trousers: '#5B4334', legs: 10, parts: skimp },
  };

  // ---------- props ----------
  // A finished toy, boxed and labelled
  function parcel(c, x, y, s, colour, rot = 0) {
    at(c, x, y, s, rot, () => { rect(c, -34, -50, 68, 50, colour); poly(c, [-34, -50, -24, -64, 44, -64, 34, -50], shade(colour, .3)); rect(c, -7, -50, 14, 18, '#F1E3C0', flat); rect(c, -24, -26, 48, 18, CREAM, flat); line(c, [-17, -17, 16, -17], INK, 3.5); });
  }
  function dud(c, x, y, s) { at(c, x, y, s, 0, () => { poly(c, [-46, 14, -40, -16, -18, -36, 14, -40, 38, -22, 48, 8, 34, 32, -28, 34], '#8C8F8E'); poly(c, [-34, -10, -16, -30, 10, -33, -4, -8], '#B7B9B4', flat); poly(c, [-28, 34, -10, 6, 28, 4, 48, 8, 34, 32], '#6C7072', flat); line(c, [14, -38, 6, -20, 16, -8], '#5B5F61', 3.5); }); }
  const order = (c) => { rect(c, -22, -54, 44, 15, STEEL); rect(c, -48, -28, 96, 11, ORANGE, flat); for (const [y, w] of [[-4, 90], [12, 66], [28, 80]]) line(c, [-46, y, -46 + w, y], '#A9A28E', 5); };
  // Machine grease over the missing part of an order slip: w wide, on the line at y
  function blot(c, x, y, w, size) {
    const n = Math.max(2, Math.round(w / (size * .42)));
    c.fillStyle = '#4A3A2C';
    for (let k = 0; k < n; k++) { c.beginPath(); c.ellipse(x + w * (k + .5) / n, y - size * (.27 + .09 * P.noise(k, x, 3)), size * .34, size * (.33 + .09 * P.noise(k, x, 4)), k, 0, 7); c.fill(); }
    for (const [d, e, r] of [[.1, -.84, .05], [.72, -.78, .07], [.36, .12, .06], [.9, .1, .045]]) { c.beginPath(); c.arc(x + w * d, y + size * e, size * r, 0, 7); c.fill(); }
    c.fillStyle = '#7C6650';
    for (let k = 0; k < n; k += 2) { c.beginPath(); c.ellipse(x + w * (k + .5) / n - size * .07, y - size * .42, size * .14, size * .055, -.4, 0, 7); c.fill(); }
  }
  // The big carton on the trolley, taped shut and then ripped open
  const print = (c, x, y, col) => { for (const d of [-112, 112]) { poly(c, [x + d, y - 44, x + d - 22, y - 16, x + d - 8, y - 16, x + d - 8, y + 18, x + d + 8, y + 18, x + d + 8, y - 16, x + d + 22, y - 16], col, flat); line(c, [x + d - 22, y + 30, x + d + 22, y + 30], col, 6); } };
  function shut(c, x, y, colour) {
    const col = shade(colour, -.1);
    rect(c, x - 165, y - 292, 330, 252, col); poly(c, [x - 165, y - 292, x - 132, y - 340, x + 192, y - 340, x + 165, y - 292], shade(col, .22)); rect(c, x - 26, y - 292, 52, 92, '#E9D9AE', flat); poly(c, [x - 26, y - 292, x + 1, y - 340, x + 57, y - 340, x + 26, y - 292], '#F4E8C6', flat);
    print(c, x, y - 176, shade(col, -.45)); rect(c, x - 74, y - 134, 148, 70, CREAM); text(c, 'TOY-ISH', x, y - 88, 36, INK, { max: 128 });
  }
  function opened(c, x, y, colour) {
    const col = shade(colour, -.1), dark = shade(col, -.28);
    poly(c, [x - 165, y - 172, x - 262, y - 214, x - 276, y - 176, x - 165, y - 132], dark); poly(c, [x + 165, y - 172, x + 262, y - 210, x + 278, y - 170, x + 165, y - 132], dark);
    rect(c, x - 165, y - 172, 330, 132, col); poly(c, [x - 26, y - 172, x + 26, y - 172, x + 26, y - 148, x + 12, y - 154, x, y - 144, x - 12, y - 155, x - 26, y - 146], '#E9D9AE', flat);
  }
  // Where finished toys pile up, in front of the boss
  function store(c, made) {
    [[1408, -12, BLUE], [1468, 5, ORANGE], [1522, 14, PLUM]].slice(0, made).forEach(([x, r, q]) => parcel(c, x, 684, 1, q, r));
    rect(c, 1350, 676, 232, 180, '#8A6338');
    for (let i = 0; i < 4; i++) rect(c, 1356, 682 + i * 43, 220, 36, i % 2 ? '#B98A52' : '#C4955B', flat);
    rect(c, 1350, 672, 24, 186, '#9C7142'); rect(c, 1558, 672, 24, 186, '#9C7142');
    for (const x of [1362, 1570]) for (const y of [692, 838]) bolt(c, x, y, 5);
    c.globalAlpha = .82; text(c, made, 1466, 794, 86, INK, { max: 170 }); text(c, 'IN THE CRATE', 1466, 834, 22, INK, { max: 170 }); c.globalAlpha = 1;
  }
  // A painted steel plate, bolted up
  function banner(c, x, y, w, h, colour) {
    rect(c, x, y, w, h, IRON); rect(c, x + 6, y + 6, w - 12, h - 12, colour, flat);
    const e = Math.min(24, h * .2), r = Math.min(8, h * .07);
    if (h > 120) { line(c, [x + 18, y + h - 17, x + w - 18, y + h - 17], shade(colour, -.22), 6); line(c, [x + 18, y + 16, x + w - 18, y + 16], shade(colour, .25), 5); }
    for (const a of [x + e, x + w - e]) for (const b of h > 120 ? [y + e + 6, y + h - e - 6] : [y + h / 2]) bolt(c, a, b, r);
  }
  function vacancy(c, x) { c.globalAlpha = .3; rect(c, x - 40, 742, 80, 84, INK, flat); poly(c, [x - 48, 742, x - 38, 722, x - 20, 706, x + 20, 706, x + 38, 722, x + 48, 742], INK, flat); rect(c, x - 52, 737, 116, 9, INK, flat); c.globalAlpha = 1; }

  // ---------- backdrops: drawn once each ----------
  function wall(x) {
    rect(x, 0, 0, 1600, 900, '#5E8788', { shadow: false, jit: 0 });
    for (let r = 0; r < 10; r++) for (let i = 0; i < 17; i++) if ((r * 7 + i * 11) % 13 < 3) rect(x, i * 100 - (r % 2) * 50, r * 72, 96, 68, (r + i) % 2 ? '#557C7E' : '#678F8F', { shadow: false });
    for (let r = 1; r < 10; r++) rect(x, 0, r * 72 - 3, 1600, 3, '#4D7274', { shadow: false });
    x.globalAlpha = .13; for (const [a, b, w, h] of [[96, 240, 34, 210], [830, 205, 26, 120], [1490, 220, 40, 260]]) poly(x, [a, b, a + w, b, a + w * .7, b + h, a + w * .45, b + h * .7], '#1B2B2C', { shadow: false }); x.globalAlpha = 1;
  }
  function floor(x, y, colour, tape = true) { rect(x, -10, y, 1620, 910 - y, colour); if (tape) hazard(x, -10, y, 1620, 18); }
  const brick = (x, w, h, a, b, to) => { rect(x, 0, 0, 1600, 900, a, { shadow: false, jit: 0 }); for (let r = 0; r * h < to; r++) for (let i = 0; i <= 1600 / w; i++) rect(x, i * w - (r % 2) * w / 2, r * h, w - 5, h - 5, (r * 5 + i * 3) % 7 < 2 ? shade(b, -.1) : b, { shadow: false }); };
  // The furnace: a potbellied boiler that eats the toys nobody wanted
  function furnace(x, cx, y) {
    pipe(x, [cx, -30, cx, y - 330], 62, '#59636A');
    rect(x, cx - 120, y - 26, 34, 34, INK); rect(x, cx + 86, y - 26, 34, 34, INK);
    poly(x, [cx - 150, y - 20, cx - 178, y - 120, cx - 160, y - 250, cx - 96, y - 322, cx + 96, y - 322, cx + 160, y - 250, cx + 178, y - 120, cx + 150, y - 20], '#4A545B');
    rect(x, cx - 176, y - 226, 352, 16, '#6B777D'); rect(x, cx - 164, y - 40, 328, 16, '#6B777D');
    for (let i = 0; i < 7; i++) { bolt(x, cx - 150 + i * 50, y - 218, 5); bolt(x, cx - 135 + i * 45, y - 32, 5); }
    circ(x, cx, y - 268, 34, CREAM); line(x, [cx, y - 268, cx + 18, y - 284], RUST, 5); for (let i = 0; i < 5; i++) { const a = Math.PI * (1 + i / 4); circ(x, +(cx + 25 * Math.cos(a)).toFixed(1), +(y - 268 + 25 * Math.sin(a)).toFixed(1), 3, INK, flat); }
    rect(x, cx - 104, y - 190, 208, 142, '#2A3136'); rect(x, cx - 90, y - 176, 180, 122, '#150B08', flat);
  }
  function pileOfBoxes(x, cx, y) {
    carton(x, cx - 130, y - 130, 130, 130, '#C08A4E', 'FRAGILE'); carton(x, cx + 6, y - 112, 136, 112, '#CE9C5F', 'KINDA'); carton(x, cx - 100, y - 236, 150, 106, '#CE9C5F', 'TOYS?');
    at(x, cx + 88, y - 112, 1, 5, () => carton(x, -46, -92, 96, 92, '#B47F45')); at(x, cx - 24, y - 236, 1, -4, () => carton(x, -62, -100, 118, 100, '#C08A4E', 'OOPS'));
    at(x, cx - 8, y - 340, 1, 9, () => carton(x, -40, -66, 84, 66, '#D6A86C'));
  }
  function poster(x, cx, cy, rot, colour, big, small) { at(x, cx, cy, 1, rot, () => { rect(x, -92, -62, 184, 124, CREAM); rect(x, -82, -52, 164, 62, colour, flat); text(x, big, 0, -8, 38, '#fff', { max: 146 }); text(x, small, 0, 42, 25, INK, { f: 'Hand', max: 160 }); }); }
  // Mr. Skimp, by Mr. Skimp
  function portrait(x, cx, cy) {
    rect(x, cx - 88, cy - 112, 176, 206, '#B98427'); rect(x, cx - 74, cy - 98, 148, 178, '#8FB0A8', flat);
    x.save(); x.beginPath(); x.rect(cx - 74, cy - 98, 148, 178); x.clip(); P.person(x, { x: cx, y: cy + 182, s: .84, look: cast.boss }); x.restore();
    rect(x, cx - 100, cy + 86, 200, 56, YELLOW); text(x, 'MR. SKIMP', cx, cy + 113, 26, INK); text(x, 'Employee of the Year', cx, cy + 134, 21, INK, { f: 'Hand', max: 184 });
  }
  function safe(x, cx, y) {
    rect(x, cx - 110, y - 250, 220, 246, '#56636A'); rect(x, cx - 90, y - 230, 180, 206, '#6A787F'); for (const d of [-78, 52]) rect(x, cx + d, y - 6, 28, 12, INK);
    circ(x, cx - 14, y - 128, 42, '#C9D2D0'); circ(x, cx - 14, y - 128, 26, IRON); for (let i = 0; i < 3; i++) { const a = i * 2.094 - .5; line(x, [cx - 14, y - 128, cx - 14 + 52 * Math.cos(a), y - 128 + 52 * Math.sin(a)], '#E9EEEC', 8); }
    for (const [d, h] of [[-70, 5], [-30, 3], [12, 6], [54, 4]]) for (let i = 0; i < h; i++) rect(x, cx + d, y - 262 - i * 11, 38, 11, i % 2 ? '#E9B52A' : YELLOW);
  }
  const back = {
    lobby(x) {
      wall(x);
      pane(x, 30, 238, 48, 330, 1, 5); pane(x, 1522, 238, 48, 330, 1, 5);
      at(x, 104, 112, 1, -3, () => { rect(x, -86, -74, 172, 148, CREAM); rect(x, -86, -74, 172, 40, RUST); text(x, 'DAYS SINCE', 0, -46, 25, '#fff', { max: 154 }); text(x, '0', 0, 36, 78, INK); text(x, 'the last accident', 0, 62, 22, '#5C5348', { f: 'Hand' }); });
      pipe(x, [-40, 664, 1640, 664], 24); pipe(x, [488, 664, 488, 200], 18); pipe(x, [932, 664, 932, 200], 18);
      floor(x, 700, '#465359');
    },
    shift(x, { columns, width, stock }) {
      wall(x);
      for (const { x: l, colour } of columns) {
        rect(x, l, 60, width, 770, '#4F6165');
        rect(x, l + 8, 98, width - 16, stock[1] - 98, '#90A5A2', { shadow: false });
        for (let i = 1; i < 5; i++) rect(x, l + 8 + i * (width - 16) / 5 - 2, 98, 4, stock[1] - 98, '#849A98', { shadow: false });
        rect(x, l + 8, stock[1] + 12, width - 16, 212, shade(colour, -.52), { shadow: false }); rect(x, l + 8, stock[1] + 12, width - 16, 10, shade(colour, -.2), { shadow: false });
        for (const a of [l + 4, l + width - 4]) for (let y = 150; y < 800; y += 130) bolt(x, a, y, 4);
      }
      pipe(x, [1467, 330, 1640, 330], 20); pipe(x, [1467, 330, 1467, 380], 20);
      floor(x, 832, '#3B474D');
    },
    // Where the kids collect: the furnace on the left, unsold stock on the right
    counter(x) {
      rect(x, 0, 0, 1600, 900, '#D9A548', { shadow: false, jit: 0 });
      for (let i = 0; i < 14; i++) rect(x, i * 120 + 10, 0, 40, 470, '#D19B3C', { shadow: false });
      rect(x, 0, 470, 1600, 180, '#A86B3D', { shadow: false }); rect(x, -10, 458, 1620, 22, '#7E4C2B');
      for (let i = 0; i < 17; i++) rect(x, i * 100, 484, 4, 160, '#935B33', { shadow: false });
      x.globalAlpha = .16; for (const [a, b, r] of [[620, 120, 70], [1120, 80, 90], [1360, 330, 60]]) circ(x, a, b, r, '#8A5A1E', { shadow: false }); x.globalAlpha = 1;
      rect(x, -10, 640, 1620, 270, '#52656B'); for (let r = 0; r < 4; r++) for (let i = r % 2; i < 17; i += 2) rect(x, i * 100, 654 + r * 66, 100, 66, '#5E737A', { shadow: false, jit: 0 });
      poster(x, 1490, 172, 3, BLUE, 'NO', 'refunds, ever'); poster(x, 800, 250, -3, PLUM, 'SMILE', "it's in your contract");
      furnace(x, 128, 662); pileOfBoxes(x, 1440, 674);
    },
    // Out the back, where the kids without a toy end up
    night(x) {
      brick(x, 118, 52, '#262F3C', '#303C4B', 660);
      poly(x, [1290, 0, 1430, 0, 1600, 640, 1060, 640], 'rgba(246,206,110,.09)', { shadow: false }); poly(x, [170, 0, 310, 0, 540, 640, 0, 640], 'rgba(246,206,110,.09)', { shadow: false });
      for (const cx of [240, 1360]) { rect(x, cx - 6, 0, 12, 22, INK); poly(x, [cx - 56, 40, cx - 30, 14, cx + 30, 14, cx + 56, 40], '#5C6A72'); circ(x, cx, 42, 15, '#FFE59A', { shadow: false }); }
      rect(x, -10, 640, 1620, 270, '#1C242E'); rect(x, 0, 654, 1600, 6, '#121820', { shadow: false });
    },
    // Mr. Skimp's office
    office(x) {
      rect(x, 0, 0, 1600, 900, '#6D5470', { shadow: false, jit: 0 }); for (let i = 0; i < 20; i++) rect(x, i * 84, 0, 34, 520, '#654C68', { shadow: false });
      rect(x, 0, 500, 1600, 150, '#5B3B30', { shadow: false }); rect(x, -10, 488, 1620, 20, '#7D5442'); for (let i = 0; i < 9; i++) rect(x, i * 184 + 16, 524, 152, 104, '#6A4639', { shadow: false });
      rect(x, -10, 640, 1620, 270, '#3F3038'); poly(x, [40, 780, 1500, 780, 1600, 900, -60, 900], '#8E3F33'); poly(x, [90, 800, 1460, 800, 1530, 890, 10, 890], '#A6533F', { shadow: false });
      portrait(x, 646, 440); safe(x, 1478, 690);
      pane(x, 1340, 30, 220, 84, 4, 2, '#E8A45C');
    },
    // Clocking-out time: the factory from the road
    end(x) {
      ['#33375E', '#554271', '#8C4F74', '#C9665F', '#EB9355'].forEach((q, i) => rect(x, -10, i * 118 - 8, 1620, 900, q, { shadow: false }));
      circ(x, 1240, 560, 74, '#FFD98A', { shadow: false });
      for (const [a, w, h] of [[1330, 62, 300], [1430, 54, 372], [1520, 62, 260], [40, 58, 330]]) { rect(x, a, 690 - h, w, h, '#4B3550'); rect(x, a - 6, 690 - h, w + 12, 20, '#3A2940'); rect(x, a, 720 - h, w, 16, '#B0564F', flat); }
      const roof = [-20, 700, -20, 520]; for (let i = 0; i < 9; i++) roof.push(-20 + i * 190, 520, -20 + i * 190, 448, 170 + i * 190, 520); roof.push(1690, 700);
      poly(x, roof, '#3A2C44'); for (let i = 0; i < 13; i++) for (const y of [548, 602]) rect(x, 24 + i * 124, y, 64, 32, (i * 3 + (y === 602)) % 4 ? '#F2C060' : '#57425C', flat);
      rect(x, -10, 676, 1620, 240, '#2C2836'); rect(x, 0, 690, 1600, 5, '#201D28', { shadow: false });
      for (let i = 0; i < 8; i++) rect(x, 30 + i * 215, 794, 120, 10, '#6D6353', { shadow: false });
    },
  };
  // What moves in front of a backdrop, every frame
  function smoke(c, x, y, t, colour, n = 5) { for (let i = 0; i < n; i++) { const a = (t * .11 + i / n) % 1; c.globalAlpha = .5 * (1 - a) * Math.min(1, a * 8); at(c, x + Math.sin(a * 5 + i) * 16 + a * 60, y - a * 210, .4 + a * 1.5, i * 50 + t * 6, () => poly(c, [-34, 8, -26, -22, 2, -32, 28, -18, 34, 10, 14, 30, -18, 28], colour, flat)); } c.globalAlpha = 1; }
  const live = {
    lobby(c, t) { gear(c, 10, 640, 88, '#C98A2B', t * 14); gear(c, 1592, 636, 96, '#C98A2B', -t * 12); gear(c, 1482, 690, 46, '#8E9C9C', t * 25 + 9); },
    counter: (c, t) => at(c, 128, 612, .82, 0, () => P.flames(c, 0, 0, t)),
    end(c, t) { smoke(c, 1361, 384, t, '#7B5A72'); smoke(c, 1457, 312, t + 3, '#6C4F6C'); smoke(c, 1551, 424, t + 6, '#7B5A72'); smoke(c, 69, 354, t + 1.5, '#6C4F6C'); },
  };

  // ---------- sound ----------
  const sound = {
    voices: {
      worker: { step: .135, base: (seed) => 118 + (seed % 5) * 27, formant: .95, pitch: (seed) => .7 + (seed % 5) * .16, rate: () => .95 },
      boss: { step: .12, base: () => 150, formant: .72, pitch: () => .55, rate: () => 1.08 },
    },
    fx: ({ tone, noise }) => ({
      // An order comes out of the printer
      bell: (t) => { for (let i = 0; i < 4; i++) noise(t + i * .045, .03, { f: 2600 + (i % 2) * 700, g: .13, q: 3 }); tone(988, t + .2, .3, { g: .1 }); },
      // Packing tape, then the stamp
      done: (t) => { noise(t, .2, { f: 1400, to: 3800, g: .16, q: 2 }); tone(240, t + .22, .12, { to: 110, g: .3 }); tone(784, t + .24, .24, { g: .1 }); },
      // The steam whistle
      whistle: (t) => { for (const f of [466, 587, 622]) tone(f, t, .95, { type: 'square', g: .035, to: f * 1.03 }); noise(t, .95, { f: 3400, g: .07, q: .8 }); },
      start: (t) => { [0, .16].forEach((d) => { tone(620, t + d, .1, { type: 'square', g: .05 }); noise(t + d, .06, { f: 5200, g: .16, q: 5 }); }); for (const f of [392, 494]) tone(f, t + .34, .55, { type: 'square', g: .04 }); noise(t + .34, .5, { f: 3000, g: .05 }); },
      dud: (t) => { tone(170, t, .13, { to: 70, g: .5 }); noise(t, .06, { f: 1100, g: .3, q: 2 }); tone(140, t + .17, .09, { to: 70, g: .25 }); },
    }),
    // Machines in time: a stomping bass, a hammer on an anvil, steam, and a tired blues on top
    music({ tone, noise, hz }, bar, k, t, len) {
      const ROOTS = [40, 40, 45, 40, 47, 45, 40, 47], root = ROOTS[bar % 8], BASS = [0, null, 7, 0, 10, null, 7, 3];
      const RIFF = [[24, null, 27, 29, null, 27, 24, null], [null, 22, 24, null, 27, null, null, null], [31, null, 29, 27, null, 24, 27, null], [24, null, null, 22, 24, null, null, null]][bar % 4];
      if (BASS[k] !== null) tone(hz(root + BASS[k] - (root > 44 ? 12 : 0)), t, len * 1.2, { type: 'sawtooth', g: .17 });
      if (k % 4 === 0) { tone(110, t, .14, { to: 42, g: .55 }); noise(t, .04, { f: 500, g: .2 }); }
      if (k % 4 === 2) { tone(1245, t, .16, { type: 'square', g: .035 }); tone(1867, t, .1, { type: 'square', g: .025 }); noise(t, .05, { f: 5600, g: .16, q: 6 }); }
      if (k === 7 && bar % 2) noise(t, len * 1.6, { f: 3800, to: 6000, g: .07, q: .6 });
      if (RIFF[k] !== null && bar % 8 !== 7) tone(hz(40 + RIFF[k]), t, len * 1.1, { type: bar % 8 > 3 ? 'square' : 'triangle', g: bar % 8 > 3 ? .06 : .19 });
    },
  };

  // ---------- words ----------
  const workers = (n) => (n === 1 ? 'worker' : 'workers');
  const tv = {
    hiring: (n) => `NOW HIRING: ${n} MORE ${workers(n).toUpperCase()} NEEDED`, ready: (vip) => `${vip} can open the factory`,
    ideas: 'Type ridiculous toys into your phone. Kids will order them.',
    steps: { draw: 'You see the order. Black pen only.', paint: 'Greasy order, no black. Colour is your only clue.', wrap: 'No order at all. What IS this thing?' },
    news: [null, ['The kids are getting impatient.', 'And the machine leaked on the orders.'], ['Every kid in town wants their toy NOW.', 'The orders are basically grease.', 'Good luck.']],
    clock: 'ORDERS STOP IN', closed: ['NO MORE', 'ORDERS!'], got: ['GOT A', 'ROCK'], over: 'Loading the truck...',
    chain: ['THE ORDER', 'DREW IT', 'PAINTED IT', 'PACKED IT'], packing: 'WAS PACKING IT', unpacked: 'NEVER PACKED',
    duds: 'Rocks handed out', dud: 'Rock', perfect: (n) => `a perfect week was ${n}`,
  };
  const phone = {
    paperwork: 'New worker paperwork', you: 'You work here now,',
    need: (n) => `Need ${n} more ${workers(n)}`, open: 'Open the factory!', here: (n) => `${n} ${workers(n)} here. The shift leader starts the game.`, again: 'The shift leader can start another game.',
    over: 'Loading the truck…', closed: 'No more orders!', noAnswer: 'No answer from the factory. Try again.', smudged: 'The smudged order',
    how: { draw: 'Read the order, sketch the toy', paint: 'Greasy order, colours only', wrap: 'Guess what it is, label the box' },
    shipped: ['Shipped!', 'Good enough!', 'Next!', 'Beautiful. Probably.', 'Mr. Skimp almost smiled.'],
    gallery: 'The kids are opening their boxes.', duds: 'Bring out the rocks',
  };

  (window.Themes ||= {}).classic = {
    title: 'Toy Sweatshop', tvTitle: 'Toy Sweatshop: TV', bar: '#3A464C',
    colours: {
      ink: INK, cream: CREAM, gold: YELLOW, sign: ORANGE, signText: '#FFF6E4', signNote: '#FFE7B8', good: TEAL, okay: '#C27A10', bad: RUST, loud: ORANGE, count: TEAL,
      slip: '#FBE9A9', soft: '#5C5348', faint: '#7C7263', ghost: '#CFCBBB', shelf: '#3F4F54', bench: '#26323A', low: '#B8371F', lower: '#FF7A45', stripes: [YELLOW, INK],
      hot: '#D63A1E', tally: '#E4DCC6', dud: '#5F676B', night: '#11171E', strip: '#26323A', finalNote: '#FFF1CF',
    },
    stations: { draw: { name: 'DRAW', verb: 'drawing', colour: ORANGE }, paint: { name: 'PAINT', verb: 'painting', colour: BLUE }, wrap: { name: 'PACK', verb: 'packing', colour: PLUM } },
    cast, parcel, dud, order, blot, shut, opened, store, banner, vacancy, back, live, sound, words: { tv, phone },
  };
})();
