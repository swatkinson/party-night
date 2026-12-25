// The base levels a match is built on: a few bolted-down platforms and a lot of empty space.
//   base: { k: look, x, y, w } in cells (80px, see pieces.js). It sits at the top of its cell and can't be
//         moved, cut, broken or vacuumed
//   spawns: eight [x, y] cells to start in, each right above a base platform. Pieces can't go there
//   sky: [top, bottom] colours; scene: which backdrop art.js draws; grav?: gravity multiplier
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_LEVELS = factory();
})(typeof self !== 'undefined' ? self : this, () => ({
  bookshelf: { name: 'The Bookshelf', sky: ['#43305c', '#a2596b'], scene: 'shelf',
    base: [{ k: 'book', x: 6, y: 7, w: 8 }, { k: 'book', x: 1, y: 5, w: 3 }, { k: 'book', x: 16, y: 5, w: 3 }],
    spawns: [[6, 6], [8, 6], [11, 6], [13, 6], [1, 4], [3, 4], [16, 4], [18, 4]] },
  laundry: { name: 'Laundry Day', sky: ['#4b3f78', '#e8a87c'], scene: 'laundry',
    base: [{ k: 'ruler', x: 2, y: 7, w: 5 }, { k: 'ruler', x: 13, y: 7, w: 5 }, { k: 'book', x: 8, y: 4, w: 4 }],
    spawns: [[2, 6], [4, 6], [6, 6], [13, 6], [15, 6], [17, 6], [8, 3], [11, 3]] },
}));
