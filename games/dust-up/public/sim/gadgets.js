// Every gadget in Dust-Up, one entry each. This is the file to edit to add one:
//   name, blurb   shown on the draft card (blurb: what it does, under 60 characters)
//   up            what levels 2 and 3 add, shown when a duplicate is offered
//   cd            cooldown in seconds
//   bot           how far away (px) a bot will use it
//   use(sim, p, dir, L)   p is the bunny, dir a unit vector (its aim), L the level (1–3)
// use() may return false for "can't use that now", which costs no cooldown.
// Its picture is SPRITES[id] in public/sprites.js. The helpers on `sim` are listed at the top of sim.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_GADGETS = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const lob = (dir, speed, lift) => ({ vx: dir.x * speed, vy: dir.y * speed - lift });

  return {
    popcorn: {
      name: 'Popcorn', blurb: 'Lob a kernel. It bounces, then it pops. Hard.', up: 'Bigger pop. Level 3 scatters more kernels.', cd: 3.2, bot: 480,
      use(sim, p, dir, L) {
        const kernel = (x, y, v, r, fuse, minis) => sim.shoot(p, {
          kind: 'kernel', x, y, ...v, r: 11, grav: 1, bounce: 0.5, life: fuse, spin: 9, fuse: true,
          end(s) {
            sim.blast(s.x, s.y, r, { owner: p.id, how: 'popped' });
            for (let i = 0; i < minis; i++) kernel(s.x, s.y - 14, { vx: (i - (minis - 1) / 2) * 330, vy: -520 }, 62, 0.7, 0);
          },
        });
        kernel(p.x + dir.x * 26, p.y + dir.y * 26, lob(dir, 720, 230), 84 + 18 * L, 1.35, L >= 3 ? 3 : 0);
      },
    },
    scissors: {
      name: 'Scissors', blurb: 'Fly straight. Snip bunnies. Cut platforms in half.', up: 'Cuts one more platform per level.', cd: 3.6, bot: 700,
      use(sim, p, dir, L) {
        sim.shoot(p, {
          kind: 'scissors', x: p.x + dir.x * 34, y: p.y + dir.y * 34, vx: dir.x * 900, vy: dir.y * 900, r: 15, grav: 0.12, life: 1.6, spin: 16, ghost: true, cuts: L,
          player: (s, q) => sim.ko(q, p.id, 'snipped'),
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
      name: 'Hair Dryer', blurb: 'Blast hot air. Shoves everything, including you.', up: 'Blows for longer.', cd: 2.8, bot: 260,
      use(sim, p, dir, L) { p.dry = { t: 0.45 + 0.15 * L, x: dir.x, y: dir.y }; sim.fx('dryer', p.x, p.y); },
    },
    band: {
      name: 'Rubber Band', blurb: 'Snap to a platform, or yank a bunny over.', up: 'Longer reach.', cd: 2.2, bot: 420,
      use(sim, p, dir, L) {
        sim.shoot(p, {
          kind: 'hook', x: p.x, y: p.y, vx: dir.x * 1500, vy: dir.y * 1500, r: 9, grav: 0, life: 0.34 + 0.08 * L, tether: true, ghost: true,
          player(s, q) {
            s.dead = true;
            const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
            sim.push(q, ((p.x - q.x) / d) * 1050, ((p.y - q.y) / d) * 1050 - 260);
            q.stun = Math.max(q.stun, 0.3);
            sim.fx('twang', q.x, q.y);
          },
          plat(s, pl) { s.dead = true; p.reel = { plat: pl, at: sim.toLocal(pl, s.x, s.y), t: 0.55 }; sim.fx('twang', s.x, s.y); },
        });
      },
    },
    umbrella: {
      name: 'Umbrella', blurb: 'Block anything and send shots back. Glide a little.', up: 'Stays open longer.', cd: 4, bot: 220,
      use(sim, p, dir, L) { p.shield = 0.6 + 0.25 * L; sim.fx('open', p.x, p.y); },
    },
    spring: {
      name: 'Bed Spring', blurb: 'Stick it down. Whoever touches it goes flying.', up: 'Launches harder.', cd: 3.4, bot: 300,
      use(sim, p, dir, L) {
        sim.stick(p, dir, { kind: 'spring', r: 20, life: 14, touch(prop, q, n) {
          q.vx = n.x * (1150 + 180 * L) + q.vx * 0.3; q.vy = n.y * (1150 + 180 * L); q.jumps = 1; q.reel = null; prop.squash = 0.25;
          sim.fx('boing', prop.x, prop.y);
        } });
      },
    },
    static: {
      name: 'Static Shock', blurb: 'Rub, rub, rub... then zap every bunny close by.', up: 'Zaps from farther away.', cd: 4.4, bot: 180,
      use(sim, p, dir, L) {
        p.charge = { t: 0.45, r: 165 + 32 * L, done() {
          sim.fx('zap', p.x, p.y, { r: p.charge.r });
          for (const q of sim.others(p, p.charge.r)) { sim.fx('arc', p.x, p.y, { x2: q.x, y2: q.y }); sim.ko(q, p.id, 'zapped'); }
        } };
      },
    },
    toaster: {
      name: 'Toaster', blurb: 'Stick it down. It fires burnt toast until it dies.', up: 'One more slice at a time.', cd: 7, bot: 420,
      use(sim, p, dir, L) {
        sim.stick(p, dir, { kind: 'toaster', r: 20, life: 8, every: 1.5, wait: 0.8, act(prop, n) {
          prop.squash = 0.2;
          sim.fx('toast', prop.x, prop.y);
          for (let i = 0; i < L; i++) {
            const a = Math.atan2(n.y, n.x) + (i - (L - 1) / 2) * 0.42 + (sim.rng() - 0.5) * 0.3;
            sim.shoot(p, { kind: 'toast', x: prop.x + n.x * 30, y: prop.y + n.y * 30, vx: Math.cos(a) * 860, vy: Math.sin(a) * 860, r: 14, grav: 0.75, life: 3, spin: 6, safe: 0.35, player: (s, q) => { s.dead = true; sim.ko(q, p.id, 'toasted'); } });
          }
        } });
      },
    },
    balloon: {
      name: 'Balloon', blurb: 'Tie it to a platform, or a bunny, and up it goes.', up: 'Lifts for longer.', cd: 5.5, bot: 420,
      use(sim, p, dir, L) {
        sim.shoot(p, {
          kind: 'balloon', x: p.x + dir.x * 36, y: p.y + dir.y * 36, vx: dir.x * 620, vy: dir.y * 620, r: 16, grav: 0.1, life: 1.4,
          player(s, q) { s.dead = true; q.lift = 1.2 + 0.3 * L; sim.fx('tie', q.x, q.y); },
          plat(s, pl) { s.dead = true; pl.lift = 3 + L; pl.liftAt = sim.toLocal(pl, s.x, s.y); sim.fx('tie', s.x, s.y); },
        });
      },
    },
    marble: {
      name: 'Marble', blurb: 'Roll up in glass. Nothing hurts you. You hurt them.', up: 'Rolls for longer.', cd: 5.8, bot: 340,
      use(sim, p, dir, L) { p.marble = 1.3 + 0.4 * L; p.vx += dir.x * 420; p.vy += dir.y * 300; sim.fx('open', p.x, p.y); },
    },
    plane: {
      name: 'Paper Plane', blurb: 'Steer it with the stick. It ends with a bang.', up: 'Flies for longer, bigger bang.', cd: 4.8, bot: 800,
      use(sim, p, dir, L) {
        p.pilot = sim.shoot(p, {
          kind: 'plane', x: p.x + dir.x * 34, y: p.y + dir.y * 34, vx: dir.x * 540, vy: dir.y * 540, r: 13, grav: 0, life: 1.9 + 0.35 * L, face: true,
          tick(s, dt) {
            if (p.pilot !== s || (!p.in.x && !p.in.y)) return;
            const a = Math.atan2(s.vy, s.vx);
            let d = Math.atan2(p.in.y, p.in.x) - a;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            const b = a + Math.max(-5.5 * dt, Math.min(5.5 * dt, d));
            s.vx = Math.cos(b) * 540; s.vy = Math.sin(b) * 540;
          },
          player: (s) => { s.dead = true; }, plat: (s) => { s.dead = true; },
          end(s) { if (p.pilot === s) p.pilot = null; sim.blast(s.x, s.y, 60 + 12 * L, { owner: p.id, how: 'papercut' }); },
        });
      },
    },
    bubble: {
      name: 'Bubble Wand', blurb: 'Trap a bunny in a bubble. It drifts, helpless.', up: 'Bigger bubble, longer trap.', cd: 4, bot: 380,
      use(sim, p, dir, L) {
        sim.shoot(p, {
          kind: 'bubble', x: p.x + dir.x * 44, y: p.y + dir.y * 44, vx: dir.x * 430, vy: dir.y * 430, r: 22 + 5 * L, grav: -0.03, life: 1.8, bounce: 0.9,
          player(s, q) { s.dead = true; if (sim.guarded(q)) return; q.trap = 1.3 + 0.3 * L; q.vx *= 0.2; q.vy = -120; sim.fx('bubble', q.x, q.y); },
        });
      },
    },
    sock: {
      name: 'Odd Sock', blurb: 'Throw a sock. Wherever it lands, so do you.', up: 'Leaves a blast where you were.', cd: 3, bot: 520,
      use(sim, p, dir, L) {
        sim.shoot(p, {
          kind: 'sock', x: p.x + dir.x * 26, y: p.y + dir.y * 26, ...lob(dir, 950, 120), r: 14, grav: 0.8, life: 1.1, spin: 10, pass: true,
          plat(s, pl, n) { s.x += n.x * 12; s.y += n.y * 12; s.dead = true; },
          end(s) {
            if (p.out) return;
            const x = p.x, y = p.y;
            sim.fx('puff', x, y); sim.fx('puff', s.x, s.y);
            p.x = s.x; p.y = s.y; p.vx = s.vx * 0.15; p.vy = -160; p.jumps = 1; p.trap = 0; p.reel = null;
            if (L > 1) { p.safe = 0.15; sim.blast(x, y, 40 + 24 * L, { owner: p.id, how: 'socked' }); }
          },
        });
      },
    },
    iron: {
      name: 'Flat Iron', blurb: 'Drop like a brick. Flatten what you land on.', up: 'Wider shockwave.', cd: 3.4, bot: 150,
      use(sim, p, dir, L) { p.iron = { hang: 0.14, r: 72 + 18 * L }; p.vx *= 0.2; p.vy = -180; p.reel = null; sim.fx('open', p.x, p.y); },
    },
  };
});
