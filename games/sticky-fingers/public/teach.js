// Sticky Fingers: the 30-second how-to-play. Four little scenes in a pretend museum, drawn by draw.js.
// SF_TEACH.draw(canvas, seconds) draws the moment and returns which scene it is.
window.SF_TEACH = (() => {
  const G = window.SF_GEO, D = window.SF_DRAW, T = window.SF_TUNING;
  const map = { id: 'old', name: '', rows: [
    '#################',
    '#...a...#...a...#',
    '#.......#.......#',
    '#...............#',
    '#...............#',
    '#.......#.......#',
    '#f.....f#.......#',
    '#################'] };
  const SCENES = [
    { title: 'The museum is dark', text: 'You only see what a flashlight touches. Your light winds up as you walk, and fades when you stand still.' },
    { title: 'Nobody tells you what’s been stolen', text: 'The screen shows things as somebody last saw them. Shine a light, then tell the others!' },
    { title: 'Light them up and run', text: 'Keep your own light on the burglar and you’re faster than they are. Lose them round a corner and you’re not.' },
    { title: 'Then tackle', text: 'Just touching them does nothing. Lunge at the right moment: miss, and you’re on the floor. Catch them three times to stop the heist.' },
  ];
  const EACH = 7.8;
  let M, w, chosen;
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
  // [[time, x, y], …] → where something is, and which way it's going
  function along(path, t) {
    let i = 0; while (i < path.length - 2 && t >= path[i + 1][0]) i++;
    const [a, x, y] = path[i], [b, u, v] = path[i + 1], k = (t - a) / (b - a), still = k >= 1 || k < 0 || (x === u && y === v);
    return { x: lerp(x, u, k), y: lerp(y, v, k), a: Math.atan2(v - y, u - x), moving: !still };
  }
  const known = (art = [0, 0], fuse = [0, 0]) => ({ art, fuse, plinths: [] });
  function moment(n, t) {
    const guard = (path, more = {}) => { const p = along(path, t); return { x: p.x, y: p.y, dir: more.dir ?? p.a, face: p.a, moving: p.moving, range: 4.6, half: T.light.half, look: 3, state: 'ok', ...more }; };
    const lit = (g, b) => G.lights(M, g, b.x, b.y, {});
    if (n === 0) {
      const g = guard([[0, 1.6, 4], [3.2, 7, 4], [6.2, 7, 4], [7.8, 9.5, 4]]);
      if (t > 3.2 && t < 6.2) { g.range = 4.6 * Math.max(0, Math.min(1, 1.6 - (t - 3.2) / 1.9)); g.dir = 0; }
      if (t > 6.2) g.range = 4.6 * Math.min(1, (t - 6.2) / 0.6);
      const b = { ...along([[0, 12.4, 6], [2, 12.6, 4.2], [7.8, 11.4, 4.4]], t), face: Math.PI, moving: true };
      return { known: known(), guards: [g], burglar: lit(g, b) ? b : null };
    }
    if (n === 1) {
      const g = guard([[0, 15, 5.5], [2.2, 15, 5.5], [4.4, 12.6, 4.4], [5, 12.5, 3.6], [7.8, 12.5, 3.3]], { look: 1 });
      const seen = t > 4.7; if (t < 2.2) g.range = 0;
      return { known: known([0, seen ? 1 : 0]), guards: [{ ...g, say: seen && t > 5 ? 'This one’s gone!' : '' }], note: t > 0.6 && t < 2.6 ? [12.5, 3.5, 'Stolen a minute ago. Looks fine, doesn’t it?'] : null, burglar: null };
    }
    if (n === 2) {
      const b = { ...along([[0, 6.4, 3.6], [1.1, 6.4, 3.6], [3.5, 14, 4.2], [4.4, 14.8, 5.8], [5.8, 11, 5.9], [7.8, 9.8, 6]], t), running: true }; b.face = b.a;
      const g = guard([[0, 1.6, 4.2], [1.1, 3.6, 4], [3.5, 12.6, 4.1], [4.1, 14, 4], [7.8, 15.4, 2.2]], { look: 0 });
      const on = lit(g, b); return { known: known(), guards: [{ ...g, boost: on }], burglar: on ? b : null, ripples: on ? [] : [{ x: b.x - 0.5, y: b.y, age: (t * 2.2) % 1 }] };
    }
    const b = { ...along([[0, 7.8, 4], [2.2, 13.4, 4], [2.3, 13.4, 4]], t), running: true }; b.face = 0; b.moving = t < 2.2;
    const p = along([[0, 3.8, 4], [2, 11.6, 4], [2.25, 13, 4], [7.8, 13, 4]], t), g = { x: p.x, y: p.y, face: 0, dir: 0, moving: t < 2, range: 4.6, half: T.light.half, look: 2, state: t > 2 && t < 2.3 ? 'lunge' : 'ok', boost: t < 2 };
    const q = along([[0, 5, 2], [3.6, 5, 2], [4.4, 9.8, 3], [4.7, 11, 3], [7.8, 11, 3]], t), h = { x: q.x, y: q.y, face: 0.15, dir: 0.15, moving: t > 3.6 && t < 4.4, range: 4, half: T.light.half, look: 5, state: t > 4.4 && t < 4.7 ? 'lunge' : t > 4.7 && t < 6.6 ? 'down' : 'ok' };
    return { known: known(), guards: [g, h], burglar: t < 2.25 ? b : null, smokes: t > 2.25 && t < 3.6 ? [{ x: 13.4, y: 4, r: 1.1, left: (3.6 - t) / 1.4 }] : [], note: t > 2.6 && t < 4.2 ? [13.2, 2.9, 'Caught!'] : t > 4.8 && t < 6.8 ? [11, 2.1, 'Missed.'] : null };
  }
  function draw(canvas, s) {
    if (!w) { M = G.compile(map); chosen = { fuse: [0, 1], art: [0, 1], exit: [] }; w = D.world(M, chosen, 70); }
    const n = Math.min(SCENES.length - 1, Math.floor(s / EACH)), t = Math.min(EACH - 0.01, s - n * EACH), c = canvas.getContext('2d'), k = canvas.width / M.w;
    c.setTransform(k, 0, 0, k, 0, 0);
    const v = moment(n, t); w.render(c, { t: s, dark: 0.74, names: false, ...v, over: (q) => { if (v.note) { const [x, y, str] = v.note; D.text(q, str, Math.min(M.w - 3.6, x), y, 0.42, { fill: '#FFE27A', stroke: '#0A0E28' }); } } });
    return n;
  }
  return { SCENES, EACH, draw, length: SCENES.length * EACH };
})();
