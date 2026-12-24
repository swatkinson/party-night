// Drawing helpers shared by the TV and phones: text that fits a box, and a finished entry (a drawing
// plus its label) presented the way it is on the TV: an ornament with its gift tag, a sweater on a
// hanger with the slogan knitted in, a cookie on a doily next to its bakery card.
window.Scene = (() => {
  const CUT = 'TTCut, "Arial Black", sans-serif', HAND = 'TTHand, "Comic Sans MS", sans-serif';
  const font = (size, f) => `${size}px ${f === 'hand' ? HAND : CUT}`;
  function text(x, str, cx, y, size, fill, { f, align = 'center', max, stroke } = {}) {
    str = String(str ?? '');
    x.font = font(size, f);
    if (max) { const w = x.measureText(str).width; if (w > max) x.font = font(size * max / w, f); }
    x.textAlign = align; x.textBaseline = 'alphabetic';
    if (stroke) { x.lineJoin = 'round'; x.lineWidth = stroke[1]; x.strokeStyle = stroke[0]; x.strokeText(str, cx, y); }
    x.fillStyle = fill; x.fillText(str, cx, y);
  }
  function wrap(x, str, size, max, f) {
    x.font = font(size, f);
    const out = []; let cur = '';
    for (let w of String(str).split(/\s+/).filter(Boolean)) {
      while (x.measureText(w).width > max && w.length > 1) {
        let k = w.length - 1; while (k > 1 && x.measureText(w.slice(0, k)).width > max) k--;
        if (cur) { out.push(cur); cur = ''; }
        out.push(w.slice(0, k)); w = w.slice(k);
      }
      if (cur && x.measureText(cur + ' ' + w).width > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) out.push(cur);
    return out;
  }
  // Text centred in a box at the biggest size that fits
  function block(x, str, cx, cy, w, h, size, fill, f, lh = 1.08, stroke) {
    let lines = [];
    for (; size > 9; size -= 2) { lines = wrap(x, str, size, w, f); if (lines.length * size * lh <= h) break; }
    lines.forEach((l, i) => text(x, l, cx, cy + (i - lines.length / 2) * size * lh + size * .8, size, fill, { f, stroke }));
    return size;
  }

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

  // One entry in a box. d is the drawing ({ ops, shape }); e has label, colour, layout.
  function entry(x, e, d, bx, by, bw, bh, { s = 6, labels = true, bites = 0 } = {}) {
    if (!d) return;
    if (e.kind === 'ornament') {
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
      return;
    }
    if (e.kind === 'sweater') {
      const sw = Art.sweater(d.ops, { colour: e.colour ?? 0, layout: e.layout || 'grid', label: labels ? e.label : '', s });
      const fullW = sw.w + sw.sleeveLen * 1.05, fullH = sw.h + sw.w * .16, k = Math.min(bw / fullW, bh / fullH);
      const cx = bx + bw / 2, top = by + (bh - fullH * k) / 2 + sw.w * .14 * k;
      hanger(x, cx, top - sw.w * .14 * k, sw.w * k * 1.05);
      Art.wearSweater(x, sw, cx, top, k, [0.42, 0.42]);
      return;
    }
    const c = Art.cookie(d.ops, d.shape, { bites }), cardW = labels ? Math.min(bw * .4, 260) : 0;
    const size = Math.min(bw - cardW * .7, bh * .98), cx = bx + (bw - cardW * .55) / 2, cy = by + bh / 2;
    doily(x, cx, cy + size * .36, size * .5);
    x.drawImage(c, cx - size / 2, cy - size / 2, size, size);
    if (labels && e.label) card(x, e.label, bx + bw - cardW / 2 - 4, by + bh * .98, cardW);
  }

  return { CUT, HAND, font, text, wrap, block, tag, card, doily, hanger, entry };
})();
