// The Christmas TV: a cosy living room at night, with fairy lights and snow at the window. Players
// are bulbs on a string and the timer is a candle burning down.
(() => {
  const { rr } = window.Art, { text } = window.Scene;
  const CREAM = '#FFF6E4', RED = '#C8102E', GOLD = '#F2C230', INK = '#2A1A10', GREEN = '#2E8B57';
  const PLAYERS = ['#FF4D4D', '#FFD23F', '#4DD87A', '#5AB4FF', '#FF8AD8', '#FF9A3C', '#B48CFF', '#7EF0E0', '#FFFFFF', '#FFB3B3', '#C8FF6B', '#9AD0FF'];

  function room(x) {
    const g = x.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#3A1418'); g.addColorStop(1, '#5A1E22');
    x.fillStyle = g; x.fillRect(0, 0, 1600, 900);
    x.fillStyle = 'rgba(255,220,180,.04)';
    for (let i = 0; i < 1600; i += 64) x.fillRect(i, 0, 26, 760);
    x.fillStyle = 'rgba(255,215,150,.06)';
    for (let yy = 30; yy < 760; yy += 64) for (let xx = (yy / 64 % 2) * 32 + 13; xx < 1600; xx += 64) { x.beginPath(); x.moveTo(xx, yy - 8); x.lineTo(xx + 6, yy); x.lineTo(xx, yy + 8); x.lineTo(xx - 6, yy); x.fill(); }
    // Window with the night outside
    x.fillStyle = '#2A1408'; x.fillRect(46, 150, 250, 380);
    const sky = x.createLinearGradient(0, 160, 0, 520); sky.addColorStop(0, '#0B1A3A'); sky.addColorStop(1, '#25406E');
    x.fillStyle = sky; x.fillRect(60, 164, 222, 352);
    x.fillStyle = '#E8F0FF'; x.beginPath(); x.moveTo(60, 516); x.quadraticCurveTo(170, 470, 282, 500); x.lineTo(282, 516); x.fill();
    x.fillStyle = '#2A1408'; x.fillRect(165, 164, 12, 352); x.fillRect(60, 334, 222, 12);
    x.fillStyle = '#F0F4FF'; x.fillRect(40, 524, 262, 18);
    // Floor and skirting
    const fl = x.createLinearGradient(0, 760, 0, 900); fl.addColorStop(0, '#5A3420'); fl.addColorStop(1, '#2E1A10');
    x.fillStyle = fl; x.fillRect(0, 760, 1600, 140);
    x.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 1600; i += 180) x.fillRect(i, 760, 4, 140);
    x.fillStyle = '#2A120C'; x.fillRect(0, 748, 1600, 16);
    // Warm glow from the fire, off to the right
    const glow = x.createRadialGradient(1500, 820, 20, 1500, 820, 700); glow.addColorStop(0, 'rgba(255,150,60,.28)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
    x.fillStyle = glow; x.fillRect(0, 0, 1600, 900);
    const vig = x.createRadialGradient(800, 450, 300, 800, 450, 950); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.5)');
    x.fillStyle = vig; x.fillRect(0, 0, 1600, 900);
  }
  // What moves in it, every frame: snow past the window, and a string of lights along the top
  function alive(c, T) {
    c.save(); c.beginPath(); c.rect(60, 164, 222, 340); c.clip(); c.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 40; i++) { const sx = 60 + ((i * 97 + Math.sin(T * .7 + i) * 14) % 222 + 222) % 222, sy = 164 + ((i * 53 + T * (24 + i % 5 * 8)) % 360); c.beginPath(); c.arc(sx, sy, 1.5 + i % 3, 0, 7); c.fill(); }
    c.restore();
    c.save();
    c.strokeStyle = '#1A2A1A'; c.lineWidth = 3; c.beginPath();
    for (let x = -20; x <= 1620; x += 20) { const y = 22 + Math.sin(x / 1600 * Math.PI * 5) * 14; x === -20 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();
    for (let i = 0; i < 34; i++) {
      const x = 20 + i * 48, y = 22 + Math.sin(x / 1600 * Math.PI * 5) * 14 + 10, col = PLAYERS[i % 5], on = .55 + .45 * Math.sin(T * 2.2 + i * 1.7);
      token(c, x, y, 8, col, on);
    }
    c.restore();
  }
  // A player: a bulb hanging from (x, y), lit when they've finished this step
  function token(c, x, y, r, col, on = 1, dim = false) {
    if (!dim) { const g = c.createRadialGradient(x, y + r, 0, x, y + r, r * 4.5); g.addColorStop(0, col + Math.round(on * 120).toString(16).padStart(2, '0')); g.addColorStop(1, col + '00'); c.fillStyle = g; c.beginPath(); c.arc(x, y + r, r * 4.5, 0, 7); c.fill(); }
    c.fillStyle = '#3A3A3A'; c.fillRect(x - r * .45, y - r * .7, r * .9, r * .8);
    c.fillStyle = dim ? '#4A4A52' : col; c.globalAlpha = dim ? 1 : .6 + .4 * on;
    c.beginPath(); c.ellipse(x, y + r * .9, r * .75, r * 1.1, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * .25, y + r * .5, r * .18, r * .35, 0, 0, 7); c.fill();
  }
  // The string the bulbs hang from: at(i) gives each one's place
  function row(c, n, at) {
    c.strokeStyle = '#1A2A1A'; c.lineWidth = 3; c.beginPath();
    for (let i = -1; i <= n; i++) { const [x, y] = at(i); i === -1 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();
  }
  // The timer: a candle burning down, with the seconds on its holder
  function timer(c, x, y, left, p, T) {
    const h = 30 + 190 * p;
    c.save();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + 12, 80, 16, 0, 0, 7); c.fill();
    const wax = c.createLinearGradient(x - 30, 0, x + 30, 0); wax.addColorStop(0, '#C9B9A0'); wax.addColorStop(.4, '#FFF6E4'); wax.addColorStop(1, '#D8C8B0');
    c.fillStyle = p < .2 ? '#FFDFDF' : '#FFF6E4'; c.fillStyle = wax; c.fillRect(x - 30, y - h, 60, h);
    c.fillStyle = '#F3E6CF'; c.beginPath(); c.ellipse(x, y - h, 30, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#FFF6E4'; c.beginPath(); c.moveTo(x + 14, y - h); c.quadraticCurveTo(x + 20, y - h + 30, x + 16, y - h + 46); c.lineTo(x + 24, y - h + 4); c.fill();
    c.strokeStyle = '#2A1A10'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + 1, y - h - 12); c.stroke();
    const fy = y - h - 14, flick = Math.sin(T * 17) * 2 + Math.sin(T * 7.3) * 2;
    const g = c.createRadialGradient(x, fy - 10, 2, x, fy - 10, 90); g.addColorStop(0, 'rgba(255,200,90,.5)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, fy - 10, 90, 0, 7); c.fill();
    c.fillStyle = '#FFB13B'; c.beginPath(); c.moveTo(x - 10, fy); c.quadraticCurveTo(x - 12 + flick, fy - 26, x + flick, fy - 40); c.quadraticCurveTo(x + 12 + flick, fy - 24, x + 10, fy); c.closePath(); c.fill();
    c.fillStyle = '#FFF3B0'; c.beginPath(); c.ellipse(x + flick * .3, fy - 10, 4.5, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#B8860B'; c.beginPath(); c.ellipse(x, y, 70, 16, 0, 0, 7); c.fill();
    c.fillStyle = '#E3B341'; c.beginPath(); c.ellipse(x, y - 5, 64, 13, 0, 0, 7); c.fill();
    text(c, Math.ceil(left / 1000), x, y + 54, 44, left < 10000 ? '#FF6B6B' : CREAM, { stroke: [INK, 8] });
    c.restore();
  }
  // A player in the lobby's list: a bauble
  function chip(c, colour) {
    c.fillStyle = colour; c.beginPath(); c.arc(0, 18, 16, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-5, 13, 5, 0, 7); c.fill();
    c.fillStyle = '#E3B341'; c.fillRect(-6, -2, 12, 7);
  }
  function title(c) {
    text(c, 'TREE TOPPER', 0, 0, 118, GOLD, { stroke: ['#6E0A16', 18] });
  }
  // The theme's own reaction
  const icons = { snow(c) {c.strokeStyle = '#E8F6FF'; c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, -22); c.lineTo(0, 22); c.moveTo(-7, -15); c.lineTo(0, -9); c.lineTo(7, -15); c.moveTo(-7, 15); c.lineTo(0, 9); c.lineTo(7, 15); c.stroke(); c.restore(); } } };
  function versus(c) {
    c.fillStyle = RED; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-18, -20, 16, 0, 7); c.fill();
    c.fillStyle = '#E3B341'; c.fillRect(-16, -72, 32, 18);
  }
  // A tie: Santa's wax seal drops from the sky and stamps the winner. a counts seconds from the drop.
  const castingSounds = () => { Sound.play('step'); Sound.play('crunch', 1.35); Sound.play('chime', 1.5); };
  function casting(c, a) {
    const star = window.TV.star;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(6, 10, 96, 0, 7); c.fill();
    c.fillStyle = '#A50E22'; c.beginPath();
    for (let i = 0; i <= 40; i++) { const an = i / 40 * Math.PI * 2, r = 96 + Math.sin(an * 7) * 6 + Math.sin(an * 3) * 4; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    c.fill();
    c.fillStyle = '#C8102E'; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill();
    c.strokeStyle = '#7E0A1D'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.stroke();
    star(0, -6, 34, GOLD);
    text(c, "SANTA'S", 0, 40, 22, CREAM); text(c, 'PICK', 0, 62, 22, CREAM);
    c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(-36, -46, 22, 10, -.6, 0, 7); c.fill();
  }

  Theme.add('christmas', {
    col: { cream: CREAM, accent: RED, gold: GOLD, ink: INK, go: GREEN, stroke: '#6E0A16', sub: '#F7D9A8', muted: '#6E5A44', unlit: '#B9A890', soft: '#B9C7B5', dark: 'rgba(10,30,20,.82)', dark2: 'rgba(10,30,20,.85)', entry: 'rgba(14,34,25,.88)', crowned: 'rgba(14,34,25,.9)', steps: [RED, '#1D3E8A', GREEN, '#B8860B'], champion: '#B8860B', glow: '255,220,110', before: '#0C1712', small: 'rgba(255,246,228,.55)' },
    players: PLAYERS, room, alive, token, row, timer, chip, title, icons, versus, casting, castingSounds,
    // The drawings on the how-to screens
    demo: {
      ornament: { ops: [{ k: 's', c: 6, w: 28, p: ring(300, 330, 200) }, { k: 'f', c: 6, x: 300, y: 330 }, { k: 's', c: 2, w: 28, p: [110, 300, 200, 250, 300, 300, 400, 250, 490, 300] }, { k: 's', c: 10, w: 12, p: [150, 420, 250, 400, 350, 420, 450, 400] }] },
      sweater: { ops: [{ k: 's', c: 0, w: 40, p: [200, 40, 200, 360] }, { k: 's', c: 0, w: 40, p: [60, 200, 340, 200] }, { k: 's', c: 0, w: 40, p: [90, 90, 310, 310] }, { k: 's', c: 0, w: 40, p: [310, 90, 90, 310] }] },
      cookie: { shape: 'person', ops: [{ k: 's', c: 0, w: 20, p: [130, 260, 160, 240, 190, 260, 220, 240] }, { k: 's', c: 0, w: 20, p: [280, 260, 310, 240, 340, 260, 370, 240] }, { k: 's', c: 2, w: 34, p: [220, 90, 221, 91] }, { k: 's', c: 2, w: 34, p: [280, 90, 281, 91] }, { k: 's', c: 0, w: 10, p: [215, 140, 250, 160, 285, 140] }, { k: 'k', w: 40, p: [220, 220, 250, 330, 280, 220] }] },
    },
  });

  function ring(cx, cy, r, n = 30) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); } return p; }
})();
