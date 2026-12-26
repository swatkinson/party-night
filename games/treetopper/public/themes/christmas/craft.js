// Christmas crafts: shiny ornaments with a gold cap and hook, knitted sweaters on a hanger with the
// slogan knitted in, and iced gingerbread on a doily next to its bakery card.
(() => {
  const { rr, canvas, shade, rgb, rng, hashPts, layer, topOf, boxOf, sample, N, bannerGrid, pattern } = window.Art;
  const { block } = window.Scene;

  // ---------- ornaments ----------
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
  const PAD = 120;
  function ornament(ops) {
    const base = layer('ornament', ops), t = topOf(ops) || { x: 300, y: 300 }, box = boxOf(ops);
    const sx = base.getContext('2d'); shine(sx, box);
    const full = canvas(600, 600 + PAD), x = full.getContext('2d');
    x.drawImage(base, 0, PAD);
    const hook = cap(x, { x: t.x, y: t.y + PAD });
    // Crop to what's there
    const x0 = Math.max(0, Math.floor(Math.min(box.x0, t.x - 40)) - 6), x1 = Math.min(600, Math.ceil(Math.max(box.x1, t.x + 40)) + 6);
    const y0 = Math.max(0, Math.floor(hook.y) - 6), y1 = Math.min(600 + PAD, Math.ceil(box.y1 + PAD) + 6);
    const cv = canvas(x1 - x0, y1 - y0);
    cv.getContext('2d').drawImage(full, -x0, -y0);
    return { canvas: cv, ax: hook.x - x0, ay: hook.y - y0, w: cv.width, h: cv.height };
  }
  // The phone's drawing paper: the drawing so far, already hanging by its hook
  function paper(x, cv, temp, ops, hint) {
    const SZ = 600, OFF = 110;
    const g = x.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#1B3A2C'); g.addColorStop(1, '#0E2219');
    x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2; x.strokeRect(1, OFF + 1, SZ - 2, SZ - 2);
    const tp = topOf(ops);
    if (ops.length) shine(temp.getContext('2d'), boxOf(ops));
    x.drawImage(temp, 0, OFF);
    if (tp) {
      x.strokeStyle = '#C8102E'; x.lineWidth = 6; x.beginPath(); x.moveTo(tp.x, 0); x.lineTo(tp.x, tp.y + OFF - 70); x.stroke();
      cap(x, { x: tp.x, y: tp.y + OFF });
    } else { x.fillStyle = 'rgba(255,255,255,.35)'; x.font = '34px TTHand, sans-serif'; x.textAlign = 'center'; x.fillText(hint[0], SZ / 2, OFF + SZ / 2 - 20); x.fillText(hint[1], SZ / 2, OFF + SZ / 2 + 24); }
  }

  // ---------- knitting ----------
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

  function swatch(grid, s, reps) {
    const base = Theme.kinds.BASES[0];
    const P = N + 4, size = P * reps, cv = canvas(size * s, size * s), pal = Theme.kinds.KINDS.sweater.palette;
    knit(cv.getContext('2d'), size, size, s, (c, r) => { const v = grid[((r % P) - 2) * N + ((c % P) - 2)]; return (r % P) >= 2 && (r % P) < N + 2 && (c % P) >= 2 && (c % P) < N + 2 && v >= 0 ? pal[v] : base; });
    return cv;
  }

  // The sweater: body, two sleeves and a knitted slogan. Sizes in stitches.
  const BW = 64, BH = 88, SW = 22, SH = 60, RIB = 7;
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
  const flake = (c, r) => { const dx = Math.abs(((c + 4) % 8) - 4), dy = Math.abs(r - 2); return Math.max(dx, dy) <= 2 && (dx === 0 || dy === 0 || dx === dy); };
  function sweater(grid, { base, layout, label, s }) {
    const light = window.Art.isLight(base);
    const accent = light ? '#C8102E' : '#F4EEDC', rib = shade(base, -.18), ribDark = shade(base, -.32);
    // Body
    const ban = label ? bannerGrid(label, (BW - 8) * 2) : null, bTop = 11, bRows = ban ? Math.ceil(ban.rows / 2) + 2 : 0;
    const motifTop = ban ? bTop + bRows + 3 : 12;
    const body = canvas(BW * s + s, BH * s + s), bx = body.getContext('2d');
    const pat = pattern(layout, grid, BW, motifTop, base, accent, flake);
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
    const sleeve = canvas(SW * s + s, SH * s + s), sx = sleeve.getContext('2d'), spat = pattern(layout === 'fairisle' ? 'fairisle' : 'sleeve', grid, SW, 2, base, accent, flake);
    knit(sx, SW, SH, s, (c, r) => {
      const taper = Math.round(r / SH * 3);
      if (c < taper || c >= SW - taper) return null;
      if (r >= SH - RIB) return c % 2 ? rib : ribDark;
      return spat(c, r);
    }, s / 2, s / 2, 3);
    return { body, sleeve, s, w: BW * s, h: BH * s, shoulder: { lx: 5 * s, rx: (BW - 5) * s, y: 5 * s }, sleeveLen: SH * s, sleeveW: SW * s, base };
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

  // ---------- labels and presentation ----------
  // A brown paper gift tag on a string, its hole at (hx, hy)
  function tag(x, label, hx, hy, w, rot = 0.12) {
    const h = w * .58;
    x.save(); x.translate(hx, hy); x.rotate(rot);
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = w * .06; x.shadowOffsetY = w * .03;
    x.fillStyle = '#F3DDB3';
    x.beginPath(); x.moveTo(0, -h * .5); x.lineTo(w * .18, -h * .5); x.lineTo(w, -h * .5); x.lineTo(w, h * .5); x.lineTo(w * .18, h * .5); x.lineTo(0, h * .12); x.lineTo(0, -h * .12); x.closePath();
    x.translate(-w * .06, 0); x.fill(); x.translate(w * .06, 0);
    x.shadowColor = 'transparent';
    x.fillStyle = '#7A5230'; x.beginPath(); x.arc(w * .05, 0, w * .025, 0, 7); x.fill();
    x.strokeStyle = 'rgba(122,82,48,.45)'; x.lineWidth = Math.max(1, w * .01); x.setLineDash([w * .03, w * .02]);
    x.strokeRect(w * .14, -h * .4, w * .8, h * .8); x.setLineDash([]);
    block(x, label, w * .54, 0, w * .74, h * .7, w * .2, '#3A2414', 'hand', 1.02);
    x.restore();
  }
  // A folded bakery card standing on the counter, bottom centre at (cx, by)
  function card(x, label, cx, by, w) {
    const h = w * .62;
    x.save();
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(cx, by, w * .55, w * .06, 0, 0, 7); x.fill();
    x.fillStyle = '#C9B48E'; x.beginPath(); x.moveTo(cx - w / 2 + w * .04, by - h); x.lineTo(cx + w / 2 - w * .04, by - h); x.lineTo(cx + w / 2 + w * .03, by); x.lineTo(cx - w / 2 - w * .03, by); x.fill();
    x.fillStyle = '#FFF9EC'; x.fillRect(cx - w / 2, by - h, w, h * .96);
    x.fillStyle = '#C8102E'; x.fillRect(cx - w / 2, by - h, w, h * .14);
    x.strokeStyle = '#C8102E'; x.lineWidth = Math.max(1, w * .012); x.strokeRect(cx - w / 2 + w * .04, by - h * .8, w * .92, h * .72);
    block(x, label, cx, by - h * .44, w * .84, h * .64, w * .18, '#3A2414', 'hand', 1.02);
    x.restore();
  }
  function doily(x, cx, cy, r) {
    x.save();
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(cx + r * .03, cy + r * .08, r, r * .42, 0, 0, 7); x.fill();
    x.fillStyle = '#FFFDF8'; x.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, rr = r * (i % 2 ? .94 : 1); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .4); }
    x.fill();
    x.fillStyle = 'rgba(200,180,150,.5)';
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * r * .82, cy + Math.sin(a) * r * .33, r * .04, r * .02, a, 0, 7); x.fill(); }
    x.restore();
  }
  function hanger(x, cx, top, w) {
    x.save(); x.lineCap = 'round';
    x.strokeStyle = '#B8BCC2'; x.lineWidth = w * .022;
    x.beginPath(); x.arc(cx, top + w * .05, w * .05, Math.PI, Math.PI * 2.3); x.stroke();
    x.strokeStyle = '#8A5A2B'; x.lineWidth = w * .045;
    x.beginPath(); x.moveTo(cx - w * .42, top + w * .26); x.quadraticCurveTo(cx, top + w * .02, cx + w * .42, top + w * .26); x.stroke();
    x.restore();
  }

  // The three kinds of entry, each in a box. show[kind](x, entry, drawing, bx, by, bw, bh, options)
  const show = {
    ornament(x, e, d, bx, by, bw, bh, { labels }) {
      const o = Art.ornament(d.ops), k = Math.min(bw * (labels ? .62 : .9) / o.w, bh * .86 / (o.h + 40), 1.2);
      const cx = bx + bw * (labels ? .4 : .5), ay = by + bh * .06 + 30 * k;
      x.save(); x.strokeStyle = '#C8102E'; x.lineWidth = Math.max(2, 7 * k);
      x.beginPath(); x.moveTo(cx, by); x.lineTo(cx, ay + 6 * k); x.stroke(); x.restore();
      const ox = cx - o.ax * k, oy = ay - o.ay * k;
      x.drawImage(o.canvas, ox, oy, o.w * k, o.h * k);
      if (labels && e.label) {
        const tw = Math.min(bw * .5, 300);
        x.save(); x.strokeStyle = '#D9C9A3'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, ay + 30 * k); x.quadraticCurveTo(cx + tw * .3, ay + bh * .2, bx + bw - tw - 4, by + bh * .55); x.stroke(); x.restore();
        tag(x, e.label, bx + bw - tw - 4, by + bh * .55, tw, .1);
      }
    },
    sweater(x, e, d, bx, by, bw, bh, { labels, s }) {
      const sw = Art.sweater(d.ops, { colour: e.colour ?? 0, layout: e.layout || 'grid', label: labels ? e.label : '', s });
      const fullW = sw.w + sw.sleeveLen * 1.05, fullH = sw.h + sw.w * .16, k = Math.min(bw / fullW, bh / fullH);
      const cx = bx + bw / 2, top = by + (bh - fullH * k) / 2 + sw.w * .14 * k;
      hanger(x, cx, top - sw.w * .14 * k, sw.w * k * 1.05);
      wearSweater(x, sw, cx, top, k, [0.42, 0.42]);
    },
    cookie(x, e, d, bx, by, bw, bh, { labels, bites }) {
      const c = Art.cookie(d.ops, d.shape, { bites }), cardW = labels ? Math.min(bw * .4, 260) : 0;
      const size = Math.min(bw - cardW * .7, bh * .98), cx = bx + (bw - cardW * .55) / 2, cy = by + bh / 2;
      doily(x, cx, cy + size * .36, size * .5);
      x.drawImage(c, cx - size / 2, cy - size / 2, size, size);
      if (labels && e.label) card(x, e.label, bx + bw - cardW / 2 - 4, by + bh * .98, cardW);
    },
  };

  Theme.add('christmas', { pad: { top: 110, bottom: 0 }, paper, ornament, swatch, sweater, wearSweater, dough: { edge: '#7E4115', middle: '#CF8A47' }, tray: ['#5A3A26', 'rgba(255,255,255,.05)'], tag, card, show });
})();
