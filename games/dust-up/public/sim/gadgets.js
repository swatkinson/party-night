// Every gadget in Dust-Up, one entry each. Each round everyone gets the same three: one of each role.
// This is the file to edit to add one:
//   name, blurb   shown before each round (blurb: what it does, under 60 characters)
//   role          'attack' knocks bunnies out, 'move' gets you around, 'wild' does something else
//   cd            cooldown in seconds
//   bot           how far away (px) a bot will use it
//   use(sim, p, dir)   p is the bunny, dir a unit vector (its aim)
// use() may return false for "can't use that now", which costs no cooldown.
// Its picture is SPRITES[id] in public/sprites.js. The helpers on `sim` are listed at the top of sim.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_GADGETS = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const lob = (dir, speed, lift) => ({ vx: dir.x * speed, vy: dir.y * speed - lift });

  const GADGETS = {
    popcorn: {
      name: 'Popcorn', blurb: 'Lob a kernel. It bounces, then it pops. Hard.', role: 'attack', cd: 4.4, bot: 480,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'kernel', x: p.x + dir.x * 26, y: p.y + dir.y * 26, ...lob(dir, 720, 230), r: 11, grav: 1, bounce: 0.5, life: 1.35, spin: 9, fuse: true,
          end: (s) => sim.blast(s.x, s.y, 102, { owner: s.owner, how: 'popped' }),
        });
      },
    },
    scissors: {
      name: 'Scissors', blurb: 'Fly straight. Snip bunnies. Cut platforms in half.', role: 'attack', cd: 5, bot: 700,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'scissors', x: p.x + dir.x * 34, y: p.y + dir.y * 34, vx: dir.x * 900, vy: dir.y * 900, r: 15, grav: 0.12, life: 1.6, spin: 16, ghost: true, cuts: 1,
          player: (s, q) => sim.ko(q, s.owner, 'snipped'),
          plat(s, pl) {
            if (s.lastCut && (s.lastCut === pl.id || s.lastCut === pl.from)) return;
            const halves = sim.split(pl, s.x, s.y);
            s.lastCut = halves ? halves[0].from : pl.id;
            if (--s.cuts <= 0) s.dead = true;
          },
        });
      },
    },
    dryer: {
      name: 'Hair Dryer', blurb: 'Blast hot air. Shoves everything, including you.', role: 'move', cd: 3, bot: 260,
      use(sim, p, dir) { p.dry = { t: 0.6, x: dir.x, y: dir.y }; sim.fx('dryer', p.x, p.y); },
    },
    band: {
      name: 'Rubber Band', blurb: 'Snap to a platform, or yank a bunny over.', role: 'move', cd: 2.4, bot: 420,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'hook', x: p.x, y: p.y, vx: dir.x * 1500, vy: dir.y * 1500, r: 9, grav: 0, life: 0.42, tether: true, ghost: true,
          player(s, q) {
            s.dead = true;
            const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
            sim.push(q, ((p.x - q.x) / d) * 1050, ((p.y - q.y) / d) * 1050 - 260, p.id);
            q.stun = Math.max(q.stun, 0.3);
            sim.fx('twang', q.x, q.y);
          },
          plat(s, pl) { s.dead = true; p.reel = { plat: pl, at: sim.toLocal(pl, s.x, s.y), t: 0.55 }; sim.fx('twang', s.x, s.y); },
        });
      },
    },
    umbrella: {
      name: 'Umbrella', blurb: 'Block anything and send shots back. Glide a little.', role: 'wild', cd: 4.5, bot: 220,
      use(sim, p, dir) { p.shield = 0.85; sim.fx('open', p.x, p.y); },
    },
    spring: {
      name: 'Bed Spring', blurb: 'Stick it down. Whoever touches it goes flying.', role: 'move', cd: 3.6, bot: 300,
      use(sim, p, dir) {
        sim.stick(p, dir, { kind: 'spring', r: 20, life: 14, touch(prop, q, n) {
          q.vx = n.x * (1330) + q.vx * 0.3; q.vy = n.y * (1330); q.jumps = 1; q.reel = null; prop.squash = 0.25;
          sim.fx('boing', prop.x, prop.y);
        } });
      },
    },
    static: {
      name: 'Static Shock', blurb: 'Rub, rub, rub... then zap every bunny close by.', role: 'attack', cd: 6, bot: 180,
      use(sim, p, dir) {
        p.charge = { t: 0.45, r: 197, done() {
          sim.fx('zap', p.x, p.y, { r: p.charge.r });
          for (const q of sim.others(p, p.charge.r)) { sim.fx('arc', p.x, p.y, { x2: q.x, y2: q.y }); sim.ko(q, p.id, 'zapped'); }
        } };
      },
    },
    balloon: {
      name: 'Balloon', blurb: 'Tie it to a platform, or a bunny, and up it goes.', role: 'wild', cd: 5, bot: 420,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'balloon', x: p.x + dir.x * 36, y: p.y + dir.y * 36, vx: dir.x * 620, vy: dir.y * 620, r: 16, grav: 0.1, life: 1.4,
          player(s, q) { s.dead = true; q.lift = 1.5; sim.tag(q, p.id); sim.fx('tie', q.x, q.y); },
          plat(s, pl) { s.dead = true; if (pl.fixed) return sim.fx('pop', s.x, s.y); pl.lift = 4; pl.liftAt = sim.toLocal(pl, s.x, s.y); sim.fx('tie', s.x, s.y); },
        });
      },
    },
    marble: {
      name: 'Marble', blurb: 'Roll up in glass. Nothing hurts you. You hurt them.', role: 'attack', cd: 7.5, bot: 340,
      use(sim, p, dir) { p.marble = 1.7; p.vx += dir.x * 420; p.vy += dir.y * 300; sim.fx('open', p.x, p.y); },
    },
    plane: {
      name: 'Paper Plane', blurb: 'Steer it with the stick. It ends with a bang.', role: 'attack', cd: 6.2, bot: 800,
      use(sim, p, dir) {
        p.pilot = sim.shoot(p, {
          kind: 'plane', x: p.x + dir.x * 34, y: p.y + dir.y * 34, vx: dir.x * 540, vy: dir.y * 540, r: 13, grav: 0, life: 2.25, face: true,
          tick(s, dt) {
            if (p.pilot !== s || (!p.in.x && !p.in.y)) return;
            const a = Math.atan2(s.vy, s.vx);
            let d = Math.atan2(p.in.y, p.in.x) - a;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            const b = a + Math.max(-5.5 * dt, Math.min(5.5 * dt, d));
            s.vx = Math.cos(b) * 540; s.vy = Math.sin(b) * 540;
          },
          player: (s) => { s.dead = true; }, plat: (s) => { s.dead = true; },
          end(s) { if (p.pilot === s) p.pilot = null; sim.blast(s.x, s.y, 72, { owner: p.id, how: 'papercut' }); },
        });
      },
    },
    bubble: {
      name: 'Bubble Wand', blurb: 'Trap a bunny in a bubble. It drifts, helpless.', role: 'wild', cd: 4.6, bot: 380,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'bubble', x: p.x + dir.x * 44, y: p.y + dir.y * 44, vx: dir.x * 430, vy: dir.y * 430, r: 27, grav: -0.03, life: 1.8, bounce: 0.9,
          player(s, q) { s.dead = true; if (sim.guarded(q)) return; q.trap = 1.6; q.vx *= 0.2; q.vy = -120; sim.tag(q, p.id); sim.fx('bubble', q.x, q.y); },
        });
      },
    },
    sock: {
      name: 'Odd Sock', blurb: 'Throw a sock. Wherever it lands, so do you.', role: 'move', cd: 3.2, bot: 520,
      use(sim, p, dir) {
        sim.shoot(p, {
          kind: 'sock', x: p.x + dir.x * 26, y: p.y + dir.y * 26, ...lob(dir, 950, 120), r: 14, grav: 0.8, life: 1.1, spin: 10, pass: true,
          plat(s, pl, n) { s.x += n.x * 12; s.y += n.y * 12; s.dead = true; },
          end(s) {
            if (p.out) return;
            const x = p.x, y = p.y;
            sim.fx('puff', x, y); sim.fx('puff', s.x, s.y);
            p.x = s.x; p.y = s.y; p.vx = s.vx * 0.15; p.vy = -160; p.jumps = 1; p.trap = 0; p.reel = null;
          },
        });
      },
    },
    iron: {
      name: 'Flat Iron', blurb: 'Drop like a brick. Flatten what you land on.', role: 'attack', cd: 4.8, bot: 150,
      use(sim, p, dir) { p.iron = { hang: 0.14, r: 90 }; p.vx *= 0.2; p.vy = -180; p.reel = null; sim.fx('open', p.x, p.y); },
    },
  };

  const ROLES = ['attack', 'move', 'wild'];
  // One gadget of each role, avoiding last round's where there's a choice
  function deal(last = [], rng = Math.random) {
    return ROLES.map((role) => {
      const all = Object.keys(GADGETS).filter((id) => GADGETS[id].role === role), fresh = all.filter((id) => !last.includes(id));
      const list = fresh.length ? fresh : all;
      return list[Math.floor(rng() * list.length)];
    });
  }
  return { GADGETS, ROLES, deal };
});
