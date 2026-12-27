// Shared by the TV and the phones: portraits of the players, and drawings.
const Look = (() => {
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const COLOURS = ['#1f1b18', '#b23a2e', '#2a5f94', '#3f7d4a', '#e2a72e', '#7c4d2c'];
  const SIZES = [11, 34];

  // ---------- portraits: twelve sitters from the museum's permanent collection ----------
  const eyes = (o = {}) => `<g fill="#241a14"><circle cx="${43 + (o.dx || 0)}" cy="55" r="2.4"/><circle cx="${58 + (o.dx || 0)}" cy="55" r="2.4"/></g>`;
  const brow = (l, r, c) => `<path d="${l} ${r}" stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const nose = '<path d="M51 55 q4 8 -1 9" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.8" stroke-linecap="round"/>';
  const mouth = (d) => `<path d="${d}" fill="none" stroke="#6d2a22" stroke-width="2.4" stroke-linecap="round"/>`;
  const head = (c) => `<rect x="43" y="68" width="15" height="17" fill="${c}"/><rect x="43" y="70" width="15" height="7" fill="#000" opacity=".16"/><ellipse cx="50.5" cy="56" rx="17" ry="20" fill="${c}"/>`;
  const coat = (c, more = '') => `<path d="M12 122 Q14 86 43 82 L58 82 Q87 86 89 122Z" fill="${c}"/>${more}`;
  const ruff = Array.from({ length: 9 }, (_, i) => `<ellipse cx="${27 + i * 5.9}" cy="${81 + Math.sin(i / 8 * Math.PI) * 5}" rx="5.2" ry="7.5" fill="#f6eedc" stroke="#cbbd9d" stroke-width="1"/>`).join('');
  const LOOKS = [
    // The general: grey side whiskers, medals
    ['#5b2f2a', coat('#23365c', '<path d="M20 96 h16 M65 96 h16" stroke="#d8ab45" stroke-width="6" stroke-linecap="round"/><circle cx="34" cy="108" r="4" fill="#d8ab45"/><circle cx="44" cy="110" r="4" fill="#b23a2e"/>') + head('#e8b48f') + '<path d="M33 48 Q34 32 51 32 Q68 32 68 48 Q60 38 50 39 Q40 38 33 48Z M33 50 q-5 18 8 23 q-4 -10 -3 -20z M68 50 q5 18 -8 23 q4 -10 3 -20z" fill="#cfcac0"/><path d="M40 66 q10 -7 21 0 q-10 5 -21 0z" fill="#cfcac0"/>' + brow('M39 49 l8 1', 'M54 50 l8 -1', '#aaa498')],
    // The baroness: tall powdered hair, pearls
    ['#27474e', coat('#8c3b4f', '<path d="M37 88 q14 12 27 0" fill="none" stroke="#f6eedc" stroke-width="3.6" stroke-dasharray=".1 4.6" stroke-linecap="round"/>') + '<path d="M30 60 Q22 14 50 10 Q80 14 71 60 Q74 74 66 74 L35 74 Q27 74 30 60Z" fill="#e9e2d2"/>' + head('#f0c5a5') + '<path d="M33 50 Q36 34 51 35 Q66 34 68 50 Q60 41 50 42 Q41 41 33 50Z" fill="#e9e2d2"/><circle cx="60" cy="24" r="5" fill="#b23a2e"/><circle cx="60" cy="24" r="2" fill="#e2a72e"/>' + brow('M39 49 q4 -4 8 -1', 'M54 48 q4 -3 8 1', '#8c7a63') + mouth('M46 69 q5 3 9 -1')],
    // The scholar: round glasses, bald, big beard
    ['#3d3a28', coat('#2e2a26') + '<path d="M32 56 Q32 98 50 98 Q69 98 69 56Z" fill="#6b4024"/>' + head('#b77b52') + '<path d="M33 60 Q36 92 51 92 Q66 92 68 60 Q62 68 51 65 Q40 68 33 60Z" fill="#6b4024"/>' + mouth('M46 72 h9') + '<g fill="none" stroke="#d8ab45" stroke-width="2"><circle cx="43" cy="55" r="6.5"/><circle cx="59" cy="55" r="6.5"/><path d="M49.500 55 h3"/></g>'],
    // The astronomer: headwrap and gold earrings
    ['#32275a', coat('#c07a2b') + head('#6b4226') + '<path d="M31 48 Q28 18 52 18 Q76 20 70 48 Q51 34 31 48Z" fill="#2f7d78"/><path d="M34 42 Q50 24 69 40 M38 30 Q52 20 66 28" fill="none" stroke="#e2a72e" stroke-width="2.6"/><circle cx="33" cy="66" r="3.5" fill="none" stroke="#e2a72e" stroke-width="2"/><circle cx="68" cy="66" r="3.5" fill="none" stroke="#e2a72e" stroke-width="2"/>' + brow('M39 48 q4 -3 8 0', 'M54 48 q4 -3 8 0', '#2c1a10') + mouth('M45 68 q6 4 12 0')],
    // The duke: ruff and pointed beard
    ['#4a1f24', coat('#1f1b18') + head('#eec09b') + ruff + '<path d="M33 52 Q31 32 51 31 Q71 32 68 52 Q64 42 51 42 Q38 42 33 52Z" fill="#8d3f1d"/><path d="M45 71 h12 l-6 13z" fill="#8d3f1d"/><path d="M41 66 q5 -5 10 -1 q5 -4 10 1 q-5 3 -10 1 q-5 2 -10 -1z" fill="#8d3f1d"/>' + brow('M38 48 l9 2', 'M54 50 l9 -4', '#6d2f15')],
    // The poet: wild curls, green cravat
    ['#6a5432', coat('#443055', '<path d="M42 84 l9 10 l9 -10 l-3 22 l-12 0z" fill="#3f7d4a"/>') + [[33, 40], [38, 30], [49, 25], [61, 28], [69, 38], [31, 52], [71, 51], [44, 33], [57, 33]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9.5" fill="#241a14"/>`).join('') + head('#d9a076') + '<path d="M34 48 Q40 34 51 40 Q62 34 68 48 Q56 42 51 44 Q44 42 34 48Z" fill="#241a14"/>' + brow('M39 50 q4 -4 8 -2', 'M54 48 q4 -2 8 2', '#241a14') + mouth('M46 70 q5 -3 10 0')],
    // The industrialist: top hat, monocle, moustache
    ['#2c4a37', coat('#3b3a40', '<path d="M43 84 l8 14 l8 -14z" fill="#f6eedc"/><path d="M45 88 h12 l-6 5z" fill="#b23a2e"/>') + head('#e6ab84') + '<rect x="34" y="8" width="33" height="32" rx="2" fill="#1f1b18"/><rect x="34" y="31" width="33" height="6" fill="#8c3b4f"/><rect x="26" y="37" width="49" height="5" rx="2.5" fill="#1f1b18"/><circle cx="58" cy="55" r="7" fill="#fff" fill-opacity=".2" stroke="#d8ab45" stroke-width="2"/><path d="M63 60 q6 14 2 26" fill="none" stroke="#d8ab45" stroke-width="1.2"/><path d="M33 65 q9 5 18 -1 q9 6 18 1 q-6 9 -18 3 q-12 6 -18 -3z" fill="#3a2516"/>'],
    // The widow: black veil, unimpressed
    ['#58504a', '<path d="M28 60 Q22 20 51 18 Q80 20 74 60 L84 118 L18 118Z" fill="#1c1a20"/>' + coat('#26232b') + head('#f1d3bd') + '<path d="M33 50 Q36 32 51 33 Q66 32 68 50 Q51 36 33 50Z" fill="#4c4a52"/><circle cx="51" cy="88" r="5" fill="#2a5f94" stroke="#d8ab45" stroke-width="2"/>' + brow('M38 50 h9', 'M54 50 h9', '#4c4a52') + mouth('M46 71 q5 -4 10 0')],
    // The sailor: cap, red beard, pipe
    ['#24506b', coat('#1d2c48', '<path d="M34 88 h34 M30 100 h42" stroke="#f6eedc" stroke-width="4"/>') + '<path d="M32 58 Q32 92 51 92 Q70 92 69 58Z" fill="#c4622a"/>' + head('#e9b591') + '<path d="M33 60 Q36 88 51 88 Q66 88 68 60 Q60 68 51 66 Q42 68 33 60Z" fill="#c4622a"/><path d="M29 42 Q30 24 51 24 Q72 24 73 42Z" fill="#f6eedc"/><path d="M29 42 h44 l4 6 h-48z" fill="#1d2c48"/><path d="M56 72 l16 5 v-6 h7 v12 h-10 l-13 -8z" fill="#5a3218"/>'],
    // The empress: crown and long braids
    ['#7a2f28', coat('#4b3a86', '<path d="M22 100 q28 16 57 0" fill="none" stroke="#e2a72e" stroke-width="5"/>') + '<path d="M32 46 q-8 26 -3 58 M69 46 q8 26 3 58" stroke="#1f1b18" stroke-width="10" stroke-dasharray="8 1.5" fill="none"/>' + head('#c98d62') + '<path d="M32 52 Q31 32 51 32 Q71 32 69 52 Q60 40 51 40 Q42 40 32 52Z" fill="#1f1b18"/><path d="M34 34 l-2 -18 l10 9 l9 -13 l9 13 l10 -9 l-2 18z" fill="#e2a72e"/><circle cx="51" cy="28" r="3" fill="#b23a2e"/>' + brow('M39 49 q4 -3 8 0', 'M54 49 q4 -3 8 0', '#1f1b18') + mouth('M46 69 q5 2 10 0')],
    // The painter: beret, stubble, smock
    ['#8a6a2f', coat('#d9cfb8', '<circle cx="30" cy="106" r="4" fill="#b23a2e"/><circle cx="40" cy="112" r="3" fill="#2a5f94"/><circle cx="70" cy="104" r="4" fill="#e2a72e"/><path d="M40 84 q11 9 22 0 l-3 8 h-16z" fill="#b23a2e"/>') + head('#f0c5a5') + '<path d="M34 62 Q36 78 51 78 Q66 78 67 62 Q51 72 34 62Z" fill="#8a6a50" opacity=".45"/><path d="M26 42 Q24 22 52 22 Q82 24 74 42 Q52 34 26 42Z" fill="#8c2f3a"/><path d="M50 23 q2 -7 6 -7" stroke="#8c2f3a" stroke-width="3" fill="none"/><path d="M34 41 q-3 8 0 14 M67 41 q3 8 0 14" stroke="#5a3a22" stroke-width="5" fill="none"/>' + brow('M39 49 q4 -4 8 0', 'M54 50 h8', '#5a3a22') + mouth('M46 70 q6 3 10 -2')],
    // The heiress: bob and cloche hat
    ['#1f4d46', coat('#d8ab45', '<path d="M38 86 q13 14 26 0" stroke="#1f1b18" stroke-width="2.5" fill="none" stroke-dasharray=".1 4" stroke-linecap="round"/>') + '<path d="M29 72 Q24 28 51 27 Q78 28 73 72 Q66 76 64 66 L37 66 Q35 76 29 72Z" fill="#5a2415"/>' + head('#a3683f') + '<path d="M33 52 Q34 34 51 34 Q68 34 68 52 L62 46 L40 46Z" fill="#5a2415"/><path d="M29 45 Q26 17 51 16 Q76 17 73 45 Q51 35 29 45Z" fill="#7c1d3c"/><path d="M29 45 Q51 35 73 45 L72 38 Q51 28 30 38Z" fill="#e2a72e"/><circle cx="66" cy="34" r="6" fill="#f6eedc"/><circle cx="66" cy="34" r="2.5" fill="#b23a2e"/>' + brow('M39 50 q4 -4 8 -1', 'M54 49 q4 -3 8 1', '#38160c') + mouth('M46 69 q5 4 10 -1')],
  ];
  const portrait = (i) => {
    const [bg, art] = LOOKS[((i % LOOKS.length) + LOOKS.length) % LOOKS.length];
    return `<svg class="portrait" viewBox="0 0 101 122" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="101" height="122" fill="${bg}"/><ellipse cx="50" cy="50" rx="46" ry="52" fill="#fff" opacity=".1"/>${art}${eyes()}${nose}</svg>`;
  };
  const face = (p, cls = '') => `<span class="face ${cls}">${portrait(p ? p.look : 0)}</span>`;

  // ---------- drawings: strokes on a 1000×800 sheet ----------
  function stroke(x, s, upTo = s.p.length) {
    const p = s.p, n = Math.min(upTo, p.length) & ~1;
    if (n < 2) return;
    x.strokeStyle = x.fillStyle = COLOURS[s.c];
    x.lineWidth = SIZES[s.w]; x.lineCap = x.lineJoin = 'round';
    if (n === 2) { x.beginPath(); x.arc(p[0], p[1], SIZES[s.w] / 2, 0, 7); x.fill(); return; }
    x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 2; i < n - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    x.lineTo(p[n - 2], p[n - 1]);
    x.stroke();
  }
  // Draws the first `points` numbers of the drawing (all of it by default) to fill a canvas
  function draw(cv, strokes, points = Infinity) {
    const x = cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, cv.width, cv.height);
    x.scale(cv.width / 1000, cv.height / 800);
    for (const s of strokes || []) { if (points <= 0) break; stroke(x, s, points); points -= s.p.length; }
  }
  const length = (strokes) => (strokes || []).reduce((n, s) => n + s.p.length, 0);
  // Shrinks an element's text until it fits its box
  function fit(el, max, min = 14) {
    let size = max;
    el.style.fontSize = size + 'px';
    while (size > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) el.style.fontSize = (size -= Math.max(1, size * .05)) + 'px';
  }
  return { esc, COLOURS, SIZES, portrait, face, stroke, draw, length, fit, count: LOOKS.length };
})();
