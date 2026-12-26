// Turns drawings (lists of ops, see lib/art.js) into pictures, the same way on the TV and on phones.
// This file holds what both themes share: strokes, fills, icing, cookies, the stitch grid and its
// layouts, and the caches (everything costly is cached, so the TV can redraw every frame). How an
// ornament or cake topper is finished and how a sweater or apron is made is up to the theme's
// craft.js: Theme.look.ornament(ops), .sweater(ops, options), .swatch(...), .dough.
window.Art = (() => {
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
    const col = Theme.kinds.KINDS.cookie.palette[op.c] || '#fff';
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
    if (op.k === 'f') return flood(cv, op, Theme.kinds.KINDS[kind].palette[op.c]);
    plain(x, op, Theme.kinds.KINDS[kind].palette[op.c] || '#000');
  }
  function layer(kind, ops) {
    const S = Kinds.CRAFTS[kind].size, cv = canvas(S, S);
    for (const op of ops || []) draw(cv, kind, op);
    return cv;
  }

  // ---------- ornaments and cake toppers ----------
  // Where the cap goes: the highest point of the drawing, and the middle of whatever is up there
  function topOf(ops) {
    let top = Infinity;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) top = Math.min(top, o.p[i] - o.w / 2);
    if (top === Infinity) return ops.some((o) => o.k === 'f') ? { x: 300, y: 0 } : null;
    let sx = 0, n = 0;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) if (o.p[i] - o.w / 2 <= top + 14) { sx += o.p[i - 1]; n++; }
    return { x: Math.round(sx / n), y: Math.max(0, Math.round(top)) };
  }
  // The other way up, for a stick: the lowest point, and the middle of whatever is down there
  function bottomOf(ops) {
    let low = -Infinity;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) low = Math.max(low, o.p[i] + o.w / 2);
    if (low === -Infinity) return ops.some((o) => o.k === 'f') ? { x: 300, y: 600 } : null;
    let sx = 0, n = 0;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 1; i < o.p.length; i += 2) if (o.p[i] + o.w / 2 >= low - 14) { sx += o.p[i - 1]; n++; }
    return { x: Math.round(sx / n), y: Math.min(600, Math.round(low)) };
  }
  function boxOf(ops) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of ops) if (o.k === 's' && o.c >= 0) for (let i = 0; i < o.p.length; i += 2) { x0 = Math.min(x0, o.p[i] - o.w / 2); x1 = Math.max(x1, o.p[i] + o.w / 2); y0 = Math.min(y0, o.p[i + 1] - o.w / 2); y1 = Math.max(y1, o.p[i + 1] + o.w / 2); }
    if (x0 === Infinity || ops.some((o) => o.k === 'f')) return { x0: Math.max(0, x0 === Infinity ? 0 : x0), y0: Math.max(0, y0 === Infinity ? 0 : y0), x1: Math.min(600, x1 === -Infinity ? 600 : x1), y1: Math.min(600, y1 === -Infinity ? 600 : y1) };
    return { x0, y0, x1, y1 };
  }
  // The finished thing, cropped: { canvas, ax, ay, w, h }, where (ax, ay) is the point it hangs from
  // (an ornament's hook) or stands on (the foot of a topper's stick)
  let ornCache = new WeakMap();
  function ornament(ops) {
    let o = ornCache.get(ops);
    if (!o) ornCache.set(ops, o = Theme.look.ornament(ops));
    return o;
  }

  // ---------- stitches ----------
  // A motif tile, read as a 20×20 grid of thread colours (-1: no stitch, the cloth shows through)
  const N = 20;
  function stitchGrid(tile) {
    const S = tile.width, cell = S / N, d = tile.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, S, S).data;
    const pal = Theme.kinds.KINDS.sweater.palette.map(rgb), grid = new Int8Array(N * N).fill(-1);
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
  let gridCache = new WeakMap();
  const motifOf = (ops) => { let g = gridCache.get(ops); if (!g) gridCache.set(ops, g = stitchGrid(layer('sweater', ops))); return g; };
  // Reads the motif at another size (nearest stitch), for the big and small repeats
  const sample = (grid, size) => (c, r) => (c < 0 || r < 0 || c >= size || r >= size ? -1 : grid[Math.floor(r * N / size) * N + Math.floor(c * N / size)]);
  // A small swatch of a motif repeating, for the phone while drawing and for hands
  const swatch = (gridOrOps, s, reps = 2) => Theme.look.swatch(gridOrOps instanceof Int8Array ? gridOrOps : motifOf(gridOrOps), s, reps);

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
  // Which thread goes where. base is the cloth's own colour, or null to leave it bare; deco(c, r) says
  // which cells of the 5-row trim bands between motifs are filled (fair isle, fancy bands).
  function pattern(layout, grid, cols, top, base, accent, deco) {
    const pal = Theme.kinds.KINDS.sweater.palette, big = sample(grid, 36), small = sample(grid, 10), full = sample(grid, 20);
    const yarn = (v) => (v >= 0 ? pal[v] : null);
    const zig = (c, r) => r === Math.abs((c % 8) - 4);
    return (c, r) => {
      const y = r - top;
      if (y < 0) return base;
      if (layout === 'fairisle') {
        const P = 26, q = ((y % P) + P) % P;
        if (q < 5) return zig(c, q) ? accent : base;
        if (q >= 7 && q < 17) { const v = small(((c - Math.floor(cols / 2) + 5) % 13 + 13) % 13, q - 7); return yarn(v) || base; }
        if (q >= 19 && q < 24) return deco(c, q - 19) ? accent : base;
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
  // A finished sweater or apron, cached per drawing and choices
  const sweaterCache = new Map();
  function sweater(ops, { colour = 0, layout = 'grid', label = '', s = 6 } = {}) {
    const key = [layout, colour, label, s].join('|');
    let byOps = sweaterCache.get(ops);
    if (!byOps) { byOps = new Map(); sweaterCache.set(ops, byOps); if (sweaterCache.size > 40) sweaterCache.delete(sweaterCache.keys().next().value); }
    let out = byOps.get(key);
    if (out) return out;
    byOps.set(key, out = Theme.look.sweater(motifOf(ops), { base: Theme.kinds.BASES[colour] || Theme.kinds.BASES[0], layout, label, s }));
    return out;
  }
  const isLight = (hex) => { const [r, g, b] = rgb(hex); return r * .3 + g * .59 + b * .11 > 150; };

  // ---------- cookies ----------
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
    for (const q of (Theme.kinds.SHAPES[id] || Theme.kinds.SHAPES.star).parts) add(q);
    paths.set(id, p);
    return p;
  }
  // Baked dough: darker where the edge caught the oven, freckled. The theme picks the recipe.
  const doughs = new Map();
  function dough(id) {
    let d = doughs.get(id);
    if (d) return d;
    const S = 500, path = shapePath(id), { edge, middle } = Theme.look.dough;
    const mask = canvas(S, S), m = mask.getContext('2d');
    m.shadowColor = '#000'; m.shadowBlur = 40; m.shadowOffsetX = 2000; m.translate(-2000, 0); m.fillStyle = '#000'; m.fill(path);
    const tint = canvas(S, S), t = tint.getContext('2d');
    t.drawImage(mask, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = middle; t.fillRect(0, 0, S, S);
    d = canvas(S, S);
    const x = d.getContext('2d');
    x.fillStyle = edge; x.fill(path);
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
  let cookieCache = new WeakMap();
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

  // Another theme: every finished picture is out of date
  Theme.onChange(() => { ornCache = new WeakMap(); gridCache = new WeakMap(); cookieCache = new WeakMap(); sweaterCache.clear(); paths.clear(); doughs.clear(); });

  return { rr, canvas, shade, rgb, rng, hashPts, layer, draw, topOf, bottomOf, boxOf, ornament, N, motifOf, stitchGrid, sample, swatch, bannerGrid, pattern, sweater, isLight, shapePath, dough, cookie, fit };
})();
