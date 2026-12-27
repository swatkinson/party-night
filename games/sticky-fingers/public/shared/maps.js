// Sticky Fingers: the museums, as data. A new one needs no code: add it to MAPS and the tests check it.
//
// `rows` is a floor plan, one character per tile, walled all round:
//   #  wall            +  door (touching + tiles are one door)     =  glass: light gets through, people don't
//   o  column          b  bench                                    .  floor
//   P  empty plinth    S  plinth with a statue
//   f  a fuse box could go here    a  a painting could go here    (both hang on the # next to them)
//   x  an exit could go here (next to the outside wall)    v  vent    g  where a guard starts
// `mirror: true` means rows hold the left half and the middle column.
// `shapes` are walls that don't fit the tiles: { kind: 'wall' | 'glass' | 'block' | 'low', pts, hue }.
// `extra` hangs things on those: { spot: 'a', x, y, fx, fy }, where (fx, fy) points at the wall.
// Rules: at least 8 f, 12 a, 8 x, 8 v and 6 g; two ways out of every room; locking any door cuts nothing off.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SF_MAPS = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  // A straight wall from one point to another, `th` thick
  const bar = (kind, x1, y1, x2, y2, th = 0.45) => {
    const m = Math.hypot(x2 - x1, y2 - y1), nx = (-(y2 - y1) / m) * th / 2, ny = ((x2 - x1) / m) * th / 2;
    return { kind, pts: [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]] };
  };
  const block = (hue, cx, cy, r, n, turn = 0, ry = r) => ({ kind: 'block', hue, pts: Array.from({ length: n }, (_, i) => [cx + r * Math.cos(turn + i * 2 * Math.PI / n), cy + ry * Math.sin(turn + i * 2 * Math.PI / n)]) });
  // Something hung on a bar, k of the way along, on its left (side 1) or right (side -1)
  const hang = (spot, x1, y1, x2, y2, k, side) => {
    const m = Math.hypot(x2 - x1, y2 - y1), nx = (-(y2 - y1) / m) * side, ny = ((x2 - x1) / m) * side;
    return { spot, x: x1 + (x2 - x1) * k + nx * 0.72, y: y1 + (y2 - y1) * k + ny * 0.72, fx: -nx, fy: -ny };
  };

  const A = [4, 5.6, 10, 3.4], B = [4, 16.4, 10, 18.6], C = [30.6, 3.4, 36.6, 5.6], D = [30.6, 18.6, 36.6, 16.4];

  const MAPS = {
    old: {
      id: 'old', name: 'The Old Museum', blurb: 'Grand halls, side galleries and a door round every corner.', mirror: true,
      rows: [
        '#####################',
        '#a.x...#v....a#.v..a.',
        '#......#......+......',
        '#......+......+..S...',
        '#f.....+......#......',
        '#..P...#..S...#......',
        '#.....a#f....a#a..f..',
        '###++#####++#######++',
        '#x....a#a....f.......',
        '#......#..o...o...o..',
        '#.P....+........g..g.',
        '#......+........g...S',
        '#v.....#..o...o...o..',
        '#f....a#v....a....f..',
        '###++####++#####++###',
        '#a.....#......#.....a',
        '#......#...P..#......',
        '#......+......+..P...',
        '#..S...+......+......',
        '#x.....#......#......',
        '#...f.v#.x..a.#v..x..',
        '#####################',
      ],
    },
    modern: {
      id: 'modern', name: 'The Modern Museum', blurb: 'Open plan, odd angles, and glass you can see through but not run through.',
      rows: [
        '#########################################',
        '#v..x...f...a...x.a.#.v...x...a..f..x..v#',
        '#...................#...................#',
        '#...................#...................#',
        '#f.....................................f#',
        '#.........P.................P...........#',
        '#.......................................#',
        '###++####.......................===++===#',
        '#......a#.......................=.......#',
        '#f......#.......................=......a#',
        '#.......+.......................+.......#',
        '#x..S...+.....g..........g......+..S...x#',
        '#....v..#.....g..........g......=..v....#',
        '#a......#.....g..........g......=......f#',
        '###++####.......................===++===#',
        '#.......................................#',
        '#.........S.................P...........#',
        '#a.....................................a#',
        '#...................#...................#',
        '#...................#...................#',
        '#v..x...a...f...x.v.#.a..x..f...a..x...v#',
        '#########################################',
      ],
      shapes: [
        bar('wall', ...A), bar('wall', ...B), bar('wall', ...C), bar('wall', ...D),
        bar('glass', 14, 3.2, 15.6, 8.6, 0.24), bar('glass', 15.6, 14.4, 14, 18.8, 0.24),
        bar('glass', 26.4, 8.6, 28, 3.2, 0.24), bar('glass', 28, 18.8, 26.4, 14.4, 0.24),
        bar('glass', 18, 6.4, 23, 6.4, 0.24), bar('glass', 18, 15.6, 23, 15.6, 0.24),
        block('#E4572E', 20.5, 11, 2.3, 7, 0.4), block('#F2B632', 11.4, 11.2, 0.95, 4, 0.35), block('#3BB3A9', 29.4, 10.8, 0.95, 3, 0.9),
      ],
      extra: [hang('a', ...A, 0.5, 1), hang('a', ...A, 0.5, -1), hang('a', ...C, 0.5, 1), hang('f', ...C, 0.5, -1), hang('f', ...B, 0.5, 1), hang('a', ...B, 0.5, -1), hang('a', ...D, 0.5, 1), hang('a', ...D, 0.5, -1)],
    },
  };
  for (const m of Object.values(MAPS)) if (m.mirror) m.rows = m.rows.map((r) => r + [...r.slice(0, -1)].reverse().join(''));
  return MAPS;
});
