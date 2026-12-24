// Trap Tank drawings: vector strokes on a 1000×750 sheet, drawn on a transparent canvas that sits on
// the blueprint paper (a CSS background). Erasing cuts through to the paper. Shared by TV and phone.
window.Art = (() => {
  const W = 1000, H = 750;
  const COLOURS = ['#1E1B2E', '#E63946', '#F4802A', '#F9C74F', '#3FA34D', '#2F7FD1', '#8E5CC6', '#8B5A2B', '#FFFFFF'];
  const BRUSHES = [6, 14, 30];

  // Draws the first n points of a stroke (all of it by default)
  function stroke(c, s, scale, n = Infinity) {
    const pts = Math.min(s.p.length / 2, n);
    if (pts < 1) return;
    c.globalCompositeOperation = s.c < 0 ? 'destination-out' : 'source-over';
    c.strokeStyle = c.fillStyle = s.c < 0 ? '#000' : COLOURS[s.c] || COLOURS[0];
    c.lineWidth = s.w * scale * (s.c < 0 ? 1.6 : 1);
    c.lineCap = c.lineJoin = 'round';
    if (pts === 1) {
      c.beginPath(); c.arc(s.p[0] * scale, s.p[1] * scale, c.lineWidth / 2, 0, Math.PI * 2); c.fill();
    } else {
      c.beginPath(); c.moveTo(s.p[0] * scale, s.p[1] * scale);
      for (let i = 1; i < pts; i++) c.lineTo(s.p[i * 2] * scale, s.p[i * 2 + 1] * scale);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  }

  // Redraws the canvas with the first `upto` points of the drawing
  function render(canvas, strokes, upto = Infinity) {
    const c = canvas.getContext('2d'), scale = canvas.width / W;
    c.clearRect(0, 0, canvas.width, canvas.height);
    let left = upto;
    for (const s of strokes || []) {
      if (left <= 0) break;
      stroke(c, s, scale, left);
      left -= s.p.length / 2;
    }
  }

  // Plays the drawing back as if it were being drawn, over about `ms`. Returns a function that stops it.
  function replay(canvas, strokes, ms = 3500, done) {
    const total = (strokes || []).reduce((a, s) => a + s.p.length / 2, 0);
    const t0 = performance.now();
    let raf = 0;
    const frame = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      render(canvas, strokes, Math.ceil(total * (1 - Math.pow(1 - k, 1.6))));
      if (k < 1) raf = requestAnimationFrame(frame); else if (done) done();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }

  return { W, H, COLOURS, BRUSHES, stroke, render, replay };
})();
