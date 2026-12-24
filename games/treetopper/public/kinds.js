// Shared by the server (lib/art.js validates drawings against it) and the pages (public/art.js
// renders with it): the three craft categories, their palettes and brush sizes, and the cookie
// cutter shapes. Change a palette here and both sides follow.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Kinds = make();
})(typeof self !== 'undefined' ? self : this, () => {
  const ROUNDS = ['ornament', 'sweater', 'cookie'];

  const KINDS = {
    // Freeform shiny baubles on a transparent square
    ornament: {
      name: 'Ornaments', one: 'ornament', size: 600,
      palette: ['#D7263D', '#F46036', '#F6C22B', '#E3B341', '#2E9D5B', '#1B998B', '#3A86FF', '#1F3C88', '#8E44AD', '#F28CC0', '#FFFFFF', '#B8C4CC'],
      sizes: [12, 28, 60], erase: 70, fill: true, minW: 6, maxW: 90,
      label: 'gift tag', write: 'Write gift tags', writeHow: 'A gift tag hangs on every ornament. Who is it for? What does it say?',
    },
    // A motif tile, knitted into a repeat on a sweater
    sweater: {
      name: 'Ugly Christmas Sweaters', one: 'sweater', size: 400,
      palette: ['#F4EEDC', '#C8102E', '#1E7B3A', '#F2B705', '#1D3E8A', '#6BC5E8', '#E85D9C', '#3A2A20'],
      sizes: [40, 72, 120], erase: 90, fill: true, minW: 20, maxW: 160,
      label: 'slogan', write: 'Write sweater slogans', writeHow: 'A slogan gets knitted across the chest. Make it loud.',
    },
    // Icing piped on a gingerbread cookie that the server deals out
    cookie: {
      name: 'Gingerbread Cookies', one: 'cookie', size: 500,
      palette: ['#FFFDF7', '#F7A8C4', '#D62839', '#3BA55C', '#F9D648', '#8FD3F4', '#5B3216'],
      sizes: [10, 20, 34], sprinkle: 40, fill: false, minW: 6, maxW: 60,
      label: 'bakery card', write: 'Name the cookies', writeHow: 'Every cookie gets a little card in the bakery window. What is it called?',
    },
  };

  // Sweater base colours and the four ways the motif repeats
  const SWEATERS = ['#B3202A', '#1F6B3A', '#1E2F5C', '#EFE6D2', '#6E1E2E', '#C99A2E', '#5A6470', '#2E7C86'];
  const LAYOUTS = [
    { id: 'grid', name: 'Grid' },
    { id: 'drop', name: 'Half-drop' },
    { id: 'centre', name: 'Big centre' },
    { id: 'fairisle', name: 'Fair isle' },
  ];

  // Cookie cutters, in a 500×500 box. Each is a union of simple parts: c circle [x, y, r],
  // e ellipse [x, y, rx, ry, angle], p polygon [x, y, ...], r rounded box [x, y, w, h, radius],
  // l thick line [w, x, y, ...] (a row of circles along the points).
  const SHAPES = {
    person: { name: 'Gingerbread person', parts: [{ c: [250, 102, 74] }, { r: [168, 160, 164, 196, 60] }, { l: [84, 96, 262, 200, 205, 300, 205, 404, 262] }, { l: [92, 208, 320, 168, 446] }, { l: [92, 292, 320, 332, 446] }] },
    star: { name: 'Star', parts: [{ p: star(250, 262, 236, 112, 5) }, { c: [250, 262, 120] }] },
    tree: { name: 'Christmas tree', parts: [{ p: [250, 28, 352, 168, 300, 168, 400, 300, 340, 300, 452, 418, 48, 418, 160, 300, 100, 300, 200, 168, 148, 168] }, { r: [212, 400, 76, 78, 14] }] },
    bell: { name: 'Bell', parts: [{ c: [250, 70, 34] }, { p: [250, 80, 330, 108, 362, 200, 372, 320, 446, 392, 54, 392, 128, 320, 138, 200, 170, 108] }, { c: [250, 150, 112] }, { c: [250, 418, 52] }] },
    cane: { name: 'Candy cane', parts: [{ l: [86, 318, 462, 318, 190, ...arc(222, 190, 96, 0, -Math.PI, 12), 126, 252] }] },
    stocking: { name: 'Stocking', parts: [{ r: [150, 40, 210, 92, 26] }, { r: [168, 110, 172, 250, 40] }, { e: [276, 372, 150, 92, 0] }, { c: [208, 350, 92] }] },
    snowman: { name: 'Snowman', parts: [{ c: [250, 350, 128] }, { c: [250, 186, 94] }, { c: [250, 74, 62] }, { r: [182, 10, 136, 30, 8] }] },
    mitten: { name: 'Mitten', parts: [{ e: [272, 214, 126, 168, 0] }, { e: [140, 236, 56, 96, -0.55] }, { r: [150, 330, 244, 136, 30] }] },
    reindeer: { name: 'Reindeer', parts: [{ e: [250, 300, 108, 132, 0] }, { c: [250, 398, 76] }, { e: [122, 262, 64, 30, 0.5] }, { e: [378, 262, 64, 30, -0.5] }, { l: [38, 206, 190, 172, 104, 120, 40] }, { l: [34, 172, 108, 96, 110] }, { l: [38, 294, 190, 328, 104, 380, 40] }, { l: [34, 328, 108, 404, 110] }] },
    snowflake: { name: 'Snowflake', parts: [{ c: [250, 250, 70] }, ...[0, 1, 2, 3, 4, 5].flatMap((i) => flakeArm(250, 250, i * Math.PI / 3))] },
    house: { name: 'Gingerbread house', parts: [{ r: [104, 220, 292, 236, 18] }, { p: [56, 250, 250, 60, 444, 250] }, { r: [316, 80, 58, 130, 8] }] },
    angel: { name: 'Angel', parts: [{ c: [250, 92, 62] }, { p: [250, 132, 384, 456, 116, 456] }, { r: [190, 380, 120, 76, 30] }, { e: [146, 232, 104, 62, -0.6] }, { e: [354, 232, 104, 62, 0.6] }] },
    holly: { name: 'Holly', parts: [{ p: holly(162, 300, 158, 100, -0.55) }, { p: holly(338, 300, 158, 100, 0.55) }, { c: [206, 170, 52] }, { c: [294, 170, 52] }, { c: [250, 100, 52] }] },
    heart: { name: 'Heart', parts: [{ c: [172, 180, 112] }, { c: [328, 180, 112] }, { p: [68, 222, 432, 222, 250, 460] }] },
    present: { name: 'Present', parts: [{ r: [86, 190, 328, 276, 24] }, { r: [64, 150, 372, 70, 18] }, { e: [190, 118, 74, 46, 0.4] }, { e: [310, 118, 74, 46, -0.4] }, { c: [250, 136, 34] }] },
  };

  function star(cx, cy, r1, r2, n) {
    const out = [];
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = -Math.PI / 2 + i * Math.PI / n; out.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); }
    return out;
  }
  function arc(cx, cy, r, from, to, steps) {
    const out = [];
    for (let i = 0; i <= steps; i++) { const a = from + (to - from) * i / steps; out.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); }
    return out;
  }
  function flakeArm(cx, cy, a) {
    const at = (d, da = 0) => [Math.round(cx + d * Math.cos(a + da)), Math.round(cy + d * Math.sin(a + da))];
    const [x1, y1] = at(214), [bx, by] = at(140), [l1, l2] = at(204, 0.42), [r1, r2] = at(204, -0.42);
    return [{ l: [54, cx, cy, x1, y1] }, { l: [38, bx, by, l1, l2] }, { l: [38, bx, by, r1, r2] }];
  }
  // A spiky holly leaf along an axis through (cx, cy)
  function holly(cx, cy, len, wid, a) {
    const pts = [], n = 5;
    const put = (u, v) => pts.push(Math.round(cx + u * Math.cos(a) - v * Math.sin(a)), Math.round(cy + u * Math.sin(a) + v * Math.cos(a)));
    for (let i = 0; i <= n * 2; i++) { const u = -len + (2 * len) * i / (n * 2), env = Math.sqrt(Math.max(0, 1 - (u / len) ** 2)); put(u, -(i % 2 ? wid * env : wid * env * 0.62)); }
    for (let i = n * 2; i >= 0; i--) { const u = -len + (2 * len) * i / (n * 2), env = Math.sqrt(Math.max(0, 1 - (u / len) ** 2)); put(u, i % 2 ? wid * env : wid * env * 0.62); }
    return pts;
  }

  return { ROUNDS, KINDS, SWEATERS, LAYOUTS, SHAPES, SHAPE_IDS: Object.keys(SHAPES), REACTIONS: ['snow', 'cookie', 'heart', 'laugh'] };
});
