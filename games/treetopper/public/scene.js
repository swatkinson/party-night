// Drawing helpers shared by the TV and phones: text that fits a box, and a finished entry (a drawing
// plus its label) presented the way it is on the TV. The labels and the presentation come from the
// theme's craft.js: an ornament with its gift tag or a topper on its cake, and so on.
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

  // One entry in a box. d is the drawing ({ ops, shape }); e has kind, label, colour, layout.
  function entry(x, e, d, bx, by, bw, bh, { s = 6, labels = true, bites = 0 } = {}) {
    if (d) Theme.look.show[e.kind](x, e, d, bx, by, bw, bh, { s, labels, bites });
  }
  const tag = (...a) => Theme.look.tag(...a), card = (...a) => Theme.look.card(...a);

  return { CUT, HAND, font, text, wrap, block, tag, card, entry };
})();
