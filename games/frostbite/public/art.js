// The drawing tools both themes use. Each theme's art is in its own file (art-classic.js and
// art-christmas.js) and adds itself to window.ART under the theme's name, with the same functions:
// enemy, tower, pad, base, background, ground, ball, shell, lob, splat, beam, sweep, weather, colors, mini.
// There are no image files: everything is shapes.
(() => {
  const TAU = Math.PI * 2;
  // Small seeded random, so the background looks the same every time the TV reloads
  function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

  function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
  function circ(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); }

  function pips(c, x, y, level, color) {
    for (let i = 0; i <= level; i++) {
      const px = x - level * 9 + i * 18;
      c.save(); c.translate(px, y + 40);
      c.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 4 : 9; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      c.closePath(); c.fillStyle = '#FFD54A'; c.fill(); c.strokeStyle = '#8A5A00'; c.lineWidth = 1.5; c.stroke();
      c.restore();
    }
  }


  // A test for where scenery may go: clear of the trail, the pads, the base, the sea and the HUD
  function clearSpot(cfg) {
    const P = cfg.path;
    return (x, y, d) => {
      for (let i = 0; i < P.length - 1; i++) {
        const [ax, ay] = P[i], [bx, by] = P[i + 1];
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
        const tt = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
        if (Math.hypot(x - ax - tt * dx, y - ay - tt * dy) < d) return false;
      }
      return cfg.slots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > d + 10) && Math.hypot(cfg.igloo.x - x, cfg.igloo.y - y) > 170 && x > 150 && y > 90 && y < 850;
    };
  }

  window.ART = { tools: { TAU, rng, ell, circ, pips, clearSpot } };
})();
