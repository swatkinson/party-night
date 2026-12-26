// The classic TV: a sunny village kitchen on contest day. Utensils sway on a rail along the top,
// players are cupcakes on the worktop (plain until they've finished the step, then iced) and the
// timer is a wind-up kitchen dial.
(() => {
  const { rr, shade } = window.Art, { text } = window.Scene;
  const CREAM = '#FFF6E4', BERRY = '#D63E66', BUTTER = '#FFC93C', INK = '#3B2130', TANG = '#D9661F', PLUM = '#5A1F3D';
  const PLAYERS = ['#F0566E', '#FFC93C', '#4FB3E8', '#9BCB3C', '#B07BE0', '#FF8F4A', '#F48CC0', '#36BFB1', '#C98A55', '#7C8CF0', '#E8A0A0', '#8AD0B0'];

  function jar(x, cx, by, w, h, fill, lid) {
    x.fillStyle = 'rgba(235,250,255,.4)'; rr(x, cx - w / 2, by - h, w, h, w * .18); x.fill();
    x.fillStyle = fill; rr(x, cx - w / 2 + 4, by - h * .7, w - 8, h * .7 - 4, w * .14); x.fill();
    x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(cx - w * .34, by - h * .86, w * .1, h * .7);
    x.fillStyle = lid; rr(x, cx - w / 2 - 3, by - h - 12, w + 6, 18, 5); x.fill();
    x.fillStyle = CREAM; rr(x, cx - w * .3, by - h * .48, w * .6, h * .24, 3); x.fill();
  }
  function room(x) {
    const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, '#2B7DA6'); g.addColorStop(1, '#1D5E82');
    x.fillStyle = g; x.fillRect(0, 0, 1600, 900);
    // Wallpaper: little wheat sprigs
    x.strokeStyle = 'rgba(255,246,228,.1)'; x.lineWidth = 2.5; x.lineCap = 'round';
    for (let r = 0; r < 9; r++) for (let i = 0; i < 21; i++) {
      const px = 20 + i * 80 + (r % 2) * 40, py = 40 + r * 62;
      x.beginPath(); x.moveTo(px, py + 16); x.lineTo(px, py - 12);
      for (const d of [-8, 0, 8]) { x.moveTo(px - 7, py + d - 6); x.lineTo(px, py + d); x.lineTo(px + 7, py + d - 6); }
      x.stroke();
    }
    // Tiles above the worktop
    x.fillStyle = '#E9F2F0'; x.fillRect(0, 590, 1600, 160);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 31; i++) { x.fillStyle = (i * 7 + r * 5) % 6 === 0 ? '#BFDCE6' : (i + r) % 2 ? '#F6FAF7' : '#E3EFEE'; rr(x, i * 54 - (r % 2) * 27 + 2, 592 + r * 53, 50, 49, 5); x.fill(); }
    x.fillStyle = 'rgba(29,70,100,.42)'; x.fillRect(0, 590, 1600, 160);
    x.fillStyle = '#F5D9A4'; x.fillRect(0, 578, 1600, 14); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 592, 1600, 6);
    // Window on the garden
    x.fillStyle = '#F7E8C8'; rr(x, 40, 146, 262, 390, 10); x.fill();
    const sky = x.createLinearGradient(0, 160, 0, 516); sky.addColorStop(0, '#8FD6F2'); sky.addColorStop(1, '#E4F6EA');
    x.fillStyle = sky; x.fillRect(60, 164, 222, 352);
    x.fillStyle = '#9CCB6B'; x.beginPath(); x.moveTo(60, 430); x.quadraticCurveTo(130, 380, 210, 425); x.quadraticCurveTo(250, 440, 282, 415); x.lineTo(282, 516); x.lineTo(60, 516); x.fill();
    x.fillStyle = '#7DB552'; x.beginPath(); x.moveTo(60, 478); x.quadraticCurveTo(160, 430, 282, 470); x.lineTo(282, 516); x.lineTo(60, 516); x.fill();
    // A cottage on the hill
    x.fillStyle = '#FFF1D8'; x.fillRect(196, 396, 44, 30); x.fillStyle = '#C9694A'; x.beginPath(); x.moveTo(188, 398); x.lineTo(218, 372); x.lineTo(248, 398); x.fill(); x.fillStyle = '#7A4A32'; x.fillRect(213, 408, 10, 18);
    // Shelf of jars on the right
    x.fillStyle = '#B9804A'; rr(x, 1322, 372, 250, 16, 5); x.fill(); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(1322, 388, 250, 6);
    x.fillStyle = '#8A5A2B'; x.fillRect(1344, 388, 12, 30); x.fillRect(1538, 388, 12, 30);
    jar(x, 1358, 372, 50, 92, '#D63E66', BUTTER); jar(x, 1418, 372, 50, 70, '#F4D9A8', '#4AA3C8'); jar(x, 1478, 372, 50, 104, '#8A5232', '#F58FA9'); jar(x, 1537, 372, 44, 78, '#F2A93B', '#7FB08A');
    // Worktop, with a gingham cloth hanging over the front
    const top = x.createLinearGradient(0, 748, 0, 846); top.addColorStop(0, '#D79F62'); top.addColorStop(1, '#A86C38');
    x.fillStyle = top; x.fillRect(0, 748, 1600, 152);
    x.strokeStyle = 'rgba(110,60,20,.28)'; x.lineWidth = 2; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(0, 764 + i * 21); x.bezierCurveTo(400, 756 + i * 22, 1000, 776 + i * 19, 1600, 762 + i * 21); x.stroke(); }
    x.fillStyle = '#F3C88C'; x.fillRect(0, 746, 1600, 5);
    // Spilt flour
    x.fillStyle = 'rgba(255,250,240,.32)'; for (const [a, b, w, h] of [[210, 872, 170, 13], [1290, 786, 120, 9], [760, 884, 220, 9]]) { x.beginPath(); x.ellipse(a, b, w, h, 0, 0, 7); x.fill(); }
    // Sunlight from the window, and a soft vignette
    x.fillStyle = 'rgba(255,240,190,.1)'; x.beginPath(); x.moveTo(282, 164); x.lineTo(1080, 748); x.lineTo(520, 748); x.lineTo(282, 516); x.fill();
    const vig = x.createRadialGradient(800, 430, 380, 800, 450, 1000); vig.addColorStop(0, 'rgba(10,30,60,0)'); vig.addColorStop(1, 'rgba(10,30,60,.42)');
    x.fillStyle = vig; x.fillRect(0, 0, 1600, 900);
    // The rail the utensils hang from
    x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, 16, 1600, 8); x.fillStyle = '#E2A15C'; x.fillRect(0, 9, 1600, 8); x.fillStyle = '#FFD9A3'; x.fillRect(0, 9, 1600, 2.5);
  }

  // Things on the rail, each drawn hanging from (0, 0)
  const METAL = '#DDE7EC', EDGE = '#8FA6B2', WOOD = '#C98F54';
  const handle = (c, len, col = WOOD) => { c.fillStyle = col; rr(c, -5, 8, 10, len, 5); c.fill(); c.strokeStyle = EDGE; c.lineWidth = 3; c.beginPath(); c.arc(0, 4, 6, 0, 7); c.stroke(); };
  const UTENSILS = [
    (c) => { handle(c, 62, '#D63E66'); c.strokeStyle = METAL; c.lineWidth = 3.5; for (const w of [22, 13, 4]) { c.beginPath(); c.ellipse(0, 96, w, 34, 0, 0, 7); c.stroke(); } c.fillStyle = EDGE; c.fillRect(-6, 62, 12, 8); },
    (c) => { handle(c, 70); c.fillStyle = '#4AA3C8'; rr(c, -19, 74, 38, 50, 12); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -13, 80, 7, 36, 4); c.fill(); },
    (c) => { c.strokeStyle = EDGE; c.lineWidth = 3; c.beginPath(); c.arc(0, 4, 6, 0, 7); c.stroke(); c.fillStyle = METAL; rr(c, -4, 8, 8, 78, 4); c.fill(); c.beginPath(); c.arc(0, 98, 24, 0, Math.PI); c.fill(); c.fillStyle = EDGE; c.beginPath(); c.ellipse(0, 98, 24, 6, 0, 0, 7); c.fill(); },
    (c) => { handle(c, 46, '#5E4534'); c.fillStyle = '#C9764A'; c.beginPath(); c.arc(0, 92, 40, 0, 7); c.fill(); c.fillStyle = '#E59A68'; c.beginPath(); c.arc(0, 92, 32, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-12, 80, 12, 6, -.6, 0, 7); c.fill(); },
    (c) => { handle(c, 74, BUTTER); c.fillStyle = METAL; rr(c, -17, 78, 34, 46, 6); c.fill(); c.fillStyle = '#2B7DA6'; for (const d of [-9, 0, 9]) { rr(c, d - 2, 86, 4, 30, 2); c.fill(); } },
  ];
  function alive(c, T) {
    // Clouds past the window, and a bird now and then
    c.save(); c.beginPath(); c.rect(60, 164, 222, 236); c.clip(); c.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 3; i++) { const cx = 20 + ((i * 130 + T * (5 + i * 2)) % 330), cy = 206 + i * 44; for (const [a, b, r] of [[0, 0, 17], [18, -8, 20], [40, 0, 15], [20, 6, 18]]) { c.beginPath(); c.arc(cx + a, cy + b, r, 0, 7); c.fill(); } }
    const bx = 40 + (T * 32) % 900, flap = Math.sin(T * 9) * 6; c.strokeStyle = '#4A5A66'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 11, 300 - flap + Math.sin(T) * 14); c.quadraticCurveTo(bx - 4, 296 + Math.sin(T) * 14, bx, 303 + Math.sin(T) * 14); c.quadraticCurveTo(bx + 4, 296 + Math.sin(T) * 14, bx + 11, 300 - flap + Math.sin(T) * 14); c.stroke();
    c.restore();
    c.fillStyle = '#F7E8C8'; c.fillRect(165, 164, 12, 352); c.fillRect(60, 334, 222, 12); c.fillStyle = '#FFF8E6'; c.fillRect(28, 520, 286, 20); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(28, 540, 286, 5);
    // Utensils on the rail, clear of the titles in the middle
    [40, 116, 194, 272, 1328, 1406, 1484, 1560].forEach((x, i) => { c.save(); c.translate(x, 14); c.rotate(Math.sin(T * 1.1 + i * 1.3) * .05); UTENSILS[(i * 2 + (i > 3 ? 1 : 0)) % 5](c); c.restore(); });
    // Flour dust in the sunbeam
    c.fillStyle = '#FFF6DC'; for (let i = 0; i < 26; i++) { const p = ((i * .137 + T * .012 * (1 + i % 3)) % 1), x = 330 + (i * 83) % 620 + Math.sin(T * .5 + i) * 20, y = 740 - p * 520; c.globalAlpha = .28 * Math.sin(p * Math.PI); c.beginPath(); c.arc(x, y, 1.5 + i % 3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }

  // A player: a cupcake, with (x, y) at the middle of its icing and r about half its width. dim is a
  // plain bun, still in the works.
  function token(c, x, y, r, col, on = 1, dim = false) {
    c.save(); c.translate(x, y + r * .6); c.scale(r / 16, r / 16);
    c.fillStyle = 'rgba(40,15,20,.28)'; c.beginPath(); c.ellipse(0, 22, 20, 4, 0, 0, 7); c.fill();
    c.fillStyle = dim ? '#B98A5A' : '#D98E4A'; c.beginPath(); c.ellipse(0, 2, 18, dim ? 11 : 8, 0, 0, 7); c.fill();
    const wrap = dim ? '#8C98A2' : shade(col, -.28); c.fillStyle = wrap; c.beginPath(); c.moveTo(-17, 2); c.lineTo(17, 2); c.lineTo(12.5, 22); c.lineTo(-12.5, 22); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.8; for (const d of [-2, -1, 0, 1, 2]) { c.beginPath(); c.moveTo(d * 6.4, 4); c.lineTo(d * 4.8, 21); c.stroke(); }
    if (!dim) {
      const lift = (on - .8) * 6;
      for (const [dy, rx, ry, a] of [[0, 19, 8.5, -.1], [-9 - lift * .3, 14.5, 7.5, .06], [-17 - lift * .6, 9, 6.5, .2]]) { c.fillStyle = shade(col, a); c.beginPath(); c.ellipse(0, dy, rx, ry, -.08, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-8, -9, 4.5, 2, -.5, 0, 7); c.fill();
      const cy = -26 - lift; c.fillStyle = '#C81E46'; c.beginPath(); c.arc(0, cy, 5.5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(-1.8, cy - 1.8, 1.6, 0, 7); c.fill();
      c.strokeStyle = '#5B7A2E'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, cy - 5); c.quadraticCurveTo(2, cy - 11, 6, cy - 12); c.stroke();
    }
    c.restore();
  }
  // The cupcakes stand on a long wooden board
  function row(c, n, at) {
    const [x0, y0] = at(0), [x1] = at(n - 1), y = y0 + 42;
    c.fillStyle = 'rgba(60,25,10,.35)'; rr(c, x0 - 82, y + 3, x1 - x0 + 164, 20, 10); c.fill();
    c.fillStyle = '#8A5A2B'; rr(c, x0 - 82, y - 6, x1 - x0 + 164, 20, 10); c.fill();
    c.fillStyle = '#F0C48A'; rr(c, x0 - 82, y - 10, x1 - x0 + 164, 17, 9); c.fill();
  }
  // The timer: an enamel dial that winds down to zero, standing on (x, y). It shakes near the end.
  function timer(c, x, y, left, p, T) {
    const R = 62, late = left < 10000, cy = y - R + 4;
    c.save();
    c.fillStyle = 'rgba(30,10,20,.35)'; c.beginPath(); c.ellipse(x, y + 12, 62, 11, 0, 0, 7); c.fill();
    c.translate(x, cy); if (late && left > 0) c.rotate(Math.sin(T * 38) * .035);
    c.fillStyle = '#8E1F42'; for (const s of [-1, 1]) { c.save(); c.rotate(s * .5); rr(c, -9, R - 12, 18, 24, 7); c.fill(); c.restore(); }
    c.fillStyle = '#C9D6DC'; rr(c, -11, -R - 17, 22, 18, 6); c.fill(); c.fillStyle = '#F4F9FB'; rr(c, -19, -R - 24, 38, 12, 6); c.fill();
    c.fillStyle = '#A82A4E'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.fillStyle = BERRY; c.beginPath(); c.arc(-2, -3, R - 3, 0, 7); c.fill();
    c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, R - 11, 0, 7); c.fill();
    // Time left as a wedge, with minute ticks
    c.fillStyle = late ? '#FF9C8A' : '#FFD979'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.fill();
    c.strokeStyle = INK; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = i % 3 ? 5 : 9; c.lineWidth = i % 3 ? 2 : 3.5; c.beginPath(); c.moveTo(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14)); c.lineTo(Math.cos(a) * (R - 14 - q), Math.sin(a) * (R - 14 - q)); c.stroke(); }
    c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, 31, 0, 7); c.fill();
    text(c, Math.ceil(left / 1000), 0, 15, 40, late ? '#C4302B' : INK, { max: 54 });
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, R - 6, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
    c.restore();
  }
  // A player in the lobby's list
  function chip(c, colour) { token(c, 0, 8, 14, colour); }
  function title(c, T) {
    text(c, 'BAKE OFF', 0, 0, 124, BUTTER, { stroke: [PLUM, 20] });
    [[-390, -.12, '#F48CC0'], [390, .12, '#4FB3E8']].forEach(([x, a, col], i) => { c.save(); c.translate(x, -42 + Math.sin(T * 1.8 + i * 2) * 5); c.rotate(a + Math.sin(T * 1.3 + i) * .05); token(c, 0, -10, 38, col, 1); c.restore(); });
  }
  // The theme's own reaction: a slice of cake
  const icons = { cake(c) {
    c.fillStyle = '#F3C98B'; c.beginPath(); c.moveTo(-22, -4); c.lineTo(22, -10); c.lineTo(22, 16); c.lineTo(-22, 20); c.closePath(); c.fill();
    c.fillStyle = '#D63E66'; c.beginPath(); c.moveTo(-22, 6); c.lineTo(22, 1); c.lineTo(22, 6); c.lineTo(-22, 11); c.closePath(); c.fill();
    c.fillStyle = '#FFF6E4'; c.beginPath(); c.moveTo(-22, -4); c.quadraticCurveTo(2, -26, 22, -18); c.lineTo(22, -8); c.lineTo(-22, -1); c.closePath(); c.fill();
    c.fillStyle = '#C81E46'; c.beginPath(); c.arc(9, -22, 6, 0, 7); c.fill();
  } };
  // VS on a jam biscuit
  function versus(c) {
    const ring = (r, bump, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, q = r + bump * Math.cos(a * 14); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); };
    c.save(); c.translate(3, 6); ring(62, 4, 'rgba(40,10,30,.35)'); c.restore();
    ring(62, 4, '#B97A3C'); ring(58, 4, '#F0C684');
    c.fillStyle = '#A81F45'; c.beginPath(); c.arc(0, 0, 44, 0, 7); c.fill(); c.fillStyle = BERRY; c.beginPath(); c.arc(-1, -2, 41, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(-16, -22, 13, 6, -.5, 0, 7); c.fill();
  }
  // A tie: Grandma's pie lands on the winner. a counts seconds from the landing, negative on the way down.
  const castingSounds = () => { Sound.play('drumroll'); Sound.play('splat', 1.35); Sound.play('chime', 1.6); };
  function casting(c, a) {
    // Filling flies on impact
    if (a > 0 && a < .9) for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2 + .3, d = 96 + a * 260 * (.6 + (i % 3) * .3); c.globalAlpha = 1 - a / .9; c.fillStyle = i % 2 ? '#8E2A6B' : '#F0C684'; c.beginPath(); c.arc(Math.cos(an) * d, Math.sin(an) * d + a * a * 160, 9 - (i % 3) * 2, 0, 7); c.fill(); }
    if (a > 0) c.globalAlpha = 1;
    c.fillStyle = 'rgba(30,5,20,.4)'; c.beginPath(); c.arc(6, 12, 104, 0, 7); c.fill();
    c.fillStyle = '#AFC4CE'; c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fill();
    c.fillStyle = '#B97A3C'; c.beginPath(); for (let i = 0; i <= 80; i++) { const an = i / 80 * Math.PI * 2, r = 96 + 5 * Math.cos(an * 20); c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.fill();
    c.fillStyle = '#8E2A6B'; c.beginPath(); c.arc(0, 0, 80, 0, 7); c.fill();
    // Lattice, and a pastry plaque
    c.save(); c.beginPath(); c.arc(0, 0, 82, 0, 7); c.clip(); c.lineWidth = 15;
    for (const [col, off] of [['#C98B4A', 2], ['#F0C684', 0]]) { c.strokeStyle = col; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 34 - 90, -90 + off); c.lineTo(i * 34 + 90, 90 + off); c.moveTo(i * 34 + 90, -90 + off); c.lineTo(i * 34 - 90, 90 + off); c.stroke(); } }
    c.restore();
    c.fillStyle = '#B97A3C'; rr(c, -88, -31, 176, 68, 18); c.fill(); c.fillStyle = '#FBDDA6'; rr(c, -85, -34, 170, 64, 16); c.fill();
    text(c, "GRANDMA'S", 0, -4, 27, PLUM, { max: 156 }); text(c, 'PICK', 0, 23, 27, BERRY);
    c.globalAlpha *= .8; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 5; c.lineCap = 'round';
    if (a > 0) for (const d of [-34, 0, 34]) { c.beginPath(); c.moveTo(d, -112); c.bezierCurveTo(d - 12, -126, d + 12, -138, d, -152 - Math.sin(a * 5 + d) * 5); c.stroke(); }
  }

  const ring = (cx, cy, r, n = 30) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); } return p; };
  Theme.add('classic', {
    col: { cream: CREAM, accent: BERRY, gold: BUTTER, ink: INK, go: TANG, stroke: PLUM, sub: '#FFE9BE', muted: '#7A5A66', unlit: '#E6D3C2', soft: '#D8C2CE', dark: 'rgba(74,27,56,.92)', dark2: 'rgba(74,27,56,.92)', entry: 'rgba(84,34,66,.95)', crowned: 'rgba(84,34,66,.96)', steps: [BERRY, '#2B7DA6', TANG, '#7A5AA6'], champion: '#B5610F', glow: '255,214,90', before: '#12303F', small: 'rgba(255,246,228,.7)' },
    players: PLAYERS, room, alive, token, row, timer, chip, title, icons, versus, casting, castingSounds,
    // The drawings on the how-to screens: a very pleased duck, a cherry, and an iced cat
    demo: {
      ornament: { ops: [{ k: 's', c: 2, w: 60, p: ring(330, 190, 90) }, { k: 'f', c: 2, x: 330, y: 190 }, { k: 's', c: 2, w: 60, p: [120, 330, 160, 460, 300, 510, 440, 470, 470, 370, 330, 330, 200, 370, 120, 330] }, { k: 'f', c: 2, x: 300, y: 420 }, { k: 's', c: 1, w: 28, p: [450, 190, 505, 205, 450, 222] }, { k: 's', c: 11, w: 28, p: [365, 160, 366, 161] }, { k: 's', c: 1, w: 12, p: [210, 400, 270, 440, 340, 400] }, { k: 's', c: 0, w: 28, p: [270, 285, 330, 305, 390, 285] }] },
      sweater: { ops: [{ k: 's', c: 2, w: 40, p: [130, 260, 210, 60, 280, 250] }, { k: 's', c: 1, w: 120, p: [120, 290, 121, 291] }, { k: 's', c: 1, w: 120, p: [285, 280, 286, 281] }, { k: 's', c: 2, w: 72, p: [230, 70, 300, 60] }, { k: 's', c: 0, w: 40, p: [100, 270, 101, 271] }, { k: 's', c: 0, w: 40, p: [265, 260, 266, 261] }] },
      cookie: { shape: 'cat', ops: [{ k: 's', c: 6, w: 34, p: [190, 150, 191, 151] }, { k: 's', c: 6, w: 34, p: [270, 150, 271, 151] }, { k: 's', c: 1, w: 20, p: [222, 184, 238, 184, 230, 192] }, { k: 's', c: 0, w: 10, p: [150, 180, 195, 190] }, { k: 's', c: 0, w: 10, p: [148, 205, 195, 203] }, { k: 's', c: 0, w: 10, p: [265, 190, 312, 180] }, { k: 's', c: 0, w: 10, p: [265, 203, 312, 205] }, { k: 's', c: 5, w: 34, p: [150, 262, 190, 278, 230, 284, 270, 278, 308, 262] }, { k: 's', c: 4, w: 34, p: [230, 306, 231, 307] }, { k: 'k', w: 40, p: [170, 360, 230, 420, 290, 360] }] },
    },
  });
})();
