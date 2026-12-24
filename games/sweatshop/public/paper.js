// Cut-paper drawing on a canvas: every shape is a polygon with slightly wobbly scissor edges and a
// hard shadow. Also the cast: Block people whose heads open on a brass fastener.
window.Paper = (() => {
  const INK = '#2B1A10', CREAM = '#FFF6E4', RED = '#C8312F', GREEN = '#2F8A4A', GOLD = '#F2C230', WOOD = '#A06C39', DARKWOOD = '#6E4626';
  const ELVES = ['#C8312F', '#2F7FC1', '#7B4BB3', '#E46FA0', '#E2852B', '#23A39A', '#8BB83C', '#F2C230'];
  const shade = (h, a) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a))); return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f(n >> 8 & 255) << 8) + f(n & 255)).toString(16).slice(1); };
  const noise = (x, y, k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };

  const cache = new Map();
  function shape(pts, jit) {
    const key = pts.join() + '|' + jit;
    let p = cache.get(key);
    if (p) return p;
    if (cache.size > 3000) cache.clear();
    p = new Path2D();
    const n = pts.length / 2;
    let first = true;
    for (let i = 0; i < n; i++) {
      const x1 = pts[i * 2], y1 = pts[i * 2 + 1], x2 = pts[(i * 2 + 2) % pts.length], y2 = pts[(i * 2 + 3) % pts.length];
      const steps = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 24));
      for (let s = 0; s < steps; s++) {
        const x = x1 + (x2 - x1) * s / steps, y = y1 + (y2 - y1) * s / steps;
        const jx = x + noise(x, y, 1) * jit, jy = y + noise(x, y, 2) * jit;
        if (first) { p.moveTo(jx, jy); first = false; } else p.lineTo(jx, jy);
      }
    }
    p.closePath();
    cache.set(key, p);
    return p;
  }
  // Shapes that change size every frame should pass jit 0 or be drawn inside a scaled context, so
  // they don't fill the cache
  function poly(c, pts, fill, { shadow = true, jit = 1.7 } = {}) {
    const p = shape(pts, jit);
    if (shadow) {
      c.fillStyle = 'rgba(26,13,4,.16)'; c.translate(3.5, 6); c.fill(p); c.translate(-1.5, -2.5);
      c.fillStyle = 'rgba(26,13,4,.26)'; c.fill(p); c.translate(-2, -3.5);
    }
    c.fillStyle = fill; c.fill(p);
  }
  const rect = (c, x, y, w, h, fill, o) => poly(c, [x, y, x + w, y, x + w, y + h, x, y + h], fill, o);
  function circ(c, x, y, r, fill, o) { const p = []; const n = r < 12 ? 9 : 14; for (let i = 0; i < n; i++) p.push(+(x + r * Math.cos(i / n * 6.2832)).toFixed(1), +(y + r * Math.sin(i / n * 6.2832)).toFixed(1)); poly(c, p, fill, o); }
  function star(c, x, y, r, fill, o) { const p = []; for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; p.push(+(x + q * Math.cos(a)).toFixed(1), +(y + q * Math.sin(a)).toFixed(1)); } poly(c, p, fill, o); }
  function line(c, pts, colour, w) { c.strokeStyle = colour; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
  function at(c, x, y, s, rot, fn) { c.save(); c.translate(x, y); if (rot) c.rotate(rot * Math.PI / 180); if (Array.isArray(s)) c.scale(s[0], s[1]); else if (s !== 1) c.scale(s, s); fn(); c.restore(); }

  const font = (size, f = 'Cut') => `${size}px ${f === 'Hand' ? 'SweatHand' : 'SweatCut'}, "Comic Sans MS", sans-serif`;
  // Shrinks to fit `max` when given
  function text(c, str, x, y, size, fill, { f, align = 'center', max } = {}) {
    str = String(str);
    c.font = font(size, f);
    if (max) { const w = c.measureText(str).width; if (w > max) c.font = font(size * max / w, f); }
    c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = fill; c.fillText(str, x, y);
  }
  function wrap(c, str, size, max, f) {
    c.font = font(size, f);
    const out = []; let cur = '';
    for (let w of String(str).split(/\s+/)) {
      while (c.measureText(w).width > max && w.length > 1) { // one endless word
        let k = w.length - 1; while (k > 1 && c.measureText(w.slice(0, k)).width > max) k--;
        if (cur) { out.push(cur); cur = ''; }
        out.push(w.slice(0, k)); w = w.slice(k);
      }
      if (cur && c.measureText(cur + ' ' + w).width > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
    return out;
  }
  // Text centred in a box, at the biggest size that fits
  function block(c, str, x, y, w, h, size, fill, f, lh = 1.05) {
    let lines;
    for (; size > 10; size -= 2) { lines = wrap(c, str, size, w, f); if (lines.length * size * lh <= h) break; }
    lines.forEach((l, i) => text(c, l, x, y + (i - lines.length / 2) * size * lh + size * .84, size, fill, { f }));
  }
  // A speech bubble whose tail points at (tx, ty). Sits above it, w wide at most.
  function bubble(c, str, tx, ty, { size = 40, w = 460, x, act, lo = 24, hi = 1576 } = {}) {
    c.font = font(size, act ? 'Hand' : 'Cut'); // shrink rather than break a word in two
    size = Math.floor(size * Math.min(1, Math.max(.6, (w - 58) / Math.max(...str.split(' ').map((q) => c.measureText(q).width)))));
    const lines = wrap(c, act ? `(${str})` : str, size, w - 56, act ? 'Hand' : 'Cut');
    c.font = font(size, act ? 'Hand' : 'Cut');
    const bw = Math.max(110, Math.max(...lines.map((l) => c.measureText(l).width)) + 56), bh = lines.length * size * 1.08 + 34;
    const cx = Math.max(lo + bw / 2, Math.min(hi - bw / 2, x ?? tx)), y = ty - bh - 34;
    const L = Math.round(cx - bw / 2), R = Math.round(cx + bw / 2), T = Math.round(y), B = Math.round(y + bh), t = Math.round(Math.max(L + 30, Math.min(R - 30, tx)));
    poly(c, [L, T + 4, R, T, R - 5, B, t + 20, B + 1, Math.round(tx), Math.round(ty), t - 16, B + 2, L + 5, B + 3], '#FFFFFF');
    lines.forEach((l, i) => text(c, l, cx, y + 17 + size * .86 + i * size * 1.08, size, act ? '#6B4A2E' : '#111', { f: act ? 'Hand' : 'Cut' }));
  }

  // ---------- the cast ----------
  const SKINS = ['#7E4F33', '#E9B48A', '#B77A4F', '#F6D3B3', '#F4C9A0', '#C98F62', '#5F3B26', '#F1C6A6'];
  const COATS = ['#E2A03A', '#7B4BB3', '#2F7FC1', '#E46FA0', '#D8433B', '#3C9A6A', '#23A39A', '#F2C230', '#59636E'];
  const HATS = ['#C8342F', '#F2B632', '#2E7D4F', '#4AA3D8', '#8A4CC0', '#E46FA0', '#F2852B'];
  const HAIR = ['#2B1A10', '#A8542A', '#E07B2A', '#E9C46A', '#5B3A20', '#1D1D24', '#C94F7C'];
  const TOPS = ['toque', 'hair', 'cap', 'bunches', 'toque', 'bob', 'mohawk', 'curls'];
  function kidLook(seed) {
    const r = (k, n) => Math.floor((noise(seed % 9973, k, 5) + 1) / 2 * n * .9999);
    const top = TOPS[r(1, TOPS.length)], coat = COATS[r(2, COATS.length)];
    let hat = HATS[r(3, HATS.length)]; if (hat === coat) hat = HATS[(r(3, HATS.length) + 1) % HATS.length];
    return { skin: SKINS[r(4, SKINS.length)], coat, top, hat, hair: HAIR[r(5, HAIR.length)], glasses: r(6, 5) === 0, freckles: r(7, 4) === 0, tooth: r(8, 3) === 0, scarf: r(9, 3) === 0 };
  }
  const elfLook = (n) => ({ elf: true, skin: '#F6CFAE', coat: GREEN, top: 'elf', hat: ELVES[n % ELVES.length] });
  const SANTA = { santa: true, skin: '#F3C3A3', coat: RED, top: 'santa', hat: RED };

  const W = 66, TOP = -232, HY = -150, BOT = -100;
  function hatOf(c, k) {
    const t = TOP, h = k.hat, q = k.hair;
    if (k.top === 'elf') { poly(c, [-W, t + 24, 23, t - 92, W, t + 24], h); rect(c, -W - 6, t + 12, 2 * W + 12, 20, '#fff'); circ(c, 23, t - 92, 13, '#fff'); }
    if (k.top === 'santa') { poly(c, [-W, t + 22, 13, t - 66, W + 38, t - 10, W, t + 22], h); rect(c, -W - 8, t + 10, 2 * W + 16, 24, '#fff'); circ(c, W + 38, t - 6, 16, '#fff'); }
    if (k.top === 'toque') { rect(c, -W - 2, t - 24, 2 * W + 4, 44, h); rect(c, -W - 6, t + 10, 2 * W + 12, 22, '#fff'); rect(c, -13, t - 48, 26, 26, '#fff'); }
    if (k.top === 'hair') poly(c, [-W - 3, t + 26, -W - 3, t - 14, -33, t - 2, -20, t - 22, 7, t - 2, 26, t - 20, W + 3, t - 8, W + 3, t + 18], q);
    if (k.top === 'cap') { rect(c, -W - 2, t - 20, 2 * W + 4, 42, h); rect(c, 13, t + 14, 86, 13, shade(h, -.25)); }
    if (k.top === 'bunches') { circ(c, -W - 6, t + 44, 24, q); circ(c, W + 6, t + 44, 24, q); rect(c, -W - 2, t - 8, 2 * W + 4, 30, q); }
    if (k.top === 'bob') { rect(c, -W - 10, t - 10, 2 * W + 20, 34, q); rect(c, -W - 10, t + 16, 20, 62, q); rect(c, W - 10, t + 16, 20, 62, q); }
    if (k.top === 'mohawk') poly(c, [-22, t + 14, -30, t - 50, -10, t - 30, 0, t - 60, 14, t - 30, 32, t - 48, 24, t + 14], q);
    if (k.top === 'curls') { for (const [x, y] of [[-54, 8], [-28, -8], [0, -14], [28, -8], [54, 8]]) circ(c, x, t + y, 23, q); }
  }
  function eyes(c, k, mood) {
    const y = -180, l = -14, r = 30, flat = { shadow: false, jit: 1 };
    if (mood === 'happy') { for (const x of [l, r]) line(c, [x - 11, y + 5, x - 5, y - 6, x + 5, y - 6, x + 11, y + 5], '#111', 6); } else {
      for (const x of [l, r]) { rect(c, x - 14, y - 13, 28, 26, '#fff', flat); rect(c, x - 1, y - 5, 11, 11, '#111', flat); }
    }
    if (k.glasses) { c.strokeStyle = '#222'; c.lineWidth = 5; c.strokeRect(l - 19, y - 18, 38, 35); c.strokeRect(r - 19, y - 18, 38, 35); }
    if (mood === 'angry' || mood === 'furious') { line(c, [l - 15, y - 29, l + 13, y - 15], '#111', 7); line(c, [r - 13, y - 15, r + 15, y - 29], '#111', 7); }
    if (mood === 'sad') { line(c, [l - 15, y - 17, l + 12, y - 28], '#111', 6); line(c, [r - 12, y - 28, r + 15, y - 17], '#111', 6); poly(c, [l - 6, y + 16, l, y + 34, l - 12, y + 34], '#7FC4F5', flat); }
    if (k.freckles) { c.fillStyle = shade(k.skin, -.3); for (const [x, q] of [[-36, 18], [-44, 24], [48, 18], [54, 24]]) c.fillRect(x, y + q - 4, 5, 5); }
  }
  // open: how far the head is flapped up, in degrees. (x, y) is between the feet.
  function person(c, { x, y, s = 1, look: k, mood = 'normal', open = 0, mirror, shake = 0, t = 0, hold }) {
    const skin = mood === 'furious' ? '#E8604C' : k.skin, dk = shade(k.coat, -.28);
    if (shake) { x += Math.sin(t / 17) * shake; y += Math.cos(t / 13) * shake * .5; }
    at(c, x, y, [mirror ? -s : s, s], 0, () => {
      rect(c, -46, -14, 38, 16, INK); rect(c, 8, -14, 38, 16, INK);
      rect(c, -50, -108, 100, 96, k.coat);
      rect(c, -68, -98, 20, 56, dk); rect(c, 48, -98, 20, 56, dk);
      if (k.elf || k.santa) { rect(c, -50, -46, 100, 13, INK, { shadow: false }); rect(c, -11, -50, 22, 21, GOLD, { shadow: false }); }
      rect(c, -W, HY, 2 * W, BOT - HY, skin);
      if (k.scarf) { rect(c, -58, -106, 116, 17, k.hat); rect(c, 20, -96, 18, 44, k.hat); }
      if (k.santa) poly(c, [-W - 4, HY + 6, W + 4, HY + 6, W - 10, HY + 66, 0, HY + 90, -W + 10, HY + 66], '#fff');
      const a = open * Math.PI / 180;
      if (open > .5) {
        const len = 2 * W - 7, ux = -W + len * Math.cos(a), uy = HY - len * Math.sin(a), th = Math.min(14, len * .45 * Math.tan(a));
        c.fillStyle = '#3B0E14'; c.beginPath(); c.moveTo(-W + 2, HY + 1); c.lineTo(W - 6, HY + 1); c.lineTo(ux, uy); c.fill();
        c.fillStyle = '#C44861'; c.beginPath(); c.moveTo(4, HY + 1); c.lineTo(W - 16, HY + 1); c.lineTo(W - 18, HY - th); c.lineTo(8, HY - th * .8); c.fill();
      }
      c.save(); c.translate(-W, HY); c.rotate(-a); c.translate(W, -HY);
      if (k.elf) { poly(c, [-W + 6, HY - 6, -W - 34, HY - 46, -W + 6, HY - 36], shade(skin, -.08)); poly(c, [W - 6, HY - 6, W + 34, HY - 46, W - 6, HY - 36], shade(skin, -.08)); }
      rect(c, -W, TOP, 2 * W, HY - TOP, skin);
      if (k.tooth && open > 6) rect(c, 24, HY - 2, 13, 12, '#fff', { shadow: false, jit: .5 });
      hatOf(c, k); eyes(c, k, mood);
      c.restore();
      circ(c, -W + 11, HY - 3, 9, '#C99A2E', { jit: .4 }); circ(c, -W + 9, HY - 6, 3.4, '#F7E3A0', { shadow: false, jit: 0 });
      if (hold) hold();
    });
  }

  // ---------- props ----------
  function gift(c, x, y, s, colour, ribbon, rot = 0) {
    at(c, x, y, s, rot, () => { rect(c, -34, -50, 68, 50, colour); rect(c, -7, -50, 14, 50, ribbon, { shadow: false }); poly(c, [0, -50, -26, -70, -22, -48], ribbon); poly(c, [0, -50, 26, -70, 22, -48], ribbon); });
  }
  function coal(c, x, y, s) { at(c, x, y, s, 0, () => { poly(c, [-44, 10, -34, -26, -4, -40, 32, -28, 46, 6, 26, 32, -24, 34], '#2A2624'); poly(c, [-28, -16, -4, -30, 4, -12, -14, 0], '#4B4541', { shadow: false }); poly(c, [12, 8, 32, -6, 32, 14], '#4B4541', { shadow: false }); }); }
  // Paperwork seen from across the room. Generic on purpose: the TV never shows the real toy mid-shift.
  function sheet(c, kind, x, y, s, rot) {
    at(c, x, y, s, rot, () => {
      rect(c, -62, -46, 124, 92, '#FFFDF6');
      if (kind === 'draw') { line(c, [-60, -43, 0, 8, 60, -43], '#C9B48E', 4); circ(c, 0, 10, 13, RED); }
      if (kind === 'paint') line(c, [-36, 20, -28, -16, -16, -14, -10, 14, 2, 14, 10, -12, 22, -10, 34, 16], '#222', 6);
      if (kind === 'wrap') { circ(c, -22, -6, 18, '#E0463C', { shadow: false }); circ(c, 16, -14, 15, GOLD, { shadow: false }); circ(c, 8, 16, 19, '#3F94CF', { shadow: false }); }
    });
  }
  // The painter's smudged letter, on one or more centred lines. Snow hides the missing letters.
  function smudged(c, parts, x, y, size, max, fill = INK) {
    c.font = font(size, 'Hand');
    const words = [[]];
    for (const p of parts) {
      if (p.h) { words[words.length - 1].push({ h: p.h, w: p.h * size * .45 }); continue; }
      p.t.split(/( )/).forEach((b) => { if (b === ' ') words.push([]); else if (b) words[words.length - 1].push({ t: b, w: c.measureText(b).width }); });
    }
    const gap = size * .3, lines = [[]]; let lw = 0;
    for (const w of words) {
      const ww = w.reduce((a, b) => a + b.w, 0);
      if (lw && lw + gap + ww > max) { lines.push([]); lw = 0; }
      lines[lines.length - 1].push({ w, ww }); lw += (lw ? gap : 0) + ww;
    }
    lines.forEach((ln, i) => {
      let px = x - (ln.reduce((a, b) => a + b.ww, 0) + gap * (ln.length - 1)) / 2;
      const by = y + i * size * 1.15;
      for (const { w } of ln) {
        for (const b of w) {
          if (b.t) { c.font = font(size, 'Hand'); c.textAlign = 'left'; c.fillStyle = fill; c.fillText(b.t, px, by); } else {
            const n = Math.max(2, Math.round(b.w / (size * .38)));
            c.fillStyle = '#A9C8DA';
            for (let k = 0; k < n; k++) { c.beginPath(); c.arc(px + b.w * (k + .5) / n, by - size * (.28 + .08 * noise(k, px, 3)), size * .36, 0, 7); c.fill(); }
            c.fillStyle = '#D3E6F0';
            for (let k = 0; k < n; k++) { c.beginPath(); c.arc(px + b.w * (k + .5) / n - size * .06, by - size * .38, size * .2, 0, 7); c.fill(); }
          }
          px += b.w;
        }
        px += gap;
      }
    });
    return lines.length;
  }
  // Paper grain, to lay over a whole canvas
  function grain(w, h) {
    const g = document.createElement('canvas'); g.width = w; g.height = h;
    const c = g.getContext('2d'), tile = document.createElement('canvas'); tile.width = tile.height = 256;
    const tc = tile.getContext('2d'), im = tc.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) { const v = Math.random(); im.data[i * 4] = 70; im.data[i * 4 + 1] = 45; im.data[i * 4 + 2] = 20; im.data[i * 4 + 3] = v * v * 32; }
    tc.putImageData(im, 0, 0);
    tc.globalAlpha = .1; tc.strokeStyle = '#4a2f18'; tc.lineWidth = .8;
    for (let i = 0; i < 70; i++) { const x = Math.random() * 256, y = Math.random() * 256; tc.beginPath(); tc.moveTo(x, y); tc.lineTo(x + Math.random() * 16 - 8, y + Math.random() * 16 - 8); tc.stroke(); }
    c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(0, 0, w, h);
    return g;
  }
  const fonts = Promise.all([['SweatCut', 'fonts/LuckiestGuy-Regular.ttf'], ['SweatHand', 'fonts/PatrickHand-Regular.ttf']].map(async ([n, u]) => { const f = new FontFace(n, `url(${u})`); await f.load(); document.fonts.add(f); })).catch(() => {});

  return { INK, CREAM, RED, GREEN, GOLD, WOOD, DARKWOOD, ELVES, SANTA, shade, noise, poly, rect, circ, star, line, at, text, wrap, block, bubble, person, kidLook, elfLook, gift, coal, sheet, smudged, grain, fonts };
})();
