// Sleighguard: the drawings. Plain canvas paths, no images, shared by the TV and the phones.
// Every draw function draws around (0, 0) at the size the TV stage uses; callers translate and scale.
(() => {
  const TAU = Math.PI * 2;

  // Eight elves, each with their own colours and hat, so nobody mixes themselves up on the TV
  const OUTFITS = [
    { name: 'Cranberry', coat: '#D62839', dark: '#8E1424', hat: '#1F8A4C', pom: '#FFFFFF', hatStyle: 'pointy' },
    { name: 'Evergreen', coat: '#1FA35A', dark: '#106236', hat: '#D62839', pom: '#FFD84A', hatStyle: 'bell' },
    { name: 'Frostbite', coat: '#2D8CFF', dark: '#1550A8', hat: '#CFEBFF', pom: '#2D8CFF', hatStyle: 'beanie' },
    { name: 'Gingersnap', coat: '#F07F1F', dark: '#A04E0C', hat: '#6E3D17', pom: '#FFE2B0', hatStyle: 'floppy' },
    { name: 'Sugarplum', coat: '#9B4DDB', dark: '#5E2491', hat: '#FF8FDA', pom: '#FFFFFF', hatStyle: 'curl' },
    { name: 'Goldie', coat: '#F4C430', dark: '#A77F0A', hat: '#7B3FA0', pom: '#F4C430', hatStyle: 'crown' },
    { name: 'Peppermint', coat: '#F4F4F4', dark: '#B9B9B9', hat: '#E0303A', pom: '#FFFFFF', hatStyle: 'striped', stripes: '#E0303A' },
    { name: 'Midnight', coat: '#2B3A4F', dark: '#141C27', hat: '#1E2A39', pom: '#31E1F7', hatStyle: 'helmet' },
  ];
  const PRESENT_NAMES = ['Triple Tinsel', 'Snow Globe Shield', 'Jingle Bomb', 'Milk & Cookies'];

  function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
  function line(c, pts, w, col, cap = 'round') {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap; c.lineJoin = 'round'; c.stroke();
  }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // ---------- an elf commando on a reindeer, facing right. (0,0) is the reindeer's heart (the hitbox) ----------
  function drawRider(c, o, t, opts = {}) {
    const fit = typeof o === 'number' ? OUTFITS[o % OUTFITS.length] : o;
    const gallop = opts.still ? 0 : t * 11;
    c.save();
    // legs
    const leg = (x, ph, back) => {
      const a = Math.sin(gallop + ph) * 0.55 + (back ? 0.15 : -0.1);
      const kx = x + Math.sin(a) * 13, ky = 20 + Math.cos(a) * 12;
      const fx = kx + Math.sin(a * 1.6 + (back ? 0.4 : -0.4)) * 12, fy = ky + 13;
      line(c, [x, 12, kx, ky, fx, fy], 7, back ? '#6E4220' : '#7D4C25');
      line(c, [fx, fy, fx + 3, fy + 2], 7, '#2A1A10');
    };
    leg(-30, 2.2, true); leg(16, 0.4, false);
    // tail
    ell(c, -44, -2, 7, 5, -0.5); c.fillStyle = '#F2E6D3'; c.fill();
    // scarf tail flapping behind the neck
    c.beginPath(); c.moveTo(24, -6);
    c.quadraticCurveTo(6, -2 + Math.sin(t * 9) * 5, -10, 2 + Math.sin(t * 9 + 1) * 7);
    c.lineTo(-8, 9 + Math.sin(t * 9 + 1) * 7); c.quadraticCurveTo(8, 6, 26, 2); c.closePath();
    c.fillStyle = fit.hat === '#1E2A39' ? fit.pom : fit.hat; c.fill();
    // body
    ell(c, -6, 6, 40, 18); c.fillStyle = '#8F5A2C'; c.fill();
    ell(c, -4, 14, 30, 9); c.fillStyle = '#C99868'; c.fill();
    // neck and head
    c.beginPath(); c.moveTo(16, -6); c.quadraticCurveTo(30, -14, 40, -24); c.lineTo(48, -14); c.quadraticCurveTo(38, 2, 26, 10); c.closePath();
    c.fillStyle = '#8F5A2C'; c.fill();
    // antlers
    c.save(); c.lineWidth = 4; c.strokeStyle = '#EBD6A9'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(40, -30); c.quadraticCurveTo(34, -46, 22, -52); c.moveTo(34, -42); c.lineTo(42, -52); c.moveTo(27, -49); c.lineTo(28, -59);
    c.moveTo(44, -30); c.quadraticCurveTo(46, -44, 40, -56); c.moveTo(45, -42); c.lineTo(52, -48); c.stroke(); c.restore();
    ell(c, 46, -24, 15, 11, 0.25); c.fillStyle = '#9A6332'; c.fill();
    ell(c, 59, -18, 10, 7.5, 0.2); c.fillStyle = '#C99868'; c.fill();
    circ(c, 67, -20, 4.5); c.fillStyle = '#2A1810'; c.fill();
    ell(c, 35, -30, 7, 4, -0.7); c.fillStyle = '#7D4C25'; c.fill();
    circ(c, 49, -28, 2.6); c.fillStyle = '#1A0F08'; c.fill();
    circ(c, 49.8, -28.8, 0.9); c.fillStyle = '#fff'; c.fill();
    // scarf knot
    ell(c, 27, -4, 8, 10, 0.5); c.fillStyle = fit.hat === '#1E2A39' ? fit.pom : fit.hat; c.fill();
    leg(-22, 0.1, true); leg(24, 2.6, false);
    // saddle blanket
    c.beginPath(); c.moveTo(-28, -10); c.quadraticCurveTo(-8, -18, 12, -10); c.lineTo(8, 8); c.quadraticCurveTo(-8, 12, -24, 8); c.closePath();
    c.fillStyle = fit.dark; c.fill();
    line(c, [-26, 6, -8, 10, 9, 6], 2.5, '#FFD84A');

    // the elf
    const bob = opts.still ? 0 : Math.sin(gallop * 2) * 1.5;
    c.translate(0, bob);
    // boot dangling on this side
    line(c, [-6, -6, -2, 8], 8, fit.dark);
    ell(c, 2, 10, 7, 4.5); c.fillStyle = '#3A2414'; c.fill();
    // tunic
    c.beginPath(); c.moveTo(-20, -8); c.lineTo(6, -8); c.lineTo(2, -38); c.lineTo(-14, -38); c.closePath();
    c.fillStyle = fit.coat; c.fill();
    if (fit.stripes) {
      c.save(); c.clip();
      for (let i = -3; i < 4; i++) line(c, [-24, -40 + i * 10, 10, -24 + i * 10], 4, fit.stripes);
      c.restore();
    }
    line(c, [-20, -8, 6, -8], 4, '#FFFFFF');
    line(c, [-17, -18, 4, -18], 4, '#222');
    c.fillStyle = '#FFD84A'; c.fillRect(-8, -20.5, 5, 5);
    // head
    circ(c, -6, -48, 11); c.fillStyle = '#F7CBA4'; c.fill();
    c.beginPath(); c.moveTo(-14, -50); c.lineTo(-25, -58); c.lineTo(-13, -44); c.closePath(); c.fillStyle = '#F2B98E'; c.fill();
    circ(c, 0, -49, 1.8); c.fillStyle = '#1A1A1A'; c.fill();
    circ(c, -1, -44, 2.8); c.fillStyle = 'rgba(240,110,110,.55)'; c.fill();
    line(c, [-1, -41, 3, -42], 1.6, '#8A3A2A');
    drawHat(c, fit, t);
    // arm and candy-cane blaster
    line(c, [-6, -32, 8, -26], 6, fit.coat === '#F4F4F4' ? '#E0303A' : fit.dark);
    c.save(); c.translate(6, -27);
    roundRect(c, 0, -4, 32, 8, 3); c.fillStyle = '#FFFFFF'; c.fill();
    c.save(); c.clip(); for (let i = 0; i < 6; i++) line(c, [i * 7 - 2, 6, i * 7 + 4, -6], 3.2, '#E0303A'); c.restore();
    roundRect(c, 28, -5.5, 8, 11, 2); c.fillStyle = '#FFD84A'; c.fill();
    c.restore();
    circ(c, 8, -26, 4); c.fillStyle = '#F7CBA4'; c.fill();
    c.restore();
  }

  function drawHat(c, fit, t) {
    const sway = Math.sin(t * 4) * 0.08;
    c.save(); c.translate(-6, -56);
    if (fit.hatStyle === 'beanie') {
      c.beginPath(); c.arc(0, 2, 12.5, Math.PI, 0); c.closePath(); c.fillStyle = fit.hat; c.fill();
      line(c, [-12, 2, 12, 2], 4, '#FFFFFF'); line(c, [-10, 3, -12, 14], 4, fit.hat);
      circ(c, 0, -11, 4.5); c.fillStyle = fit.pom; c.fill();
    } else if (fit.hatStyle === 'helmet') {
      c.beginPath(); c.arc(0, 3, 13.5, Math.PI, 0); c.closePath(); c.fillStyle = fit.hat; c.fill();
      roundRect(c, -2, -1, 14, 6, 3); c.fillStyle = fit.pom; c.fill();
      c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(2, 0, 3, 2);
      line(c, [-6, -9, -12, -18], 2, '#888'); circ(c, -12, -19, 2.5); c.fillStyle = fit.pom; c.fill();
    } else if (fit.hatStyle === 'crown') {
      c.beginPath(); c.moveTo(-11, 2); c.lineTo(-12, -12); c.lineTo(-6, -5); c.lineTo(0, -15); c.lineTo(6, -5); c.lineTo(12, -12); c.lineTo(11, 2); c.closePath();
      c.fillStyle = fit.pom; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#A77F0A'; c.stroke();
      circ(c, 0, -3, 2.5); c.fillStyle = fit.hat; c.fill();
      line(c, [-12, 2, 12, 2], 4, fit.hat);
    } else {
      c.rotate(sway);
      const tall = fit.hatStyle === 'curl' ? 34 : fit.hatStyle === 'floppy' ? 22 : 28;
      const back = fit.hatStyle === 'floppy' ? -26 : -16;
      c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(-6, -tall * 0.7, back, -tall); c.quadraticCurveTo(2, -tall * 0.5, 12, 2); c.closePath();
      c.fillStyle = fit.hat; c.fill();
      if (fit.hatStyle === 'striped') { c.save(); c.clip(); for (let i = 0; i < 5; i++) line(c, [-16, -4 - i * 8, 14, -10 - i * 8], 3.5, '#FFFFFF'); c.restore(); }
      line(c, [-13, 1, 13, 1], 5, '#FFFFFF');
      if (fit.hatStyle === 'curl') { line(c, [back, -tall, back - 8, -tall + 3, back - 9, -tall + 10], 3.5, fit.hat); circ(c, back - 9, -tall + 12, 4); }
      else if (fit.hatStyle === 'bell') { circ(c, back, -tall, 5.5); c.fillStyle = '#FFD84A'; c.fill(); circ(c, back, -tall + 2.5, 1.5); c.fillStyle = '#7A5A00'; c.fill(); c.beginPath(); }
      else circ(c, back, -tall, 5);
      c.fillStyle = fit.pom; c.fill();
    }
    c.restore();
  }

  // ---------- Santa's sleigh, rocket-boosted (every reindeer is out on escort duty) ----------
  function drawSleigh(c, t, opts = {}) {
    const hp = opts.hp ?? 1;
    c.save();
    // booster flame
    const fl = 1 + Math.sin(t * 40) * 0.15 + Math.sin(t * 23) * 0.1;
    if (!opts.noFlame) {
      const g = c.createLinearGradient(-120, 0, -200, 0);
      g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.35, 'rgba(255,170,40,.95)'); g.addColorStop(1, 'rgba(255,60,20,0)');
      c.beginPath(); c.moveTo(-118, -11); c.quadraticCurveTo(-150, -14 * fl, -120 - 80 * fl, 0); c.quadraticCurveTo(-150, 14 * fl, -118, 11); c.closePath();
      c.fillStyle = g; c.fill();
    }
    // booster: a candy-cane rocket under the back of the sleigh
    roundRect(c, -122, -13, 44, 26, 10); c.fillStyle = '#FFFFFF'; c.fill();
    c.save(); c.clip(); for (let i = 0; i < 7; i++) line(c, [-130 + i * 9, 16, -118 + i * 9, -16], 4.5, '#D62839'); c.restore();
    roundRect(c, -126, -10, 8, 20, 3); c.fillStyle = '#5B5B66'; c.fill();
    // sack of presents
    ell(c, -58, -42, 30, 26, -0.3); c.fillStyle = '#8A5A36'; c.fill();
    const box = (x, y, w, col, rib) => { c.fillStyle = col; c.fillRect(x, y, w, w); c.fillStyle = rib; c.fillRect(x + w / 2 - 2, y, 4, w); c.fillRect(x, y + w / 2 - 2, w, 4); };
    box(-78, -76, 18, '#2D8CFF', '#FFD84A'); box(-60, -82, 22, '#1FA35A', '#D62839'); box(-42, -72, 16, '#9B4DDB', '#FFFFFF');
    line(c, [-80, -58, -36, -60], 5, '#6A4226');
    // Santa
    ell(c, 12, -36, 26, 24); c.fillStyle = '#D62839'; c.fill();
    line(c, [-8, -22, 34, -22], 6, '#FFFFFF');
    circ(c, 20, -70, 15); c.fillStyle = '#F7CBA4'; c.fill();
    // beard and moustache
    c.beginPath(); c.moveTo(6, -70); c.quadraticCurveTo(4, -40, 22, -34); c.quadraticCurveTo(40, -42, 36, -68); c.quadraticCurveTo(22, -58, 6, -70); c.fillStyle = '#FFFFFF'; c.fill();
    ell(c, 27, -63, 9, 4.5, -0.15); c.fill();
    circ(c, 31, -67, 3.6); c.fillStyle = '#F08A8A'; c.fill();
    if (opts.dead) { line(c, [21, -76, 27, -71], 2, '#222'); line(c, [27, -76, 21, -71], 2, '#222'); }
    else if (opts.wince) { line(c, [21, -74, 27, -72], 2.4, '#222'); }
    else { circ(c, 25, -74, 2); c.fillStyle = '#222'; c.fill(); }
    line(c, [17, -80, 27, -80], 2.4, '#FFFFFF');
    // hat
    c.save(); c.translate(18, -82); c.rotate(Math.sin(t * 3) * 0.06);
    c.beginPath(); c.moveTo(-16, 2); c.quadraticCurveTo(-8, -26, -34, -22); c.quadraticCurveTo(-10, -10, 16, 2); c.closePath(); c.fillStyle = '#D62839'; c.fill();
    line(c, [-17, 1, 17, 1], 7, '#FFFFFF'); circ(c, -35, -21, 6); c.fillStyle = '#FFFFFF'; c.fill();
    c.restore();
    // waving mitten
    const wave = opts.wave ? Math.sin(t * 10) * 0.6 : 0.2;
    c.save(); c.translate(32, -44); c.rotate(-1.1 + wave);
    line(c, [0, 0, 22, 0], 9, '#D62839'); circ(c, 25, 0, 6); c.fillStyle = '#1F8A4C'; c.fill();
    c.restore();
    // sleigh body
    c.beginPath(); c.moveTo(-86, -26); c.lineTo(-90, 16); c.quadraticCurveTo(-60, 30, 40, 28);
    c.quadraticCurveTo(76, 26, 84, -6); c.quadraticCurveTo(90, -30, 72, -34); c.quadraticCurveTo(62, -32, 66, -20); c.quadraticCurveTo(50, -10, 30, -10); c.lineTo(-40, -14); c.closePath();
    const bg = c.createLinearGradient(0, -30, 0, 30); bg.addColorStop(0, hp < 0.3 ? '#9A2A2A' : '#E0303A'); bg.addColorStop(1, hp < 0.3 ? '#4A0E0E' : '#8E1424');
    c.fillStyle = bg; c.fill(); c.lineWidth = 4; c.strokeStyle = '#FFD84A'; c.stroke();
    c.beginPath(); c.moveTo(-70, 6); c.quadraticCurveTo(-20, 0, 30, 8); c.lineWidth = 2.5; c.stroke();
    // runners
    c.beginPath(); c.moveTo(-84, 44); c.lineTo(70, 44); c.quadraticCurveTo(100, 44, 98, 20); c.quadraticCurveTo(96, 8, 86, 12);
    c.lineWidth = 5; c.strokeStyle = '#E8B923'; c.lineCap = 'round'; c.stroke();
    line(c, [-56, 28, -56, 44], 4, '#E8B923'); line(c, [28, 28, 28, 44], 4, '#E8B923');
    if (opts.hurt) { ell(c, 0, 0, 100, 60); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); }
    c.restore();
  }

  // ---------- the Coal Baron's crew ----------
  function drawImp(c, t, flash) {
    c.save();
    const flap = Math.sin(t * 16) * 0.5;
    const wing = (s) => {
      c.save(); c.scale(s, 1); c.translate(10, -12); c.rotate(-0.4 + flap * s);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, -24, 30, -16); c.quadraticCurveTo(24, -10, 26, -4); c.quadraticCurveTo(16, -6, 14, 2); c.closePath();
      c.fillStyle = '#4B2A5E'; c.fill(); c.restore();
    };
    wing(1); wing(-1);
    c.beginPath(); c.moveTo(-20, -6); c.lineTo(-10, -22); c.lineTo(6, -24); c.lineTo(20, -12); c.lineTo(22, 6); c.lineTo(10, 20); c.lineTo(-8, 22); c.lineTo(-22, 10); c.closePath();
    c.fillStyle = flash ? '#FFFFFF' : '#26232B'; c.fill();
    line(c, [-12, 12, -4, 4, 2, 10], 2, '#FF7A1A'); line(c, [10, -16, 14, -6], 2, '#FF7A1A');
    line(c, [-8, -22, -12, -32], 3.5, '#26232B'); line(c, [6, -24, 8, -34], 3.5, '#26232B');
    ell(c, -9, -6, 5, 4); c.fillStyle = '#FFE14A'; c.fill(); ell(c, 4, -6, 5, 4); c.fill();
    circ(c, -10, -6, 1.8); c.fillStyle = '#000'; c.fill(); circ(c, 3, -6, 1.8); c.fill();
    line(c, [-15, -12, -5, -9], 2.5, '#FF7A1A'); line(c, [9, -12, -1, -9], 2.5, '#FF7A1A');
    c.beginPath(); c.moveTo(-8, 6); c.lineTo(-4, 9); c.lineTo(0, 6); c.lineTo(4, 9); c.lineTo(7, 6); c.lineWidth = 2; c.strokeStyle = '#FFE14A'; c.stroke();
    c.restore();
  }

  function drawGinger(c, t, state, flash) {
    c.save();
    if (state === 1) c.translate(Math.sin(t * 60) * 2.5, 0);
    if (state >= 1) { circ(c, 0, 0, 32); c.fillStyle = `rgba(255,60,40,${0.25 + 0.2 * Math.sin(t * 20)})`; c.fill(); }
    const col = flash ? '#FFFFFF' : '#B96A2E';
    c.fillStyle = col;
    circ(c, 0, -14, 11); c.fill();
    c.beginPath(); c.moveTo(-8, -6); c.lineTo(8, -6); c.lineTo(10, 6); c.lineTo(22, 2); c.lineTo(22, 10); c.lineTo(10, 12);
    c.lineTo(14, 26); c.lineTo(6, 28); c.lineTo(0, 16); c.lineTo(-6, 28); c.lineTo(-14, 26); c.lineTo(-10, 12); c.lineTo(-22, 10); c.lineTo(-22, 2); c.lineTo(-10, 6); c.closePath(); c.fill();
    c.lineWidth = 2.2; c.strokeStyle = '#FFFFFF'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(19, 2); c.lineTo(19, 10); c.moveTo(-19, 2); c.lineTo(-19, 10); c.moveTo(4, 24); c.lineTo(11, 23); c.moveTo(-4, 24); c.lineTo(-11, 23); c.stroke();
    circ(c, 0, 0, 2.6); c.fillStyle = '#E0303A'; c.fill(); circ(c, 0, 7, 2.6); c.fillStyle = '#1FA35A'; c.fill();
    circ(c, -4, -16, 2); c.fillStyle = '#FFFFFF'; c.fill(); circ(c, 4, -16, 2); c.fill();
    line(c, [-8, -21, -2, -18], 2, '#4A2A10'); line(c, [8, -21, 2, -18], 2, '#4A2A10');
    c.beginPath(); c.arc(0, -8, 4, Math.PI * 1.15, Math.PI * 1.85); c.lineWidth = 2; c.strokeStyle = '#FFFFFF'; c.stroke();
    c.restore();
  }

  function drawSnowman(c, t, flash, firing) {
    c.save();
    // its storm cloud
    c.fillStyle = '#3B4256';
    for (const [x, y, r] of [[-30, 38, 18], [-8, 44, 22], [18, 40, 20], [36, 44, 14], [0, 30, 16]]) { circ(c, x, y + Math.sin(t * 2 + x) * 1.5, r); c.fill(); }
    const snow = flash ? '#FFDADA' : '#F4F8FF';
    circ(c, 0, 14, 26); c.fillStyle = snow; c.fill();
    circ(c, 0, -20, 19); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#B9C8E0'; circ(c, 0, 14, 26); c.stroke(); circ(c, 0, -20, 19); c.stroke();
    // top hat
    c.fillStyle = '#1C1C22'; c.fillRect(-15, -40, 30, 5); c.fillRect(-10, -62, 20, 23);
    c.fillStyle = '#D62839'; c.fillRect(-10, -45, 20, 5);
    // face, looking left
    circ(c, -8, -24, 2.6); c.fillStyle = '#111'; c.fill(); circ(c, 2, -24, 2.6); c.fill();
    line(c, [-13, -30, -4, -27], 2.5, '#111');
    c.beginPath(); c.moveTo(-3, -18); c.lineTo(-24, -15); c.lineTo(-3, -13); c.closePath(); c.fillStyle = '#F07F1F'; c.fill();
    for (let i = 0; i < 5; i++) { circ(c, -10 + i * 4, -8 + Math.abs(i - 2), 1.6); c.fillStyle = '#111'; c.fill(); }
    // scarf
    line(c, [-16, -4, 16, -4], 6, '#2D8CFF'); line(c, [10, -4, 16, 12], 6, '#2D8CFF');
    // snowball cannon
    c.save(); c.translate(-10, 8); c.rotate(firing ? -0.05 : 0.05);
    roundRect(c, -34, -7, 34, 14, 4); c.fillStyle = '#5E6A80'; c.fill();
    roundRect(c, -38, -9, 8, 18, 3); c.fillStyle = '#3E4658'; c.fill();
    c.restore();
    c.restore();
  }

  function drawBauble(c, t, fuse, flash) {
    c.save();
    const urgent = fuse <= 2;
    // spikes
    c.fillStyle = '#C9B037';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + t * 0.8;
      c.beginPath(); c.moveTo(Math.cos(a - 0.12) * 24, Math.sin(a - 0.12) * 24); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); c.lineTo(Math.cos(a + 0.12) * 24, Math.sin(a + 0.12) * 24); c.fill();
    }
    const g = c.createRadialGradient(-8, -8, 2, 0, 0, 26);
    g.addColorStop(0, flash ? '#FFFFFF' : '#FF9DE2'); g.addColorStop(0.5, '#C2187A'); g.addColorStop(1, '#5A0738');
    circ(c, 0, 0, 25); c.fillStyle = g; c.fill();
    line(c, [-24, 4, 24, 4], 3, 'rgba(255,216,74,.8)');
    c.fillStyle = '#C9B037'; c.fillRect(-7, -31, 14, 8);
    ell(c, -9, -10, 6, 3.5, -0.7); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
    const blink = Math.sin(t * (urgent ? 30 : 10)) > 0;
    circ(c, 0, 0, 10); c.fillStyle = blink ? '#FF3B30' : '#6A0A10'; c.fill();
    c.fillStyle = '#FFFFFF'; c.font = 'bold 14px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(fuse), 0, 1);
    c.restore();
  }

  // The Coal Baron's furnace airship. (0,0) is the middle of the hull; the furnace mouth (where the
  // bullets come from) is at (-95, 18).
  function drawBoss(c, t, phase, flash) {
    c.save();
    const rage = phase >= 3;
    // propellers
    c.save(); c.translate(170, -20);
    ell(c, 0, 0, 6, 40 * Math.abs(Math.sin(t * 25)) + 4); c.fillStyle = 'rgba(180,180,190,.7)'; c.fill(); c.restore();
    line(c, [150, -20, 170, -20], 8, '#3A3A44');
    // smokestacks
    for (const x of [-40, 30]) {
      c.fillStyle = '#2A2A30'; c.fillRect(x - 12, -128, 24, 50); c.fillStyle = '#4A4A55'; c.fillRect(x - 16, -134, 32, 10);
    }
    // the Baron himself, on deck between the stacks
    c.save(); c.translate(-5, -100);
    c.fillStyle = '#1B1B20'; c.fillRect(-11, -8, 22, 28);
    circ(c, 0, -16, 10); c.fillStyle = '#E8C4A0'; c.fill();
    c.fillStyle = '#111'; c.fillRect(-12, -26, 24, 4); c.fillRect(-8, -48, 16, 23);
    c.fillStyle = '#B3262E'; c.fillRect(-8, -30, 16, 4);
    line(c, [-9, -11, -1, -13, 1, -13, 9, -11], 3, '#5A3A20');
    circ(c, -4, -18, 3.5); c.lineWidth = 1.5; c.strokeStyle = '#FFD84A'; c.stroke();
    line(c, [-4, -14.5, -6, -4], 1, '#FFD84A');
    const shake = Math.sin(t * 8) * 0.4;
    c.save(); c.translate(10, -2); c.rotate(-0.8 + shake); line(c, [0, 0, 18, 0], 5, '#1B1B20'); c.restore();
    c.restore();
    // hull
    const hg = c.createLinearGradient(0, -100, 0, 70);
    hg.addColorStop(0, flash ? '#9A9AA6' : '#55555F'); hg.addColorStop(0.6, flash ? '#6A6A76' : '#2E2E36'); hg.addColorStop(1, '#17171C');
    ell(c, 0, -20, 165, 68); c.fillStyle = hg; c.fill();
    c.lineWidth = 4; c.strokeStyle = '#17171C'; c.stroke();
    c.fillStyle = '#8A8A96';
    for (let i = -6; i <= 6; i++) { circ(c, i * 22, -20 - Math.sqrt(Math.max(0, 1 - (i * 22 / 165) ** 2)) * 52, 2.4); c.fill(); }
    line(c, [-150, -10, 150, -10], 3, '#17171C');
    if (rage) {
      c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 12);
      line(c, [-60, -60, -40, -30, -55, -5], 3, '#FF5A1A'); line(c, [60, -70, 40, -40, 70, -10], 3, '#FF5A1A'); line(c, [10, -80, 0, -50], 3, '#FF5A1A');
      c.restore();
    }
    // gondola furnace
    roundRect(c, -110, 18, 170, 50, 14); c.fillStyle = '#24242B'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#111'; c.stroke();
    line(c, [-60, 18, -50, 0], 5, '#24242B'); line(c, [20, 18, 30, 0], 5, '#24242B');
    // angry eyes on the bow
    ell(c, -128, -40, 14, 9, 0.2); c.fillStyle = rage ? '#FF3B30' : '#FFB01F'; c.fill();
    ell(c, -100, -48, 12, 8, 0.2); c.fill();
    line(c, [-146, -56, -114, -44], 5, '#111'); line(c, [-114, -64, -88, -52], 5, '#111');
    // furnace mouth
    const glow = 0.6 + 0.4 * Math.sin(t * (rage ? 18 : 7));
    const mg = c.createRadialGradient(-95, 18, 2, -95, 18, rage ? 60 : 44);
    mg.addColorStop(0, `rgba(255,240,180,${glow})`); mg.addColorStop(0.4, `rgba(255,120,20,${glow * 0.8})`); mg.addColorStop(1, 'rgba(255,60,0,0)');
    circ(c, -95, 18, rage ? 60 : 44); c.fillStyle = mg; c.fill();
    roundRect(c, -118, 4, 40, 28, 6); c.fillStyle = '#FF7A1A'; c.fill();
    for (let i = 0; i < 4; i++) line(c, [-112 + i * 10, 4, -112 + i * 10, 32], 3, '#2A1A10');
    c.restore();
  }

  // ---------- pick-ups ----------
  function drawPresent(c, kind, t) {
    c.save();
    c.rotate(Math.sin(t * 3) * 0.15);
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 40);
    const gc = ['255,216,74', '120,220,255', '255,90,90', '255,240,210'][kind] || '255,255,255';
    glow.addColorStop(0, `rgba(${gc},.55)`); glow.addColorStop(1, `rgba(${gc},0)`);
    circ(c, 0, 0, 40); c.fillStyle = glow; c.fill();
    if (kind === 3) { // milk and cookies
      ell(c, -2, 14, 26, 7); c.fillStyle = '#E8E8F0'; c.fill();
      for (const [x, y] of [[-12, 6], [2, 2], [-4, 10]]) { circ(c, x, y, 9); c.fillStyle = '#C98A45'; c.fill(); c.fillStyle = '#4A2A10'; circ(c, x - 3, y - 2, 1.6); c.fill(); circ(c, x + 3, y + 2, 1.6); c.fill(); }
      roundRect(c, 10, -20, 14, 30, 3); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.fillStyle = '#BFD8FF'; c.fillRect(10, -20, 14, 5);
      c.restore(); return;
    }
    const cols = [['#F4C430', '#D62839'], ['#7FD8FF', '#FFFFFF'], ['#D62839', '#1FA35A']][kind] || ['#fff', '#000'];
    roundRect(c, -18, -14, 36, 32, 4); c.fillStyle = cols[0]; c.fill();
    c.fillStyle = cols[1]; c.fillRect(-3, -14, 6, 32); c.fillRect(-18, -1, 36, 6);
    roundRect(c, -21, -20, 42, 9, 3); c.fillStyle = cols[0]; c.fill(); c.fillStyle = cols[1]; c.fillRect(-3, -20, 6, 9);
    c.beginPath(); c.ellipse(-7, -24, 7, 5, -0.5, 0, TAU); c.ellipse(7, -24, 7, 5, 0.5, 0, TAU); c.lineWidth = 3; c.strokeStyle = cols[1]; c.stroke();
    // what's inside, as a little badge
    c.translate(0, 4);
    if (kind === 0) { c.fillStyle = '#FFFFFF'; c.font = 'bold 18px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×3', 0, 1); }
    if (kind === 1) { circ(c, 0, 0, 9); c.fillStyle = 'rgba(30,80,140,.8)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); }
    if (kind === 2) { c.beginPath(); c.moveTo(-8, 6); c.quadraticCurveTo(-8, -9, 0, -9); c.quadraticCurveTo(8, -9, 8, 6); c.closePath(); c.fillStyle = '#FFD84A'; c.fill(); circ(c, 0, 8, 2.5); c.fill(); }
    c.restore();
  }

  window.SG_ART = { OUTFITS, PRESENT_NAMES, drawRider, drawSleigh, drawImp, drawGinger, drawSnowman, drawBauble, drawBoss, drawPresent, roundRect, circ, ell, line };
})();
