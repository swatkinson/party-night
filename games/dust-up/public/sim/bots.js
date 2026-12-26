// The bots' brains. A few times a second a bot looks at the fight and decides what to press; the sim then
// moves it like anyone else, so it can't do anything a player can't.
//   1. In the air with nothing below: get back to a platform, with a jump, a wall or the move gadget
//   2. Something dangerous coming: jump over it, or put the umbrella up
//   3. Otherwise go after someone, platform by platform, and use gadgets when they'd hit
// SKILLS says how fast they think, how straight they aim and how eager they are.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_BOTS = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const SKILLS = {
    easy: { name: 'Easy', think: [0.18, 0.2], aim: 0.34, fire: 0.09, dodge: 0.25, wait: 1.6, rest: 0.35 },
    normal: { name: 'Normal', think: [0.1, 0.1], aim: 0.14, fire: 0.24, dodge: 0.6, wait: 0.7, rest: 0.12 },
    mean: { name: 'Mean', think: [0.05, 0.05], aim: 0.04, fire: 0.45, dodge: 0.9, wait: 0.2, rest: 0 },
  };

  function createBrain(sim, { skill, C, GADGETS, PIECES }) {
    const K = SKILLS[skill] || SKILLS.normal, { rng, R } = sim;
    const len = (x, y) => Math.hypot(x, y) || 1;
    const wide = (pl) => (Math.abs(Math.cos(pl.a)) * pl.w + Math.abs(Math.sin(pl.a)) * pl.h) / 2;
    const high = (pl) => (Math.abs(Math.sin(pl.a)) * pl.w + Math.abs(Math.cos(pl.a)) * pl.h) / 2;
    const top = (pl) => pl.y - high(pl);
    const trap = (pl) => PIECES[pl.piece]?.trap;
    // Somewhere a bunny can stand: flat, not a trap, not spinning, still above the vacuum
    const solid = (pl) => !trap(pl) && !pl.gone && !pl.spin && (Math.abs(Math.sin(pl.a)) < 0.4 || Math.abs(Math.cos(pl.a)) < 0.15) && wide(pl) > 26 && top(pl) < sim.vacuum - 50 && top(pl) > 30;
    const under = (x, y, deep = 9999) => sim.plats.find((pl) => solid(pl) && Math.abs(x - pl.x) < wide(pl) + 8 && top(pl) > y - 12 && top(pl) < y + deep);
    const along = (pl, x) => { const m = Math.max(0, wide(pl) - 30); return Math.max(pl.x - m, Math.min(pl.x + m, x)); };
    const clear = (x, y, x2, y2) => { const n = Math.ceil(len(x2 - x, y2 - y) / 34); for (let i = 1; i < n; i++) { const a = x + ((x2 - x) * i) / n, b = y + ((y2 - y) * i) / n; if (sim.plats.some((pl) => !pl.gone && Math.abs(a - pl.x) < wide(pl) && Math.abs(b - pl.y) < high(pl))) return false; } return true; };

    // Would standing at (x, y) hurt?
    function deadly(p, x, y) {
      for (const pl of sim.plats) {
        if (!trap(pl) || Math.abs(pl.x - x) > 200 || Math.abs(pl.y - y) > 200) continue;
        const d = len(pl.x - x, pl.y - y), ux = Math.sin(pl.a), uy = -Math.cos(pl.a);
        if (pl.piece === 'mousetrap' && !(pl.wait > 0.3) && d < 66) return true;
        if (pl.piece === 'pins' && d < 74) return true;
        if (pl.piece === 'cracker' && d < (pl.fuse ? 175 : 66)) return true;
        if (pl.piece === 'pendulum' && len(pl.x + pl.vx * 0.2 - x, pl.y + pl.vy * 0.2 - y) < 92) return true;
        if (pl.piece === 'candle' && (pl.lit || pl.warm)) { const up = (x - pl.x) * ux + (y - pl.y) * uy, side = Math.abs((x - pl.x) * -uy + (y - pl.y) * ux); if (up > 0 && up < 165 && side < 48) return true; }
      }
      return sim.props.some((q) => q.kind === 'jacks' && len(q.x - x, q.y - y) < 60);
    }
    // The first shot on its way here, if it'll arrive soon
    const incoming = (p) => sim.shots.find((s) => {
      if ((s.owner === p.id && s.kind !== 'kernel' && s.kind !== 'ball') || ['sock', 'spring', 'hook'].includes(s.kind)) return false;
      const dx = p.x - s.x, dy = p.y - s.y, vx = s.vx - p.vx, vy = s.vy - p.vy, v = vx * vx + vy * vy;
      if (s.kind === 'yoyo') return len(dx, dy) < 175;
      if (s.kind === 'kernel' && s.life - s.t < 0.5 && len(dx, dy) < 160) return true;
      if (!v) return false;
      const t = (dx * vx + dy * vy) / v;
      return t > 0 && t < 0.45 && len(dx - vx * t, dy - vy * t) < R + s.r + 16;
    });

    // How far across two jumps carry you while going `rise` up (298 is as high as they go)
    const REACH = (rise) => C.RUN * 0.88 * (0.79 + Math.sqrt((2 * (298 - rise)) / C.GRAV));
    // Bots tire: the longer a fight lasts, the less they dodge and the closer they get
    const fresh = () => Math.max(0.25, 1 - sim.clock / 32);
    // Which platform to head for next on the way to `goal`: a short search over what a double jump can reach
    function hopTo(from, goal) {
      if (!from || !goal || from === goal) return null;
      const stops = sim.plats.filter(solid), seen = new Map([[from, null]]), queue = [from];
      const near = (a, b) => { const gap = Math.max(0, Math.abs(a.x - b.x) - wide(a) - wide(b)), rise = top(a) - top(b); return rise < 272 && gap < REACH(Math.max(-300, rise)); };
      while (queue.length) {
        const a = queue.shift();
        if (a === goal) { let b = a; while (seen.get(b) !== from) b = seen.get(b); return b; }
        for (const b of stops) if (!seen.has(b) && near(a, b)) { seen.set(b, a); queue.push(b); }
      }
      return null;
    }

    // Slot of a gadget that's ready, by id
    const ready = (p, id) => { const i = sim.gadgets.indexOf(id); return i >= 0 && p.cd[i] <= 0 ? i : -1; };
    function rescue(p, inp, home) {
      const tx = along(home, p.x), ty = top(home) - R, dx = tx - p.x, dy = ty - p.y, d = len(dx, dy);
      const go = (id, x, y) => { const i = ready(p, id); if (i < 0) return false; const l = len(x, y); inp.ax = x / l; inp.ay = y / l; inp.g[i] = true; return true; };
      if (d < 420 && clear(p.x, p.y, home.x, home.y - 1) && go('band', home.x - p.x, home.y - p.y)) return;
      if (go('band', dx, dy + 14) || go('popper', dx * 0.7, dy - 160) || go('feather', dx, dy) || go('sock', dx, dy - 90)) return;
      if (go('dryer', -dx * 0.4, Math.abs(dy) + 200) || go('box', 0, 1) || go('umbrella', 0, -1)) return;
      if (p.vy > 200) go('swap', (sim.players.find((q) => q !== p && !q.out)?.x || p.x) - p.x, (sim.players.find((q) => q !== p && !q.out)?.y || p.y) - p.y);
    }

    // How to use each gadget on someone: [should I, aim x, aim y]
    function shot(p, id, foe, d, see) {
      const lead = d / 900, fx = foe.x + foe.vx * lead - p.x, fy = foe.y + Math.min(foe.vy, 500) * lead * 0.6 - p.y;
      const straight = see && d < GADGETS[id].bot;
      if (id === 'popcorn') { const far = foe.x + foe.vx * 0.5 - p.x, c = Math.max(-0.94, Math.min(0.94, far / 880)); return [d > 130 && d < 760, c, -Math.sqrt(1 - c * c)]; } // thrown high, so it comes down on them as it pops
      if (id === 'gum') return [see && d < 500, fx, fy - d * 0.14];
      if (id === 'static') return [d < 185, fx, fy];
      if (id === 'yoyo') return [d < 200, fx, fy];
      if (id === 'marble') return [d < 340 && Math.abs(foe.y - p.y) < 90 && see, fx, fy];
      if (id === 'iron') return [foe.y > p.y + 50 && foe.y < p.y + 480 && Math.abs(foe.x + foe.vx * 0.25 - p.x) < 62 && !!under(p.x, p.y), 0, 1];
      if (id === 'jacks') return [d < 330 && p.ground, fx, fy + 60];
      if (id === 'plane') return [d > 160 && d < 900, fx, fy];
      if (id === 'magnet') return [d < 420 && d > 110 && sim.gadgets.some((g) => ['static', 'yoyo', 'marble'].includes(g) && p.cd[sim.gadgets.indexOf(g)] < 0.7) && rng() < 0.6, fx, fy];
      if (id === 'umbrella') return [false, 0, -1];
      if (id === 'dryer') return [see && d < 240 && !under(foe.x + Math.sign(fx) * 190, foe.y), fx, fy];
      if (id === 'spring' || id === 'box' || id === 'feather') return [false, 0, 0];
      if (id === 'sock') return [see && d > 420 && d < 700 && !!foe.ground && rng() < 0.3, fx, fy - 60];
      if (id === 'popper') return [false, 0, 0];
      if (id === 'swap') return [false, 0, 0];
      return [straight, fx, fy];
    }

    function decide(p) {
      const inp = { x: 0, y: 0, ax: 0, ay: 0, jump: false, g: [false, false, false] };
      const foes = sim.players.filter((q) => q !== p && !q.out);
      // Whoever's close, and standing still is asking for it
      if (p.foe?.out || !p.foe || rng() < 0.04) p.foe = foes.map((q) => ({ q, d: len(q.x - p.x, (q.y - p.y) * 1.5) + rng() * 260 - (len(q.vx, q.vy) < 40 ? 240 : 0) })).sort((a, b) => a.d - b.d)[0]?.q;
      const foe = p.foe;
      // A paper plane in flight: the stick steers it
      if (p.pilot && foe) { inp.x = (foe.x - p.pilot.x) / len(foe.x - p.pilot.x, foe.y - p.pilot.y); inp.y = (foe.y - p.pilot.y) / len(foe.x - p.pilot.x, foe.y - p.pilot.y); return inp; }
      const jump = () => { if (!p.was.jump) inp.jump = true; };

      if (!p.ground) {
        const landing = under(p.x + p.vx * 0.18, p.y + R, 900), plan = p.plan && sim.plats.includes(p.plan) && solid(p.plan) ? p.plan : null;
        const home = plan && top(plan) > p.y - 250 ? plan : landing || sim.plats.filter(solid).sort((a, b) => cost(a) - cost(b))[0];
        function cost(pl) { const dx = Math.max(0, Math.abs(pl.x - p.x) - wide(pl)), up = p.y - top(pl); return dx * 1.4 + (up > 0 ? up * 1.8 : -up * 0.5) + (up > 260 ? 900 : 0); }
        if (home) {
          const x = along(home, p.x), dx = x - p.x, below = top(home) < p.y + R, safe = Math.abs(p.x - home.x) < wide(home) - 6;
          // From underneath, come round the side
          inp.x = below && safe && top(home) < p.y - 60 ? Math.sign(p.x - home.x) || 1 : Math.abs(dx) < 14 ? 0 : Math.sign(dx);
          if (p.vy > -120 && p.jumps > 0 && (below || (!safe && !landing && p.y > top(home) - 150))) jump();
          if (p.wall && p.vy > 0 && (below || !landing)) { inp.x = p.wall.x * -1; jump(); }
          if (!landing && !safe && p.jumps < 1 && !p.wall && p.vy > 80 && p.y > top(home) - 130) { rescue(p, inp, home); }
        }
        if (rng() < K.dodge * 0.5) { const s = incoming(p); if (s && ready(p, 'umbrella') >= 0) inp.g[ready(p, 'umbrella')] = true; }
        if (foe) attack(p, inp, foe);
        // Hold a jump on the way up: letting go cuts it short
        if (p.vy < -60 && p.was.jump) inp.jump = true;
        return inp;
      }

      // On the ground
      const pl = p.ground;
      p.plan = null;
      const s = incoming(p);
      if (s && rng() < K.dodge * fresh()) {
        const u = ready(p, 'umbrella');
        if (u >= 0) inp.g[u] = true;
        else { jump(); inp.x = Math.sign(p.x - s.x) || 1; if (!under(p.x + inp.x * 150, p.y)) inp.x *= -0.4; }
        return inp;
      }
      if (deadly(p, p.x, p.y)) { const way = [-1, 1].find((d) => under(p.x + d * 110, p.y) && !deadly(p, p.x + d * 110, p.y)) || Math.sign(pl.x - p.x) || 1; inp.x = way; if (rng() < 0.6) jump(); return inp; }

      const low = top(pl) > sim.vacuum - 190;
      let aimAt = foe ? foe.x : sim.W / 2, next = null;
      if (low) { next = sim.plats.filter((q) => solid(q) && q !== pl && top(q) < top(pl) - 60).map((q) => hopTo(pl, q)).find(Boolean) || null; }
      else if (foe) { const theirs = foe.ground && solid(foe.ground) ? foe.ground : under(foe.x, foe.y, 700); if (theirs && theirs !== pl) next = hopTo(pl, theirs); }
      if (p.rest > sim.clock && !low) return attack(p, inp, foe), inp;
      if (rng() < K.rest * 0.12) p.rest = sim.clock + 0.3 + rng() * 0.8;

      if (next) {
        const tx = along(next, p.x), gap = Math.abs(tx - p.x), rise = top(pl) - top(next);
        const edge = pl.x + Math.sign(tx - pl.x) * (wide(pl) - 18), above = Math.abs(p.x - next.x) < wide(next) + 24 && rise > 40;
        const over = rise < -30 && Math.abs(p.x - next.x) < wide(next);
        if (over) { // it's below: walk off whichever end has something under it
          const want = Math.sign((foe ? foe.x : next.x) - pl.x) || 1, side = [want, -want].find((q) => under(pl.x + q * (wide(pl) + 45), p.y + 40)) || want;
          inp.x = side; p.plan = next;
        } else if (above) { inp.x = Math.sign(p.x - next.x) || 1; const out = next.x + inp.x * (wide(next) + 60); if (!under(out, p.y, 60)) inp.x *= -1; if (Math.abs(p.x - next.x) > wide(next) - 10) { jump(); p.plan = next; } } // right below it: step out from under first
        else if (gap < 14 || Math.abs(edge - p.x) < 42 || (gap < 230 && rise > 40)) { inp.x = Math.sign(tx - p.x); if (rise > -60 || gap > 120) jump(); p.plan = next; } else inp.x = Math.sign(tx - p.x);
      } else if (foe) {
        // Same platform (or no way across): keep the distance the attack gadget likes
        const like = { popcorn: 300, plane: 420, ball: 300, scissors: 260, jacks: 200, iron: 0, static: 110, yoyo: 130, marble: 60 }[sim.gadgets[0]] ?? 200;
        const keep = Math.max(sim.gadgets[0] === 'popcorn' ? 200 : 0, like * (0.35 + 0.65 * fresh()));
        const dx = foe.x - p.x, flat = Math.abs(foe.y - p.y) < 130;
        if (!flat || Math.abs(dx) > keep + 40) inp.x = Math.sign(dx); else if (Math.abs(dx) < keep - 70 && under(p.x - Math.sign(dx) * 120, p.y)) inp.x = -Math.sign(dx) * 0.8;
        aimAt = foe.x;
        if (sim.gadgets[0] === 'iron' && Math.abs(dx) < 150 && ready(p, 'iron') >= 0 && rng() < K.fire) { jump(); p.plan = pl; inp.x = Math.sign(dx); }
        if (rng() < 0.03) { jump(); p.plan = pl; }
      }
      // Watch the edge and what's on the floor ahead
      const dir = Math.sign(inp.x) || Math.sign(p.vx);
      if (!p.plan && dir) {
        const ahead = p.x + p.vx * 0.2 + dir * 34;
        if (!under(ahead, p.y, 330)) { inp.x = Math.abs(p.x - pl.x) > wide(pl) - 60 || Math.sign(p.vx) === dir ? Math.sign(along(pl, pl.x) - p.x) : 0; }
        else if (deadly(p, p.x + dir * 85, p.y)) { if (under(p.x + dir * 260, p.y, 200) && !deadly(p, p.x + dir * 260, p.y)) { jump(); inp.x = dir; p.plan = under(p.x + dir * 260, p.y, 200); } else inp.x = 0; }
      }
      if (foe) attack(p, inp, foe);
      return inp;
    }
    function attack(p, inp, foe) {
      if (!foe || sim.t < C.READY + K.wait || inp.g.some(Boolean)) return;
      const d = len(foe.x - p.x, foe.y - p.y), see = d < 950 && clear(p.x, p.y, foe.x, foe.y);
      for (let i = 0; i < sim.gadgets.length; i++) {
        const id = sim.gadgets[i];
        if (!id || p.cd[i] > 0 || rng() > K.fire) continue;
        if (foe.shield > 0 || foe.marble > 0 || foe.safe > 0) continue;
        const [yes, x, y] = shot(p, id, foe, d, see);
        if (!yes) continue;
        const a = Math.atan2(y, x) + (rng() - 0.5) * 2 * K.aim;
        inp.ax = Math.cos(a); inp.ay = Math.sin(a); inp.g[i] = true;
        return;
      }
    }

    return (p, dt) => {
      p.think -= dt;
      if (p.think > 0) return;
      p.think = K.think[0] + rng() * K.think[1];
      p.in = decide(p);
    };
  }
  return { SKILLS, createBrain };
});
