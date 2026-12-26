// Christmas mode on screen: Santa's Sweatshop, as it was first made. themes/classic.js has the same
// shape; see README.md for what each part is.
(() => {
  const P = window.Paper, { rect, poly, circ, star, line, shade, text, at } = P;
  const INK = '#2B1A10', CREAM = '#FFF6E4', RED = '#C8312F', GREEN = '#2F8A4A', GOLD = '#F2C230', BLUE = '#2F7FC1';
  const TOP = P.HEAD_TOP, W = P.HEAD_W, HY = P.JAW;

  // ---------- the cast ----------
  const HATS = {
    elf(c, t, h) { poly(c, [-W, t + 24, 23, t - 92, W, t + 24], h); rect(c, -W - 6, t + 12, 2 * W + 12, 20, '#fff'); circ(c, 23, t - 92, 13, '#fff'); },
    santa(c, t, h) { poly(c, [-W, t + 22, 13, t - 66, W + 38, t - 10, W, t + 22], h); rect(c, -W - 8, t + 10, 2 * W + 16, 24, '#fff'); circ(c, W + 38, t - 6, 16, '#fff'); },
    toque(c, t, h) { rect(c, -W - 2, t - 24, 2 * W + 4, 44, h); rect(c, -W - 6, t + 10, 2 * W + 12, 22, '#fff'); rect(c, -13, t - 48, 26, 26, '#fff'); },
  };
  const belt = (c) => { rect(c, -50, -46, 100, 13, INK, { shadow: false }); rect(c, -11, -50, 22, 21, GOLD, { shadow: false }); };
  const ears = (c, k) => { poly(c, [-W + 6, HY - 6, -W - 34, HY - 46, -W + 6, HY - 36], shade(k.skin, -.08)); poly(c, [W - 6, HY - 6, W + 34, HY - 46, W - 6, HY - 36], shade(k.skin, -.08)); };
  const scarf = (c, k) => { rect(c, -58, -106, 116, 17, k.hat); rect(c, 20, -96, 18, 44, k.hat); };
  const beard = (c) => poly(c, [-W - 4, HY + 6, W + 4, HY + 6, W - 10, HY + 66, 0, HY + 90, -W + 10, HY + 66], '#fff');
  const hat = (c, k) => HATS[k.top]?.(c, TOP, k.hat);
  const cast = {
    kid(seed) { const k = P.kidLook(seed, 'toque'); return { ...k, parts: { hat, chin: k.extra ? scarf : null } }; },
    worker: (n) => ({ skin: '#F6CFAE', coat: GREEN, top: 'elf', hat: P.PLAYERS[n % P.PLAYERS.length], parts: { hat, coat: belt, back: ears } }),
    boss: { skin: '#F3C3A3', coat: RED, top: 'santa', hat: RED, parts: { hat, coat: belt, chin: beard } },
  };

  // ---------- props ----------
  function parcel(c, x, y, s, colour, rot = 0, ribbon = GOLD) {
    at(c, x, y, s, rot, () => { rect(c, -34, -50, 68, 50, colour); rect(c, -7, -50, 14, 50, ribbon, { shadow: false }); poly(c, [0, -50, -26, -70, -22, -48], ribbon); poly(c, [0, -50, 26, -70, 22, -48], ribbon); });
  }
  function dud(c, x, y, s) { at(c, x, y, s, 0, () => { poly(c, [-44, 10, -34, -26, -4, -40, 32, -28, 46, 6, 26, 32, -24, 34], '#2A2624'); poly(c, [-28, -16, -4, -30, 4, -12, -14, 0], '#4B4541', { shadow: false }); poly(c, [12, 8, 32, -6, 32, 14], '#4B4541', { shadow: false }); }); }
  const order = (c) => { line(c, [-60, -43, 0, 8, 60, -43], '#C9B48E', 4); circ(c, 0, 10, 13, RED); };
  // Snow over the missing part of a smudged letter: w wide, on the line at y
  function blot(c, x, y, w, size) {
    const n = Math.max(2, Math.round(w / (size * .38)));
    c.fillStyle = '#A9C8DA';
    for (let k = 0; k < n; k++) { c.beginPath(); c.arc(x + w * (k + .5) / n, y - size * (.28 + .08 * P.noise(k, x, 3)), size * .36, 0, 7); c.fill(); }
    c.fillStyle = '#D3E6F0';
    for (let k = 0; k < n; k++) { c.beginPath(); c.arc(x + w * (k + .5) / n - size * .06, y - size * .38, size * .2, 0, 7); c.fill(); }
  }
  // The big parcel on the trolley, shut and then torn open
  const paperOf = (colour) => { const col = shade(colour, -.12); return [col, col === shade(GOLD, -.12) ? RED : GOLD]; };
  function shut(c, x, y, colour) {
    const [col, rib] = paperOf(colour);
    rect(c, x - 165, y - 312, 330, 272, col); rect(c, x - 23, y - 312, 46, 272, rib, { shadow: false });
    poly(c, [x, y - 310, x - 110, y - 390, x - 90, y - 292], rib); poly(c, [x, y - 310, x + 110, y - 390, x + 90, y - 292], rib);
  }
  function opened(c, x, y, colour) {
    const [col, rib] = paperOf(colour);
    rect(c, x - 165, y - 172, 330, 132, col); rect(c, x - 23, y - 172, 46, 132, rib, { shadow: false });
    poly(c, [x - 165, y - 172, x - 253, y - 146, x - 239, y - 106, x - 165, y - 132], shade(col, -.2)); poly(c, [x + 165, y - 172, x + 253, y - 152, x + 243, y - 110, x + 165, y - 132], shade(col, -.2));
  }
  // Where finished toys pile up, in front of the boss
  function store(c, made) {
    [[1410, -14, '#3F94CF'], [1466, 4, RED], [1516, 15, '#7B4BB3']].slice(0, made).forEach(([x, r, q]) => parcel(c, x, 676, 1, q, r));
    poly(c, [1376, 664, 1465, 684, 1558, 660, 1556, 706, 1580, 770, 1588, 826, 1550, 856, 1386, 856, 1344, 830, 1352, 770, 1380, 706], '#8C2F2A');
    line(c, [1382, 690, 1465, 710, 1554, 688], GOLD, 8);
    text(c, made, 1466, 800, 84, CREAM); text(c, 'IN THE SACK', 1466, 830, 22, CREAM);
  }
  const banner = (c, x, y, w, h, colour) => rect(c, x, y, w, h, colour);
  function vacancy(c, x) { c.globalAlpha = .22; rect(c, x - 40, 745, 80, 80, '#5A3418', { shadow: false }); poly(c, [x - 40, 745, x + 14, 690, x + 40, 745], '#5A3418', { shadow: false }); c.globalAlpha = 1; }

  // ---------- backdrops: drawn once each ----------
  function wall(x) {
    rect(x, 0, 0, 1600, 900, '#C39A68', { shadow: false, jit: 0 });
    for (let i = 0; i < 5; i++) rect(x, 0, 86 + i * 92, 1600, 4, '#A98052', { shadow: false });
  }
  function room(x, night) {
    const w = night ? ['#6F4A3A', '#654233', '#4A3022', '#38231A'] : ['#B5493C', '#A94236', '#8A5A34', '#6E4626'];
    rect(x, 0, 0, 1600, 900, w[0], { shadow: false, jit: 0 });
    for (let i = 0; i < 14; i++) rect(x, i * 120, 0, 56, 660, w[1], { shadow: false });
    rect(x, -10, 640, 1620, 270, w[2]); rect(x, 0, 654, 1600, 6, w[3], { shadow: false });
  }
  function fireplace(x, cx, y) {
    rect(x, cx - 170, y - 300, 340, 300, '#8B8378');
    for (let r = 0; r < 7; r++) for (let i = 0; i < 4; i++) rect(x, cx - 164 + i * 84, y - 294 + r * 42, 76, 34, (r + i) % 2 ? '#9A9287' : '#7C7469', { shadow: false });
    rect(x, cx - 195, y - 326, 390, 38, '#5A3418'); rect(x, cx - 108, y - 200, 216, 200, '#1C0F0A');
  }
  function tree(x, tx, y) {
    rect(x, tx - 20, y - 60, 40, 64, '#5A3418');
    [[150, 0], [120, -100], [88, -190]].forEach(([w, d], i) => poly(x, [tx - w, y - 50 + d, tx, y - 220 + d, tx + w, y - 50 + d], i % 2 ? '#37985A' : '#287A45'));
    [[-70, -75, RED], [40, -90, GOLD], [-30, -170, '#3F94CF'], [55, -190, RED], [0, -280, GOLD]].forEach(([a, b, q]) => circ(x, tx + a, y + b, 13, q));
    star(x, tx, y - 412, 34, GOLD);
  }
  const back = {
    lobby(x) { wall(x); rect(x, 0, 700, 1600, 200, '#94643B'); rect(x, -10, 700, 1620, 20, '#6E4626'); },
    shift(x, { columns, width, stock }) {
      wall(x);
      for (const { x: l, colour } of columns) {
        rect(x, l, 60, width, 770, '#94643B');
        rect(x, l + 8, 98, width - 16, stock[1] - 98, '#A87646', { shadow: false });
        rect(x, l + 8, stock[1] + 12, width - 16, 212, shade(colour, -.45), { shadow: false });
      }
      rect(x, -10, 832, 1620, 80, '#6E4626');
    },
    counter(x) { room(x); fireplace(x, 230, 656); tree(x, 1430, 672); },
    night: (x) => room(x, true),
    office(x) { room(x); fireplace(x, 1330, 656); },
    end(x) { room(x); tree(x, 1480, 690); },
  };
  // What moves in front of a backdrop, every frame
  const live = { counter: (c, t) => P.flames(c, 230, 656, t), office: (c, t) => P.flames(c, 1330, 656, t) };

  // ---------- sound ----------
  const sound = {
    voices: {
      worker: { step: .115, base: (seed) => 400 + (seed % 5) * 30, formant: 1.15, pitch: () => 1.9, rate: () => 1.15 },
      boss: { step: .17, base: () => 105, formant: .8, pitch: () => .4, rate: () => .9 },
    },
    fx: ({ tone, noise }) => ({
      bell: (t) => { tone(1568, t, .5, { g: .14 }); tone(2093, t + .09, .6, { g: .12 }); },
      done: (t) => [659, 784, 988].forEach((f, i) => tone(f, t + i * .07, .22, { g: .13 })),
      whistle: (t) => { for (let i = 0; i < 3; i++) { tone(700, t + i * .26, .2, { type: 'square', g: .06 }); tone(880, t + i * .26, .2, { type: 'square', g: .06 }); } },
      start: (t) => [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * .1, .3, { type: 'square', g: .06 })),
      dud: (t) => { tone(110, t, .22, { to: 50, g: .5 }); noise(t, .1, { f: 400, g: .3 }); },
    }),
    // A wonky music box over a plodding bass. Plays the k-th eighth note of a bar, len seconds long, at t
    music({ tone, noise, hz }, bar, k, t, len) {
      const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]], TUNE = [0, 2, 1, 2, 0, 1, 2, 1], ch = CHORDS[bar % 4];
      if (k % 4 === 0) tone(hz(ch[0] - 24 + (k ? 7 : 0)), t, len * 1.6, { type: 'triangle', g: .5 });
      if (k % 2 === 0) noise(t, .05, { f: 7500, g: k % 4 ? .1 : .05, type: 'highpass' });
      if (bar % 4 !== 3 || k < 5) tone(hz(ch[TUNE[(k + bar * 3) % 8]] + (bar % 8 > 3 && k % 3 === 0 ? 24 : 12)), t, len * 1.3, { g: .2 });
    },
  };

  // ---------- words ----------
  const elves = (n) => (n === 1 ? 'elf' : 'elves');
  const tv = {
    hiring: (n) => `NOW HIRING: ${n} MORE ${elves(n).toUpperCase()} NEEDED`, ready: (vip) => `${vip} can open the workshop`,
    ideas: 'Type ridiculous toys into your phone. Kids will order them.',
    steps: { draw: 'You see the letter. Black pen only.', paint: 'Soggy letter, no black. Colour is your only clue.', wrap: 'No letter at all. What IS this thing?' },
    news: [null, ['The kids are getting impatient.', 'And it snowed on the letters.'], ['Every kid in the world wants their toy NOW.', 'The letters are basically soup.', 'Good luck.']],
    clock: 'LETTERS STOP IN', closed: ['NO MORE', 'LETTERS!'], got: ['GOT', 'COAL'], over: 'Loading the sleigh...',
    chain: ['THE LETTER', 'DREW IT', 'PAINTED IT', 'WRAPPED IT'], packing: 'WAS WRAPPING IT', unpacked: 'NEVER WRAPPED',
    duds: 'Lumps of coal', dud: 'Coal', perfect: (n) => `a perfect night was ${n}`,
  };
  const phone = {
    paperwork: 'New elf paperwork', you: "You're an elf now,",
    need: (n) => `Need ${n} more ${elves(n)}`, open: 'Open the workshop!', here: (n) => `${n} ${elves(n)} here. The boss elf starts the game.`, again: 'The boss elf can start another game.',
    over: 'Loading the sleigh…', closed: 'No more letters!', noAnswer: 'No answer from the workshop. Try again.', smudged: 'The smudged letter',
    how: { draw: 'Read the letter, sketch the toy', paint: 'Soggy letter, colours only', wrap: 'Guess what it is' },
    shipped: ['Shipped!', 'Good enough!', 'Next!', 'Beautiful. Probably.', 'Santa would be proud-ish.'],
    gallery: 'The kids are opening their presents.', duds: 'Bring out the coal',
  };

  (window.Themes ||= {}).christmas = {
    title: "Santa's Sweatshop", tvTitle: "Santa's Sweatshop — TV", bar: '#94643B',
    colours: {
      ink: INK, cream: CREAM, gold: GOLD, sign: RED, signText: '#fff', signNote: '#FFE3C2', good: GREEN, okay: '#C9801B', bad: RED, loud: RED, count: GREEN,
      slip: '#FDF0C8', soft: '#6B4A2E', faint: '#8A6A45', ghost: '#D9CDB8', shelf: '#6E4626', bench: '#5A3418', low: '#C22A20', lower: '#FF6A50', stripes: ['#fff', '#D23A35'],
      hot: '#E0302A', tally: '#F0DDBE', dud: '#2A2624', night: '#2A2624', strip: '#3D2517', finalNote: '#FFE9C9',
    },
    stations: { draw: { name: 'DRAW', verb: 'drawing', colour: RED }, paint: { name: 'PAINT', verb: 'painting', colour: BLUE }, wrap: { name: 'WRAP', verb: 'wrapping', colour: GREEN } },
    cast, parcel, dud, order, blot, shut, opened, store, banner, vacancy, back, live, sound, words: { tv, phone },
  };
})();
