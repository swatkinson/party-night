// Arenas and house rules. To add an arena, copy one and move things around.
//   plats: { k: look, x, y, w, h, a?: angle in radians, ...how it moves }
//     looks: book, ruler, cushion (bouncy), tray, block, pencil, plate, beam
//     move: { x, y, t }  glides to x,y and back in t seconds      spin: radians per second
//     swing: { len, a, t } hangs from a point len above, swinging by a radians every t seconds
//   sky: [top, bottom] colours; scene: which backdrop art.js draws; grav?: gravity multiplier
// The stage is 1600×900. Below it is the vacuum. test/sim.test.js checks every arena seats 8 bunnies.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_ARENAS = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const ARENAS = {
    bookshelf: { name: 'The Bookshelf', sky: ['#43305c', '#a2596b'], scene: 'shelf', plats: [
      { k: 'book', x: 800, y: 640, w: 420, h: 44 }, { k: 'book', x: 330, y: 520, w: 280, h: 40 }, { k: 'book', x: 1270, y: 520, w: 280, h: 40 }, { k: 'ruler', x: 800, y: 380, w: 300, h: 24 }] },
    kitchen: { name: 'Kitchen Counter', sky: ['#1f5460', '#7fb08a'], scene: 'kitchen', plats: [
      { k: 'tray', x: 400, y: 660, w: 380, h: 32 }, { k: 'tray', x: 1200, y: 660, w: 380, h: 32 }, { k: 'plate', x: 800, y: 500, w: 240, h: 26, move: { x: 0, y: -160, t: 6 } }, { k: 'plate', x: 260, y: 380, w: 200, h: 26 }, { k: 'plate', x: 1340, y: 380, w: 200, h: 26 }] },
    toybox: { name: 'Toy Box', sky: ['#28407a', '#d9826b'], scene: 'toys', plats: [
      { k: 'block', x: 300, y: 610, w: 170, h: 110 }, { k: 'block', x: 1300, y: 610, w: 170, h: 110 }, { k: 'pencil', x: 800, y: 560, w: 420, h: 30, spin: 0.55 }, { k: 'block', x: 580, y: 300, w: 120, h: 80 }, { k: 'block', x: 1020, y: 300, w: 120, h: 80 }] },
    couch: { name: 'Couch Cushions', sky: ['#5a2f45', '#c9874f'], scene: 'couch', plats: [
      { k: 'cushion', x: 420, y: 640, w: 340, h: 70 }, { k: 'cushion', x: 1180, y: 640, w: 340, h: 70 }, { k: 'book', x: 800, y: 460, w: 320, h: 40 }, { k: 'ruler', x: 330, y: 330, w: 220, h: 24 }, { k: 'ruler', x: 1270, y: 330, w: 220, h: 24 }] },
    clock: { name: 'Inside the Clock', sky: ['#2a2430', '#9a7440'], scene: 'clock', plats: [
      { k: 'beam', x: 800, y: 650, w: 300, h: 34 }, { k: 'plate', x: 430, y: 560, w: 240, h: 28, move: { x: 0, y: -260, t: 8 } }, { k: 'plate', x: 1170, y: 300, w: 240, h: 28, move: { x: 0, y: 260, t: 8 } }, { k: 'pencil', x: 800, y: 330, w: 260, h: 24, spin: -0.7 }] },
    attic: { name: 'Attic Beams', sky: ['#1d2b45', '#5f6f8f'], scene: 'attic', plats: [
      { k: 'beam', x: 460, y: 620, w: 460, h: 34, a: 0.16 }, { k: 'beam', x: 1140, y: 620, w: 460, h: 34, a: -0.16 }, { k: 'tray', x: 800, y: 400, w: 260, h: 30, swing: { len: 520, a: 0.42, t: 5 } }, { k: 'book', x: 200, y: 360, w: 180, h: 38 }, { k: 'book', x: 1400, y: 360, w: 180, h: 38 }] },
    bathtub: { name: 'Bath Time', sky: ['#2c6f8f', '#bfe3d8'], scene: 'bath', grav: 0.6, plats: [
      { k: 'tray', x: 800, y: 670, w: 340, h: 32 }, { k: 'cushion', x: 340, y: 560, w: 220, h: 56, move: { x: 130, y: 0, t: 7 } }, { k: 'cushion', x: 1260, y: 560, w: 220, h: 56, move: { x: -130, y: 0, t: 7 } }, { k: 'plate', x: 800, y: 360, w: 220, h: 26 }] },
    laundry: { name: 'Laundry Line', sky: ['#4b3f78', '#e8a87c'], scene: 'laundry', plats: [
      { k: 'ruler', x: 380, y: 600, w: 300, h: 26, swing: { len: 640, a: 0.3, t: 6 } }, { k: 'ruler', x: 1220, y: 600, w: 300, h: 26, swing: { len: 640, a: -0.3, t: 6 } }, { k: 'cushion', x: 800, y: 680, w: 260, h: 60 }, { k: 'book', x: 800, y: 420, w: 260, h: 38 }] },
  };

  // House rules shake up a round from round 3 on. Values are multipliers on the sim's constants.
  const RULES = {
    none: { name: '', blurb: '' },
    moon: { name: 'Moon Dust', blurb: 'Gravity is on a break.', grav: 0.5 },
    sugar: { name: 'Sugar Rush', blurb: 'Gadgets recharge twice as fast.', cd: 0.5 },
    polish: { name: 'Fresh Polish', blurb: 'Every surface is slippery.', grip: 0.09 },
    fluff: { name: 'Extra Fluffy', blurb: 'Everyone is huge.', size: 1.5 },
    hungry: { name: 'Hungry Vacuum', blurb: 'It starts climbing right away.', vacuum: 0.2 },
    wobble: { name: 'Loose Screws', blurb: 'Platforms fly off at a touch.', loose: 3 },
  };
  return { ARENAS, RULES };
});
