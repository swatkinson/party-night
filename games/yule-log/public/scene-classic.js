// The classic TV scene: a campfire by a lake on a summer night, with the mugs on a line between two
// pines and a raccoon minding the shop. A scene is a function of tv.js's kit and returns what tv.js
// draws around the fire. Everything that doesn't move is drawn once into a layer.
(() => {
  window.SCENES = window.SCENES || {};
  window.SCENES.classic = ({ layer, rand, pick, W, H, FLOOR, FIRE_X, TINT }) => {
    const { rr, circ, fill, stroke, line } = window.YULE.H;
    const TAU = Math.PI * 2;
    const WATER = 398, SHORE = 604; // the far and near edges of the lake
    const MOON = { x: 1186, y: 138, r: 48 };
    const LINE = { x0: 298, x1: 1302, y: 290, sag: 32 }; // the rope the mugs hang on
    const ropeY = (x) => LINE.y + LINE.sag * (1 - ((x - 800) / 502) ** 2);
    const grad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
    const shape = (c, pts, col) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); fill(c, col); };
    const oval = (c, x, y, rx, ry, col, a = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); fill(c, col); };

    // A pine, from its foot up: ragged drooping branches, lit a little from one side
    const pine = (c, x, y, h, col, lit) => {
      const n = Math.max(6, Math.round(h / 16));
      c.fillStyle = col; c.fillRect(x - h * 0.018, y - h * 0.12, h * 0.036, h * 0.12);
      for (let i = 0; i < n; i++) {
        const k = i / n, w = h * 0.2 * (1 - k) ** 0.85 * rand(0.85, 1.12) + 1, ty = y - h * 0.08 - h * 0.92 * k;
        shape(c, [[x - w, ty + w * 0.24], [x - w * 0.5, ty + w * 0.06], [x - w * 0.12, ty - h / n * 1.5], [x, ty - h / n * 1.9], [x + w * 0.12, ty - h / n * 1.5], [x + w * 0.5, ty + w * 0.06], [x + w, ty + w * 0.24], [x + w * 0.4, ty + w * 0.16], [x, ty + w * 0.22], [x - w * 0.4, ty + w * 0.16]], col);
        if (lit) shape(c, [[x + w * 0.1, ty - h / n], [x + w * 0.5, ty + w * 0.06], [x + w, ty + w * 0.24], [x + w * 0.4, ty + w * 0.1]], lit);
      }
    };

    const stone = (c, x, y, rx, ry, warm) => {
      const l = rand(26, 38);
      const pts = []; const n = 9, off = rand(0, 1);
      for (let i = 0; i < n; i++) { const a = off + i / n * TAU, r = rand(0.86, 1.08); pts.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]); }
      oval(c, x, y + ry * 0.75, rx * 1.1, ry * 0.45, 'rgba(0,0,0,.45)');
      shape(c, pts, `hsl(${rand(215, 235)}, 9%, ${l}%)`);
      c.save(); c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.clip();
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + (x - FIRE_X) * 0.03, y + ry * 0.75, rx * 1.2, ry * 0.8, 0, 0, TAU); c.fill();
      // The side facing the fire is lit
      const lx = x - Math.sign(x - FIRE_X) * rx * Math.min(0.7, Math.abs(x - FIRE_X) / 300), ly = y - ry * (warm > 0 ? 0.75 : -0.2);
      const gr = c.createRadialGradient(lx, ly, 0, lx, ly, rx * 1.3); gr.addColorStop(0, 'rgba(255,170,90,.75)'); gr.addColorStop(0.5, 'rgba(230,110,40,.25)'); gr.addColorStop(1, 'rgba(230,110,40,0)');
      c.fillStyle = gr; c.fillRect(x - rx * 2, y - ry * 2, rx * 4, ry * 4);
      c.restore();
    };
    const ring = (c, from, to, front) => {
      const n = 11;
      for (let i = 0; i <= n; i++) {
        const a = from + (to - from) * i / n, d = (Math.sin(a) + 1) / 2;
        stone(c, FIRE_X + Math.cos(a) * 352, 790 + Math.sin(a) * 46, 32 + d * 9 + rand(-3, 4), 18 + d * 9 + rand(-2, 3), front ? 1 : -1);
      }
    };

    // A raccoon's head, looking your way. Used big (the shopkeeper) and small (the courier)
    const raccoonHead = (c, dir = 1) => {
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 32, -10); c.quadraticCurveTo(s * 40, -44, s * 24, -40); c.quadraticCurveTo(s * 12, -36, s * 10, -24); fill(c, '#5C6270'); c.beginPath(); c.moveTo(s * 29, -14); c.quadraticCurveTo(s * 34, -34, s * 24, -33); c.quadraticCurveTo(s * 17, -30, s * 15, -24); fill(c, '#C9B8B4'); }
      c.beginPath(); c.moveTo(-38, 2); c.quadraticCurveTo(-34, -30, 0, -30); c.quadraticCurveTo(34, -30, 38, 2); c.quadraticCurveTo(24, 26, 0, 28); c.quadraticCurveTo(-24, 26, -38, 2); fill(c, '#848B9A');
      // White brows, black mask, white muzzle
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 4, -10); c.quadraticCurveTo(s * 20, -24, s * 35, -4); c.quadraticCurveTo(s * 20, -14, s * 4, -2); fill(c, '#EEF0F4'); c.beginPath(); c.moveTo(s * 2, -4); c.quadraticCurveTo(s * 20, -16, s * 38, 3); c.quadraticCurveTo(s * 26, 18, s * 8, 10); fill(c, '#23262F'); }
      oval(c, dir * 2, 14, 15, 12, '#EEF0F4'); c.fillStyle = '#5C6270'; c.beginPath(); c.moveTo(-4, -30); c.lineTo(4, -30); c.lineTo(3 + dir, 6); c.lineTo(-3 + dir, 6); c.fill();
      oval(c, dir * 3, 8, 6.5, 4.5, '#15161C');
      c.beginPath(); c.moveTo(dir * 3, 12); c.quadraticCurveTo(dir * 3, 19, dir * 10, 18); stroke(c, '#5C6270', 2);
      for (const s of [-1, 1]) { circ(c, s * 15, 0, 6); fill(c, '#0B0C10'); circ(c, s * 15 + dir * 2, -2, 2.4); fill(c, '#FFE9B8'); }
    };
    const tail = (c, pts, w) => { // pts: a quadratic curve
      const [x0, y0, x1, y1, x2, y2] = pts;
      for (let i = 0; i <= 22; i++) { const k = i / 22, x = (1 - k) ** 2 * x0 + 2 * k * (1 - k) * x1 + k * k * x2, y = (1 - k) ** 2 * y0 + 2 * k * (1 - k) * y1 + k * k * y2; circ(c, x, y, w * (0.62 + Math.sin(k * Math.PI * 0.85) * 0.5)); fill(c, Math.floor(k * 7.9) % 2 ? '#2B2E38' : '#7A8190'); }
    };
    const parcel = (c, x, y, w, h, a = 0) => {
      c.save(); c.translate(x, y); c.rotate(a); rr(c, -w / 2, -h, w, h, 3); fill(c, '#B8844C'); rr(c, -w / 2, -h, w * 0.3, h, 3); fill(c, '#D09C60');
      c.fillStyle = 'rgba(240,220,170,.75)'; c.fillRect(-w * 0.09, -h, w * 0.18, h);
      line(c, [-w / 2, -h * 0.5, w / 2, -h * 0.5], '#6E4A22', 2); c.restore();
    };

    // ---------- behind the fire ----------
    const stars = Array.from({ length: 34 }, () => ({ x: rand(0, W), y: rand(8, 270) ** 1, s: rand(1.6, 3), p: rand(0, 6), v: rand(0.6, 2) }));
    const back = layer(W, H, (c) => {
      c.fillStyle = grad(c, 0, 0, 0, WATER, [[0, '#050B1C'], [0.45, '#0C1D3B'], [0.8, '#1C3B5C'], [1, '#335A72']]); c.fillRect(0, 0, W, WATER + 4);
      // The Milky Way, then the stars
      c.save(); c.translate(560, 120); c.rotate(-0.32);
      for (let i = 0; i < 70; i++) { const x = rand(-900, 900), y = rand(-46, 46); const r = rand(40, 110); const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(150,170,225,.05)'); gr.addColorStop(1, 'rgba(150,170,225,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(220,230,255,${rand(0.15, 0.6)})`; const s = rand(0.6, 1.5); c.fillRect(rand(-900, 900), (rand(-1, 1) + rand(-1, 1)) * 40, s, s); }
      c.restore();
      for (let i = 0; i < 260; i++) { circ(c, rand(0, W), rand(0, 1) ** 1.4 * 350, rand(0.5, 1.6)); fill(c, `rgba(${pick(['255,255,255', '200,220,255', '255,235,205'])},${rand(0.25, 0.9)})`); }
      // The moon
      const mg = c.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.8, MOON.x, MOON.y, 300); mg.addColorStop(0, 'rgba(220,230,250,.42)'); mg.addColorStop(0.25, 'rgba(180,205,240,.14)'); mg.addColorStop(1, 'rgba(160,190,235,0)'); c.fillStyle = mg; c.fillRect(MOON.x - 300, 0, 600, 440);
      circ(c, MOON.x, MOON.y, MOON.r); fill(c, '#F6F1DF'); c.save(); circ(c, MOON.x, MOON.y, MOON.r); c.clip();
      for (const [x, y, r] of [[-16, -12, 13], [14, 10, 16], [-8, 24, 9], [20, -22, 8], [-30, 10, 6]]) { circ(c, MOON.x + x, MOON.y + y, r); fill(c, 'rgba(180,176,170,.42)'); }
      circ(c, MOON.x + 26, MOON.y + 16, MOON.r * 1.25); c.globalCompositeOperation = 'source-over'; stroke(c, 'rgba(90,100,130,.10)', 34); c.restore();
      // Hills, and the trees along the far shore
      const hill = (y0, amp, f, p, col) => { c.beginPath(); c.moveTo(0, WATER + 2); for (let x = 0; x <= W; x += 10) c.lineTo(x, y0 - Math.sin(x * f + p) * amp - Math.sin(x * f * 2.7 + p * 2) * amp * 0.35); c.lineTo(W, WATER + 2); fill(c, col); };
      hill(300, 46, 0.0042, 0.6, '#1D3A55'); hill(338, 30, 0.0061, 2.6, '#152D45');
      c.fillStyle = grad(c, 0, 330, 0, WATER, [[0, 'rgba(120,160,180,0)'], [1, 'rgba(120,160,180,.25)']]); c.fillRect(0, 330, W, WATER - 330);
      for (let x = -10; x < W + 20; x += rand(9, 19)) pine(c, x, WATER + 2, rand(24, 58), `hsl(${rand(200, 212)}, 42%, ${rand(9, 13)}%)`);
      // A cabin with somebody still up
      c.fillStyle = '#0B1622'; c.fillRect(470, 376, 46, 24); shape(c, [[462, 378], [493, 358], [524, 378]], '#0B1622'); c.fillStyle = '#FFC45A'; c.fillRect(480, 383, 9, 9); c.fillRect(497, 383, 9, 9);

      // The lake
      c.fillStyle = grad(c, 0, WATER, 0, SHORE + 20, [[0, '#2C5169'], [0.12, '#1B3C57'], [0.55, '#102741'], [1, '#0B1B30']]); c.fillRect(0, WATER, W, SHORE - WATER + 30);
      // The far trees and the sky, upside down in it
      for (let x = -10; x < W + 20; x += rand(14, 26)) { c.save(); c.translate(x, WATER); c.scale(1, -0.8); pine(c, 0, 0, rand(24, 60), `rgba(7,20,34,${rand(0.12, 0.26)})`); c.restore(); }
      for (let y = WATER + 4; y < SHORE; y += rand(4, 8)) { const k = (y - WATER) / (SHORE - WATER); for (let i = 0; i < 7; i++) { c.fillStyle = `rgba(${pick(['130,175,205', '8,20,36'])},${rand(0.05, 0.16)})`; c.fillRect(rand(-60, W), y, rand(40, 190) * (0.4 + k), 1 + k * 2); } }
      for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,196,90,${0.34 - i * 0.034})`; c.fillRect(481 + rand(-3, 3), WATER + 6 + i * 6, 8 + i, 2); c.fillRect(498 + rand(-3, 3), WATER + 6 + i * 6, 8 + i, 2); }
      const mr = c.createLinearGradient(MOON.x - 130, 0, MOON.x + 130, 0); mr.addColorStop(0, 'rgba(225,232,245,0)'); mr.addColorStop(0.5, 'rgba(225,232,245,.2)'); mr.addColorStop(1, 'rgba(225,232,245,0)'); c.fillStyle = mr; c.fillRect(MOON.x - 130, WATER, 260, SHORE - WATER);

      // The near shore: sand, then grass and trodden earth
      const shore = (dy) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, SHORE + dy + Math.sin(x * 0.006 + 1) * 12 + Math.sin(x * 0.021) * 4 - Math.abs(x - 800) * 0.018); c.lineTo(W, H); };
      shore(-4); fill(c, 'rgba(180,205,220,.35)'); shore(0); fill(c, '#3E3A3C'); shore(16); fill(c, '#1D2A26');
      const gg = c.createRadialGradient(FIRE_X, 800, 60, FIRE_X, 800, 760); gg.addColorStop(0, '#553620'); gg.addColorStop(0.34, '#38291B'); gg.addColorStop(0.62, '#222B1E'); gg.addColorStop(1, '#121C1A'); shore(20); fill(c, gg);
      for (let i = 0; i < 900; i++) {
        const x = rand(0, W), y = rand(640, H), d = Math.hypot((x - FIRE_X) / 1.9, (y - 800) * 1.6);
        if (d < 235) { c.fillStyle = `rgba(${pick(['0,0,0', '190,130,80'])},${rand(0.05, 0.2)})`; c.beginPath(); c.ellipse(x, y, rand(2, 9), rand(1, 3), 0, 0, TAU); c.fill(); continue; }
        const h = rand(6, 17) * (0.5 + (y - 600) / 260), l = Math.max(9, 30 - d * 0.045);
        c.strokeStyle = `hsl(${rand(82, 128)}, ${rand(22, 34)}%, ${l + rand(-3, 5)}%)`; c.lineWidth = 2;
        for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * 3, y - h * 0.6, x + k * 6 + rand(-2, 2), y - h); c.stroke(); }
      }
      // Reeds at the water's edge
      for (const x0 of [380, 1130, 1010]) for (let i = 0; i < 9; i++) { const x = x0 + rand(-34, 34), y = SHORE + 14, h = rand(34, 78); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - h * 0.6, x + rand(-10, 10), y - h); stroke(c, '#20352C', 3); if (i % 3 === 0) { oval(c, x + 1, y - h * 0.86, 3.6, 11, '#4A3320'); } }

      // Inside the fire ring: ash and scorched earth, then the stones at the back
      oval(c, FIRE_X, 796, 346, 48, '#140E0B'); oval(c, FIRE_X, 800, 290, 34, 'rgba(120,110,100,.4)'); oval(c, FIRE_X, 802, 210, 22, 'rgba(160,140,125,.25)');
      ring(c, Math.PI * 1.03, Math.PI * 1.97, false);
    });

    // ---------- in front of the fire ----------
    const bark = (c, x, w, y0, y1, side) => { // side: which way the firelight comes from
      const g = grad(c, x - w / 2, 0, x + w / 2, 0, side > 0 ? [[0, '#0F0B0C'], [0.55, '#2A1C16'], [0.9, '#5E3720'], [1, '#7A4A28']] : [[0, '#7A4A28'], [0.1, '#5E3720'], [0.45, '#2A1C16'], [1, '#0F0B0C']]);
      c.beginPath(); c.moveTo(x - w * 0.42, y0); c.lineTo(x + w * 0.42, y0); c.quadraticCurveTo(x + w * 0.46, y1 - 60, x + w * 0.85, y1); c.quadraticCurveTo(x, y1 + 12, x - w * 0.85, y1); c.quadraticCurveTo(x - w * 0.46, y1 - 60, x - w * 0.42, y0); fill(c, g);
      c.save(); c.clip(); for (let i = 0; i < 90; i++) { const bx = x + rand(-w / 2, w / 2), y = rand(y0, y1), h = rand(16, 60); line(c, [bx, y, bx + rand(-3, 3), y + h], pick(['rgba(0,0,0,.4)', 'rgba(0,0,0,.3)', 'rgba(200,130,80,.13)']), rand(2, 5)); } c.restore();
    };
    const front = layer(W, H, (c) => {
      // Two old pines, with their lowest branches across the top corners
      bark(c, 270, 54, -10, 724, 1); bark(c, 1330, 54, -10, 724, -1);
      const bough = (x, y, len, dir, droop) => {
        line(c, [x, y, x + dir * len * 0.5, y + droop * 0.35, x + dir * len, y + droop], '#160F0E', 7);
        for (let i = 0; i < len / 5; i++) { const k = i / (len / 5), bx = x + dir * len * k, by = y + droop * (k < 0.5 ? k * 0.7 : 0.35 + (k - 0.5) * 1.3), l = (1 - k * 0.55) * 40 * rand(0.7, 1.15);
          for (const up of [-1, 1]) line(c, [bx, by, bx + dir * l * 0.75, by + up * l * (up > 0 ? 0.55 : 0.24)], `hsl(${rand(150, 172)}, 34%, ${rand(7, 14)}%)`, 4); }
      };
      for (const [x, d] of [[262, -1], [1338, 1]]) { bough(x, 20, 300, d, 60); bough(x, 110, 270, d, 70); bough(x, 196, 230, d, 58); }
      for (const [x, d] of [[278, 1], [1322, -1]]) { bough(x, -8, 250, d, 46); bough(x, 78, 118, d, 34); }
      // The mug line, tied round each trunk
      for (const x of [270, 1330]) for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x, LINE.y - 4 + i * 6, 25, 6, 0, 0, Math.PI); stroke(c, i % 2 ? '#B89A68' : '#D8BC88', 4); }
      c.beginPath(); for (let x = LINE.x0 - 8; x <= LINE.x1 + 8; x += 8) (x < LINE.x0 ? c.moveTo(x, LINE.y) : c.lineTo(x, ropeY(x))); stroke(c, '#5A4426', 7); stroke(c, '#C8A872', 4);

      // A log to sit on, each side
      const seat = (x, y, w, flip) => {
        oval(c, x, y + 36, w * 0.56, 13, 'rgba(0,0,0,.5)');
        rr(c, x - w / 2, y - 8, w, 46, 22); fill(c, grad(c, 0, y - 8, 0, y + 38, [[0, '#7A4C2A'], [0.4, '#4E2F1B'], [1, '#22140D']]));
        for (let i = 0; i < 9; i++) line(c, [x - w / 2 + 24 + rand(0, w - 90), y + rand(0, 28), x - w / 2 + 50 + rand(0, w - 90), y + rand(0, 28)], 'rgba(0,0,0,.25)', 2);
        const ex = x + flip * (w / 2 - 13); oval(c, ex, y + 15, 15, 23, '#C08E58'); for (const r of [5, 10, 15]) { c.beginPath(); c.ellipse(ex, y + 15, r * 0.62, r, 0, 0, TAU); stroke(c, '#8A5C34', 2); }
      };
      seat(360, 762, 196, 1); seat(1250, 762, 190, -1);
      // A guitar against the left log, and the parcels nobody has collected
      parcel(c, 306, 764, 66, 48); parcel(c, 312, 716, 46, 32, -0.08);
      c.save(); c.translate(402, 742); c.rotate(0.24);
      rr(c, -6, -138, 12, 92, 2); fill(c, '#3A2214'); for (let i = 0; i < 7; i++) line(c, [-6, -130 + i * 11, 6, -130 + i * 11], '#A89478', 1.2); rr(c, -9, -160, 18, 26, 4); fill(c, '#5A3418'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { circ(c, s * 11, -155 + i * 8, 2.6); fill(c, '#D8D2C0'); }
      c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(34, -58, 34, -28, 24, -14); c.bezierCurveTo(20, -4, 46, 6, 42, 34); c.bezierCurveTo(38, 62, -38, 62, -42, 34); c.bezierCurveTo(-46, 6, -20, -4, -24, -14); c.bezierCurveTo(-34, -28, -34, -58, 0, -56); fill(c, '#D98A3A'); stroke(c, '#7A4418', 4);
      circ(c, 0, -12, 11); fill(c, '#2A160C'); circ(c, 0, -12, 13); stroke(c, '#F2C98A', 2); rr(c, -15, 24, 30, 6, 2); fill(c, '#4A2814'); for (let i = -2; i <= 2; i++) line(c, [i * 1.8, -134, i * 2.4, 26], 'rgba(245,235,210,.7)', 0.9);
      c.restore();

      // The shopkeeper, toasting a marshmallow on company time
      tail(c, [1296, 752, 1370, 772, 1352, 694], 15);
      c.beginPath(); c.moveTo(1222, 766); c.quadraticCurveTo(1206, 690, 1240, 674); c.quadraticCurveTo(1290, 670, 1300, 720); c.quadraticCurveTo(1306, 752, 1292, 768); fill(c, '#747B8A');
      c.beginPath(); c.moveTo(1224, 764); c.quadraticCurveTo(1212, 704, 1234, 690); c.quadraticCurveTo(1262, 700, 1258, 766); fill(c, '#B9BEC8');
      // His apron
      c.beginPath(); c.moveTo(1222, 712); c.quadraticCurveTo(1240, 720, 1262, 710); c.lineTo(1268, 764); c.lineTo(1222, 766); fill(c, '#E8722E');
      oval(c, 1232, 776, 17, 9, '#3A3E4A'); oval(c, 1276, 778, 17, 9, '#3A3E4A');
      line(c, [1222, 726, 1128, 690], '#7A5A34', 5); rr(c, 1106, 670, 30, 25, 9); fill(c, '#FFF3DC'); c.fillStyle = 'rgba(190,110,40,.6)'; rr(c, 1106, 683, 30, 12, 6); c.fill();
      line(c, [1280, 706, 1256, 730, 1226, 726], '#5C6270', 13); circ(c, 1222, 727, 8); fill(c, '#2B2E38');
      c.save(); c.translate(1246, 650); c.rotate(-0.06); raccoonHead(c, -1);
      // A visor: he is at work
      c.beginPath(); c.moveTo(-32, -18); c.quadraticCurveTo(0, -36, 32, -18); c.lineTo(31, -11); c.quadraticCurveTo(0, -28, -31, -11); fill(c, '#E8722E'); c.beginPath(); c.moveTo(-31, -12); c.quadraticCurveTo(-34, 0, -48, 1); c.quadraticCurveTo(-34, -22, 4, -24); c.quadraticCurveTo(-14, -20, -31, -12); fill(c, 'rgba(46,140,140,.85)'); c.restore();
      // The edge the fire lights up
      c.beginPath(); c.moveTo(1213, 758); c.quadraticCurveTo(1206, 706, 1226, 682); stroke(c, 'rgba(255,170,90,.55)', 3);

      ring(c, Math.PI * 0.97, Math.PI * 0.03, true);
      // Grass close to the camera
      for (let i = 0; i < 220; i++) { const x = rand(0, W), h = rand(14, 44); if (Math.abs(x - FIRE_X) < 420 && h > 20) continue; c.beginPath(); c.moveTo(x, 866); c.quadraticCurveTo(x + rand(-4, 4), 866 - h * 0.6, x + rand(-14, 14), 866 - h); stroke(c, `hsl(${rand(90, 130)}, 24%, ${rand(8, 15)}%)`, 3); }
    });

    // The shop's name, on a parcel and the apron, once the font is there
    document.fonts.load('16px YuleCut').then(() => {
      const c = front.getContext('2d'); c.textAlign = 'center';
      c.font = '15px YuleCut, Impact, sans-serif'; c.fillStyle = '#5A3412'; c.fillText('R&S', 322, 746);
      c.font = '17px YuleCut, Impact, sans-serif'; c.fillStyle = '#FFF0D0'; c.fillText('R&S', 1247, 757);
    }).catch(() => {});

    // ---------- logs ----------
    const log = layer(300, 70, (c) => {
      c.fillStyle = grad(c, 0, 0, 0, 70, [[0, '#6A4428'], [0.5, '#3E2616'], [1, '#1C100A']]); c.beginPath(); c.roundRect(10, 10, 272, 50, 22); c.fill();
      for (let i = 0; i < 26; i++) { const x = rand(24, 230), y = rand(16, 54); line(c, [x, y, x + rand(14, 46), y + rand(-3, 3)], pick(['rgba(0,0,0,.4)', 'rgba(150,100,60,.3)']), rand(1.5, 3)); }
      // Charred in the middle, with embers in the cracks
      const ch = c.createRadialGradient(130, 40, 10, 130, 40, 120); ch.addColorStop(0, 'rgba(10,6,4,.85)'); ch.addColorStop(1, 'rgba(10,6,4,0)'); c.save(); c.beginPath(); c.roundRect(10, 10, 272, 50, 22); c.clip(); c.fillStyle = ch; c.fillRect(0, 0, 300, 70);
      for (let i = 0; i < 12; i++) { const x = rand(60, 200), y = rand(18, 52); line(c, [x, y, x + rand(6, 14), y + rand(-7, 7), x + rand(16, 26), y + rand(-5, 5)], pick(['#FF7A24', '#E84A14', '#FFB04A']), rand(1.5, 3)); } c.restore();
      c.fillStyle = '#C08E58'; c.beginPath(); c.ellipse(272, 35, 15, 24, 0, 0, TAU); c.fill(); for (const r of [6, 12, 18]) { c.beginPath(); c.ellipse(272, 35, r * 0.62, r, 0, 0, TAU); stroke(c, '#8A5C34', 2); }
    });
    const logs = [{ x: 724, y: 744, a: -0.74, f: -1 }, { x: 878, y: 746, a: 0.78, f: 1 }, { x: 800, y: 758, a: 0.02, f: 1 }, { x: 692, y: 790, a: 0.13, f: 1 }, { x: 912, y: 792, a: -0.15, f: -1 }];

    // ---------- things that move ----------
    // The courier: a raccoon who crosses the beach with somebody's parcel. Four frames of a trot
    const COURIER = [0, 1, 2, 3].map((f) => layer(230, 150, (c) => {
      const s = Math.sin(f / 4 * TAU), k = Math.cos(f / 4 * TAU);
      c.translate(112, 88 + Math.abs(s) * -4);
      for (const [x, p] of [[-34, s], [-22, -s], [24, -k], [36, k]]) line(c, [x, 14, x + p * 9, 32, x + p * 15, 44 - Math.max(0, p) * 5], '#2B2E38', 9);
      tail(c, [-44, 0, -82, 6, -98, -22 + s * 5], 10);
      oval(c, -2, 2, 50, 25, '#747B8A'); oval(c, 0, 13, 42, 13, '#949BA8');
      parcel(c, -6, -18, 54, 38, s * 0.05); line(c, [-28, 12, -26, -18], '#E8722E', 4); line(c, [18, 12, 16, -18], '#E8722E', 4);
      c.save(); c.translate(54, -18 + s * 2); c.scale(0.66, 0.66); raccoonHead(c, 1); c.restore();
    }));
    let courier = { t: -14, dir: 1 }; // seconds into the crossing; below 0 he's waiting
    const CROSSING = 13;
    const glints = Array.from({ length: 46 }, () => ({ k: rand(0, 1) ** 0.8, x: (rand(-1, 1) + rand(-1, 1)) / 2, p: rand(0, 6), v: rand(1.2, 3.2) }));
    const flies = Array.from({ length: 18 }, () => ({ x: rand(60, 1540), y: rand(470, 800), a: rand(30, 90), b: rand(14, 44), p: rand(0, 6), v: rand(0.14, 0.4) }));
    let shooting = null, nextShooting = 20;
    let blink = 0;

    return {
      back,
      behind(g, T, dt, heat) {
        g.save();
        for (const s of stars) { g.globalAlpha = Math.max(0, 0.45 + Math.sin(T * s.v + s.p) * 0.55); g.fillStyle = '#EAF2FF'; g.fillRect(s.x - s.s / 2, s.y - s.s / 2, s.s, s.s); }
        nextShooting -= dt;
        if (nextShooting < 0 && !shooting) { shooting = { x: rand(200, 1200), y: rand(20, 90), t: 0 }; nextShooting = rand(35, 90); }
        if (shooting) {
          shooting.t += dt / 0.7; const { x, y, t } = shooting;
          if (t > 1) shooting = null;
          else { const hx = x + t * 260, hy = y + t * 90; const tr = g.createLinearGradient(hx - 110, hy - 38, hx, hy); tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, 'rgba(255,255,255,.9)'); g.globalAlpha = Math.sin(t * Math.PI); g.strokeStyle = tr; g.lineWidth = 2.5; g.beginPath(); g.moveTo(hx - 110, hy - 38); g.lineTo(hx, hy); g.stroke(); }
        }
        // The moon on the water, wider as it comes closer, and the fire on it too
        for (const q of glints) { const a = Math.sin(T * q.v + q.p); if (a < 0) continue; const y = WATER + 6 + q.k * (SHORE - WATER - 14), w = 10 + q.k * 42; g.globalAlpha = a * (0.75 - q.k * 0.3); g.fillStyle = '#F2EEDC'; g.fillRect(MOON.x + q.x * (26 + q.k * 78) - w / 2, y, w, 1.6 + q.k * 2); }
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = Math.min(0.3, 0.1 + heat * 0.08 + Math.sin(T * 6) * 0.02); g.drawImage(TINT.orange, FIRE_X - 420, SHORE - 90, 840, 130);
        g.restore();

        courier.t += dt;
        if (courier.t > CROSSING) courier = { t: -rand(25, 70), dir: -courier.dir };
        if (courier.t > 0) {
          const k = courier.t / CROSSING, x = courier.dir > 0 ? 170 + k * 1260 : 1430 - k * 1260;
          g.save(); g.translate(x, 648 - Math.sin(k * Math.PI) * 6); g.scale(courier.dir * 0.82, 0.82);
          g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 44, 60, 8, 0, 0, TAU); g.fill();
          g.drawImage(COURIER[Math.floor(courier.t * 9) % 4], -112, -88); g.restore();
        }
      },
      log,
      logs,
      // A cone: tall in the middle, leaning in at the sides
      flame(heat) {
        const u = rand(-1, 1) * rand(0.75, 1);
        return { x: FIRE_X + u * 225 * (0.72 + Math.min(1, heat) * 0.28), s: 1.3 - Math.abs(u) * 0.6, vx: -u * 70, vy: -80 * (1 - Math.abs(u)) };
      },
      flameTop: 200, // open air: flames and smoke fade out on their own
      smokeTop: 150,
      front(g, T) {
        g.drawImage(front, 0, 0);
        // The shopkeeper blinks
        if (T > blink + 0.16) blink = T + rand(1.6, 5);
        else if (T > blink) { g.save(); g.translate(1246, 650); g.rotate(-0.06); g.fillStyle = '#23262F'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 15 - 1, -1, 8, 6.5, 0, 0, TAU); g.fill(); } g.restore(); }
        g.save(); g.globalCompositeOperation = 'lighter';
        for (const f of flies) {
          const on = Math.sin(T * f.v * 5 + f.p * 3); if (on < 0) continue;
          const x = f.x + Math.sin(T * f.v + f.p) * f.a, y = f.y + Math.sin(T * f.v * 1.7 + f.p) * f.b;
          g.globalAlpha = on * 0.35; g.drawImage(TINT.gold, x - 15, y - 15, 30, 30); g.globalAlpha = on; g.drawImage(TINT.core, x - 4, y - 4, 8, 8);
        }
        g.restore();
      },
      glow: { box: [FIRE_X - 900, 170, 1800, 1240], k: 0.8 },
      vignette: 0.5,

      // The players' mugs, on the line
      hangs: { y: (x) => ropeY(x) - 284, svg: `<svg viewBox="0 0 70 120"><path d="M34 0 q8 0 8 7 q0 7 -8 7" fill="none" stroke="#C4CAD4" stroke-width="3.5" stroke-linecap="round"/><path d="M12 44 Q12 14 34 14 Q56 14 56 44" fill="none" stroke="#C4CAD4" stroke-width="3"/><path d="M58 52 q14 -1 12 17 q-2 17 -14 16" class="mug-ear"/><path class="mug" d="M7 40 h54 l-3 58 q-1 9 -10 9 h-28 q-9 0 -10 -9 z"/><path d="M12 62 l2 36 q1 5 4 6 l-3 -42 z" fill="rgba(255,255,255,.35)"/><g fill="rgba(255,255,255,.55)"><circle cx="50" cy="96" r="1.6"/><circle cx="43" cy="101" r="1.2"/><circle cx="53" cy="86" r="1.1"/><circle cx="25" cy="101" r="1.4"/></g><rect class="cuff" x="4" y="36" width="60" height="22" rx="5"/></svg>` },

      // Colours and little drawings for the item effects in tv.js
      sparks: { combo: ['gold', 'white', 'blue', 'pink'], lights: ['blue', 'white', 'gold', 'purple', 'core'], tree: ['gold', 'yellow', 'white', 'orange', 'core'] },
      bits: { pop: '#FFF6DC', steam: ['#BFE1FF', '#ffffff', '#5AA6DC'], inflate: ['#F58AB0', '#FFB4CE', '#D9608C', '#F2A03A'] },
      // A piece of popcorn, sz wide
      bonk(g, sz) {
        for (const [x, y, r, col] of [[-0.24, 0.1, 0.24, '#F6DFA4'], [0.24, 0.12, 0.24, '#F6DFA4'], [0, 0.2, 0.22, '#FFF0C8'], [0, -0.18, 0.28, '#FFF6DC'], [-0.2, -0.08, 0.22, '#FFF6DC'], [0.22, -0.06, 0.22, '#FFFBF0']]) { circ(g, x * sz, y * sz, r * sz); fill(g, col); }
        oval(g, 0.02 * sz, 0.12 * sz, 0.12 * sz, 0.08 * sz, '#D9962E');
      },
      // What flies out of the wardrobe
      star: (g) => window.YULE.screw(g, 0, -14, 1.9, 0),
      // What the ice swan leaves behind: one shrimp, a ring and her bow tie
      debris: [
        (g) => { g.beginPath(); g.arc(0, 0, 11, 0.5, 5); g.lineCap = 'round'; stroke(g, '#F28A6A', 9); g.beginPath(); g.arc(0, 0, 11, 1, 4.6); stroke(g, '#FFC0A8', 2.5); line(g, [4, -11, 15, -16], '#F28A6A', 2); },
        (g) => { g.beginPath(); g.ellipse(8, 0, 10, 7, 0, 0, TAU); stroke(g, '#F2C230', 4); shape(g, [[2, -8], [14, -8], [18, -13], [8, -20], [-2, -13]], '#D8F2FF'); },
        (g) => { g.rotate(-0.2); shape(g, [[0, 0], [-24, -13], [-24, 13]], '#3A3A50'); shape(g, [[0, 0], [24, -13], [24, 13]], '#3A3A50'); circ(g, 0, 0, 6); fill(g, '#5A5A78'); },
      ],
    };
  };
})();
