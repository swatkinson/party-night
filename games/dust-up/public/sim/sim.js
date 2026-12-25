// Dust-Up's fight: physics, knock-outs and bots, with no drawing and no network. The TV page runs it
// (controllers plugged into the TV then have no network lag) and the tests run it in Node.
//
// const sim = createSim({ level, pieces, fluff, gadgets: [id, id, id], fighters: [{ id, look, bot }], rng });
// sim.input(id, { x, y, ax, ay, jump, g: [bool, bool, bool] }); sim.step(dt); sim.events (drain it); sim.result
//
// For gadgets and pieces: shoot(p or null, shot), stick(p, dir, prop), blast(x, y, r, opts), ko(q, byId, how, trap),
// push(q, vx, vy, byId), tag(q, byId, trap) (credits a fall soon after), split(plat, x, y), others(p, range),
// near(x, y, r), box(x, y), hurt(plat, n), guarded(q), toLocal(plat, x, y), toWorld(plat, local), fx(name, x, y, data), rng()
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gadgets.js'), require('./levels.js'), require('./pieces.js'));
  else root.DU_SIM = factory(root.DU_GADGETS, root.DU_LEVELS, root.DU_PIECES);
})(typeof self !== 'undefined' ? self : this, ({ GADGETS }, LEVELS, { CELL, PIECES, parts, dims }) => {
  const C = { R: 24, GRAV: 1900, RUN: 430, ACC: 4200, AIR: 2500, JUMP: 820, HOP: 680, WALL: 540, SLIDE: 210, FALL: 1150, LAUNCH: 1800, READY: 1.6, VACUUM_AT: 40, DEEP: 85, SETTLE: 1, TRAPS_AT: 1.5, TAG: 2.5 };
  const STEP = 1 / 120;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function createSim({ level, pieces = [], fluff = false, gadgets = [], fighters = [], rng = Math.random }) {
    const A = LEVELS[level], { W, H } = dims(level), FLOOR = H + C.DEEP; // where the vacuum waits
    const R = C.R;
    const grav = C.GRAV * (A.grav || 1);
    let ids = 0;
    const S = { t: 0, clock: 0, level, gadgets, plats: [], players: [], shots: [], props: [], events: [], vacuum: FLOOR, order: [], credit: { kos: {}, traps: {} }, selfTrapped: [], result: null, over: 0, rng, W, H, R };
    S.vacuumAt = C.VACUUM_AT;

    // ---------- platforms ----------
    function addPlat(d) {
      const pl = {
        id: ++ids, k: d.k, x: d.x, y: d.y, w: d.w, h: d.h, a: d.a || 0, vx: 0, vy: 0, va: 0,
        ox: 0, oy: 0, oa: 0, // how far knocks have moved it from where it wants to be
        base: { x: d.x, y: d.y, a: d.a || 0 }, move: d.move, spin: d.spin, swing: d.swing, lift: 0,
        hp: Math.ceil(d.w / 90) + 1, max: Math.ceil(d.w / 90) + 1, mass: (d.w * d.h) / 5000 + 1, seed: d.seed ?? rng(), from: d.from,
        slick: d.slick, sticky: d.sticky, belt: d.belt, blink: d.blink, ttl: d.ttl,
        fixed: !!d.fixed, piece: d.piece, pieceId: d.pieceId, by: d.by,
      };
      if (d.tough) pl.hp = pl.max = pl.max + d.tough;
      S.plats.push(pl);
      return pl;
    }
    A.base.forEach((b, i) => {
      const d = b.up ? { x: (b.x + 0.5) * CELL, y: (b.y + b.w / 2) * CELL, h: 44, a: Math.PI / 2 } : b.h ? { x: (b.x + b.w / 2) * CELL, y: (b.y + b.h / 2) * CELL, h: b.h * CELL } : { x: (b.x + b.w / 2) * CELL, y: b.y * CELL + 22, h: 44 };
      addPlat({ k: b.k, ...d, w: b.w * CELL, fixed: true, move: b.move && { x: b.move.x * CELL, y: b.move.y * CELL, t: b.move.t }, seed: (i * 0.37 + 0.13) % 1 });
    });
    for (const piece of pieces) parts(piece).forEach((d) => addPlat({ ...d, seed: (piece.id * 0.618) % 1 }));

    function target(pl) {
      let { x, y, a } = pl.base;
      const wave = (T) => (1 - Math.cos((S.clock / T) * Math.PI * 2)) / 2;
      if (pl.move) { const k = wave(pl.move.t); x += pl.move.x * k; y += pl.move.y * k; }
      if (pl.spin) a += pl.spin * S.clock;
      if (pl.swing) { const s = pl.swing.a * Math.sin((S.clock / pl.swing.t) * Math.PI * 2); x += Math.sin(s) * pl.swing.len; y += (Math.cos(s) - 1) * pl.swing.len; a -= s * 0.6; }
      return { x, y, a };
    }
    function movePlat(pl, dt) {
      if (pl.blink) pl.gone = S.clock % (pl.blink[0] + pl.blink[1]) > pl.blink[0];
      if (pl.ttl && S.clock > pl.ttl) return hurt(pl, 99);
      if (pl.fixed) {
        if (pl.move) { const to = target(pl); pl.vx = (to.x - pl.x) / dt; pl.vy = (to.y - pl.y) / dt; pl.x = to.x; pl.y = to.y; }
        return;
      }
      if (pl.lift > 0) { pl.lift -= dt; pl.base.y -= 95 * dt; if (pl.lift <= 0) fx('pop', pl.x, pl.y); }
      // The resting place slides over. If it jumped, the platform would hit whoever stands on it at a huge speed
      const slide = Math.min(1, 4 * dt), sx = (pl.dx || 0) * slide, sy = (pl.dy || 0) * slide;
      pl.base.x += sx; pl.base.y += sy; pl.dx = (pl.dx || 0) - sx; pl.dy = (pl.dy || 0) - sy;
      const cap = Math.min(1, 700 / (Math.hypot(pl.kx || 0, pl.ky || 0) || 1));
      pl.kx = (pl.kx || 0) * cap; pl.ky = (pl.ky || 0) * cap;
      const to = target(pl);
      // Knocked platforms spring back most of the way, so a round slowly rearranges its arena
      pl.kx = (pl.kx || 0) + (-pl.ox * 14 - (pl.kx || 0) * 4) * dt; pl.ky = (pl.ky || 0) + (-pl.oy * 14 - (pl.ky || 0) * 4) * dt;
      pl.ka = (pl.ka || 0) + (-pl.oa * 16 - (pl.ka || 0) * 4) * dt;
      pl.ox += pl.kx * dt; pl.oy += pl.ky * dt; pl.oa += pl.ka * dt;
      const x = to.x + pl.ox, y = to.y + pl.oy, a = to.a + pl.oa;
      pl.vx = (x - pl.x) / dt; pl.vy = (y - pl.y) / dt; pl.va = (a - pl.a) / dt;
      if (S.clock <= dt * 1.5) pl.vx = pl.vy = pl.va = 0;
      const v = Math.hypot(pl.vx, pl.vy);
      if (v > 900) { pl.vx *= 900 / v; pl.vy *= 900 / v; }
      pl.x = x; pl.y = y; pl.a = a;
    }
    // An impulse at a point: shoves, turns, and moves its resting place a little for good
    function shove(pl, ix, iy, x = pl.x, y = pl.y) {
      if (pl.fixed) return;
      const k = 1 / pl.mass;
      pl.kx = (pl.kx || 0) + ix * k; pl.ky = (pl.ky || 0) + iy * k;
      pl.ka = clamp((pl.ka || 0) + (((x - pl.x) * iy - (y - pl.y) * ix) * k) / (pl.w * pl.w * 0.35), -6, 6);
      pl.dx = (pl.dx || 0) + ix * k * 0.1; pl.dy = (pl.dy || 0) + iy * k * 0.1;
    }
    function hurt(pl, n) {
      if (pl.fixed) return;
      pl.hp -= n;
      if (pl.hp <= 0 && S.plats.includes(pl)) { S.plats.splice(S.plats.indexOf(pl), 1); S.props = S.props.filter((q) => q.plat !== pl); fx('crumble', pl.x, pl.y, { w: pl.w, h: pl.h, a: pl.a, k: pl.k }); }
    }
    const toLocal = (pl, x, y) => { const c = Math.cos(pl.a), s = Math.sin(pl.a), dx = x - pl.x, dy = y - pl.y; return { x: dx * c + dy * s, y: -dx * s + dy * c }; };
    const turn = (pl, v) => { const c = Math.cos(pl.a), s = Math.sin(pl.a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; };
    const toWorld = (pl, l) => { const v = turn(pl, l); return { x: pl.x + v.x, y: pl.y + v.y }; };
    // Circle against a platform: { n: the way out, depth } or null
    function hit(pl, x, y, r) {
      if (pl.gone) return null;
      const reach = (pl.w + pl.h) / 2 + r;
      if (Math.abs(x - pl.x) > reach || Math.abs(y - pl.y) > reach) return null;
      const l = toLocal(pl, x, y), hw = pl.w / 2, hh = pl.h / 2;
      const cx = clamp(l.x, -hw, hw), cy = clamp(l.y, -hh, hh);
      const dx = l.x - cx, dy = l.y - cy, d = Math.hypot(dx, dy);
      if (d >= r) return null;
      if (d > 0) return { n: turn(pl, { x: dx / d, y: dy / d }), depth: r - d };
      const px = hw - Math.abs(l.x), py = hh - Math.abs(l.y);
      return px < py ? { n: turn(pl, { x: Math.sign(l.x) || 1, y: 0 }), depth: px + r } : { n: turn(pl, { x: 0, y: Math.sign(l.y) || -1 }), depth: py + r };
    }
    function velAt(pl, x, y) {
      const v = { x: pl.vx - pl.va * (y - pl.y), y: pl.vy + pl.va * (x - pl.x) };
      if (pl.belt) { const b = turn(pl, { x: pl.belt, y: 0 }); v.x += b.x; v.y += b.y; }
      return v;
    }
    function split(pl, x, y) {
      const cut = toLocal(pl, x, y).x, hw = pl.w / 2;
      const left = cut + hw, right = hw - cut;
      fx('snip', x, y);
      if (pl.fixed) return null;
      // Only things with length can be halved; a turret or a trap just takes the hit
      if (left < 45 || right < 45 || (pl.piece && PIECES[pl.piece].act)) { hurt(pl, 1); return null; }
      S.plats.splice(S.plats.indexOf(pl), 1);
      const t = target(pl);
      const halves = [[left - 5, (-hw + cut) / 2, -1], [right - 5, (cut + hw) / 2, 1]].map(([w, lx, side]) => {
        const at = toWorld(pl, { x: lx, y: 0 });
        const q = addPlat({ k: pl.k, x: at.x, y: at.y, w, h: pl.h, a: pl.a, move: pl.move, seed: pl.seed, from: pl.id, piece: pl.piece, by: pl.by, slick: pl.slick, sticky: pl.sticky, belt: pl.belt, blink: pl.blink });
        // Keep gliding from where it was cut; spinning and swinging halves settle down
        q.base = { x: at.x - (pl.move ? t.x - pl.base.x : 0), y: at.y - (pl.move ? t.y - pl.base.y : 0), a: pl.spin ? pl.a : pl.base.a };
        q.oa = q.a - q.base.a; q.lift = pl.lift; q.liftAt = { x: 0, y: -pl.h / 2 };
        q.hp = Math.min(pl.hp, q.max);
        shove(q, side * 90 * q.mass, 30 * q.mass);
        return q;
      });
      for (const prop of S.props) if (prop.plat === pl) {
        const i = prop.at.x < cut ? 0 : 1;
        prop.plat = halves[i]; prop.at = toLocal(halves[i], prop.x, prop.y);
      }
      for (const p of S.players) if (p.reel?.plat === pl) p.reel = null;
      return halves;
    }

    // ---------- what gadgets use ----------
    const fx = (name, x, y, data) => { S.events.push({ name, x, y, ...data }); };
    const guarded = (p) => p.marble > 0 || p.shield > 0 || p.safe > 0;
    function push(p, vx, vy, by) { p.vx += vx; p.vy += vy; p.ground = null; if (by) tag(p, by); }
    // Whoever last shoved a bunny (or whose piece did) gets the credit if it falls soon after
    function tag(p, by, trap = false) { if (by) p.tagged = { by, trap, t: S.clock }; }
    function ko(p, by, how, trap = false) {
      if (p.out || S.t < C.READY) return false;
      if (guarded(p) && how !== 'vacuumed') { fx('block', p.x, p.y); return false; }
      if (p.fluff && how !== 'vacuumed') { p.fluff = false; p.safe = 0.9; p.trap = 0; fx('fluff', p.x, p.y, { id: p.id }); return false; }
      if (how === 'vacuumed' && p.tagged && S.clock - p.tagged.t < C.TAG) { by = p.tagged.by; trap = p.tagged.trap; }
      p.out = true; p.pilot = null;
      S.order.push(p.id);
      const own = trap && by === p.id;
      if (own) S.selfTrapped.push(p.id);
      else if (by && by !== p.id) S.credit[trap ? 'traps' : 'kos'][by] = (S.credit[trap ? 'traps' : 'kos'][by] || 0) + 1;
      fx('ko', p.x, p.y, { id: p.id, by: by && by !== p.id ? by : null, how, trap, own });
      return true;
    }
    const others = (p, range) => S.players.filter((q) => q !== p && !q.out && Math.hypot(q.x - p.x, q.y - p.y) <= range + R);
    const near = (x, y, r) => S.players.filter((q) => !q.out && Math.hypot(q.x - x, q.y - y) < r + R);
    function shoot(p, s) {
      const shot = { id: ++ids, owner: p ? p.id : null, t: 0, a: 0, spin: 0, grav: 0, bounce: 0, ...s, safe: s.safe ?? 0.12 };
      S.shots.push(shot);
      fx('shoot', shot.x, shot.y, { kind: shot.kind });
      return shot;
    }
    // Props stick to the platform the bunny stands on, or fly until they meet one
    function stick(p, dir, prop) {
      const place = (pl, x, y, n) => {
        S.props.push({ id: ++ids, owner: p.id, t: 0, next: prop.wait || 0, plat: pl, at: toLocal(pl, x - n.x * 4, y - n.y * 4), nl: toLocal(pl, pl.x + n.x, pl.y + n.y), x, y, armed: 0.35, squash: 0, ...prop });
        fx('stick', x, y);
      };
      shoot(p, { kind: prop.kind, x: p.x + dir.x * 20, y: p.y + dir.y * 20, vx: dir.x * 560, vy: dir.y * 560 - 90, r: 13, grav: 1, life: 3, spin: 5, pass: true, plat(s, pl, n) { s.dead = true; place(pl, s.x, s.y, n); } });
    }
    function blast(x, y, r, { owner, how, trap = false }) {
      fx('blast', x, y, { r });
      for (const p of S.players) {
        if (p.out) continue;
        const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
        if (d < r + R * 0.6) ko(p, owner, how, trap);
        else if (d < r * 2) push(p, (dx / d) * 520 * (1 - d / (r * 2)) * 2, (dy / d) * 520 * (1 - d / (r * 2)) * 2, trap ? null : owner);
      }
      for (const pl of [...S.plats]) {
        const h = hit(pl, x, y, r);
        if (!h) continue;
        const l = toLocal(pl, x, y), at = toWorld(pl, { x: clamp(l.x, -pl.w / 2, pl.w / 2), y: clamp(l.y, -pl.h / 2, pl.h / 2) });
        shove(pl, -h.n.x * r * 11, -h.n.y * r * 11, at.x, at.y);
        hurt(pl, r > 75 ? 1 : 0.5);
      }
      for (const s of S.shots) { const d = Math.hypot(s.x - x, s.y - y); if (d > 0 && d < r * 1.4 && !s.dead) { s.vx += ((s.x - x) / d) * 420; s.vy += ((s.y - y) / d) * 420; } }
      S.props = S.props.filter((q) => { if (Math.hypot(q.x - x, q.y - y) > r) return true; fx('puff', q.x, q.y); return false; });
    }
    // A cardboard box to stand on for a while
    const boxAt = (x, y) => { fx('stick', x, y); return addPlat({ k: 'box', x, y, w: 84, h: 64, ttl: S.clock + 7 }); };
    const api = Object.assign(S, { box: boxAt, hurt, shoot, stick, blast, ko, push, tag, split, others, near, guarded, toLocal, toWorld, fx, shove });

    // ---------- bunnies ----------
    function spawns(n) {
      if (!n) return [];
      const spots = A.spawns.map(([x, y]) => ({ x: (x + 0.5) * CELL, y: (y + 1) * CELL - R - 4 }));
      const picked = [spots[Math.floor(rng() * spots.length)]];
      while (picked.length < n) {
        let best = null, far = -1;
        for (const s of spots) { const d = Math.min(...picked.map((q) => Math.hypot(q.x - s.x, q.y - s.y))); if (d > far) { far = d; best = s; } }
        picked.push(best);
      }
      return picked.sort(() => rng() - 0.5);
    }
    const at = spawns(fighters.length);
    fighters.forEach((f, i) => S.players.push({
      id: f.id, look: f.look, bot: !!f.bot, fluff: !!fluff, tagged: null, x: at[i].x, y: at[i].y, vx: 0, vy: 0, face: at[i].x < W / 2 ? 1 : -1,
      aim: { x: 1, y: 0 }, in: { x: 0, y: 0, ax: 0, ay: 0, jump: false, g: [] }, was: { jump: false, g: [] }, buffer: 0, coyote: 0, jumps: 1, ground: null,
      cd: [0, 0, 0], cdMax: [1, 1, 1], shield: 0, marble: 0, trap: 0, stun: 0, lift: 0, safe: 0, gum: 0, magnet: 0, feather: 0, kick: 0, wall: null, dry: null, charge: null, reel: null, iron: null, pilot: null, out: false, think: rng() * 0.2,
    }));

    function use(p, i) {
      const def = GADGETS[S.gadgets[i]];
      if (!def || p.cd[i] > 0 || p.stun > 0 || p.trap > 0) return;
      if (def.use(api, p, { ...p.aim }) === false) return;
      p.cd[i] = p.cdMax[i] = def.cd;
    }

    function stepPlayer(p, dt) {
      for (const k of ['shield', 'marble', 'trap', 'stun', 'lift', 'safe', 'buffer', 'coyote', 'gum', 'magnet', 'feather', 'kick']) p[k] = Math.max(0, p[k] - dt);
      for (let i = 0; i < 3; i++) p.cd[i] = Math.max(0, p.cd[i] - dt);
      const inp = p.in, busy = p.stun > 0 || p.trap > 0;
      const am = Math.hypot(inp.ax, inp.ay), mm = Math.hypot(inp.x, inp.y);
      if (Math.abs(inp.x) > 0.25) p.face = Math.sign(inp.x);
      if (am > 0.3) p.aim = { x: inp.ax / am, y: inp.ay / am };
      else if (mm > 0.3) p.aim = { x: inp.x / mm, y: inp.y / mm };
      else p.aim = { x: p.face, y: 0 };
      if (inp.jump && !p.was.jump) p.buffer = 0.12;
      for (let i = 0; i < 3; i++) if (inp.g[i] && !p.was.g[i]) use(p, i);
      p.was = { jump: inp.jump, g: [...inp.g] };

      const drive = busy || p.pilot || p.iron ? 0 : clamp(inp.x, -1, 1);
      const carry = p.ground ? velAt(p.ground, p.x, p.y + R) : { x: 0, y: 0 };
      const stuck = p.gum > 0 ? 0.3 : p.ground?.sticky ? 0.45 : 1;
      const speed = (p.marble ? 640 : C.RUN) * stuck;
      const grip = p.ground ? C.ACC * (p.marble ? 0.5 : 1) * (p.ground.slick ? 0.12 : 1) : C.AIR * (drive ? 1 : 0.25) * (p.kick > 0 ? 0.2 : 1);
      if (p.wall && (p.wall.t -= dt) <= 0) p.wall = null;
      if (!p.reel && p.stun <= 0 && p.trap <= 0) {
        const want = carry.x + drive * speed;
        // In the air, never brake someone who was thrown faster than they can run
        const thrown = !p.ground && Math.abs(p.vx) > speed && Math.sign(p.vx) === Math.sign(drive || p.vx);
        p.vx += clamp(want - p.vx, -grip * dt, grip * dt) * (thrown ? 0.2 : 1);
      }
      if (p.buffer > 0 && !busy && !p.iron && !p.pilot && !p.gum) {
        if (p.wall && p.coyote <= 0) {
          // Off the wall and away from it, with the stick held back for a moment so it doesn't pull you in again
          p.vx = p.wall.x * C.WALL; p.vy = -C.JUMP * 0.96;
          fx('walljump', p.x - p.wall.x * R, p.y);
          p.kick = 0.17; p.buffer = 0; p.wall = null; p.reel = null; p.rising = true;
        } else if (p.coyote > 0 || p.jumps > 0) {
          const first = p.coyote > 0;
          p.vy = (first ? Math.min(0, carry.y) - C.JUMP * (p.on?.sticky ? 0.68 : 1) : -C.HOP);
          if (!first) p.jumps -= 1;
          p.buffer = p.coyote = 0; p.ground = null; p.reel = null; p.rising = true;
          fx(first ? 'jump' : 'hop', p.x, p.y + R);
        }
      }
      if (p.rising && !inp.jump && p.vy < -260) p.vy += 2600 * dt; // let go early for a short hop
      if (p.vy >= 0) p.rising = false;

      let g = grav;
      if (p.trap > 0) { g = 0; p.vx *= 1 - 1.5 * dt; p.vy += (-110 - p.vy) * 3 * dt; }
      if (p.lift > 0) { g = 0; p.vy += (-330 - p.vy) * 4 * dt; }
      if ((p.shield > 0 || p.feather > 0) && p.vy > 0) g *= 0.25;
      if (p.magnet > 0) for (const q of others(p, 520)) {
        const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
        if (d < 60 || q.shield > 0) continue;
        const k = 5200 * (1 - d / 800) * dt; q.vx += (dx / d) * k; q.vy += (dy / d) * k - 700 * dt; q.stun = Math.max(q.stun, 0.05); tag(q, p.id);
      }
      if (p.iron) {
        if (p.iron.hang > 0) { p.iron.hang -= dt; g = 0; } else { g = 0; p.vy = 1650; p.vx = 0; }
        for (const q of others(p, R)) if (p.vy > 800) ko(q, p.id, 'flattened');
      }
      if (p.reel) {
        const to = S.plats.includes(p.reel.plat) ? toWorld(p.reel.plat, p.reel.at) : null;
        p.reel.t -= dt;
        const d = to ? Math.hypot(to.x - p.x, to.y - p.y) : 0;
        if (!to || p.reel.t <= 0 || d < R + 14) { p.reel = null; p.jumps = 1; p.vx *= 0.6; p.vy = Math.min(p.vy, -200); } else { g = 0; p.vx = ((to.x - p.x) / d) * 1150; p.vy = ((to.y - p.y) / d) * 1150; }
      }
      if (p.dry) {
        const d = p.dry;
        d.t -= dt; d.x = p.aim.x; d.y = p.aim.y;
        p.vx -= d.x * 1500 * dt; p.vy -= d.y * 3300 * dt;
        const inCone = (o) => { const dx = o.x - p.x, dy = o.y - p.y, l = Math.hypot(dx, dy); return l < 340 && l > 1 && (dx * d.x + dy * d.y) / l > 0.82 ? 1 - l / 480 : 0; };
        for (const q of S.players) if (q !== p && !q.out && !(q.shield > 0)) { const k = inCone(q); if (k) { q.vx += d.x * 6800 * k * dt; q.vy += (d.y * 6800 - 1500) * k * dt; q.stun = Math.max(q.stun, 0.05); tag(q, p.id); } }
        for (const s of S.shots) { const k = inCone(s); if (k && s.owner !== p.id) { s.vx += d.x * 5200 * k * dt; s.vy += d.y * 5200 * k * dt; } }
        for (const pl of S.plats) { if (pl === p.ground) continue; const h = hit(pl, p.x + d.x * 150, p.y + d.y * 150, 60); if (h) shove(pl, d.x * 2600 * dt, d.y * 2600 * dt, p.x + d.x * 150, p.y + d.y * 150); }
        if (d.t <= 0) p.dry = null;
      }
      if (p.charge) { p.charge.t -= dt; if (p.trap > 0) p.charge = null; else if (p.charge.t <= 0) { p.charge.done(); p.charge = null; } }

      p.vy = clamp(p.vy + g * dt, -C.LAUNCH, p.iron ? 1650 : C.FALL);
      if (p.wall && drive * p.wall.x < 0 && !p.wall.slick && p.vy > C.SLIDE && !p.iron) p.vy = C.SLIDE;
      p.vx = clamp(p.vx, -C.LAUNCH, C.LAUNCH);
      if (p.y < -250) p.vy += 6000 * dt; // nobody sits out the fight above the screen
      p.x += p.vx * dt; p.y += p.vy * dt;

      p.ground = null;
      for (const pl of [...S.plats]) {
        const h = hit(pl, p.x, p.y, R);
        if (!h) continue;
        const v = velAt(pl, p.x - h.n.x * R, p.y - h.n.y * R);
        const vn = (p.vx - v.x) * h.n.x + (p.vy - v.y) * h.n.y;
        p.x += h.n.x * h.depth; p.y += h.n.y * h.depth;
        if (h.n.y > 0.6 && v.y > 560 && p.squeeze === S.clock - dt) ko(p, null, 'squashed');
        if (vn < 0) {
          const bouncy = pl.k === 'cushion' && h.n.y < -0.5 && vn < -420 && !p.iron ? 0.85 : p.marble || p.trap ? 0.7 : 0;
          p.vx -= h.n.x * vn * (1 + bouncy); p.vy -= h.n.y * vn * (1 + bouncy);
          if (vn < -200) { shove(pl, h.n.x * vn * 0.28, h.n.y * vn * 0.28, p.x, p.y); if (!bouncy) fx('land', p.x, p.y + R, { v: -vn }); else fx('boing', p.x, p.y + R); }
          if (p.iron && h.n.y < -0.4) {
            const { r } = p.iron;
            p.iron = null; p.vy = -300;
            fx('slam', p.x, p.y + R, { r });
            for (const q of others(p, r)) ko(q, p.id, 'flattened');
            shove(pl, 0, 1500, p.x, p.y); hurt(pl, 1);
          }
        }
        if (h.n.y < -0.45) { p.ground = p.on = pl; p.coyote = 0.09; p.jumps = p.feather > 0 ? 3 : 1; p.squeeze = S.clock; } else if (Math.abs(h.n.x) > 0.75) p.wall = { x: Math.sign(h.n.x), t: 0.11, slick: pl.slick };
      }
      if (p.ground) p.wall = null;
      if (p.trap > 0 || p.lift > 0) p.y = Math.max(p.y, R + 4);
    }

    function stepBot(p, dt) {
      p.think -= dt;
      if (p.think > 0) return;
      p.think = 0.1 + rng() * 0.12;
      const foe = others(p, 9999).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      const inp = { x: 0, y: 0, ax: 0, ay: 0, jump: false, g: [false, false, false] };
      const reach = (pl) => (Math.abs(Math.cos(pl.a)) * pl.w + Math.abs(Math.sin(pl.a)) * pl.h) / 2;
      const flat = (pl) => !PIECES[pl.piece]?.trap && Math.abs(Math.sin(pl.a)) < 0.5;
      const under = (x) => S.plats.some((pl) => flat(pl) && Math.abs(x - pl.x) < reach(pl) && pl.y > p.y - 10 && pl.y < S.vacuum - 20);
      const danger = (dir) => S.plats.some((pl) => PIECES[pl.piece]?.trap && Math.abs(pl.y - p.y) < 70 && (pl.x - p.x) * dir > 0 && Math.abs(pl.x - p.x) < 130);
      const home = [...S.plats].filter((pl) => flat(pl) && pl.y < S.vacuum - 60).sort((a, b) => Math.hypot(a.x - p.x, (a.y - p.y) * 1.3) - Math.hypot(b.x - p.x, (b.y - p.y) * 1.3))[0];
      let goal = foe ? foe.x : W / 2;
      if (!p.ground && !under(p.x + p.vx * 0.15) && home) { goal = home.x; inp.jump = p.vy > 60 && (p.jumps > 0 || !!p.wall) && !p.was.jump; }
      const dx = goal - p.x;
      inp.x = Math.abs(dx) < 40 ? 0 : Math.sign(dx);
      if (p.ground) {
        const low = p.y > S.vacuum - 220;
        const dir = Math.sign(p.vx) || inp.x, ahead = p.x + p.vx * 0.22 + dir * 30;
        if (!under(ahead)) {
          // Only leap at something: another platform on that side, close enough to reach
          const next = S.plats.some((pl) => pl !== p.ground && pl.y < S.vacuum - 60 && flat(pl) && pl.y > p.y - 250 && (pl.x - p.x) * dir > 0 && Math.abs(pl.x - p.x) - reach(pl) < 380);
          if (next && inp.x === dir && (low || rng() < 0.3)) inp.jump = true; else inp.x = under(p.x) ? -dir : Math.sign(p.ground.x - p.x);
        }
        if (danger(inp.x || dir)) { if (rng() < 0.5) inp.jump = true; else inp.x = -inp.x; }
        if (low || (foe && foe.y < p.y - 90 && rng() < 0.4) || rng() < 0.06) inp.jump = true;
      }
      if (foe && S.t > C.READY + 0.6) {
        const d = Math.hypot(foe.x - p.x, foe.y - p.y) || 1;
        const lead = rng() * 0.25;
        const ax = foe.x + foe.vx * lead - p.x, ay = foe.y - p.y + (rng() - 0.5) * 60, l = Math.hypot(ax, ay) || 1;
        inp.ax = ax / l; inp.ay = ay / l;
        const i = S.gadgets.findIndex((g, n) => p.cd[n] <= 0 && d < GADGETS[g].bot && rng() < 0.16);
        if (i >= 0) inp.g[i] = true;
      }
      p.in = inp;
    }

    // ---------- shots and props ----------
    function stepShot(s, dt) {
      s.t += dt; s.safe -= dt;
      s.vy += grav * s.grav * dt;
      s.tick?.(s, dt);
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.a = s.face ? Math.atan2(s.vy, s.vx) : s.a + s.spin * dt * (s.vx < 0 ? -1 : 1);
      for (const p of S.players) {
        if (p.out || s.dead || s.pass || (p.id === s.owner && (s.safe > 0 || s.tether || s.kind === 'balloon' || s.kind === 'bubble' || s.kind === 'plane'))) continue;
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (p.shield > 0 && d < R + 22 + s.r) {
          if (s.owner === p.id) continue;
          const v = Math.max(500, Math.hypot(s.vx, s.vy)), n = { x: (s.x - p.x) / (d || 1), y: (s.y - p.y) / (d || 1) };
          s.vx = n.x * v; s.vy = n.y * v;
          fx('block', s.x, s.y);
          if (s.tether) s.dead = true;
          s.owner = p.id; s.safe = 0.2;
          continue;
        }
        if (d < R + s.r && s.player) s.player(s, p);
      }
      for (const pl of [...S.plats]) {
        if (s.dead) break;
        const h = hit(pl, s.x, s.y, s.r);
        if (!h) { continue; }
        if (!s.ghost) {
          s.x += h.n.x * h.depth; s.y += h.n.y * h.depth;
          const v = velAt(pl, s.x, s.y), vn = (s.vx - v.x) * h.n.x + (s.vy - v.y) * h.n.y;
          if (vn < 0) { s.vx -= h.n.x * vn * (1 + s.bounce); s.vy -= h.n.y * vn * (1 + s.bounce); s.vx *= 0.985; if (vn < -160) fx('tick', s.x, s.y); }
        }
        s.plat?.(s, pl, h.n);
      }
      if (s.t >= s.life || s.x < -200 || s.x > W + 200 || s.y > S.vacuum + 60 || s.y < -700) s.dead = true;
      if (s.dead) s.end?.(s);
    }
    function stepProp(q, dt) {
      q.t += dt; q.armed -= dt; q.squash = Math.max(0, q.squash - dt);
      const w = toWorld(q.plat, q.at); q.x = w.x; q.y = w.y;
      const n = turn(q.plat, q.nl); q.a = Math.atan2(n.y, n.x) + Math.PI / 2;
      if (q.act && q.t >= q.next) { q.next = q.t + q.every; q.act(q, n); }
      if (q.touch && q.armed <= 0) for (const p of S.players) if (!p.out && !p.trap && q.squash <= 0 && Math.hypot(p.x - (q.x + n.x * 8), p.y - (q.y + n.y * 8)) < R + q.r) q.touch(q, p, n);
    }

    // ---------- the step ----------
    let acc = 0;
    S.input = (id, i) => {
      const p = S.players.find((q) => q.id === id);
      const num = (v) => clamp(Number(v) || 0, -1, 1);
      if (p && !p.bot) p.in = { x: num(i.x), y: num(i.y), ax: num(i.ax), ay: num(i.ay), jump: !!i.jump, g: [0, 1, 2].map((k) => !!i.g?.[k]) };
    };
    function tick(dt) {
      S.t += dt;
      if (S.t < C.READY) return;
      S.clock += dt;
      for (const pl of [...S.plats]) { movePlat(pl, dt); if (pl.y < -160 || pl.y > S.vacuum + 80) hurt(pl, 99); }
      for (const pl of [...S.plats]) {
        const def = pl.piece && PIECES[pl.piece];
        if (def?.act && S.plats.includes(pl) && (!def.trap || S.clock > C.TRAPS_AT)) def.act(api, pl, dt, turn(pl, { x: 0, y: -1 }));
      }
      const live = S.players.filter((p) => !p.out);
      for (const p of live) { if (p.bot) stepBot(p, dt); if (!p.out) stepPlayer(p, dt); }
      // Bunnies bump each other; a marble does worse
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        if (a.out || b.out) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d >= R * 2) continue;
        if (a.marble > 0 && !guarded(b)) { ko(b, a.id, 'bowled over'); continue; }
        if (b.marble > 0 && !guarded(a)) { ko(a, b.id, 'bowled over'); continue; }
        const nx = dx / d, ny = dy / d, over = (R * 2 - d) / 2;
        a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) { const k = vn * 0.75; a.vx += nx * k; a.vy += ny * k; b.vx -= nx * k; b.vy -= ny * k; if (vn < -250) fx('bump', (a.x + b.x) / 2, (a.y + b.y) / 2); }
      }
      for (const s of [...S.shots]) if (!s.dead) stepShot(s, dt);
      S.shots = S.shots.filter((s) => !s.dead);
      for (const q of [...S.props]) if (S.props.includes(q)) stepProp(q, dt);
      S.props = S.props.filter((q) => { if (q.t < q.life && S.plats.includes(q.plat)) return true; fx('puff', q.x, q.y); return false; });

      if (S.clock > S.vacuumAt) { if (S.vacuum === FLOOR) fx('vacuum', W / 2, H); S.vacuum -= (16 + (S.clock - S.vacuumAt) * 0.9) * dt; }
      // Lowest first, so when the vacuum takes everyone, the highest bunny is the last one left
      for (const p of S.players.filter((q) => !q.out).sort((a, b) => b.y - a.y)) if (!S.over && (p.y > S.vacuum || p.x < -110 || p.x > W + 110)) ko(p, null, 'vacuumed');

      const left = S.players.filter((p) => !p.out);
      if (left.length <= 1 && !S.result) {
        S.over += dt;
        // A moment to see whether the last bunny survives what's already in the air
        if (S.over > C.SETTLE || !left.length) S.result = { winner: left[0]?.id || null, order: [...S.order], kos: S.credit.kos, traps: S.credit.traps, selfTrapped: S.selfTrapped };
      }
    }
    S.step = (dt) => { acc = Math.min(acc + dt, 0.1); while (acc >= STEP) { acc -= STEP; if (!S.result) tick(STEP); } };
    return S;
  }
  return { createSim, C };
});
