// The base levels a match is built on: a few bolted-down platforms and a lot of empty space.
//   size: [columns, rows] of 80px cells. The view is 16:9, and what's left below the rows is the vacuum's
//   base: { k: look, x, y, w } in cells. It sits at the top of its cell and can't be moved, cut, broken or
//         vacuumed. up: true stands it on end, w cells tall. h makes it a solid block of w by h cells.
//         move: { x, y, t } glides it that many cells and back in t seconds; its path is off limits too
//   spawns: eight [x, y] cells to start in, each right above a platform that stays put. Pieces can't go there
//   sky: [top, bottom] colours; scene: which backdrop art.js draws; grav?: gravity multiplier
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_LEVELS = factory();
})(typeof self !== 'undefined' ? self : this, () => ({
  bookshelf: { name: 'The Bookshelf', size: [25, 12], sky: ['#43305c', '#a2596b'], scene: 'shelf',
    base: [{ k: 'book', x: 8, y: 9, w: 9 }, { k: 'book', x: 1, y: 6, w: 4 }, { k: 'book', x: 20, y: 6, w: 4 }, { k: 'book', x: 10, y: 4, w: 5 }, { k: 'book', x: 6, y: 1, w: 3, up: true }, { k: 'book', x: 18, y: 1, w: 3, up: true }],
    spawns: [[8, 8], [10, 8], [14, 8], [16, 8], [1, 5], [4, 5], [20, 5], [23, 5]] },
  laundry: { name: 'Laundry Day', size: [25, 12], sky: ['#4b3f78', '#e8a87c'], scene: 'laundry',
    base: [{ k: 'ruler', x: 2, y: 9, w: 6 }, { k: 'ruler', x: 17, y: 9, w: 6 }, { k: 'book', x: 10, y: 6, w: 5 }, { k: 'ruler', x: 2, y: 4, w: 3 }, { k: 'ruler', x: 20, y: 4, w: 3 }, { k: 'tray', x: 8, y: 2, w: 2, move: { x: 7, y: 0, t: 8 } }],
    spawns: [[2, 8], [4, 8], [7, 8], [17, 8], [20, 8], [22, 8], [10, 5], [14, 5]] },
  kitchen: { name: 'Clean Dishes', size: [26, 13], sky: ['#2f5a62', '#e0b070'], scene: 'kitchen',
    base: [{ k: 'plate', x: 3, y: 10, w: 7 }, { k: 'plate', x: 16, y: 10, w: 7 }, { k: 'plate', x: 10, y: 6, w: 6 }, { k: 'plate', x: 1, y: 6, w: 4 }, { k: 'plate', x: 21, y: 6, w: 4 }, { k: 'plate', x: 6, y: 3, w: 3 }, { k: 'plate', x: 17, y: 3, w: 3 }, { k: 'cushion', x: 12, y: 11, w: 2 }],
    spawns: [[3, 9], [6, 9], [9, 9], [16, 9], [19, 9], [22, 9], [10, 5], [15, 5]] },
  toybox: { name: 'The Toy Box', size: [26, 13], sky: ['#3a4a8c', '#e58f8f'], scene: 'toys',
    base: [{ k: 'block', x: 3, y: 7, w: 2, h: 2 }, { k: 'block', x: 3, y: 9, w: 2, h: 2 }, { k: 'block', x: 21, y: 7, w: 2, h: 2 }, { k: 'block', x: 21, y: 9, w: 2, h: 2 }, { k: 'pencil', x: 7, y: 10, w: 5 }, { k: 'pencil', x: 14, y: 10, w: 5 }, { k: 'block', x: 12, y: 5, w: 2, h: 2 }, { k: 'pencil', x: 7, y: 4, w: 3 }, { k: 'pencil', x: 16, y: 4, w: 3 }],
    spawns: [[3, 6], [4, 6], [21, 6], [22, 6], [7, 9], [11, 9], [14, 9], [18, 9]] },
  bath: { name: 'Bath Time', size: [25, 12], sky: ['#2c5d86', '#8fd0cf'], scene: 'bath', grav: 0.76,
    base: [{ k: 'plate', x: 9, y: 9, w: 7 }, { k: 'plate', x: 2, y: 7, w: 4 }, { k: 'plate', x: 19, y: 7, w: 4 }, { k: 'plate', x: 11, y: 4, w: 3 }, { k: 'cushion', x: 5, y: 10, w: 2 }, { k: 'cushion', x: 18, y: 10, w: 2 }],
    spawns: [[9, 8], [11, 8], [13, 8], [15, 8], [2, 6], [5, 6], [19, 6], [22, 6]] },
  clock: { name: 'Inside the Clock', size: [28, 14], sky: ['#3b2a3f', '#b98545'], scene: 'clock',
    base: [{ k: 'brass', x: 9, y: 11, w: 10 }, { k: 'brass', x: 8, y: 6, w: 4 }, { k: 'brass', x: 16, y: 6, w: 4 }, { k: 'brass', x: 3, y: 10, w: 3, move: { x: 0, y: -6, t: 9 } }, { k: 'brass', x: 22, y: 4, w: 3, move: { x: 0, y: 6, t: 9 } }, { k: 'brass', x: 14, y: 1, w: 3, up: true }],
    spawns: [[9, 10], [12, 10], [15, 10], [18, 10], [8, 5], [11, 5], [16, 5], [19, 5]] },
  attic: { name: 'The Attic', size: [28, 14], sky: ['#2b2c4a', '#a9745b'], scene: 'attic',
    base: [{ k: 'beam', x: 6, y: 11, w: 6 }, { k: 'beam', x: 16, y: 11, w: 6 }, { k: 'beam', x: 11, y: 8, w: 6 }, { k: 'beam', x: 5, y: 7, w: 3 }, { k: 'beam', x: 20, y: 7, w: 3 }, { k: 'beam', x: 12, y: 4, w: 4 }, { k: 'beam', x: 2, y: 4, w: 6, up: true }, { k: 'beam', x: 25, y: 4, w: 6, up: true }],
    spawns: [[6, 10], [8, 10], [10, 10], [17, 10], [19, 10], [21, 10], [12, 3], [15, 3]] },
  couch: { name: 'Under the Couch', size: [28, 14], sky: ['#5a2f45', '#c9874f'], scene: 'couch',
    base: [{ k: 'beam', x: 6, y: 1, w: 16 }, { k: 'beam', x: 7, y: 2, w: 4, up: true }, { k: 'beam', x: 20, y: 2, w: 4, up: true }, { k: 'pencil', x: 9, y: 11, w: 10 }, { k: 'book', x: 2, y: 9, w: 5 }, { k: 'book', x: 21, y: 9, w: 5 }, { k: 'cushion', x: 13, y: 7, w: 2 }],
    spawns: [[9, 10], [12, 10], [15, 10], [18, 10], [2, 8], [5, 8], [22, 8], [25, 8]] },
}));
