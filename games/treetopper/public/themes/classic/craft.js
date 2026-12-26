// The baking contest's crafts: glossy sugar cake toppers on a stick, stood in a little cake with a
// paper flag; cotton aprons with the motif cross-stitched all over and the slogan across the bib; and
// golden cookies on a china plate next to their stall card.
(() => {
  const { rr, canvas, shade, layer, bottomOf, boxOf, N, bannerGrid, pattern, isLight } = window.Art;
  const { block } = window.Scene;
  const INK = '#3B2130', BERRY = '#C2385A', ICING = '#FFF8EC';

  // ---------- cake toppers ----------
  // Sugar paste: a plump rounded edge (light from the top left), a wet highlight and a pale rim, on
  // the drawing only. The edges are the shadow and the glow of everything that isn't the drawing.
  let outside = null;
  function gloss(cv, box) {
    const x = cv.getContext('2d'), S = cv.width;
    outside ||= canvas(S, S);
    const q = outside.getContext('2d');
    q.globalCompositeOperation = 'source-over'; q.fillStyle = '#000'; q.fillRect(0, 0, S, S);
    q.globalCompositeOperation = 'destination-out'; q.drawImage(cv, 0, 0);
    const w = box.x1 - box.x0, h = box.y1 - box.y0, r = Math.max(w, h, 60);
    x.save(); x.globalCompositeOperation = 'source-atop';
    x.shadowColor = 'rgba(70,10,50,.6)'; x.shadowBlur = 26; x.shadowOffsetX = S - 11; x.shadowOffsetY = -15; x.drawImage(outside, -S, 0);
    x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 9; x.shadowOffsetX = S + 5; x.shadowOffsetY = 7; x.drawImage(outside, -S, 0);
    x.shadowColor = 'transparent';
    const gr = x.createRadialGradient(box.x0 + w * .3, box.y0 + h * .24, 0, box.x0 + w * .3, box.y0 + h * .24, r * .5);
    gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(.3, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    // The wet streak
    x.translate(box.x0 + w * .3, box.y0 + h * .2); x.rotate(-.5);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(0, 0, r * .12, r * .035, 0, 0, 7); x.fill();
    x.restore();
  }
  // A striped paper stick from point t down to footY; it goes behind the drawing
  function stick(x, t, footY) {
    const w = 16, top = Math.min(t.y - 46, footY - 60);
    x.save();
    x.fillStyle = 'rgba(40,10,30,.25)'; rr(x, t.x - w / 2 + 4, top, w, footY - top, 6); x.fill();
    x.fillStyle = '#FFFFFF'; rr(x, t.x - w / 2, top, w, footY - top, 6); x.fill();
    x.save(); x.clip(); x.fillStyle = '#F07BA0';
    for (let y = top - 20; y < footY + 20; y += 26) { x.beginPath(); x.moveTo(t.x - w, y + 16); x.lineTo(t.x + w, y); x.lineTo(t.x + w, y + 12); x.lineTo(t.x - w, y + 28); x.fill(); }
    const g = x.createLinearGradient(t.x - w / 2, 0, t.x + w / 2, 0); g.addColorStop(0, 'rgba(60,10,40,.22)'); g.addColorStop(.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(60,10,40,.3)');
    x.fillStyle = g; x.fillRect(t.x - w, top, w * 2, footY - top);
    x.restore(); x.restore();
  }
  // A sugar bow where the stick meets the drawing
  function bow(x, t) {
    const y = t.y + 12, col = '#FFC93C', dark = '#C98A12';
    x.save(); x.translate(t.x, y); x.lineJoin = 'round';
    x.fillStyle = dark; x.strokeStyle = dark; x.lineWidth = 3;
    for (const s of [-1, 1]) {
      x.fillStyle = shade(col, -.12); x.beginPath(); x.moveTo(0, 4); x.quadraticCurveTo(s * 18, 18, s * 26, 42); x.lineTo(s * 13, 37); x.lineTo(s * 6, 44); x.quadraticCurveTo(s * 4, 22, 0, 4); x.fill(); x.stroke();
      x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(s * 16, -30, s * 48, -24, s * 44, 0); x.bezierCurveTo(s * 48, 22, s * 16, 22, 0, 0); x.fill(); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.ellipse(s * 27, -10, 9, 4, s * .3, 0, 7); x.fill();
    }
    x.fillStyle = shade(col, .15); x.beginPath(); x.ellipse(0, 0, 11, 13, 0, 0, 7); x.fill(); x.stroke();
    x.restore();
  }
  const FOOT = 112; // how far below the drawing the stick ends
  function topper(ops) {
    const base = layer('ornament', ops), t = bottomOf(ops) || { x: 300, y: 300 }, box = boxOf(ops);
    gloss(base, box);
    const full = canvas(600, 600 + FOOT + 8), x = full.getContext('2d'), foot = t.y + FOOT;
    stick(x, t, foot); x.drawImage(base, 0, 0); bow(x, t);
    const x0 = Math.max(0, Math.floor(Math.min(box.x0, t.x - 52)) - 6), x1 = Math.min(600, Math.ceil(Math.max(box.x1, t.x + 52)) + 6);
    const y0 = Math.max(0, Math.floor(box.y0) - 6), y1 = Math.min(full.height, foot + 4);
    const cv = canvas(x1 - x0, y1 - y0);
    cv.getContext('2d').drawImage(full, -x0, -y0);
    return { canvas: cv, ax: t.x - x0, ay: foot - y0, w: cv.width, h: cv.height };
  }
  // The phone's drawing paper: the drawing so far, already standing in the icing
  function paper(x, cv, temp, ops, hint) {
    const SZ = 600, H = cv.height, ice = H - 46;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5A2C52'); g.addColorStop(1, '#7A3A5E');
    x.fillStyle = g; x.fillRect(0, 0, SZ, H);
    x.fillStyle = 'rgba(255,255,255,.045)'; for (let r = 0; r < 12; r++) for (let c = 0; c < 10; c++) { x.beginPath(); x.arc(30 + c * 60 + (r % 2) * 30, 30 + r * 60, 7, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.setLineDash([10, 10]); x.strokeRect(1, 1, SZ - 2, SZ - 2); x.setLineDash([]);
    const t = bottomOf(ops);
    if (t) stick(x, t, H - 14);
    // Icing along the bottom, in peaks
    x.fillStyle = '#E9C9D4'; x.beginPath(); x.moveTo(0, ice + 6); for (let i = 0; i < 10; i++) x.quadraticCurveTo(i * 60 + 30, ice - 22, i * 60 + 60, ice + 6); x.lineTo(SZ, H); x.lineTo(0, H); x.fill();
    x.fillStyle = ICING; x.beginPath(); x.moveTo(0, ice + 16); for (let i = 0; i < 10; i++) x.quadraticCurveTo(i * 60 + 30, ice - 10, i * 60 + 60, ice + 16); x.lineTo(SZ, H); x.lineTo(0, H); x.fill();
    if (ops.length) gloss(temp, boxOf(ops));
    x.drawImage(temp, 0, 0);
    if (t) bow(x, t);
    else { x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '34px TTHand, sans-serif'; x.textAlign = 'center'; x.fillText(hint[0], SZ / 2, 280); x.fillText(hint[1], SZ / 2, 324); }
  }

  // ---------- aprons ----------
  // Sizes in stitches: a 72-wide skirt, a 52-wide bib, 88 tall
  const W = 72, H = 88, BIB = 10, WAIST = 42, HEM = 81, MX = 15, MY = 17;
  // One cross stitch over a snug patch of its own colour, so a motif reads as solid from the sofa
  const sprites = new Map();
  function cross(hex, s) {
    const key = hex + s;
    let sp = sprites.get(key);
    if (sp) return sp;
    if (sprites.size > 200) sprites.clear();
    sp = canvas(s + 1, s + 1);
    const x = sp.getContext('2d'), a = s * .16, b = s * .84;
    // Too small to see the threads (a slogan, a thumbnail): a flat stitch with a hint of shadow reads better
    if (s < 4) { x.fillStyle = hex; x.fillRect(0, 0, s + 1, s + 1); x.fillStyle = 'rgba(40,10,40,.12)'; x.fillRect(0, s * .72, s + 1, s); sprites.set(key, sp); return sp; }
    x.fillStyle = shade(hex, -.16); x.fillRect(0, 0, s + 1, s + 1);
    x.lineCap = 'round';
    const leg = (x1, y1, x2, y2, col, dark) => {
      x.strokeStyle = dark; x.lineWidth = s * .42; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
      x.strokeStyle = col; x.lineWidth = s * .29; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
    };
    leg(b, a, a, b, shade(hex, -.04), shade(hex, -.34));
    leg(a, a, b, b, shade(hex, .1), shade(hex, -.34));
    x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = Math.max(.5, s * .07); x.beginPath(); x.moveTo(a, a - s * .03); x.lineTo(s * .5, s * .5 - s * .03); x.stroke();
    sprites.set(key, sp);
    return sp;
  }
  function stitchAll(x, cols, rows, s, colourAt, ox = 0, oy = 0) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const hex = colourAt(c, r); if (hex) x.drawImage(cross(hex, s), ox + c * s, oy + r * s); }
  }
  // Cotton: the base colour with a fine weave
  function weave(x, w, h, s, base) {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < h; i += s) x.fillRect(0, i, w, Math.max(.6, s * .12));
    x.fillStyle = 'rgba(255,255,255,.09)'; for (let i = 0; i < w; i += s) x.fillRect(i, 0, Math.max(.6, s * .12), h);
  }
  function swatch(grid, s, reps) {
    const base = Theme.kinds.BASES[0], P = N + 4, size = P * reps, cv = canvas(size * s, size * s), pal = Theme.kinds.KINDS.sweater.palette, x = cv.getContext('2d');
    weave(x, cv.width, cv.height, s, base);
    stitchAll(x, size, size, s, (c, r) => { const u = (c % P) - 2, q = (r % P) - 2, v = u >= 0 && q >= 0 && u < N && q < N ? grid[q * N + u] : -1; return v >= 0 ? pal[v] : null; });
    return cv;
  }
  // Little hearts in the trim bands
  const HEART = ['01010', '11111', '11111', '01110', '00100'];
  const hearts = (c, r) => HEART[r]?.[((c % 8) + 8) % 8] === '1';
  function outline(s) {
    const p = new Path2D(), u = (v) => v * s, l = BIB, r = W - BIB;
    p.moveTo(u(l + 3), u(2)); p.quadraticCurveTo(u(W / 2), u(4.4), u(r - 3), u(2)); p.quadraticCurveTo(u(r), u(2), u(r), u(5));
    p.lineTo(u(r), u(30)); p.quadraticCurveTo(u(r + .6), u(WAIST - 1), u(W - 1), u(WAIST + 2));
    p.lineTo(u(W), u(HEM)); p.lineTo(0, u(HEM)); p.lineTo(u(1), u(WAIST + 2));
    p.quadraticCurveTo(u(l - .6), u(WAIST - 1), u(l), u(30)); p.lineTo(u(l), u(5)); p.quadraticCurveTo(u(l), u(2), u(l + 3), u(2)); p.closePath();
    return p;
  }
  // Returns { body, w, h, mx, my }: the canvas, the apron's own size, and its margins for straps and ties
  function apron(grid, { base, layout, label, s }) {
    const light = isLight(base), trim = light ? BERRY : '#FFF1D0', trimDark = shade(trim, -.25);
    const body = canvas((W + MX * 2) * s, (H + MY + 3) * s), x = body.getContext('2d'), p = outline(s);
    x.translate(MX * s, MY * s); x.lineCap = x.lineJoin = 'round';
    // Neck strap and waist ties, behind the cloth
    const ribbon = (path, w) => { x.strokeStyle = trimDark; x.lineWidth = w * s; x.stroke(path); x.strokeStyle = trim; x.lineWidth = (w - .9) * s; x.stroke(path); };
    ribbon(new Path2D(`M${(BIB + 4) * s} ${4 * s} C${(BIB + 5) * s} ${-20 * s} ${(W - BIB - 5) * s} ${-20 * s} ${(W - BIB - 4) * s} ${4 * s}`), 3.6);
    for (const d of [-1, 1]) {
      const X = (v) => (W / 2 + d * v) * s;
      ribbon(new Path2D(`M${X(W / 2 - 2)} ${(WAIST + 3) * s} Q${X(W / 2 + 7)} ${WAIST * s} ${X(W / 2 + 10)} ${(WAIST + 9) * s} T${X(W / 2 + 9)} ${(WAIST + 26) * s}`), 3.2);
      ribbon(new Path2D(`M${X(W / 2 - 2)} ${(WAIST + 3) * s} Q${X(W / 2 + 4)} ${(WAIST + 6) * s} ${X(W / 2 + 4)} ${(WAIST + 20) * s}`), 3);
    }
    // The frill along the hem
    for (let i = 0; i < 12; i++) {
      const cx = (i + .5) * W / 12 * s, r = W / 24 * s * 1.16;
      x.fillStyle = trimDark; x.beginPath(); x.ellipse(cx, HEM * s, r, 7 * s, 0, 0, 7); x.fill();
      x.fillStyle = trim; x.beginPath(); x.ellipse(cx, (HEM - .6) * s, r * .92, 6.4 * s, 0, 0, 7); x.fill();
      x.strokeStyle = trimDark; x.lineWidth = s * .3; x.beginPath(); x.moveTo(cx, (HEM + 1) * s); x.lineTo(cx, (HEM + 4) * s); x.stroke();
    }
    // The cloth, the motif and the slogan's panel
    x.save(); x.clip(p);
    weave(x, W * s, H * s, s, base);
    const ban = label ? bannerGrid(label, (W - BIB * 2 - 4) * 2) : null, top = 8, rows = ban ? Math.ceil(ban.rows / 2) + 2 : 0;
    const pat = pattern(layout, grid, W, ban ? top + rows + 3 : 9, null, trim, hearts);
    stitchAll(x, W, HEM, s, pat);
    if (ban) {
      const bg = light ? '#2F5FB3' : '#FFF6E2', ink = light ? '#FFF6E2' : BERRY, fs = s / 2, cols = (W - BIB * 2) * 2, bw = (W - BIB * 2 - 4) * 2;
      x.save(); x.translate(BIB * s, top * s);
      x.fillStyle = 'rgba(40,10,30,.25)'; x.fillRect(0, s * .7, cols * fs, rows * s);
      x.save(); x.beginPath(); x.rect(0, 0, cols * fs, rows * s); x.clip(); weave(x, cols * fs, rows * s, fs, bg); x.restore();
      stitchAll(x, cols, rows * 2, fs, (c, r) => {
        if (r < 1 || r >= rows * 2 - 1) return (c >> 1) % 2 ? trim : ink;
        const tr = r - 2, tc = c - 4;
        return tr >= 0 && tr < ban.rows && tc >= 0 && tc < bw && ban.g[tr * bw + tc] ? ink : null;
      });
      x.restore();
    }
    // Folds falling from the waist, and a shaded far side
    for (const [fx, a] of [[.16, .13], [.38, .08], [.63, .1], [.86, .16]]) {
      const g = x.createLinearGradient((fx * W - 5) * s, 0, (fx * W + 5) * s, 0); g.addColorStop(0, 'rgba(40,10,40,0)'); g.addColorStop(.5, `rgba(40,10,40,${a})`); g.addColorStop(.62, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo((fx * W - 1) * s, (WAIST + 2) * s); x.lineTo((fx * W + 5) * s, HEM * s); x.lineTo((fx * W - 5) * s, HEM * s); x.fill();
    }
    const side = x.createLinearGradient(0, 0, W * s, 0); side.addColorStop(0, 'rgba(255,255,255,.12)'); side.addColorStop(.6, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(40,10,40,.2)');
    x.fillStyle = side; x.fillRect(0, 0, W * s, H * s);
    x.restore();
    // Bias binding with a running stitch
    x.strokeStyle = trimDark; x.lineWidth = 2.5 * s; x.stroke(p); x.strokeStyle = trim; x.lineWidth = 1.8 * s; x.stroke(p);
    x.strokeStyle = trimDark; x.lineWidth = Math.max(.7, s * .28); x.setLineDash([s * 1.3, s * 1.1]); x.stroke(p); x.setLineDash([]);
    return { body, w: W * s, h: H * s, mx: MX * s, my: MY * s, s, base };
  }
  // The apron with the top of its bib centred on (cx, top)
  function drawApron(x, ap, cx, top, k = 1, shadow = true) {
    x.save();
    if (shadow) { x.shadowColor = 'rgba(30,5,30,.35)'; x.shadowBlur = 18 * k; x.shadowOffsetY = 8 * k; }
    x.drawImage(ap.body, cx - (ap.w / 2 + ap.mx) * k, top - ap.my * k, ap.body.width * k, ap.body.height * k);
    x.restore();
  }

  // ---------- cake ----------
  // One tier: icing over sponge, dripping, with a piped edge. (cx, y) is the middle of its top.
  function tier(x, cx, y, rx, ry, h, { icing = ICING, side = '#F3A9BE', dots = '#E0476C', drip = .42, shadow = true } = {}) {
    x.save();
    if (shadow) { x.fillStyle = 'rgba(30,5,30,.28)'; x.beginPath(); x.ellipse(cx, y + h + ry * .35, rx * 1.05, ry * 1.15, 0, 0, 7); x.fill(); }
    const g = x.createLinearGradient(cx - rx, 0, cx + rx, 0); g.addColorStop(0, shade(side, -.1)); g.addColorStop(.3, shade(side, .25)); g.addColorStop(.65, side); g.addColorStop(1, shade(side, -.3));
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - rx, y); x.lineTo(cx - rx, y + h); x.ellipse(cx, y + h, rx, ry, 0, Math.PI, 0, true); x.lineTo(cx + rx, y); x.fill();
    // Pearls around the foot
    const n = Math.max(9, Math.round(rx / (h * .11 + 4)));
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, px = cx - rx * Math.cos(a), py = y + h + ry * Math.sin(a), r = h * .055 + 2; x.fillStyle = shade(icing, -.16); x.beginPath(); x.arc(px, py + r * .2, r, 0, 7); x.fill(); x.fillStyle = icing; x.beginPath(); x.arc(px - r * .15, py - r * .1, r * .84, 0, 7); x.fill(); }
    // Dots on the side
    x.fillStyle = dots; for (let i = 1; i < n; i += 2) { const a = Math.PI * i / n; x.beginPath(); x.ellipse(cx - rx * Math.cos(a), y + h * .7 + ry * Math.sin(a), h * .035 * (.4 + Math.sin(a) * .6) + .6, h * .035 + .6, 0, 0, 7); x.fill(); }
    // The icing: a skirt of drips, then the top
    const drips = Math.max(7, Math.round(n * .7)), D = (i) => h * drip * (.45 + .55 * Math.abs(Math.sin(i * 2.7 + 1)));
    const skirt = (dy, col) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(cx - rx, y);
      for (let i = 0; i < drips; i++) {
        const a0 = Math.PI * i / drips, a1 = Math.PI * (i + 1) / drips, x0 = cx - rx * Math.cos(a0), x1 = cx - rx * Math.cos(a1), y0 = y + ry * Math.sin(a0) + h * .1, y1 = y + ry * Math.sin(a1) + h * .1, low = Math.max(y0, y1) + D(i) + dy;
        if (!i) x.lineTo(x0, y0);
        x.bezierCurveTo(x0 + (x1 - x0) * .12, low, x0 + (x1 - x0) * .7, low, x1 - (x1 - x0) * .16, y1 + dy); x.lineTo(x1, y1);
      }
      x.lineTo(cx + rx, y); x.fill();
    };
    skirt(h * .035, 'rgba(90,20,60,.25)'); skirt(0, icing);
    const tg = x.createLinearGradient(cx - rx, y - ry, cx + rx, y + ry); tg.addColorStop(0, shade(icing, .5)); tg.addColorStop(1, shade(icing, -.09));
    x.fillStyle = tg; x.beginPath(); x.ellipse(cx, y, rx, ry, 0, 0, 7); x.fill();
    x.strokeStyle = 'rgba(120,50,80,.16)'; x.lineWidth = Math.max(1, ry * .06); x.beginPath(); x.ellipse(cx, y, rx * .93, ry * .86, 0, 0, 7); x.stroke();
    x.restore();
  }
  function cakeStand(x, cx, y, rx) {
    x.save();
    x.fillStyle = 'rgba(30,5,30,.3)'; x.beginPath(); x.ellipse(cx, y + rx * .3, rx * .55, rx * .07, 0, 0, 7); x.fill();
    const g = x.createLinearGradient(cx - rx, 0, cx + rx, 0); g.addColorStop(0, '#9FC9D8'); g.addColorStop(.35, '#F2FBFF'); g.addColorStop(1, '#7FB2C6');
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - rx * .16, y); x.quadraticCurveTo(cx - rx * .1, y + rx * .2, cx - rx * .46, y + rx * .3); x.lineTo(cx + rx * .46, y + rx * .3); x.quadraticCurveTo(cx + rx * .1, y + rx * .2, cx + rx * .16, y); x.fill();
    x.beginPath(); x.ellipse(cx, y + rx * .025, rx, rx * .165, 0, 0, 7); x.fill();
    x.fillStyle = '#E4F5FB'; x.beginPath(); x.ellipse(cx, y, rx, rx * .16, 0, 0, 7); x.fill();
    x.restore();
  }

  // ---------- labels and presentation ----------
  // A paper flag on a cocktail stick. (hx, hy) is the middle of the edge at the stick; w is its width.
  function flag(x, label, hx, hy, w, rot = .05, pole = .95) {
    const h = w * .58;
    x.save(); x.translate(hx, hy); x.rotate(rot);
    x.lineCap = 'round'; x.strokeStyle = '#8A5A2B'; x.lineWidth = w * .032; x.beginPath(); x.moveTo(0, -h * .62); x.lineTo(0, h * pole); x.stroke();
    x.strokeStyle = '#E8C08A'; x.lineWidth = w * .016; x.beginPath(); x.moveTo(-w * .005, -h * .62); x.lineTo(-w * .005, h * pole); x.stroke();
    x.shadowColor = 'rgba(30,5,30,.35)'; x.shadowBlur = w * .05; x.shadowOffsetY = w * .025;
    x.fillStyle = '#FFF6DF'; x.beginPath(); x.moveTo(0, -h * .5); x.bezierCurveTo(w * .3, -h * .58, w * .65, -h * .42, w, -h * .5); x.lineTo(w * .93, 0); x.lineTo(w, h * .5); x.bezierCurveTo(w * .65, h * .58, w * .3, h * .42, 0, h * .5); x.closePath(); x.fill();
    x.shadowColor = 'transparent'; x.save(); x.clip();
    x.fillStyle = BERRY; x.fillRect(0, -h * .6, w * .055, h * 1.2);
    for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#FFFFFF' : '#F58FA9'; x.fillRect(w * .055 + i * w * .08, -h * .6, w * .08, h * .17); x.fillRect(w * .055 + i * w * .08, h * .43, w * .08, h * .17); }
    x.restore();
    block(x, label, w * .5, 0, w * .76, h * .66, w * .2, INK, 'hand', 1.02);
    x.beginPath(); x.fillStyle = '#FFC93C'; x.arc(0, -h * .64, w * .035, 0, 7); x.fill();
    x.restore();
  }
  // A slate stall card on a little wooden foot, bottom centre at (cx, by)
  function card(x, label, cx, by, w) {
    const h = w * .62;
    x.save();
    x.fillStyle = 'rgba(30,5,30,.3)'; x.beginPath(); x.ellipse(cx, by, w * .55, w * .06, 0, 0, 7); x.fill();
    x.fillStyle = '#A9713C'; rr(x, cx - w * .3, by - h * .12, w * .6, h * .14, w * .03); x.fill();
    x.fillStyle = '#C98F54'; rr(x, cx - w / 2, by - h, w, h * .92, w * .05); x.fill();
    x.fillStyle = '#FFF9EC'; rr(x, cx - w * .465, by - h * .945, w * .93, h * .81, w * .035); x.fill();
    x.strokeStyle = '#4AA3C8'; x.lineWidth = Math.max(1, w * .014); x.setLineDash([w * .03, w * .022]); rr(x, cx - w * .435, by - h * .9, w * .87, h * .72, w * .03); x.stroke(); x.setLineDash([]);
    block(x, label, cx, by - h * .54, w * .8, h * .62, w * .18, INK, 'hand', 1.02);
    x.restore();
  }
  function plate(x, cx, cy, r) {
    x.save();
    x.fillStyle = 'rgba(30,5,30,.28)'; x.beginPath(); x.ellipse(cx + r * .03, cy + r * .09, r, r * .42, 0, 0, 7); x.fill();
    for (const [q, col] of [[1, '#CFE3EC'], [.985, '#FFFFFF'], [.93, '#4AA3C8'], [.89, '#FFFFFF'], [.7, '#E2EEF3'], [.68, '#F7FBFD']]) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, r * q, r * q * .4, 0, 0, 7); x.fill(); }
    x.fillStyle = '#F07BA0'; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * r * .8, cy + Math.sin(a) * r * .32, r * .025, r * .014, 0, 0, 7); x.fill(); }
    x.restore();
  }
  // Two wooden pegs the neck strap hangs from
  function pegs(x, cx, y, w) {
    x.save(); x.lineCap = 'round';
    x.fillStyle = 'rgba(30,5,30,.25)'; rr(x, cx - w / 2, y + 4, w, w * .075, w * .03); x.fill();
    x.fillStyle = '#B9804A'; rr(x, cx - w / 2, y - 2, w, w * .075, w * .03); x.fill();
    x.fillStyle = 'rgba(255,240,210,.35)'; x.fillRect(cx - w * .47, y, w * .94, w * .012);
    x.fillStyle = '#7E4E26'; for (const d of [-.38, 0, .38]) { x.beginPath(); x.arc(cx + d * w, y + w * .036, w * .034, 0, 7); x.fill(); }
    x.fillStyle = '#DDA568'; for (const d of [-.38, 0, .38]) { x.beginPath(); x.arc(cx + d * w - w * .006, y + w * .03, w * .024, 0, 7); x.fill(); }
    x.restore();
  }

  // The three kinds of entry, each in a box. show[kind](x, entry, drawing, bx, by, bw, bh, options)
  const show = {
    ornament(x, e, d, bx, by, bw, bh, { labels }) {
      const o = Art.ornament(d.ops), rx = Math.min(bw * .4, bh * .62), h = rx * .36, ry = rx * .15, cx = bx + bw / 2, y = by + bh - h - rx * .3 - 4;
      const k = Math.min(bw * (labels ? .56 : .9) / o.w, (y - by + ry * .2) / (o.h - 34), 1.2), tx = labels ? cx - bw * .12 : cx;
      cakeStand(x, cx, y + h, rx * 1.12);
      tier(x, cx, y, rx, ry, h, { shadow: false });
      // The foot of the stick is sunk into the icing
      x.save(); x.beginPath(); x.rect(bx - bw, by - bh, bw * 3, y - by + bh); x.clip();
      const left = Math.max(bx, Math.min(bx + bw * (labels ? .62 : 1) - o.w * k, tx - o.ax * k));
      x.drawImage(o.canvas, left, y - (o.ay - 34) * k, o.w * k, o.h * k); x.restore();
      const fx = left + o.ax * k;
      x.fillStyle = '#FFFFFF'; x.beginPath(); x.ellipse(fx, y, 17 * k + 3, 6 * k + 2, 0, 0, 7); x.fill();
      if (labels && e.label) {
        const tw = Math.min(bw * .42, 270), hx = bx + bw - tw - 6, fy = y - tw * .5;
        flag(x, e.label, Math.min(hx, cx + rx * .78), fy, tw, .04, .5 / .58 + .06);
      }
    },
    sweater(x, e, d, bx, by, bw, bh, { labels, s }) {
      const ap = Art.sweater(d.ops, { colour: e.colour ?? 0, layout: e.layout || 'grid', label: labels ? e.label : '', s });
      const fullW = ap.w + ap.mx * 2, fullH = ap.h + ap.my + 3 * s, k = Math.min(bw / fullW, bh / fullH), cx = bx + bw / 2, top = by + (bh - fullH * k) / 2 + ap.my * k;
      pegs(x, cx, top - ap.my * k + 2, ap.w * k * .72);
      drawApron(x, ap, cx, top, k);
    },
    cookie(x, e, d, bx, by, bw, bh, { labels, bites }) {
      const c = Art.cookie(d.ops, d.shape, { bites }), cardW = labels ? Math.min(bw * .4, 260) : 0;
      const size = Math.min(bw - cardW * .7, bh * .98), cx = bx + (bw - cardW * .55) / 2, cy = by + bh / 2;
      plate(x, cx, cy + size * .36, size * .5);
      x.drawImage(c, cx - size / 2, cy - size / 2, size, size);
      if (labels && e.label) card(x, e.label, bx + bw - cardW / 2 - 4, by + bh * .98, cardW);
    },
  };

  Theme.add('classic', { pad: { top: 0, bottom: 110 }, paper, ornament: topper, swatch, sweater: apron, drawApron, dough: { edge: '#B06F2E', middle: '#EBBE78' }, tray: ['#4A6D80', 'rgba(255,255,255,.06)'], tag: flag, card, show, tier, cakeStand, plate });
})();
