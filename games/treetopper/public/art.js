// Turns drawings (lists of ops, see lib/art.js) into pictures, the same way on the TV and on phones:
// shiny ornaments with a cap and hook, knitted sweaters, iced gingerbread cookies. Everything costly
// is cached, so the TV can redraw every frame.
window.Art = (() => {
  const { KINDS, SWEATERS, SHAPES } = window.Kinds;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const shade = (h, a) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a))); return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f(n >> 8 & 255) << 8) + f(n & 255)).toString(16).slice(1); };
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  // Small deterministic random numbers, so the TV and every phone scatter things identically
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const hashPts = (p) => { let h = 2166136261; for (const v of p) { h ^= v & 0xffff; h = Math.imul(h, 16777619); } return h >>> 0; };

  // A rounded box path, for browsers with and without roundRect
  function rr(x, l, t, w, h, r) { x.beginPath(); r = Math.min(r, w / 2, h / 2); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

  // ---------- strokes and fills ----------
  function line(x, op) {
    const p = op.p;
    x.beginPath();
    if (p.length <= 2) { x.arc(p[0], p[1], op.w / 2, 0, 7); x.fill(); return; }
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    x.lineTo(p[p.length - 2], p[p.length - 1]);
    x.stroke();
  }
  function plain(x, op, colour) {
    x.save();
    x.globalCompositeOperation = op.c === -1 ? 'destination-out' : 'source-over';
    x.strokeStyle = x.fillStyle = colour; x.lineWidth = op.w; x.lineCap = x.lineJoin = 'round';
    line(x, op);
    x.restore();
  }
  // Paint bucket on a single layer: fills the patch of similar colour around the tap, then creeps a
  // couple of pixels under soft edges so no halo is left between the fill and the line
  function flood(cv, op, hex) {
    const W = cv.width, H = cv.height, x = cv.getContext('2d', { willReadFrequently: true });
    const img = x.getImageData(0, 0, W, H), d = img.data;
    const seed = op.y * W + op.x, s = seed * 4, t = [d[s], d[s + 1], d[s + 2], d[s + 3]];
    const [r, gg, b] = rgb(hex);
    if (t[3] > 200 && Math.abs(t[0] - r) + Math.abs(t[1] - gg) + Math.abs(t[2] - b) < 6) return;
    const same = (i) => { const k = i * 4; if (t[3] < 40) return d[k + 3] < 110; return d[k + 3] >= 110 && Math.abs(d[k] - t[0]) + Math.abs(d[k + 1] - t[1]) + Math.abs(d[k + 2] - t[2]) < 90; };
    const fill = new Uint8Array(W * H), stack = [seed];
    fill[seed] = 1;
    while (stack.length) {
      const i = stack.pop(), px = i % W;
      if (px > 0 && !fill[i - 1] && same(i - 1)) { fill[i - 1] = 1; stack.push(i - 1); }
      if (px < W - 1 && !fill[i + 1] && same(i + 1)) { fill[i + 1] = 1; stack.push(i + 1); }
      if (i >= W && !fill[i - W] && same(i - W)) { fill[i - W] = 1; stack.push(i - W); }
      if (i < W * (H - 1) && !fill[i + W] && same(i + W)) { fill[i + W] = 1; stack.push(i + W); }
    }
    const paint = (k) => { d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255; };
    for (let i = 0; i < W * H; i++) if (fill[i]) paint(i * 4);
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let i = 0; i < W * H; i++) {
        if (fill[i]) continue;
        const px = i % W, near = (px > 0 && fill[i - 1]) || (px < W - 1 && fill[i + 1]) || (i >= W && fill[i - W]) || (i < W * (H - 1) && fill[i + W]);
        if (near && d[i * 4 + 3] < 250) add.push(i);
      }
      for (const i of add) { fill[i] = 1; paint(i * 4); }
    }
    x.putImageData(img, 0, 0);
  }

  // ---------- cookie icing ----------
  const SPRINKLES = ['#FF4D6D', '#FFD23F', '#3BCEAC', '#5E60CE', '#FFFFFF', '#FF8C42', '#7BDFF2'];
  function icing(x, op) {
    const col = KINDS.cookie.palette[op.c] || '#fff';
    x.save();
    x.lineCap = x.lineJoin = 'round';
    x.strokeStyle = x.fillStyle = 'rgba(70,30,8,.32)'; x.lineWidth = op.w + 5;
    x.translate(2, 4); line(x, { ...op, w: op.w + 5 }); x.translate(-2, -4);
    x.strokeStyle = x.fillStyle = col; x.lineWidth = op.w; line(x, op);
    const hl = Math.max(2.5, op.w * 0.3);
    x.globalAlpha = 0.85; x.strokeStyle = x.fillStyle = shade(col, op.c === 6 ? 0.35 : 0.62); x.lineWidth = hl;
    x.translate(-op.w * 0.14, -op.w * 0.18); line(x, { ...op, w: hl });
    x.restore();
  }
  function sprinkles(x, op) {
    const R = rng(hashPts(op.p)), p = op.p, step = Math.max(6, op.w * 0.32);
    const spots = [];
    if (p.length <= 2) for (let i = 0; i < 9; i++) spots.push([p[0], p[1]]);
    for (let i = 0; i + 3 < p.length; i += 2) {
      const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.round(len / step));
      for (let k = 0; k < n; k++) spots.push([p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n]);
    }
    x.save(); x.lineCap = 'round';
    for (const [sx, sy] of spots.slice(0, 600)) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * op.w / 2, cx = sx + Math.cos(a) * r, cy = sy + Math.sin(a) * r;
      const ang = R() * Math.PI, len = 7 + R() * 5, dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2, col = SPRINKLES[Math.floor(R() * SPRINKLES.length)];
      x.lineWidth = 5.5; x.strokeStyle = 'rgba(60,25,5,.35)'; x.beginPath(); x.moveTo(cx - dx + 1, cy - dy + 2); x.lineTo(cx + dx + 1, cy + dy + 2); x.stroke();
      x.strokeStyle = col; x.beginPath(); x.moveTo(cx - dx, cy - dy); x.lineTo(cx + dx, cy + dy); x.stroke();
      x.lineWidth = 1.6; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(cx - dx * .6 - .8, cy - dy * .6 - 1); x.lineTo(cx + dx * .3 - .8, cy + dy * .3 - 1); x.stroke();
    }
    x.restore();
  }

  // One op onto a layer of its kind
  function draw(cv, kind, op) {
    const x = cv.getContext('2d');
    if (kind === 'cookie') return op.k === 'k' ? sprinkles(x, op) : icing(x, op);
    if (op.k === 'f') return flood(cv, op, KINDS[kind].palette[op.c]);
    plain(x, op, KINDS[kind].palette[op.c] || '#000');
  }
  function layer(kind, ops) {
    const S = KINDS[kind].size, cv = canvas(S, S);
    for (const op of ops || []) draw(cv, kind, op);
    return cv;
  }

  // ---------- ornaments ----------
  // Where the cap goes: the highest point of the drawing, and the middle of whatever is up there
  function topOf(ops) {
    let top = Infinity;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) top = Math.min(top, o.p[i] - o.w / 2);
    if (top === Infinity) return ops.some((o) => o.k === 'f') ? { x: 300, y: 0 } : null;
    let sx = 0, n = 0;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) if (o.p[i] - o.w / 2 <= top + 14) { sx += o.p[i - 1]; n++; }
    return { x: Math.round(sx / n), y: Math.max(0, Math.round(top)) };
  }
  function boxOf(ops) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 0; i < o.p.length; i += 2) { x0 = Math.min(x0, o.p[i] - o.w / 2); x1 = Math.max(x1, o.p[i] + o.w / 2); y0 = Math.min(y0, o.p[i + 1] - o.w / 2); y1 = Math.max(y1, o.p[i + 1] + o.w / 2); }
    if (x0 === Infinity || ops.some((o) => o.k === 'f')) return { x0: Math.max(0, x0 === Infinity ? 0 : x0), y0: Math.max(0, y0 === Infinity ? 0 : y0), x1: Math.min(600, x1 === -Infinity ? 600 : x1), y1: Math.min(600, y1 === -Infinity ? 600 : y1) };
    return { x0, y0, x1, y1 };
  }
  // Light from the top left: a soft highlight and a shaded far side, on the drawing only
  function shine(x, box) {
    const w = box.x1 - box.x0, h = box.y1 - box.y0, r = Math.max(w, h);
    x.save(); x.globalCompositeOperation = 'source-atop';
    let gr = x.createRadialGradient(box.x0 + w * .5, box.y0 + h * .5, r * .2, box.x0 + w * .5, box.y0 + h * .5, r * .75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,0,30,.38)');
    x.fillStyle = gr; x.fillRect(box.x0 - 40, box.y0 - 40, w + 80, h + 80);
    gr = x.createRadialGradient(box.x0 + w * .32, box.y0 + h * .27, 0, box.x0 + w * .32, box.y0 + h * .27, r * .42);
    gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(.35, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(box.x0 - 40, box.y0 - 40, w + 80, h + 80);
    x.restore();
  }
  // The gold cap and wire loop, sitting on point t. Returns where the loop's top is.
  function cap(x, t) {
    const cw = 66, ch = 40, top = t.y - ch + 12;
    x.save();
    x.lineWidth = 6; x.strokeStyle = '#B88A2A'; x.lineCap = 'round';
    x.beginPath(); x.ellipse(t.x, top - 18, 15, 20, 0, Math.PI * .72, Math.PI * 2.28); x.stroke();
    x.lineWidth = 2.5; x.strokeStyle = '#FFF1B8'; x.beginPath(); x.ellipse(t.x - 2, top - 19, 13, 18, 0, Math.PI * 1.05, Math.PI * 1.5); x.stroke();
    const gr = x.createLinearGradient(t.x - cw / 2, 0, t.x + cw / 2, 0);
    gr.addColorStop(0, '#8A6216'); gr.addColorStop(.3, '#F9E08A'); gr.addColorStop(.55, '#D9A93A'); gr.addColorStop(1, '#7A5612');
    x.fillStyle = 'rgba(0,0,0,.25)'; rr(x, t.x - cw / 2 + 2, top + 5, cw, ch, 8); x.fill();
    x.fillStyle = gr; rr(x, t.x - cw / 2, top, cw, ch, 8); x.fill();
    x.strokeStyle = 'rgba(90,60,10,.55)'; x.lineWidth = 2.5;
    for (let i = 1; i < 6; i++) { const lx = t.x - cw / 2 + i * cw / 6; x.beginPath(); x.moveTo(lx, top + 5); x.lineTo(lx, top + ch - 4); x.stroke(); }
    x.fillStyle = '#6E4E10'; x.fillRect(t.x - cw / 2, top + ch - 7, cw, 4);
    x.restore();
    return { x: t.x, y: top - 38 };
  }
  // A whole ornament, cropped, with the point it hangs from (ax, ay)
  const ornCache = new WeakMap();
  function ornament(ops) {
    let o = ornCache.get(ops);
    if (o) return o;
    const PAD = 120, base = layer('ornament', ops), t = topOf(ops) || { x: 300, y: 300 }, box = boxOf(ops);
    const sx = base.getContext('2d'); shine(sx, box);
    const full = canvas(600, 600 + PAD), x = full.getContext('2d');
    x.drawImage(base, 0, PAD);
    const hook = cap(x, { x: t.x, y: t.y + PAD });
    // Crop to what's there
    const x0 = Math.max(0, Math.floor(Math.min(box.x0, t.x - 40)) - 6), x1 = Math.min(600, Math.ceil(Math.max(box.x1, t.x + 40)) + 6);
    const y0 = Math.max(0, Math.floor(hook.y) - 6), y1 = Math.min(600 + PAD, Math.ceil(box.y1 + PAD) + 6);
    const cv = canvas(x1 - x0, y1 - y0);
    cv.getContext('2d').drawImage(full, -x0, -y0);
    o = { canvas: cv, ax: hook.x - x0, ay: hook.y - y0, w: cv.width, h: cv.height };
    ornCache.set(ops, o);
    return o;
  }

  // ---------- knitting ----------
  // A motif tile, read as a 20×20 grid of yarn colours (-1: no stitch, the sweater shows through)
  const N = 20;
  function stitchGrid(tile) {
    const S = tile.width, cell = S / N, d = tile.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, S, S).data;
    const pal = KINDS.sweater.palette.map(rgb), grid = new Int8Array(N * N).fill(-1);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const votes = new Array(pal.length).fill(0); let solid = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const px = Math.floor(c * cell + (i + .5) * cell / 4), py = Math.floor(r * cell + (j + .5) * cell / 4), k = (py * S + px) * 4;
        if (d[k + 3] < 128) continue;
        solid++;
        let best = 0, bd = Infinity;
        pal.forEach((q, n) => { const dist = (q[0] - d[k]) ** 2 + (q[1] - d[k + 1]) ** 2 + (q[2] - d[k + 2]) ** 2; if (dist < bd) { bd = dist; best = n; } });
        votes[best]++;
      }
      if (solid >= 6) grid[r * N + c] = votes.indexOf(Math.max(...votes));
    }
    return grid;
  }
  const gridCache = new WeakMap();
  const motifOf = (ops) => { let g = gridCache.get(ops); if (!g) gridCache.set(ops, g = stitchGrid(layer('sweater', ops))); return g; };
  // Reads the motif at another size (nearest stitch), for the big and small repeats
  const sample = (grid, size) => (c, r) => (c < 0 || r < 0 || c >= size || r >= size ? -1 : grid[Math.floor(r * N / size) * N + Math.floor(c * N / size)]);

  // One knit stitch: a V of two slanted, slightly fuzzy loops. A few variants per colour.
  const sprites = new Map();
  function stitch(hex, s, v) {
    const key = hex + s + '|' + v;
    let sp = sprites.get(key);
    if (sp) return sp;
    if (sprites.size > 600) sprites.clear();
    const R = rng(hashPts([parseInt(hex.slice(1), 16), Math.round(s * 10), v * 977])), w = s, h = s * 1.5;
    sp = canvas(w * 1.2 + 2, h + 2);
    const x = sp.getContext('2d'), cx = sp.width / 2, cy = sp.height / 2, dark = shade(hex, -.4), light = shade(hex, .35);
    for (const side of [-1, 1]) {
      x.save(); x.translate(cx + side * w * .23, cy); x.rotate(side * 0.5 + (R() - .5) * .12);
      x.beginPath(); x.ellipse(0, 0, w * .25, h * .42, 0, 0, Math.PI * 2);
      x.fillStyle = hex; x.fill();
      x.lineWidth = Math.max(.6, s * .09); x.strokeStyle = dark; x.stroke();
      x.beginPath(); x.ellipse(-w * .05, -h * .1, w * .09, h * .22, 0, 0, Math.PI * 2); x.fillStyle = light; x.globalAlpha = .55; x.fill();
      x.globalAlpha = .28; x.strokeStyle = light; x.lineWidth = Math.max(.4, s * .04);
      for (let i = 0; i < 3; i++) { x.beginPath(); const a = R() * 6.28; x.moveTo(Math.cos(a) * w * .22, Math.sin(a) * h * .38); x.lineTo(Math.cos(a) * w * .36, Math.sin(a) * h * .48); x.stroke(); }
      x.restore();
    }
    sprites.set(key, sp);
    return sp;
  }
  // Lays a grid of colours down as stitches. colourAt(c, r) → hex or null. Rows go top to bottom,
  // so each row's loops tuck over the bottoms of the row above.
  function knit(x, cols, rows, s, colourAt, ox = 0, oy = 0, seed = 1) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const hex = colourAt(c, r);
      if (!hex) continue;
      const hsh = Math.imul(c * 73856093 ^ r * 19349663 ^ seed, 2654435761) >>> 0, sp = stitch(hex, s, hsh % 3);
      const jx = ((hsh >> 4) % 100 / 100 - .5) * s * .12, jy = ((hsh >> 12) % 100 / 100 - .5) * s * .12;
      x.drawImage(sp, ox + c * s + s / 2 - sp.width / 2 + jx, oy + r * s + s / 2 - sp.height / 2 + jy);
    }
  }

  // A small knitted swatch of a motif repeating, for the phone while drawing and for hands
  function swatch(gridOrOps, s, reps = 2, base = SWEATERS[0]) {
    const grid = gridOrOps instanceof Int8Array ? gridOrOps : motifOf(gridOrOps);
    const P = N + 4, size = P * reps, cv = canvas(size * s, size * s), pal = KINDS.sweater.palette;
    knit(cv.getContext('2d'), size, size, s, (c, r) => { const v = grid[((r % P) - 2) * N + ((c % P) - 2)]; return (r % P) >= 2 && (r % P) < N + 2 && (c % P) >= 2 && (c % P) < N + 2 && v >= 0 ? pal[v] : base; });
    return cv;
  }

  // The sweater: body, two sleeves and a knitted slogan. Sizes in stitches.
  const BW = 64, BH = 88, SW = 22, SH = 60, RIB = 7;
  const contrast = (base) => { const [r, g, b] = rgb(base); return r * .3 + g * .59 + b * .11 > 150; }; // light sweater?
  function bodyMask(c, r) {
    const cx = (BW - 1) / 2, dx = Math.abs(c - cx);
    if (r < 4 && dx > BW / 2 - 14 + r * 3.4) return 0; // sloping shoulders
    const nx = dx / 12, ny = r / 7;
    if (nx * nx + ny * ny < 1) return 0; // the neck hole
    const ox = dx / 15, oy = r / 10;
    if (ox * ox + oy * oy < 1) return 2; // collar ribbing around it
    if (r >= BH - RIB) return 3; // hem ribbing
    return 1;
  }
  // Text as a grid of stitches at twice the body's density, one or two lines
  function bannerGrid(text, cols) {
    const LINE = 17;
    const fit = (lines) => {
      const rows = lines.length * LINE + 6, cv = canvas(cols, rows), x = cv.getContext('2d', { willReadFrequently: true });
      x.font = `${LINE + 3}px TTCut, "Arial Black", sans-serif`; x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.fillStyle = '#000';
      let worst = 1;
      lines.forEach((l, i) => { const w = x.measureText(l).width, k = Math.min(1, (cols - 8) / w); worst = Math.min(worst, k); x.save(); x.translate(cols / 2, 3 + (i + 1) * LINE - 2); x.scale(k, 1); x.fillText(l, 0, 0); x.restore(); });
      const d = x.getImageData(0, 0, cols, rows).data, g = new Uint8Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) g[i] = d[i * 4 + 3] > 110 ? 1 : 0;
      return { g, rows, worst };
    };
    const words = String(text || '').toUpperCase().split(/\s+/).filter(Boolean);
    let best = fit([words.join(' ')]);
    if (best.worst < .72 && words.length > 1) {
      let split = 1, diff = Infinity;
      for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < diff) { diff = d; split = i; } }
      best = fit([words.slice(0, split).join(' '), words.slice(split).join(' ')]);
    }
    return best;
  }
  function pattern(layout, grid, cols, rows, top, base, accent) {
    const pal = KINDS.sweater.palette, big = sample(grid, 36), small = sample(grid, 10), full = sample(grid, 20);
    const yarn = (v) => (v >= 0 ? pal[v] : null);
    const zig = (c, r) => r === Math.abs((c % 8) - 4);
    const flake = (c, r) => { const dx = Math.abs(((c + 4) % 8) - 4), dy = Math.abs(r - 2); return Math.max(dx, dy) <= 2 && (dx === 0 || dy === 0 || dx === dy); };
    return (c, r) => {
      const y = r - top;
      if (y < 0) return base;
      if (layout === 'fairisle') {
        const P = 26, q = ((y % P) + P) % P;
        if (q < 5) return zig(c, q) ? accent : base;
        if (q >= 7 && q < 17) { const v = small(((c - Math.floor(cols / 2) + 5) % 13 + 13) % 13, q - 7); return yarn(v) || base; }
        if (q >= 19 && q < 24) return flake(c, q - 19) ? accent : base;
        return base;
      }
      if (layout === 'centre' && cols > 40) {
        const x0 = Math.floor((cols - 36) / 2);
        if (y < 36) return yarn(big(c - x0, y)) || base;
        if (y >= 39 && y < 49) { const v = small(((c - Math.floor(cols / 2) + 6) % 13 + 13) % 13, y - 39); return yarn(v) || base; }
        if (y === 37 || y === 50) return c % 2 ? accent : base;
        return base;
      }
      if (layout === 'centre' || cols <= 30) { // sleeves: a column of small motifs
        const P = 13, q = ((y % P) + P) % P, x0 = Math.floor((cols - 10) / 2);
        return yarn(small(c - x0, q - 1)) || base;
      }
      const P = 24, row = Math.floor(y / P), x0 = Math.floor(cols / 2) - 10 + (layout === 'drop' && row % 2 ? P / 2 : 0);
      const u = (((c - x0) % P) + P) % P, v = y % P;
      return yarn(full(u, v - 2)) || base;
    };
  }
  const sweaterCache = new Map();
  function sweater(ops, { colour = 0, layout = 'grid', label = '', s = 6 } = {}) {
    const key = [layout, colour, label, s].join('|');
    let byOps = sweaterCache.get(ops);
    if (!byOps) { byOps = new Map(); sweaterCache.set(ops, byOps); if (sweaterCache.size > 40) sweaterCache.delete(sweaterCache.keys().next().value); }
    let out = byOps.get(key);
    if (out) return out;
    const grid = motifOf(ops), base = SWEATERS[colour] || SWEATERS[0], light = contrast(base);
    const accent = light ? '#C8102E' : '#F4EEDC', rib = shade(base, -.18), ribDark = shade(base, -.32);
    // Body
    const ban = label ? bannerGrid(label, (BW - 8) * 2) : null, bTop = 11, bRows = ban ? Math.ceil(ban.rows / 2) + 2 : 0;
    const motifTop = ban ? bTop + bRows + 3 : 12;
    const body = canvas(BW * s + s, BH * s + s), bx = body.getContext('2d');
    const pat = pattern(layout, grid, BW, BH, motifTop, base, accent);
    knit(bx, BW, BH, s, (c, r) => {
      const m = bodyMask(c, r);
      if (!m) return null;
      if (m === 2 || m === 3) return c % 2 ? rib : ribDark;
      if (ban && r >= bTop && r < bTop + bRows) return null; // the banner goes here
      return pat(c, r);
    }, s / 2, s / 2, 7);
    if (ban) {
      const bandBg = light ? '#1E7B3A' : '#F4EEDC', ink = light ? '#F4EEDC' : '#C8102E', fs = s / 2, cols = (BW - 8) * 2 + 16, rows = bRows * 2;
      knit(bx, cols, rows, fs, (c, r) => {
        if (r < 2 || r >= rows - 2) return c % 4 < 2 ? accent : bandBg;
        const tr = r - 3, tc = c - 8;
        return tr >= 0 && tr < ban.rows && tc >= 0 && tc < (BW - 8) * 2 && ban.g[tr * (BW - 8) * 2 + tc] ? ink : bandBg;
      }, s / 2, s / 2 + bTop * s, 11);
    }
    // A sleeve, hanging straight down from its shoulder; the cuff is ribbed
    const sleeve = canvas(SW * s + s, SH * s + s), sx = sleeve.getContext('2d'), spat = pattern(layout === 'fairisle' ? 'fairisle' : 'sleeve', grid, SW, SH, 2, base, accent);
    knit(sx, SW, SH, s, (c, r) => {
      const taper = Math.round(r / SH * 3);
      if (c < taper || c >= SW - taper) return null;
      if (r >= SH - RIB) return c % 2 ? rib : ribDark;
      return spat(c, r);
    }, s / 2, s / 2, 3);
    out = { body, sleeve, s, w: BW * s, h: BH * s, shoulder: { lx: 5 * s, rx: (BW - 5) * s, y: 5 * s }, sleeveLen: SH * s, sleeveW: SW * s, base };
    byOps.set(key, out);
    return out;
  }
  // Draws a sweater with its sleeves at angles (radians from straight down, outwards positive).
  // (x, y) is the top centre of the body. Returns where the hands are.
  function wearSweater(x, sw, cx, top, k = 1, angles = [0.5, 0.5], { shadow = true, hands } = {}) {
    const ox = cx - sw.w * k / 2, hand = [];
    x.save();
    if (shadow) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18 * k; x.shadowOffsetY = 8 * k; }
    [[sw.shoulder.lx, -1], [sw.shoulder.rx, 1]].forEach(([sxp, side], i) => {
      const a = -angles[i] * side, px = ox + sxp * k, py = top + sw.shoulder.y * k;
      x.save(); x.translate(px, py); x.rotate(a);
      x.drawImage(sw.sleeve, -sw.sleeveW * k / 2 - sw.s * k / 2, -sw.s * k * 2, sw.sleeve.width * k, sw.sleeve.height * k);
      x.restore();
      hand.push({ x: px - Math.sin(a) * (sw.sleeveLen - sw.s * 2) * k, y: py + Math.cos(a) * (sw.sleeveLen - sw.s * 2) * k, a });
    });
    x.drawImage(sw.body, ox - sw.s * k / 2, top - sw.s * k / 2, sw.body.width * k, sw.body.height * k);
    x.restore();
    if (hands) for (const h of hand) hands(h);
    return hand;
  }

  // ---------- gingerbread ----------
  const paths = new Map();
  function shapePath(id) {
    let p = paths.get(id);
    if (p) return p;
    p = new Path2D();
    const add = (q) => {
      if (q.c) { p.moveTo(q.c[0] + q.c[2], q.c[1]); p.arc(q.c[0], q.c[1], q.c[2], 0, Math.PI * 2); }
      else if (q.e) { const [x, y, rx, ry, a] = q.e; p.moveTo(x + rx * Math.cos(a), y + rx * Math.sin(a)); p.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); }
      else if (q.r) {
        const [x, y, w, h, r] = q.r;
        p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath();
      } else if (q.p) {
        let pts = q.p, area = 0;
        for (let i = 0; i < pts.length; i += 2) { const j = (i + 2) % pts.length; area += pts[i] * pts[j + 1] - pts[j] * pts[i + 1]; }
        if (area < 0) { const rev = []; for (let i = pts.length - 2; i >= 0; i -= 2) rev.push(pts[i], pts[i + 1]); pts = rev; }
        p.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]); p.closePath();
      } else if (q.l) {
        const [w, ...pts] = q.l;
        for (let i = 0; i + 3 < pts.length; i += 2) {
          const len = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]), n = Math.max(1, Math.ceil(len / (w / 5)));
          for (let k = 0; k <= n; k++) add({ c: [pts[i] + (pts[i + 2] - pts[i]) * k / n, pts[i + 1] + (pts[i + 3] - pts[i + 1]) * k / n, w / 2] });
        }
      }
    };
    for (const q of (SHAPES[id] || SHAPES.star).parts) add(q);
    paths.set(id, p);
    return p;
  }
  // Baked dough: warm brown, darker where the edge caught the oven, freckled
  const doughs = new Map();
  function dough(id) {
    let d = doughs.get(id);
    if (d) return d;
    const S = 500, path = shapePath(id);
    const mask = canvas(S, S), m = mask.getContext('2d');
    m.shadowColor = '#000'; m.shadowBlur = 40; m.shadowOffsetX = 2000; m.translate(-2000, 0); m.fillStyle = '#000'; m.fill(path);
    const tint = canvas(S, S), t = tint.getContext('2d');
    t.drawImage(mask, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#CF8A47'; t.fillRect(0, 0, S, S);
    d = canvas(S, S);
    const x = d.getContext('2d');
    x.fillStyle = '#7E4115'; x.fill(path);
    x.globalCompositeOperation = 'source-atop';
    x.drawImage(tint, 0, 0);
    const R = rng(id.length * 7919 + id.charCodeAt(0));
    for (let i = 0; i < 900; i++) {
      x.fillStyle = R() < .6 ? `rgba(110,52,14,${.18 + R() * .22})` : `rgba(255,226,170,${.12 + R() * .18})`;
      x.beginPath(); x.arc(R() * S, R() * S, .7 + R() * 2.1, 0, 7); x.fill();
    }
    const gr = x.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, 'rgba(255,240,200,.16)'); gr.addColorStop(.5, 'rgba(255,240,200,0)'); gr.addColorStop(1, 'rgba(60,20,0,.18)');
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    doughs.set(id, d);
    return d;
  }
  // A finished cookie, with a soft shadow, on a 560×560 canvas (cookie box at 30, 22)
  const cookieCache = new WeakMap();
  function cookie(ops, shape, { bites = 0 } = {}) {
    let byOps = cookieCache.get(ops);
    if (!byOps) cookieCache.set(ops, byOps = new Map());
    const key = shape + '|' + bites;
    let cv = byOps.get(key);
    if (cv) return cv;
    const S = 500, ice = layer('cookie', ops), path = shapePath(shape);
    const top = canvas(S, S), x = top.getContext('2d');
    x.drawImage(dough(shape), 0, 0);
    const clip = canvas(S, S), q = clip.getContext('2d');
    q.drawImage(ice, 0, 0); q.globalCompositeOperation = 'destination-in'; q.fill(path);
    x.drawImage(clip, 0, 0);
    if (bites) {
      x.globalCompositeOperation = 'destination-out';
      for (const [bx, by, r] of BITES.slice(0, bites)) for (const [dx, dy] of [[0, 0], [r * .7, r * .5], [-r * .6, r * .6]]) { x.beginPath(); x.arc(bx + dx, by + dy, r * .62, 0, 7); x.fill(); }
    }
    cv = canvas(560, 560);
    const o = cv.getContext('2d');
    o.shadowColor = 'rgba(40,15,0,.45)'; o.shadowBlur = 22; o.shadowOffsetY = 12;
    o.drawImage(top, 30, 22);
    byOps.set(key, cv);
    return cv;
  }
  const BITES = [[420, 90, 80], [470, 250, 84], [80, 120, 84], [420, 420, 90]];

  // ---------- helpers for pages ----------
  // Draws a canvas centred in a box, scaled to fit
  function fit(x, cv, bx, by, bw, bh, max = Infinity) {
    const k = Math.min(bw / cv.width, bh / cv.height, max);
    x.drawImage(cv, bx + (bw - cv.width * k) / 2, by + (bh - cv.height * k) / 2, cv.width * k, cv.height * k);
    return k;
  }

  return { rr, canvas, shade, rng, layer, draw, plain, icing, sprinkles, topOf, boxOf, shine, cap, ornament, motifOf, stitchGrid, swatch, stitch, knit, sweater, wearSweater, shapePath, dough, cookie, fit, BITES };
})();
