// Players' drawings, on phones and on the TV: lists of operations drawn on a 1000×800 sheet. The
// sketch (black) always sits on top of the paint, so painting can't cover the lines. Both sides use
// the same size, so a paint bucket fills the same area everywhere.
window.Art = (() => {
  const W = 1000, H = 800;
  // No black or anything close to it: painters must not be able to redraw the lines. The server
  // checks the length of this list (lib/art.js).
  const PALETTE = ['#E0382F', '#F2852B', '#F7CB2D', '#9CCB3B', '#2F9E4F', '#23A39A', '#7CC8EE', '#3273D9', '#8A4CC0', '#F08BB8', '#9A5B34', '#EDBE94', '#FFFFFF', '#B4B7BC'];

  const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

  function stroke(ctx, op, colour) {
    const p = op.p;
    ctx.save();
    ctx.globalCompositeOperation = op.c === -1 ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = colour;
    ctx.lineWidth = op.w; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    if (p.length <= 2) { ctx.arc(p[0], p[1], op.w / 2, 0, 7); ctx.fill(); } else {
      ctx.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length - 2; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
      ctx.lineTo(p[p.length - 2], p[p.length - 1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Grows a mask by r pixels (a square brush, done in two passes)
  function grow(mask, r) {
    const a = new Uint8Array(W * H), b = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0, run = -1; x < W + r; x++) {
      if (x < W && mask[y * W + x]) run = x + r;
      if (x - r >= 0 && run >= x - r) a[y * W + x - r] = 1;
    }
    for (let x = 0; x < W; x++) {
      let last = -1e9;
      for (let y = 0; y < H; y++) { if (a[y * W + x]) last = y; if (y - last <= r) b[y * W + x] = 1; }
      last = 1e9;
      for (let y = H - 1; y >= 0; y--) { if (a[y * W + x]) last = y; if (last - y <= r) b[y * W + x] = 1; }
    }
    return b;
  }

  function flood(paint, ink, op) {
    const pctx = paint.getContext('2d', { willReadFrequently: true });
    const img = pctx.getImageData(0, 0, W, H), d = img.data;
    const inkData = ink.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const wall = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (inkData[i * 4 + 3] > 90) wall[i] = 1;
    let { x, y } = op;
    let seed = y * W + x;
    if (wall[seed]) { // tapped right on a line: use the nearest open spot
      let found = -1;
      for (let r = 1; r < 26 && found < 0; r++) for (let a = 0; a < 16; a++) {
        const nx = Math.round(x + r * Math.cos(a * Math.PI / 8)), ny = Math.round(y + r * Math.sin(a * Math.PI / 8));
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && !wall[ny * W + nx]) { found = ny * W + nx; break; }
      }
      if (found < 0) return;
      seed = found;
    }
    // Thick walls close small gaps in the outline, so paint doesn't leak out of a wobbly drawing
    let block = grow(wall, 5), spread = 7;
    if (block[seed]) { block = wall; spread = 2; }
    const s = seed * 4, target = [d[s], d[s + 1], d[s + 2], d[s + 3]];
    const same = (i) => {
      const k = i * 4;
      if (target[3] < 40) return d[k + 3] < 140;
      return d[k + 3] >= 60 && Math.abs(d[k] - target[0]) + Math.abs(d[k + 1] - target[1]) + Math.abs(d[k + 2] - target[2]) < 70;
    };
    const fill = new Uint8Array(W * H), stack = [seed];
    fill[seed] = 1;
    while (stack.length) {
      const i = stack.pop(), px = i % W;
      if (px > 0 && !fill[i - 1] && !block[i - 1] && same(i - 1)) { fill[i - 1] = 1; stack.push(i - 1); }
      if (px < W - 1 && !fill[i + 1] && !block[i + 1] && same(i + 1)) { fill[i + 1] = 1; stack.push(i + 1); }
      if (i >= W && !fill[i - W] && !block[i - W] && same(i - W)) { fill[i - W] = 1; stack.push(i - W); }
      if (i < W * (H - 1) && !fill[i + W] && !block[i + W] && same(i + W)) { fill[i + W] = 1; stack.push(i + W); }
    }
    const c = parseInt(PALETTE[op.c].slice(1), 16), out = grow(fill, spread);
    for (let i = 0; i < W * H; i++) {
      // Spill a little under the lines, but never over a neighbouring colour
      if (fill[i] || (out[i] && (wall[i] || same(i)))) { const k = i * 4; d[k] = c >> 16; d[k + 1] = c >> 8 & 255; d[k + 2] = c & 255; d[k + 3] = 255; }
    }
    pctx.putImageData(img, 0, 0);
  }

  // A sheet of paper with an ink layer and a paint layer
  function sheet(sketch = [], paint = []) {
    const ink = layer(), colour = layer();
    // Copies of a layer from before the latest operations, so undoing one or tidying up a stroke
    // doesn't mean drawing everything again (every bucket fill takes a while on a tablet)
    const past = [], spare = [], KEEP = 8;
    const copy = (from, to) => { const c = to.getContext('2d'); c.save(); c.globalCompositeOperation = 'copy'; c.drawImage(from, 0, 0); c.restore(); };
    const s = {
      ink, colour,
      mark(station) { const c = past.length >= KEEP ? past.shift() : spare.pop() || layer(); copy(station === 'draw' ? ink : colour, c); past.push(c); },
      // Puts a layer back to the last mark. False if there isn't one: redo() it instead
      back(station) { const c = past.pop(); if (c) { copy(c, station === 'draw' ? ink : colour); spare.push(c); } return !!c; },
      add(station, op) {
        if (station === 'draw') stroke(ink.getContext('2d'), op, '#17130F');
        else if (op.k === 'f') flood(colour, ink, op);
        else stroke(colour.getContext('2d'), op, PALETTE[op.c] || '#000');
      },
      redo(station, ops) {
        const c = station === 'draw' ? ink : colour;
        c.getContext('2d').clearRect(0, 0, W, H);
        for (const op of ops) s.add(station, op);
      },
      drawTo(ctx, x, y, w, h) { ctx.drawImage(colour, x, y, w, h); ctx.drawImage(ink, x, y, w, h); },
    };
    s.redo('draw', sketch || []);
    s.redo('paint', paint || []);
    return s;
  }
  return { W, H, PALETTE, sheet, stroke };
})();
