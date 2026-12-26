// Shared by the server (lib/art.js validates drawings against it) and the pages (public/art.js
// renders with it): the three craft categories, and for each theme their words, palettes, cookie
// cutters, base colours and reactions. The kinds are called ornament, sweater and cookie everywhere
// in the code; in the classic theme they show up as cake toppers, aprons and cookies.
//
// Both themes play by the same numbers: CRAFTS holds the canvas and brush sizes, and every theme has
// `colours` palette entries per kind, 8 base colours, the 4 layouts and 15 cutters (tested).
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Kinds = make();
})(typeof self !== 'undefined' ? self : this, () => {
  const ROUNDS = ['ornament', 'sweater', 'cookie'];

  const CRAFTS = {
    // Freeform, on a transparent square
    ornament: { size: 600, sizes: [12, 28, 60], erase: 70, fill: true, minW: 6, maxW: 90, colours: 12 },
    // A motif tile that repeats across something to wear
    sweater: { size: 400, sizes: [40, 72, 120], erase: 90, fill: true, minW: 20, maxW: 160, colours: 8 },
    // Icing piped on a cookie that the server deals out
    cookie: { size: 500, sizes: [10, 20, 34], sprinkle: 40, fill: false, minW: 6, maxW: 60, colours: 7 },
  };
  const LAYOUT_IDS = ['grid', 'drop', 'centre', 'fairisle'];

  // Cookie cutters, in a 500×500 box. Each is a union of simple parts: c circle [x, y, r],
  // e ellipse [x, y, rx, ry, angle], p polygon [x, y, ...], r rounded box [x, y, w, h, radius],
  // l thick line [w, x, y, ...] (a row of circles along the points).
  const CLASSIC_SHAPES = {
    star: { name: 'Star', parts: [{ p: star(250, 262, 236, 112, 5) }, { c: [250, 262, 120] }] },
    heart: { name: 'Heart', parts: [{ c: [172, 180, 112] }, { c: [328, 180, 112] }, { p: [68, 222, 432, 222, 250, 460] }] },
    cupcake: { name: 'Cupcake', parts: [{ p: [104, 276, 396, 276, 352, 474, 148, 474] }, { e: [250, 256, 182, 66, 0] }, { e: [250, 186, 138, 66, 0] }, { e: [250, 124, 88, 56, 0] }, { c: [250, 58, 38] }] },
    rollingpin: { name: 'Rolling pin', parts: [{ l: [172, 172, 328, 328, 172] }, { l: [66, 62, 438, 438, 62] }, { c: [62, 438, 46] }, { c: [438, 62, 46] }] },
    cat: { name: 'Cat', parts: [{ c: [230, 152, 106] }, { p: [128, 136, 126, 16, 218, 62] }, { p: [332, 136, 334, 16, 242, 62] }, { e: [230, 348, 132, 134, 0] }, { r: [112, 410, 236, 72, 34] }, { l: [50, 320, 450, 408, 440, 446, 372, 424, 296] }] },
    dino: { name: 'Dinosaur', parts: [{ e: [274, 296, 150, 104, 0] }, { l: [88, 186, 276, 140, 190, 142, 104] }, { e: [124, 88, 88, 50, 0] }, { r: [166, 322, 88, 146, 28] }, { r: [306, 322, 88, 146, 28] }, { l: [66, 392, 296, 442, 326] }, { l: [42, 442, 326, 474, 296] }, { p: [206, 218, 232, 148, 276, 200] }, { p: [270, 202, 312, 144, 342, 214] }] },
    rocket: { name: 'Rocket', parts: [{ e: [250, 212, 100, 196, 0] }, { p: [180, 236, 72, 372, 84, 426, 200, 372] }, { p: [320, 236, 428, 372, 416, 426, 300, 372] }, { r: [184, 356, 132, 56, 16] }, { p: [192, 404, 250, 494, 308, 404] }] },
    teapot: { name: 'Teapot', parts: [{ e: [246, 306, 152, 132, 0] }, { r: [156, 412, 180, 46, 20] }, { e: [246, 184, 92, 36, 0] }, { c: [246, 132, 34] }, { l: [62, 366, 330, 418, 270, 452, 188] }, { l: [42, 128, 238, 66, 222, 36, 288, 62, 352, 124, 372] }] },
    duck: { name: 'Duck', parts: [{ e: [230, 344, 180, 118, 0] }, { c: [312, 172, 104] }, { e: [430, 190, 58, 32, 0.1] }, { p: [96, 380, 34, 214, 176, 262] }] },
    fish: { name: 'Fish', parts: [{ e: [212, 256, 178, 126, 0] }, { p: [330, 256, 480, 124, 446, 256, 480, 388] }, { p: [132, 172, 236, 60, 306, 168] }, { p: [170, 356, 218, 440, 274, 360] }] },
    flower: { name: 'Flower', parts: [{ c: [250, 250, 110] }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ c: [Math.round(250 + 142 * Math.cos(i * Math.PI / 3 - Math.PI / 2)), Math.round(250 + 142 * Math.sin(i * Math.PI / 3 - Math.PI / 2)), 84] }))] },
    mushroom: { name: 'Mushroom', parts: [{ p: arc(250, 256, 212, -Math.PI, 0, 24) }, { r: [38, 226, 424, 76, 38] }, { r: [172, 270, 156, 204, 56] }] },
    snail: { name: 'Snail', parts: [{ c: [204, 232, 160] }, { l: [96, 84, 412, 384, 412] }, { l: [84, 384, 406, 418, 262] }, { l: [26, 408, 250, 380, 160] }, { l: [26, 432, 250, 462, 164] }, { c: [378, 152, 25] }, { c: [464, 156, 25] }] },
    crown: { name: 'Crown', parts: [{ p: [66, 420, 44, 150, 158, 268, 250, 84, 342, 268, 456, 150, 434, 420] }, { r: [60, 356, 380, 96, 24] }, { c: [48, 142, 36] }, { c: [250, 76, 40] }, { c: [452, 142, 36] }] },
    butterfly: { name: 'Butterfly', parts: [{ e: [142, 178, 116, 128, -0.5] }, { e: [358, 178, 116, 128, 0.5] }, { e: [160, 356, 88, 100, 0.45] }, { e: [340, 356, 88, 100, -0.45] }, { r: [218, 104, 64, 336, 32] }, { l: [22, 240, 118, 196, 34] }, { l: [22, 260, 118, 304, 34] }, { c: [194, 32, 20] }, { c: [306, 32, 20] }] },
  };

  const CHRISTMAS_SHAPES = {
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

  const craft = (kind, own) => ({ ...CRAFTS[kind], ...own });
  const layouts = (...names) => LAYOUT_IDS.map((id, i) => ({ id, name: names[i] }));

  const THEMES = {
    classic: {
      KINDS: {
        ornament: craft('ornament', {
          name: 'Cake Toppers', one: 'cake topper',
          palette: ['#E4405F', '#FF8A4C', '#FFCE3A', '#8A5232', '#7CC04B', '#2BB5A0', '#45A5EE', '#3B4BA0', '#9A5BC8', '#FF9CC8', '#FFFFFF', '#3B2A33'],
          label: 'flag', write: 'Write the little flags', writeHow: 'Every topper gets a little flag. What is the occasion? What went wrong?',
        }),
        sweater: craft('sweater', {
          name: 'Ugly Aprons', one: 'apron',
          palette: ['#FFFFFF', '#E4405F', '#58A84F', '#FFC83A', '#2F5FB3', '#7CCBEA', '#F07BB0', '#3A2A20'],
          label: 'slogan', write: 'Write apron slogans', writeHow: 'A slogan gets stitched across the bib. Make it loud.',
        }),
        cookie: craft('cookie', {
          name: 'Cookies', one: 'cookie',
          palette: ['#FFFDF7', '#F7A8C4', '#E0475B', '#86C96B', '#F9D648', '#8FD3F4', '#5B3216'],
          label: 'bakery card', write: 'Name the cookies', writeHow: 'Every cookie gets a little card on the bake stall. What is it called?',
        }),
      },
      BASES: ['#2F7FA8', '#E8707E', '#F6EBD8', '#F2B84B', '#7FB08A', '#7A5AA6', '#3E4653', '#D2693C'],
      LAYOUTS: layouts('Grid', 'Half-drop', 'Big centre', 'Fancy bands'),
      SHAPES: CLASSIC_SHAPES,
      REACTIONS: ['cake', 'cookie', 'heart', 'laugh'],
    },
    christmas: {
      KINDS: {
        ornament: craft('ornament', {
          name: 'Ornaments', one: 'ornament',
          palette: ['#D7263D', '#F46036', '#F6C22B', '#E3B341', '#2E9D5B', '#1B998B', '#3A86FF', '#1F3C88', '#8E44AD', '#F28CC0', '#FFFFFF', '#B8C4CC'],
          label: 'gift tag', write: 'Write gift tags', writeHow: 'A gift tag hangs on every ornament. Who is it for? What does it say?',
        }),
        sweater: craft('sweater', {
          name: 'Ugly Christmas Sweaters', one: 'sweater',
          palette: ['#F4EEDC', '#C8102E', '#1E7B3A', '#F2B705', '#1D3E8A', '#6BC5E8', '#E85D9C', '#3A2A20'],
          label: 'slogan', write: 'Write sweater slogans', writeHow: 'A slogan gets knitted across the chest. Make it loud.',
        }),
        cookie: craft('cookie', {
          name: 'Gingerbread Cookies', one: 'cookie',
          palette: ['#FFFDF7', '#F7A8C4', '#D62839', '#3BA55C', '#F9D648', '#8FD3F4', '#5B3216'],
          label: 'bakery card', write: 'Name the cookies', writeHow: 'Every cookie gets a little card in the bakery window. What is it called?',
        }),
      },
      BASES: ['#B3202A', '#1F6B3A', '#1E2F5C', '#EFE6D2', '#6E1E2E', '#C99A2E', '#5A6470', '#2E7C86'],
      LAYOUTS: layouts('Grid', 'Half-drop', 'Big centre', 'Fair isle'),
      SHAPES: CHRISTMAS_SHAPES,
      REACTIONS: ['snow', 'cookie', 'heart', 'laugh'],
    },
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

  return { ROUNDS, CRAFTS, LAYOUT_IDS, THEMES, DEFAULT_THEME: 'classic' };
});
