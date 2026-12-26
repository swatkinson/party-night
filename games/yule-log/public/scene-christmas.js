// The Christmas TV scene: a brick fireplace with a garland and candles. See public/scene-classic.js for
// the other one; both return the same keys, which tv.js draws around the fire.
(() => {
  window.SCENES = window.SCENES || {};
  window.SCENES.christmas = ({ layer, rand, pick, W, H, OPEN, FLOOR, FIRE_X, TINT }) => {
    const bricks = (c, x0, y0, w, h, base, mortar, dark = 0) => {
      c.fillStyle = mortar; c.fillRect(x0, y0, w, h);
      const bw = 62, bh = 26;
      for (let r = 0, y = y0; y < y0 + h; r++, y += bh) {
        for (let x = x0 - (r % 2 ? bw / 2 : 0); x < x0 + w; x += bw) {
          const l = 40 + Math.random() * 14 - dark;
          c.fillStyle = `hsl(${base + rand(-6, 6)}, ${48 + rand(-8, 8)}%, ${Math.max(4, l * 0.62)}%)`;
          c.fillRect(Math.max(x0, x + 2), y + 2, Math.min(bw - 4, x0 + w - x - 2), bh - 4);
        }
      }
    };

    const BG = layer(W, H, (c) => {
      // Wallpaper: deep green with gold stripes and little diamonds
      c.fillStyle = '#163326'; c.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 80) { c.fillStyle = 'rgba(214,176,90,.08)'; c.fillRect(x, 0, 8, H); c.fillRect(x + 36, 0, 3, H); }
      c.fillStyle = 'rgba(214,176,90,.1)';
      for (let y = 30; y < 640; y += 70) for (let x = 58; x < W; x += 80) { c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.fill(); }
      // Wainscot and floor
      c.fillStyle = '#3B2416'; c.fillRect(0, 640, W, 200);
      for (let x = 0; x < W; x += 120) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.strokeRect(x + 14, 660, 92, 150); }
      c.fillStyle = '#2A170D'; c.fillRect(0, 836, W, 64);
      for (let x = 0; x < W; x += 140) { c.fillStyle = 'rgba(255,200,140,.04)'; c.fillRect(x, 836, 70, 64); }
      // Inside the firebox: dark sooty bricks and a floor
      bricks(c, OPEN.x, OPEN.y, OPEN.w, OPEN.h, 12, '#120806', 22);
      const soot = c.createLinearGradient(0, OPEN.y, 0, OPEN.y + OPEN.h);
      soot.addColorStop(0, 'rgba(0,0,0,.95)'); soot.addColorStop(0.55, 'rgba(0,0,0,.7)'); soot.addColorStop(1, 'rgba(0,0,0,.45)');
      c.fillStyle = soot; c.fillRect(OPEN.x, OPEN.y, OPEN.w, OPEN.h);
      c.fillStyle = '#1A0E09';
      c.beginPath(); c.moveTo(OPEN.x, OPEN.y + OPEN.h); c.lineTo(OPEN.x + 70, FLOOR - 20); c.lineTo(OPEN.x + OPEN.w - 70, FLOOR - 20); c.lineTo(OPEN.x + OPEN.w, OPEN.y + OPEN.h); c.fill();
      // Ash bed
      c.fillStyle = 'rgba(120,110,100,.35)'; c.beginPath(); c.ellipse(FIRE_X, FLOOR + 18, 300, 22, 0, 0, Math.PI * 2); c.fill();
    });

    // The surround is drawn over whatever is in the fire, with the opening cut out
    const FG = layer(W, H, (c) => {
      const S = { x: 270, y: 300, w: 1060, h: 540 };
      bricks(c, S.x, S.y, S.w, S.h, 8, '#3A2A22');
      const shade = c.createLinearGradient(0, S.y, 0, S.y + S.h); shade.addColorStop(0, 'rgba(0,0,0,.25)'); shade.addColorStop(1, 'rgba(0,0,0,.05)');
      c.fillStyle = shade; c.fillRect(S.x, S.y, S.w, S.h);
      // Arch-topped opening
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
      c.beginPath(); c.moveTo(OPEN.x, OPEN.y + OPEN.h); c.lineTo(OPEN.x, OPEN.y + 60); c.quadraticCurveTo(OPEN.x, OPEN.y, OPEN.x + 90, OPEN.y);
      c.lineTo(OPEN.x + OPEN.w - 90, OPEN.y); c.quadraticCurveTo(OPEN.x + OPEN.w, OPEN.y, OPEN.x + OPEN.w, OPEN.y + 60); c.lineTo(OPEN.x + OPEN.w, OPEN.y + OPEN.h); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
      // Keystone trim around the opening
      c.strokeStyle = '#6E5243'; c.lineWidth = 14;
      c.beginPath(); c.moveTo(OPEN.x - 7, OPEN.y + OPEN.h); c.lineTo(OPEN.x - 7, OPEN.y + 60); c.quadraticCurveTo(OPEN.x - 7, OPEN.y - 7, OPEN.x + 90, OPEN.y - 7);
      c.lineTo(OPEN.x + OPEN.w - 90, OPEN.y - 7); c.quadraticCurveTo(OPEN.x + OPEN.w + 7, OPEN.y - 7, OPEN.x + OPEN.w + 7, OPEN.y + 60); c.lineTo(OPEN.x + OPEN.w + 7, OPEN.y + OPEN.h); c.stroke();
      // Hearth stone
      c.fillStyle = '#5B4A42'; c.fillRect(220, 826, 1160, 30); c.fillStyle = '#6E5A50'; c.fillRect(220, 826, 1160, 8);
      // Mantel shelf
      const m = c.createLinearGradient(0, 250, 0, 312); m.addColorStop(0, '#6B3A1F'); m.addColorStop(1, '#3E200F');
      c.fillStyle = m; c.fillRect(230, 262, 1140, 50);
      c.fillStyle = '#7E4A2A'; c.fillRect(214, 248, 1172, 22); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(214, 248, 1172, 4);
      for (let x = 300; x < 1340; x += 200) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, 278, 120, 22); }
      // Iron grate in front of the logs
      c.strokeStyle = '#1B1B1E'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(540, 812); c.lineTo(1060, 812); c.stroke();
      for (let x = 560; x <= 1040; x += 40) { c.beginPath(); c.moveTo(x, 812); c.lineTo(x - 6, 770); c.stroke(); }
      c.fillStyle = '#1B1B1E'; for (const x of [548, 1052]) { c.beginPath(); c.arc(x, 770, 12, 0, Math.PI * 2); c.fill(); }
    });

    // Mantel decorations: garland, candles, a clock
    const DECOR = layer(W, 300, (c) => {
      for (let i = 0; i < 70; i++) {
        const x = 222 + i * 16.6, y = 252 + Math.sin(i * 0.35) * 5;
        c.fillStyle = `hsl(${130 + rand(-10, 10)}, 45%, ${18 + rand(0, 12)}%)`;
        c.beginPath(); c.ellipse(x, y, 16, 9, rand(-1, 1), 0, Math.PI * 2); c.fill();
        if (i % 5 === 2) { c.fillStyle = pick(['#C8312F', '#F2C230', '#C8312F']); c.beginPath(); c.arc(x, y + 2, 5, 0, Math.PI * 2); c.fill(); }
      }
      for (const x of [300, 1300]) {
        c.fillStyle = '#F4EEE0'; c.fillRect(x - 13, 160, 26, 90); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + 4, 160, 9, 90);
        c.fillStyle = '#B8902F'; c.fillRect(x - 22, 242, 44, 10);
      }
    });

    const LOG = layer(300, 70, (c) => {
      const gr = c.createLinearGradient(0, 0, 0, 70); gr.addColorStop(0, '#5A3620'); gr.addColorStop(1, '#24140A');
      c.fillStyle = gr; c.beginPath(); c.roundRect(10, 8, 270, 54, 26); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(30 + i * 40, 14); c.lineTo(60 + i * 40, 56); c.stroke(); }
      c.fillStyle = '#B8875A'; c.beginPath(); c.ellipse(270, 35, 18, 26, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#7A5230'; c.lineWidth = 2; for (const r of [6, 12, 18]) { c.beginPath(); c.ellipse(270, 35, r * 0.7, r, 0, 0, Math.PI * 2); c.stroke(); }
    });
    const logs = [{ x: 690, y: 785, a: 0.08, f: 1 }, { x: 910, y: 788, a: -0.1, f: -1 }, { x: 800, y: 755, a: 0.02, f: 1 }];

    return {
      back: BG,
      behind() {},
      log: LOG,
      logs,
      // Where a flame of the base fire starts, and how big it is
      flame: (heat) => ({ x: FIRE_X + rand(-210, 210) * (0.7 + Math.min(1, heat) * 0.3), s: 1 }),
      // Flames and smoke past the top of the opening go up the chimney
      flameTop: OPEN.y + 20,
      smokeTop: OPEN.y - 10,
      front(g, T) {
        g.drawImage(FG, 0, 0);
        g.drawImage(DECOR, 0, 0);
        // Candle flames on the mantel
        for (const x of [300, 1300]) {
          g.save(); g.globalCompositeOperation = 'lighter';
          const f = 1 + Math.sin(T * 13 + x) * 0.08;
          g.drawImage(TINT.yellow, x - 14 * f, 128, 28 * f, 40 * f); g.drawImage(TINT.core, x - 7, 140, 14, 22);
          g.globalAlpha = 0.25; g.drawImage(TINT.orange, x - 70, 90, 140, 140); g.restore();
        }
      },
      // The fire's light on everything: [x, y, w, h] and how much brighter or dimmer than normal
      glow: { box: [FIRE_X - 900, 820 - 700, 1800, 1300], k: 1 },
      vignette: 0.55,

      // The players' things on the mantel
      hangs: { y: () => 0, svg: '<svg viewBox="0 0 70 120"><path class="sock" d="M10 22 h44 v50 q0 8 6 14 l6 6 q6 8 -2 16 q-8 8 -20 2 l-26 -16 q-8 -6 -8 -16 z"/><path class="toe" d="M60 86 l6 6 q6 8 -2 16 q-8 8 -20 2 l-6 -4 q12 -6 22 -20 z"/><rect class="cuff" x="4" y="4" width="56" height="24" rx="8"/></svg>' },

      // Colours and little drawings for the item effects in tv.js
      sparks: { combo: ['gold', 'white', 'red', 'green'], lights: ['red', 'green', 'gold', 'blue', 'pink'], tree: ['red', 'gold', 'blue', 'purple', 'pink'] },
      bits: { pop: '#6E3B1E', steam: ['#BFE1FF', '#ffffff', '#9ACBF0'], inflate: ['#ffffff', '#E8EEF8', '#3FA34D', '#C8312F'] },
      // A chestnut, sz wide
      bonk(g, sz) {
        g.fillStyle = '#6E3B1E'; g.beginPath(); g.ellipse(0, 0, sz / 2, sz / 2.3, 0, 0, 7); g.fill();
        g.fillStyle = '#D8B98A'; g.beginPath(); g.ellipse(0, sz * 0.25, sz * 0.4, sz * 0.15, 0, 0, Math.PI); g.fill();
      },
      // What flies off the tree
      star(g) {
        g.beginPath();
        for (let j = 0; j < 10; j++) { const r = j % 2 ? 16 : 40, a = -Math.PI / 2 + j * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.closePath(); g.fillStyle = '#FFD84A'; g.fill();
      },
      // What the snowman leaves behind: his carrot, his buttons and his hat
      debris: [
        (g) => { g.rotate(0.3); g.fillStyle = '#F28C38'; g.beginPath(); g.moveTo(0, -6); g.lineTo(44, 0); g.lineTo(0, 6); g.fill(); },
        (g) => { g.fillStyle = '#222'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.arc(22, 2, 8, 0, 7); g.fill(); },
        (g) => { g.rotate(-0.4); g.fillStyle = '#222'; g.fillRect(-18, -4, 36, 8); g.fillRect(-12, -30, 24, 28); },
      ],
    };
  };
})();
