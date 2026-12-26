// The regular theme's drawings: Nonna's rocket van, the pigeon couriers and the Pineapple Baron's crew.
// Plain canvas paths, no images, shared by the TV and the phones. Every draw function draws around
// (0, 0) at the size the TV stage uses; callers translate and scale. art-christmas.js is its twin.
(() => {
  const { TAU, ell, circ, line, roundRect } = window.SG_ART;
  const poly = (c, pts, col) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } };
  const disc = (c, x, y, r, col) => { circ(c, x, y, r); c.fillStyle = col; c.fill(); };
  const oval = (c, x, y, rx, ry, rot, col) => { ell(c, x, y, rx, ry, rot); c.fillStyle = col; c.fill(); };

  // Eight couriers, each dressed as a topping, so nobody mixes themselves up on the TV
  // ring and shot replace the coat colour where it would be too pale or dark to see
  const OUTFITS = [
    { name: 'Pepperoni', coat: '#E0402F', dark: '#8E2114', hat: '#C9301F', pom: '#FFC9A8', hatStyle: 'cap' },
    { name: 'Basil', coat: '#38A852', dark: '#1D6331', hat: '#2C8A42', pom: '#8FE07A', hatStyle: 'leaves' },
    { name: 'Anchovy', coat: '#3A8DDE', dark: '#1D5490', hat: '#7FB4E0', pom: '#D8ECFA', hatStyle: 'fish' },
    { name: 'Chilli', coat: '#F5821F', dark: '#A34E08', hat: '#E8501A', pom: '#6FA83A', hatStyle: 'chilli' },
    { name: 'Red Onion', coat: '#B0479E', dark: '#6E2362', hat: '#C964B6', pom: '#F6D3EF', hatStyle: 'onion' },
    { name: 'Parmesan', coat: '#F7C62F', dark: '#A87D0C', hat: '#FFD95A', pom: '#D99F14', hatStyle: 'wedge' },
    { name: 'Mozzarella', coat: '#FBF3E1', dark: '#C9B994', hat: '#FFFFFF', pom: '#E9DDC2', hatStyle: 'toque', ring: '#E08A2E', shot: '#FFE9BD' },
    { name: 'Olive', coat: '#5B5488', dark: '#1E1A30', hat: '#2A2540', pom: '#E8543A', hatStyle: 'helmet', ring: '#A79BE8', shot: '#C2B6FF' },
  ];

  // ---------- a courier on a giant pigeon, facing right. (0,0) is the pigeon's heart (the hitbox) ----------
  function drawRider(c, o, t, opts = {}) {
    const fit = typeof o === 'number' ? OUTFITS[o % OUTFITS.length] : o;
    const beat = opts.still ? 0.9 : t * 13;
    const flap = Math.sin(beat);
    c.save();
    // the far wing, up behind the courier
    c.save(); c.translate(-6, -4); c.rotate(-0.35 - flap * 0.5);
    c.beginPath(); c.moveTo(10, 4); c.quadraticCurveTo(-10, -40, -48, -52); c.quadraticCurveTo(-46, -40, -54, -36); c.quadraticCurveTo(-44, -30, -48, -22); c.quadraticCurveTo(-34, -20, -34, -10); c.quadraticCurveTo(-20, 0, -8, 8); c.closePath();
    c.fillStyle = '#5B6888'; c.fill();
    c.restore();
    // tail fan
    for (const [a, col] of [[-0.16, '#6F7D9E'], [0.02, '#8593B2'], [0.2, '#6F7D9E']]) {
      c.save(); c.translate(-34, 4); c.rotate(a + flap * 0.04);
      poly(c, [4, -7, -32, -8, -35, 0, -32, 8, 4, 7], col); poly(c, [-25, -7.6, -32, -8, -35, 0, -32, 8, -25, 7.6], '#343E5A');
      c.restore();
    }
    // tucked feet
    for (const x of [-12, 2]) {
      const k = opts.still ? 0 : Math.sin(beat + x) * 2;
      line(c, [x, 20, x - 8, 28 + k, x - 18, 29 + k], 4, '#E8718A'); line(c, [x - 9, 28 + k, x - 16, 34 + k], 3, '#E8718A');
    }
    // body, chest and shimmering neck
    oval(c, -6, 6, 38, 19, -0.06, '#8C9ABA');
    oval(c, 2, 14, 28, 10, -0.1, '#B8C3DA');
    c.beginPath(); c.moveTo(8, -8); c.quadraticCurveTo(26, -14, 34, -32); c.lineTo(55, -24); c.quadraticCurveTo(50, 6, 22, 18); c.closePath();
    const ng = c.createLinearGradient(40, -28, 18, 14); ng.addColorStop(0, '#7483A6'); ng.addColorStop(0.35, '#2FA38E'); ng.addColorStop(0.65, '#8A55B5'); ng.addColorStop(1, '#8C9ABA');
    c.fillStyle = ng; c.fill();
    // head
    disc(c, 46, -30, 13, '#7483A6');
    poly(c, [56, -35, 73, -26, 56, -22], '#F28C28'); c.lineWidth = 1.6; c.strokeStyle = '#6E3210'; c.lineJoin = 'round'; c.stroke(); line(c, [58, -28, 69, -26.3], 1.4, '#6E3210');
    oval(c, 57, -33, 4.5, 3.2, 0.3, '#F7F2EA');
    disc(c, 49, -33, 5, '#FFFFFF'); disc(c, 49.6, -33, 3.6, '#FF8A1F'); disc(c, 50.4, -33, 1.9, '#1A1420');
    line(c, [43, -40, 54, -37.5], 2.6, '#4C5876');
    // reins and saddle in the courier's colours
    line(c, [40, -20, 30, -12, 8, -20], 2.2, fit.dark);
    c.beginPath(); c.moveTo(-28, -10); c.quadraticCurveTo(-8, -18, 14, -10); c.lineTo(9, 8); c.quadraticCurveTo(-8, 12, -24, 8); c.closePath(); c.fillStyle = fit.dark; c.fill();
    line(c, [-26, 6, -8, 10, 10, 6], 2.5, '#FFD98A');

    // the courier
    const bob = opts.still ? 0 : Math.cos(beat) * 2;
    c.translate(0, bob);
    line(c, [-6, -6, -1, 6], 8, '#33405E');
    oval(c, 3, 8, 7.5, 4.5, 0.1, '#FFFFFF'); line(c, [-3, 11, 9, 11], 2.4, fit.coat);
    // insulated pizza bag on their back
    c.save(); c.translate(-22, -26); c.rotate(-0.12);
    roundRect(c, -14, -13, 17, 27, 3); c.fillStyle = fit.dark; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.45)'; c.stroke();
    poly(c, [-10, -5, -1, -5, -5.5, 7], '#FFCF5A'); line(c, [-10, -5.5, -1, -5.5], 2.6, '#C77B30'); disc(c, -5.5, -1, 1.6, '#D8402C');
    c.restore();
    // jacket
    c.beginPath(); c.moveTo(-20, -8); c.lineTo(6, -8); c.quadraticCurveTo(6, -28, 2, -38); c.lineTo(-14, -38); c.quadraticCurveTo(-21, -24, -20, -8); c.closePath(); c.fillStyle = fit.coat; c.fill();
    line(c, [-19, -20, 5, -20], 3.4, 'rgba(255,255,255,.75)');
    line(c, [-19, -9, 5, -9], 3.5, fit.dark);
    // head
    disc(c, -6, -48, 11, '#EDB78C'); disc(c, -11, -46, 3, '#DE9F72');
    disc(c, 0, -49, 1.9, '#1A1A1A'); line(c, [-4, -53.5, 3, -53], 1.8, '#5A3A20');
    disc(c, 5, -46, 2.6, '#E2A376'); line(c, [-2, -41.5, 3, -42.5], 1.7, '#8A3A2A');
    drawHat(c, fit, t);
    // arm and pepperoni popper, with a pizza wheel for a sight
    line(c, [-6, -32, 8, -26], 6.5, fit.dark);
    c.save(); c.translate(6, -27);
    roundRect(c, -2, -5, 28, 10, 4); c.fillStyle = '#4B5673'; c.fill(); roundRect(c, 4, -5, 7, 10, 1); c.fillStyle = '#F7C62F'; c.fill();
    c.save(); c.translate(29, 0); c.rotate(t * 14);
    disc(c, 0, 0, 7.5, '#E6ECF5'); c.lineWidth = 1.6; c.strokeStyle = '#8894AE'; c.stroke(); line(c, [-5, 0, 5, 0], 1.4, '#A3AEC4'); disc(c, 0, 0, 2.2, '#D8402C');
    c.restore(); c.restore();
    disc(c, 8, -26, 4, '#EDB78C');
    c.translate(0, -bob);
    // the near wing, sweeping below the saddle
    c.save(); c.translate(-2, 6); c.rotate(0.1 + flap * 0.42);
    c.beginPath(); c.moveTo(12, -4); c.quadraticCurveTo(-8, -12, -34, 2); c.lineTo(-54, 16); c.quadraticCurveTo(-46, 18, -48, 24); c.quadraticCurveTo(-36, 22, -36, 29); c.quadraticCurveTo(-24, 24, -20, 28); c.quadraticCurveTo(4, 20, 12, -4); c.closePath();
    c.fillStyle = '#7F8EB0'; c.fill();
    c.save(); c.clip(); line(c, [-22, -10, -34, 34], 5, '#343E5A'); line(c, [-36, -6, -50, 30], 5, '#343E5A'); c.restore();
    c.restore();
    c.restore();
  }

  function drawHat(c, fit, t) {
    const sway = Math.sin(t * 4) * 0.08;
    c.save(); c.translate(-6, -56);
    switch (fit.hatStyle) {
      case 'cap': // a delivery cap, badge and all
        c.beginPath(); c.arc(0, 2, 12.5, Math.PI, 0); c.closePath(); c.fillStyle = fit.hat; c.fill();
        c.beginPath(); c.moveTo(6, -2); c.quadraticCurveTo(20, -2, 23, 4); c.lineTo(6, 4); c.closePath(); c.fillStyle = fit.dark; c.fill();
        disc(c, 1, -4, 5, fit.pom); disc(c, -0.5, -5, 1.3, fit.hat); disc(c, 2.5, -3, 1.3, fit.hat);
        break;
      case 'leaves':
        c.beginPath(); c.arc(0, 3, 12.5, Math.PI, 0); c.closePath(); c.fillStyle = fit.hat; c.fill();
        c.rotate(sway);
        for (const [a, l] of [[-1.05, 20], [0.75, 17], [-0.12, 25]]) { c.save(); c.translate(0, -7); c.rotate(a); c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(-11, -l * 0.55, 0, -l); c.quadraticCurveTo(11, -l * 0.55, 0, 2); c.fillStyle = a === -0.12 ? fit.pom : '#5FC25A'; c.fill(); line(c, [0, 0, 0, -l * 0.75], 1.4, fit.dark); c.restore(); }
        break;
      case 'fish':
        c.rotate(sway - 0.06);
        poly(c, [-14, -6, -29, -17, -25, -6, -30, 4], '#5B95C6');
        c.beginPath(); c.moveTo(-18, -5); c.quadraticCurveTo(0, -24, 20, -3); c.quadraticCurveTo(4, 8, -18, -5); c.closePath(); c.fillStyle = fit.hat; c.fill();
        c.beginPath(); c.moveTo(-14, -3); c.quadraticCurveTo(4, 6, 20, -3); c.quadraticCurveTo(4, 0, -14, -3); c.fillStyle = fit.pom; c.fill();
        disc(c, 11, -6, 2.8, '#FFFFFF'); disc(c, 11.6, -6, 1.4, '#16202E'); line(c, [3, -11, 1, -3], 1.6, '#4A82B2');
        break;
      case 'chilli':
        c.rotate(sway);
        c.beginPath(); c.moveTo(-13, 3); c.quadraticCurveTo(-12, -20, -34, -28); c.quadraticCurveTo(-4, -30, 13, 3); c.closePath(); c.fillStyle = fit.hat; c.fill();
        c.beginPath(); c.moveTo(-1, -13); c.quadraticCurveTo(-8, -22, -18, -24); c.lineWidth = 3; c.strokeStyle = 'rgba(255,220,170,.7)'; c.lineCap = 'round'; c.stroke();
        line(c, [-13, 2, 13, 2], 5.5, fit.pom);
        break;
      case 'onion':
        c.rotate(sway);
        c.beginPath(); c.moveTo(-10, 3); c.quadraticCurveTo(-20, -12, -4, -18); c.quadraticCurveTo(0, -22, 0, -29); c.quadraticCurveTo(1, -22, 5, -18); c.quadraticCurveTo(20, -12, 10, 3); c.closePath(); c.fillStyle = fit.hat; c.fill();
        c.lineWidth = 1.8; c.strokeStyle = fit.pom;
        c.beginPath(); c.moveTo(-5, 2); c.quadraticCurveTo(-11, -10, -1, -20); c.moveTo(5, 2); c.quadraticCurveTo(11, -10, 1, -20); c.moveTo(0, 2); c.lineTo(0, -19); c.stroke();
        line(c, [0, -27, -5, -34], 2, '#7FB04A'); line(c, [0, -27, 4, -35], 2, '#7FB04A');
        break;
      case 'wedge':
        c.rotate(-0.08 + sway);
        poly(c, [-17, 3, 17, 3, 17, -6, -17, -19], fit.hat); poly(c, [-17, 3, 17, 3, 17, -1, -17, -1], fit.pom);
        disc(c, -9, -8, 3.4, fit.pom); disc(c, 2, -5, 2.4, fit.pom); disc(c, 10, -4.5, 1.7, fit.pom);
        break;
      case 'toque':
        c.rotate(sway);
        for (const [x, y, r] of [[-9, -14, 8], [9, -14, 8], [0, -19, 9.5]]) disc(c, x, y, r, fit.hat);
        poly(c, [-11, 3, 11, 3, 12, -14, -12, -14], fit.hat); line(c, [-11, 1, 11, 1], 4.5, fit.pom);
        line(c, [-4, -4, -5, -12], 1.4, fit.pom); line(c, [4, -4, 5, -12], 1.4, fit.pom);
        break;
      default: // a glossy scooter helmet, stuffed with a pimento
        c.beginPath(); c.arc(0, 1, 14, Math.PI * 0.95, 0.12); c.closePath(); c.fillStyle = fit.hat; c.fill();
        oval(c, -4, -7, 5, 2.6, -0.5, 'rgba(255,255,255,.35)');
        disc(c, 1, -13, 4.2, fit.pom);
        roundRect(c, 0, -3, 16, 7, 3.5); c.fillStyle = '#BFE9F5'; c.fill(); line(c, [4, -1.5, 8, -1.5], 1.8, '#FFFFFF');
    }
    c.restore();
  }

  // ---------- Nonna, from the waist up; (0,0) is the middle of her face ----------
  function drawNonna(c, t, opts = {}) {
    // cardigan and apron
    c.beginPath(); c.moveTo(-19, 40); c.quadraticCurveTo(-21, 14, -6, 11); c.lineTo(8, 11); c.quadraticCurveTo(21, 15, 20, 40); c.closePath(); c.fillStyle = '#20808D'; c.fill();
    poly(c, [-5, 16, 12, 16, 14, 40, -7, 40], '#FFF3DC'); line(c, [-5, 17, -9, 11], 2.5, '#FFF3DC'); line(c, [12, 17, 13, 12], 2.5, '#FFF3DC');
    // bun, hair and face
    disc(c, -11, -17, 9, '#C6C7D3'); line(c, [-17, -23, -4, -12], 2, '#E8543A');
    disc(c, -2, -3, 16.5, '#DCDDE6');
    disc(c, 3, 1, 14, '#EEBC92');
    c.beginPath(); c.moveTo(-9, -7); c.quadraticCurveTo(4, -21, 17, -6); c.quadraticCurveTo(6, -12, -9, -7); c.fillStyle = '#DCDDE6'; c.fill();
    oval(c, 17, 3, 4.6, 3.6, 0.3, '#E2A376');
    disc(c, 5, 7.5, 3.3, 'rgba(226,96,90,.4)');
    if (opts.dead) { for (const x of [5, 13]) { line(c, [x - 2.5, -4.5, x + 2.5, 0.5], 1.8, '#3A2A30'); line(c, [x + 2.5, -4.5, x - 2.5, 0.5], 1.8, '#3A2A30'); } }
    else if (opts.wince) { line(c, [2, -1, 7, -2.5], 2.2, '#3A2A30'); line(c, [11, -2.5, 15, -1], 2.2, '#3A2A30'); }
    else { disc(c, 6, -1.5, 1.9, '#2A1E28'); disc(c, 13.5, -1.5, 1.9, '#2A1E28'); }
    c.lineWidth = 1.8; c.strokeStyle = '#D89A1E';
    circ(c, 5.5, -1.5, 5.2); c.stroke(); circ(c, 14, -1.5, 4.4); c.stroke(); line(c, [0, -2, -10, -4], 1.8, '#D89A1E');
    line(c, opts.wince || opts.dead ? [8, 11, 12, 9.5, 15, 11] : [6, 9, 10, 11.5, 15, 9.5], 2, '#A5403A');
    disc(c, -8, 8, 2, '#F7C62F');
    // the rolling pin: a warning, and a wave
    const wave = opts.wave ? Math.sin(t * 10) * 0.55 : Math.sin(t * 3) * 0.06;
    if (opts.mourn) { // no pin today: a hankie to the nose
      line(c, [15, 32, 27, 24, 19, 11], 8, '#20808D'); disc(c, 19, 10, 5, '#EEBC92'); poly(c, [12, 4, 24, 3, 27, 13, 20, 19, 13, 14], '#FFFFFF');
      return;
    }
    c.save(); c.translate(16, 24); c.rotate(-0.75 + wave);
    line(c, [0, 0, 20, 0], 8, '#20808D'); disc(c, 24, 0, 5, '#EEBC92');
    c.translate(24, 0); c.rotate(1.05);
    line(c, [0, 9, 0, -36], 4, '#9A5F2C'); roundRect(c, -5.5, -31, 11, 26, 4); c.fillStyle = '#D99C58'; c.fill(); line(c, [-2, -27, -2, -10], 1.8, '#EFC088');
    c.restore();
  }

  // ---------- Nonna's pizza van, boosted by a moka pot ----------
  function drawVan(c, t, opts = {}) {
    const hp = opts.hp ?? 1;
    const hurt = hp < 0.3;
    c.save();
    // booster flame
    const fl = 1 + Math.sin(t * 40) * 0.15 + Math.sin(t * 23) * 0.1;
    if (!opts.noFlame) {
      const g = c.createLinearGradient(-120, 0, -200, 0);
      g.addColorStop(0, 'rgba(255,252,220,1)'); g.addColorStop(0.35, 'rgba(255,190,60,.95)'); g.addColorStop(1, 'rgba(255,80,30,0)');
      c.beginPath(); c.moveTo(-122, -10); c.quadraticCurveTo(-152, -14 * fl, -122 - 80 * fl, 0); c.quadraticCurveTo(-152, 14 * fl, -122, 10); c.closePath(); c.fillStyle = g; c.fill();
    }
    // the moka pot, on its side: base, waist, spout
    poly(c, [-126, -14, -110, -17, -108, 17, -126, 14], '#8E97AB'); poly(c, [-110, -10, -103, -10, -103, 10, -110, 10], '#5F6880');
    poly(c, [-103, -12, -84, -16, -84, 16, -103, 12], '#C3CAD8'); poly(c, [-126, -5, -84, -6, -84, 1, -126, 1], 'rgba(255,255,255,.4)');
    line(c, [-104, 14, -106, 25, -90, 26], 4.5, '#2B2433');
    // roof sign: a giant slice on two posts, blinking
    line(c, [-66, -54, -66, -66], 4, '#5F3A2A'); line(c, [-40, -54, -40, -66], 4, '#5F3A2A');
    c.save(); c.translate(-53, -80); c.rotate(-0.12);
    poly(c, [-31, -16, 33, -8, -22, 20], hurt ? '#B98A3A' : '#FFCB4A');
    c.beginPath(); c.moveTo(-31, -17); c.quadraticCurveTo(-37, 2, -22, 21); c.lineWidth = 9; c.strokeStyle = hurt ? '#6E4220' : '#C77B30'; c.lineCap = 'round'; c.stroke();
    disc(c, -16, -4, 5.5, '#D8402C'); disc(c, 0, 0, 4.8, '#D8402C'); disc(c, -13, 9, 4, '#D8402C'); disc(c, 14, -5, 3.4, '#D8402C');
    disc(c, -7, -10, 2, '#3F7D3A'); disc(c, 7, -7, 1.7, '#3F7D3A');
    c.restore();
    // Nonna, out of the sunroof
    if (!opts.empty) { c.save(); c.translate(24, -76); drawNonna(c, t, opts); c.restore(); }
    // body
    const body = () => { c.beginPath(); c.moveTo(-90, -44); c.quadraticCurveTo(-90, -55, -79, -55); c.lineTo(42, -55); c.quadraticCurveTo(56, -54, 64, -34); c.lineTo(72, -16); c.quadraticCurveTo(93, -12, 94, 4); c.lineTo(94, 20); c.quadraticCurveTo(94, 29, 84, 29); c.lineTo(-80, 29); c.quadraticCurveTo(-90, 29, -90, 19); c.closePath(); };
    const bg = c.createLinearGradient(0, -55, 0, 29); bg.addColorStop(0, hurt ? '#B0813A' : '#FFE08A'); bg.addColorStop(1, hurt ? '#6A3F1C' : '#F2A52B');
    body(); c.fillStyle = bg; c.fill();
    // checkerboard belt
    c.save(); c.clip();
    c.fillStyle = hurt ? '#C8B89A' : '#FFF6E2'; c.fillRect(-92, 3, 190, 16);
    c.fillStyle = hurt ? '#6E2216' : '#D8402C'; for (let i = 0; i < 24; i++) c.fillRect(-92 + i * 8, i % 2 ? 11 : 3, 8, 8);
    c.fillStyle = 'rgba(80,30,10,.22)'; c.fillRect(-92, 21, 190, 10);
    if (hurt) { disc(c, -30, -20, 26, 'rgba(30,20,20,.35)'); disc(c, 62, 6, 20, 'rgba(30,20,20,.3)'); line(c, [-70, -40, -58, -24, -66, -10], 2.5, 'rgba(30,20,20,.6)'); }
    c.restore();
    body(); c.lineWidth = 3.5; c.strokeStyle = '#7A2E1C'; c.stroke();
    // cab window, door and headlight
    c.beginPath(); c.moveTo(20, -45); c.lineTo(40, -45); c.quadraticCurveTo(50, -43, 58, -19); c.lineTo(20, -19); c.closePath(); c.fillStyle = '#2B4A66'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#7A2E1C'; c.stroke();
    poly(c, [26, -42, 33, -42, 28, -22, 23, -22], 'rgba(200,240,255,.35)');
    line(c, [22, -8, 32, -8], 3, '#7A2E1C');
    disc(c, 88, 0, 6, '#FFFBE0'); c.lineWidth = 2; c.strokeStyle = '#7A2E1C'; c.stroke();
    // serving hatch, with the last pizza glowing inside
    roundRect(c, -76, -36, 80, 32, 4); c.fillStyle = '#4A2230'; c.fill();
    const gl = c.createRadialGradient(-36, -14, 3, -36, -14, 36); gl.addColorStop(0, 'rgba(255,205,90,.95)'); gl.addColorStop(1, 'rgba(255,150,50,0)'); c.fillStyle = gl; c.fillRect(-76, -36, 80, 32);
    poly(c, [-56, -12, -16, -12, -19, -5, -53, -5], '#F6EAD2'); oval(c, -36, -13, 19, 5, 0, '#C77B30'); oval(c, -36, -14, 16, 3.8, 0, '#FFCB4A'); disc(c, -43, -14, 2, '#D8402C'); disc(c, -33, -15, 2, '#D8402C'); disc(c, -28, -13, 2, '#D8402C');
    if (!opts.noFlame) for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; c.beginPath(); c.moveTo(-46 + i * 10, -18 - k * 8); c.quadraticCurveTo(-42 + i * 10, -22 - k * 8, -46 + i * 10, -26 - k * 8); c.lineWidth = 2; c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`; c.stroke(); }
    line(c, [-78, -3, 6, -3], 4, '#7A2E1C');
    // awning
    for (let i = 0; i < 8; i++) { c.beginPath(); const x = -80 + i * 11; c.moveTo(x, -40); c.lineTo(x + 11, -40); c.lineTo(x + 11, -29); c.arc(x + 5.5, -29, 5.5, 0, Math.PI); c.closePath(); c.fillStyle = i % 2 ? '#FFF6E2' : '#20808D'; c.fill(); }
    line(c, [-81, -40, 9, -40], 3.5, '#7A2E1C');
    // wheels, still turning out of habit
    for (const x of [-56, 58]) {
      disc(c, x, 31, 15, '#2B2433'); disc(c, x, 31, 8.5, '#E9EDF5');
      c.save(); c.translate(x, 31); c.rotate(t * 5); line(c, [-6, 0, 6, 0], 2, '#8E97AB'); line(c, [0, -6, 0, 6], 2, '#8E97AB'); c.restore(); disc(c, x, 31, 2.6, '#D8402C');
    }
    line(c, [80, 28, 96, 28], 5, '#C3CAD8'); line(c, [-90, 28, -78, 28], 5, '#C3CAD8');
    if (opts.hurt) { ell(c, 0, 0, 100, 60); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); }
    c.restore();
  }

  // ---------- the Pineapple Baron's crew ----------
  // the diamond pattern on anything pineapple; clip to the shape first
  function rind(c, x, y, w, h, step, col, lw = 2) {
    for (let k = -h; k < w + h; k += step) { line(c, [x + k, y, x + k + h, y + h], lw, col, 'butt'); line(c, [x + k, y + h, x + k + h, y], lw, col, 'butt'); }
  }
  function drawImp(c, t, flash) {
    c.save();
    const flap = Math.sin(t * 16) * 0.5;
    const wing = (s) => {
      c.save(); c.scale(s, 1); c.translate(12, -6); c.rotate(-0.35 + flap * s);
      c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(10, -22, 32, -20); c.quadraticCurveTo(26, -13, 30, -7); c.quadraticCurveTo(18, -8, 14, 5); c.closePath(); c.fillStyle = '#2E8B63'; c.fill();
      line(c, [3, 0, 26, -16], 1.8, '#17583D'); c.restore();
    };
    wing(1); wing(-1);
    // crown
    for (const [a, l, col] of [[-0.75, 19, '#1F6E4B'], [0.75, 19, '#1F6E4B'], [-0.36, 23, '#2E8B63'], [0.36, 23, '#2E8B63'], [0, 26, '#47B07F']]) {
      c.save(); c.translate(0, -15); c.rotate(a + Math.sin(t * 9) * 0.05); c.beginPath(); c.moveTo(-5, 2); c.quadraticCurveTo(-5, -l * 0.6, 0, -l); c.quadraticCurveTo(5, -l * 0.6, 5, 2); c.closePath(); c.fillStyle = col; c.fill(); c.restore();
    }
    const body = () => ell(c, 0, 3, 18, 22);
    body(); c.fillStyle = flash ? '#FFFFFF' : '#F0A91E'; c.fill();
    if (!flash) { c.save(); body(); c.clip(); rind(c, -20, -20, 40, 46, 11, '#B56A0A', 2.2); oval(c, -7, -8, 7, 9, 0.4, 'rgba(255,240,150,.35)'); c.restore(); }
    body(); c.lineWidth = 2.5; c.strokeStyle = '#7A4208'; c.stroke();
    // a grumpy face, looking left
    oval(c, -9, -3, 5.5, 5, 0, '#FFFFFF'); oval(c, 4, -3, 5.5, 5, 0, '#FFFFFF');
    disc(c, -10.5, -2, 2.4, '#2A1020'); disc(c, 2.5, -2, 2.4, '#2A1020');
    line(c, [-16, -10, -5, -6], 3.2, '#5A2A08'); line(c, [10, -10, -1, -6], 3.2, '#5A2A08');
    c.beginPath(); c.moveTo(-11, 10); c.quadraticCurveTo(-2, 4, 7, 10); c.quadraticCurveTo(-2, 14, -11, 10); c.closePath(); c.fillStyle = '#5A1428'; c.fill();
    poly(c, [-8, 8.3, -4, 7.3, -6, 11], '#FFFFFF'); poly(c, [4, 8.3, 0, 7.3, 2, 11], '#FFFFFF');
    // the next chunk, ready to lob
    line(c, [-15, 9, -23, 4 + Math.sin(t * 6) * 2], 4, '#B56A0A');
    poly(c, [-31, -4, -21, -4, -23, 5, -29, 5], '#FFE36A');
    c.restore();
  }

  function drawBreadstick(c, t, state, flash) {
    c.save();
    if (state === 1) c.translate(Math.sin(t * 60) * 2.5, 0);
    if (state >= 1) disc(c, 0, 0, 34, `rgba(255,60,40,${0.25 + 0.2 * Math.sin(t * 20)})`);
    c.rotate(-0.42);
    // paper-napkin fins and a twist of tail
    poly(c, [16, -6, 32, -20, 31, -4], '#FFF6E2'); poly(c, [16, 6, 32, 20, 31, 4], '#E9DDC2');
    line(c, [18, -11, 27, -16], 2.4, '#3A8DDE'); line(c, [18, 11, 27, 16], 2.4, '#3A8DDE');
    // the loaf
    roundRect(c, -33, -10.5, 62, 21, 10.5); c.fillStyle = flash ? '#FFFFFF' : '#D9903F'; c.fill();
    if (!flash) {
      c.save(); c.clip();
      c.fillStyle = '#F0B867'; c.fillRect(-34, -10, 64, 7); c.fillStyle = 'rgba(130,64,16,.35)'; c.fillRect(-34, 6, 64, 6);
      for (let i = 0; i < 4; i++) line(c, [0 + i * 8, -12, 5 + i * 8, 12], 2.6, '#A8611F');
      c.restore();
      for (const [x, y] of [[4, -5], [12, 1], [20, -5], [22, 5], [7, 5]]) disc(c, x, y, 1.3, '#FFF3C8');
    }
    roundRect(c, -33, -10.5, 62, 21, 10.5); c.lineWidth = 2.4; c.strokeStyle = '#74390F'; c.stroke();
    // flying goggles, bared teeth
    line(c, [-8, -11, -8, 11], 4, '#4A2A38');
    disc(c, -15, -4, 6, '#4A2A38'); disc(c, -15, -4, 4.2, state >= 1 ? '#FF6A4A' : '#BFE9F5'); disc(c, -16.5, -3.5, 1.7, '#1A1020');
    line(c, [-24, -8, -11, -12], 3, '#74390F');
    roundRect(c, -28, 2, 14, 5, 2); c.fillStyle = '#FFFFFF'; c.fill(); line(c, [-23, 2, -23, 7], 1.2, '#74390F'); line(c, [-18.5, 2, -18.5, 7], 1.2, '#74390F');
    c.restore();
  }

  function drawSoda(c, t, flash, firing) {
    c.save();
    // it floats on its own fizz
    for (const [x, y, r] of [[-28, 42, 13], [-10, 46, 17], [12, 44, 16], [30, 41, 12], [0, 36, 14]]) { disc(c, x, y + Math.sin(t * 3 + x) * 2, r, '#3C8FA8'); disc(c, x - r * 0.25, y - r * 0.25 + Math.sin(t * 3 + x) * 2, r * 0.62, '#9FE3EC'); }
    for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i * 0.25) % 1; circ(c, -24 + i * 16, 50 + k * 14, 4 * (1 - k) + 1); c.lineWidth = 1.6; c.strokeStyle = `rgba(200,250,255,${1 - k})`; c.stroke(); }
    // the cup
    const cup = () => poly(c, [-27, -32, 27, -32, 20, 38, -20, 38]);
    cup(); c.fillStyle = flash ? '#FFFFFF' : '#7A3FA8'; c.fill();
    if (!flash) {
      c.save(); cup(); c.clip();
      c.fillStyle = '#5A2A84'; c.fillRect(8, -34, 24, 76);
      c.beginPath(); c.moveTo(-32, 14); c.quadraticCurveTo(-14, 2, 0, 14); c.quadraticCurveTo(14, 26, 32, 12); c.lineTo(32, 26); c.quadraticCurveTo(14, 38, 0, 27); c.quadraticCurveTo(-14, 16, -32, 28); c.closePath(); c.fillStyle = '#FFC94A'; c.fill();
      c.restore();
    }
    cup(); c.lineWidth = 3; c.strokeStyle = '#35144F'; c.stroke();
    // lid and the bendy straw behind it
    line(c, [6, -40, 12, -62, 26, -68], 7, '#FFF6E2'); line(c, [8, -47, 11, -57], 7, '#FF7A4A', 'butt'); line(c, [18, -65, 23, -67], 7, '#FF7A4A', 'butt');
    roundRect(c, -31, -41, 62, 11, 4); c.fillStyle = '#E9EDF5'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#35144F'; c.stroke();
    roundRect(c, -22, -48, 44, 8, 4); c.fillStyle = '#FFFFFF'; c.fill(); c.stroke();
    // face, looking left
    disc(c, -14, -16, 6, '#FFFFFF'); disc(c, 4, -16, 6, '#FFFFFF'); disc(c, -16, -15, 2.7, '#1A0A28'); disc(c, 2, -15, 2.7, '#1A0A28');
    line(c, [-22, -25, -9, -20], 3.5, '#1A0A28'); line(c, [11, -25, -1, -20], 3.5, '#1A0A28');
    // nozzle
    c.save(); c.translate(-14, -2); c.rotate(firing ? -0.05 : 0.05);
    roundRect(c, -27, -7, 30, 14, 5); c.fillStyle = '#FF7A4A'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#35144F'; c.stroke();
    roundRect(c, -33, -10, 9, 20, 3); c.fillStyle = '#FFF6E2'; c.fill(); c.stroke();
    disc(c, -36, Math.sin(t * 7) * 3, 3, 'rgba(190,245,255,.9)');
    c.restore();
    c.restore();
  }

  function drawMeatball(c, t, fuse, flash) {
    c.save();
    const urgent = fuse <= 2;
    // cocktail sticks all round, olives on the tips
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + t * 0.8, x = Math.cos(a), y = Math.sin(a);
      line(c, [x * 18, y * 18, x * 36, y * 36], 2.8, '#F0CE8C');
      if (i % 2) { disc(c, x * 32, y * 32, 4.4, '#8FA83A'); disc(c, x * 33, y * 33, 1.7, '#E8543A'); } else disc(c, x * 36, y * 36, 2, '#FFE9BD');
    }
    const g = c.createRadialGradient(-8, -9, 2, 0, 0, 27);
    g.addColorStop(0, flash ? '#FFFFFF' : '#C9824E'); g.addColorStop(0.55, '#8A4A28'); g.addColorStop(1, '#4A2012');
    c.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, r = 24.5 + Math.sin(i * 2.6) * 1.3; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = g; c.fill();
    for (const [x, y] of [[-16, 6], [14, -13], [16, 9], [-5, 19], [-14, -13]]) disc(c, x, y, 2, 'rgba(50,20,10,.55)');
    // sauce over the top
    c.beginPath(); c.moveTo(-22, -9); c.quadraticCurveTo(-14, -27, 2, -25); c.quadraticCurveTo(19, -23, 22, -8); c.quadraticCurveTo(17, -5, 15, -11); c.quadraticCurveTo(11, -17, 6, -12); c.quadraticCurveTo(-2, -16, -7, -12); c.quadraticCurveTo(-14, -14, -15, -4); c.quadraticCurveTo(-19, 1, -22, -9); c.fillStyle = '#D8301F'; c.fill();
    oval(c, -5, -20, 6, 2.4, -0.2, 'rgba(255,255,255,.5)');
    const blink = Math.sin(t * (urgent ? 30 : 10)) > 0;
    disc(c, 0, 2, 11, '#2A1020'); disc(c, 0, 2, 9, blink ? '#FF5A1F' : '#6A1A10');
    c.fillStyle = '#FFFFFF'; c.font = 'bold 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(fuse), 0, 3);
    c.restore();
  }

  // The Pineapple Baron's airship: a pineapple the size of a bus. (0,0) is the middle of the hull; the
  // juicer spout (where the bullets come from) is at (-95, 18).
  function drawBoss(c, t, phase, flash) {
    c.save();
    const rage = phase >= 3;
    // propeller behind the crown
    c.save(); c.translate(204, -20); ell(c, 0, 0, 6, 40 * Math.abs(Math.sin(t * 25)) + 4); c.fillStyle = 'rgba(210,200,230,.7)'; c.fill(); c.restore();
    line(c, [150, -20, 204, -20], 7, '#4A2A5E');
    // the leafy crown is its tail
    for (const [a, l, col] of [[-0.85, 66, '#17583D'], [0.85, 66, '#17583D'], [-0.5, 82, '#1F6E4B'], [0.5, 82, '#1F6E4B'], [-0.2, 88, '#2E8B63'], [0.22, 88, '#2E8B63']]) {
      c.save(); c.translate(136, -20); c.rotate(a + Math.sin(t * 5 + a * 4) * 0.05); c.beginPath(); c.moveTo(-6, -13); c.quadraticCurveTo(l * 0.55, -17, l, 0); c.quadraticCurveTo(l * 0.55, 17, -6, 13); c.closePath(); c.fillStyle = col; c.fill(); line(c, [0, 0, l * 0.75, 0], 2, 'rgba(255,255,255,.18)'); c.restore();
    }
    // steam pipes
    for (const x of [-52, 38]) { roundRect(c, x - 9, -124, 18, 48, 3); c.fillStyle = '#6E3F8E'; c.fill(); roundRect(c, x - 14, -132, 28, 12, 4); c.fillStyle = '#F7C62F'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#4A2A5E'; c.stroke(); }
    // the Baron on deck: cape, monocle, moustache, and a pineapple crown he was born with
    c.save(); c.translate(-6, -100);
    c.beginPath(); c.moveTo(-4, -8); c.quadraticCurveTo(26, -4, 32 + Math.sin(t * 6) * 5, 24); c.lineTo(-14, 26); c.closePath(); c.fillStyle = '#B0308A'; c.fill();
    c.fillStyle = '#3A1E4E'; c.fillRect(-12, -7, 23, 30); line(c, [-7, -4, -7, 16], 2, '#F7C62F');
    for (const [a, l] of [[-0.7, 20], [0.7, 20], [-0.32, 26], [0.32, 26], [0, 29]]) { c.save(); c.translate(0, -34); c.rotate(a); poly(c, [-4.5, 3, 0, -l, 4.5, 3], a ? '#2E8B63' : '#47B07F'); c.restore(); }
    const face = () => ell(c, 0, -22, 14, 17);
    face(); c.fillStyle = '#F5B52A'; c.fill(); c.save(); face(); c.clip(); rind(c, -16, -40, 32, 36, 9, 'rgba(160,84,10,.55)', 1.5); c.restore(); face(); c.lineWidth = 2; c.strokeStyle = '#7A4208'; c.stroke();
    disc(c, -7, -26, 4.8, '#FFFFFF'); disc(c, 4, -26, 3.4, '#FFFFFF'); disc(c, -8, -25.5, 1.9, '#1A0A18'); disc(c, 3, -25.5, 1.7, '#1A0A18');
    circ(c, -7, -26, 5.6); c.lineWidth = 1.8; c.strokeStyle = '#FFF0B0'; c.stroke(); line(c, [-7, -20.4, -10, -7], 1.1, '#FFF0B0');
    line(c, [-15, -34, -4, -31.5], 2.8, '#5A2A08'); line(c, [9, -34, 1, -31.5], 2.8, '#5A2A08');
    c.beginPath(); c.moveTo(-2, -17); c.quadraticCurveTo(-9, -11, -18, -19); c.quadraticCurveTo(-11, -20, -2, -20); c.quadraticCurveTo(6, -20, 14, -19); c.quadraticCurveTo(6, -11, -2, -17); c.fillStyle = '#3A1408'; c.fill();
    const shake = Math.sin(t * 8) * 0.4;
    c.save(); c.translate(-10, -2); c.rotate(Math.PI + 0.7 + shake); line(c, [0, 0, 19, 0], 6, '#3A1E4E'); disc(c, 21, 0, 4.5, '#F5B52A'); c.restore();
    c.restore();
    // hull
    const hull = () => ell(c, 0, -20, 165, 68);
    const hg = c.createLinearGradient(0, -90, 0, 50); hg.addColorStop(0, flash ? '#FFF6D0' : '#FFCB3E'); hg.addColorStop(0.55, flash ? '#FFDF90' : rage ? '#E8701E' : '#E8941A'); hg.addColorStop(1, '#8A420C');
    hull(); c.fillStyle = hg; c.fill();
    c.save(); hull(); c.clip();
    rind(c, -170, -90, 340, 140, 34, '#9A5308', 4);
    c.fillStyle = '#7A3A06'; for (let j = 0; j < 9; j++) for (let i = 0; i < 21; i++) if ((i + j) % 2) { circ(c, -170 + i * 17, -90 + j * 17, 2.8); c.fill(); }
    ell(c, -30, -72, 100, 14, -0.05); c.fillStyle = 'rgba(255,250,200,.28)'; c.fill();
    c.restore();
    hull(); c.lineWidth = 5; c.strokeStyle = '#5A2A08'; c.stroke();
    if (rage) {
      c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 12);
      for (const p of [[-50, -76, -32, -48, -48, -24, -30, -2], [62, -72, 44, -44, 72, -18, 58, 8], [6, -84, -4, -56, 12, -38]]) { line(c, p, 7, '#FF3E1F'); line(c, p, 3, '#FFF08A'); }
      c.restore();
    }
    // juicer gondola
    line(c, [-60, 22, -54, 6], 6, '#4A2A5E'); line(c, [22, 22, 30, 6], 6, '#4A2A5E');
    roundRect(c, -110, 18, 170, 50, 14); c.fillStyle = '#5A3478'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#2E1440'; c.stroke();
    roundRect(c, -66, 30, 112, 26, 8); c.fillStyle = '#2E1440'; c.fill();
    c.save(); roundRect(c, -66, 30, 112, 26, 8); c.clip(); c.beginPath(); c.moveTo(-70, 60); for (let x = -70; x <= 50; x += 8) c.lineTo(x, 41 + Math.sin(x * 0.09 + t * 6) * 3); c.lineTo(50, 60); c.closePath(); c.fillStyle = rage ? '#FF7A1F' : '#FFD23E'; c.fill();
    for (let i = 0; i < 5; i++) { const k = (t * 0.7 + i * 0.21) % 1; disc(c, -52 + i * 22, 56 - k * 16, 2.4, 'rgba(255,255,255,.7)'); } c.restore();
    // scowling eyes on the bow
    for (const [x, y, rx, ry] of [[-128, -34, 15, 12], [-96, -44, 13, 11]]) { oval(c, x, y, rx, ry, 0.15, rage ? '#FFE0D0' : '#FFFFFF'); disc(c, x - 4, y + 2, 5.5, rage ? '#FF2A1A' : '#4A1420'); disc(c, x - 5.5, y, 1.8, '#FFFFFF'); }
    line(c, [-150, -52, -114, -40], 7, '#4A2208'); line(c, [-114, -62, -80, -53], 7, '#4A2208');
    // spout
    const glow = 0.6 + 0.4 * Math.sin(t * (rage ? 18 : 7));
    const mg = c.createRadialGradient(-95, 18, 2, -95, 18, rage ? 60 : 44);
    mg.addColorStop(0, `rgba(255,255,190,${glow})`); mg.addColorStop(0.4, `rgba(255,190,30,${glow * 0.8})`); mg.addColorStop(1, 'rgba(255,120,0,0)');
    circ(c, -95, 18, rage ? 60 : 44); c.fillStyle = mg; c.fill();
    roundRect(c, -120, 1, 46, 34, 9); c.fillStyle = '#C9CFDC'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2E1440'; c.stroke();
    roundRect(c, -113, 7, 32, 22, 6); c.fillStyle = '#FFD23E'; c.fill();
    for (let i = 0; i < 5; i++) poly(c, [-112 + i * 6.2, 7, -109 + i * 6.2, 13, -106 + i * 6.2, 7], '#FFFFFF');
    c.restore();
  }

  // ---------- pick-ups: takeout ----------
  function drawTakeout(c, kind, t) {
    c.save();
    c.rotate(Math.sin(t * 3) * 0.15);
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 42);
    const gc = ['255,206,74', '140,225,255', '255,96,70', '255,240,190'][kind] || '255,255,255';
    glow.addColorStop(0, `rgba(${gc},.65)`); glow.addColorStop(1, `rgba(${gc},0)`);
    disc(c, 0, 0, 42, glow);
    if (kind === 3) { // garlic bread, sliced and steaming
      for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; c.beginPath(); c.moveTo(-12 + i * 12, -12 - k * 14); c.quadraticCurveTo(-7 + i * 12, -17 - k * 14, -12 + i * 12, -23 - k * 14); c.lineWidth = 2.4; c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`; c.stroke(); }
      c.rotate(-0.25);
      roundRect(c, -27, -9, 54, 21, 10.5); c.fillStyle = '#C97F34'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#74390F'; c.stroke();
      for (let i = 0; i < 4; i++) { oval(c, -16 + i * 11, 0, 5.4, 9, 0.25, '#FFF0B8'); disc(c, -17 + i * 11, -3, 1.5, '#4F9A48'); disc(c, -14 + i * 11, 3, 1.5, '#4F9A48'); }
      c.restore(); return;
    }
    // a wire-handled carton
    const [front, side, trim] = [['#FFC93A', '#D9971A', '#7A3E08'], ['#BDEBFF', '#79BFE0', '#1F5E86'], ['#EE4C36', '#A92A1B', '#FFF0D0']][kind] || ['#fff', '#ccc', '#000'];
    c.beginPath(); c.arc(0, -10, 14, Math.PI, 0); c.lineWidth = 2.6; c.strokeStyle = '#E9EDF5'; c.stroke();
    poly(c, [-21, -12, 21, -12, 15, 20, -15, 20], front); poly(c, [21, -12, 15, 20, 9, 20, 13, -12], side);
    poly(c, [-21, -12, -9, -20, 11, -20, 21, -12], side); poly(c, [-21, -12, 21, -12, 0, -4], front); line(c, [-21, -12, 0, -4, 21, -12], 1.8, trim);
    // what's inside, as a little badge
    c.translate(-1, 8);
    if (kind === 0) { c.fillStyle = trim; c.font = '900 19px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×3', 0, 1); }
    if (kind === 1) { c.beginPath(); c.arc(0, 5, 10, Math.PI, 0); c.closePath(); c.fillStyle = '#F6DDAE'; c.fill(); c.lineWidth = 2; c.strokeStyle = trim; c.stroke(); line(c, [-5, 0, -1, -2.5], 2, '#FFFFFF'); }
    if (kind === 2) { disc(c, 0, 1, 9, '#FFD23E'); poly(c, [0, 1, 11, -5, 11, 5], front); disc(c, -4, -2, 1.9, '#D99F14'); disc(c, -1, 5, 1.6, '#D99F14'); line(c, [0, -8, 3, -13], 2, trim); disc(c, 4, -14, 2 + Math.sin(t * 20), '#FFF08A'); }
    c.restore();
  }

  window.SG_ART.themes.classic = {
    OUTFITS, drawRider,
    drawHero: drawVan, drawImp, drawDiver: drawBreadstick, drawGunner: drawSoda, drawMine: drawMeatball, drawBoss,
    drawPickup: drawTakeout,
    drawNonna,
    avatarY: 0.68, // where the rider sits on the phone's avatar: some of these hats are tall
  };
})();
