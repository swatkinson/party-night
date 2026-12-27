// Sticky Fingers: one heist, as a pure simulation. No timers, no network, no Math.random: give it a seed,
// feed it inputs and call step() 30 times a second (or as fast as you like: tests and bots do).
//
//   const h = createHeist({ map, seed, burglar: { id, tool }, guards: [{ id, tool }] })
//   h.input(id, { x, y, tackle, tool, light, job, sack })   what someone is pressing right now
//   h.step()
//   h.result                                                null until it's over
//
// This holds the truth. Nobody is ever sent it as it is: views.js decides who may know what.
// `h.known` is the guards' memory of the museum: how each thing looked when a light last touched it.
const G = require('../public/shared/geo.js');
const T = require('../public/shared/tuning.js');

const GUARD_TOOLS = ['beam', 'taser', 'dog', 'sensor', 'keys'];
const BURGLAR_TOOLS = ['smoke', 'decoy', 'statue'];

// mulberry32: small, fast and the same everywhere
function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// n places out of many: random, but not all in one corner
function scatter(list, n, rnd) {
  const left = list.map((s, i) => i), out = [];
  while (out.length < n && left.length) {
    let best = 0, score = -1;
    for (let k = 0; k < Math.min(3, left.length); k++) {
      const j = Math.floor(rnd() * left.length), s = list[left[j]];
      const d = Math.min(99, ...out.map((o) => Math.hypot(list[o].x - s.x, list[o].y - s.y)));
      if (d > score) { score = d; best = j; }
    }
    out.push(left.splice(best, 1)[0]);
  }
  return out.sort((a, b) => a - b);
}

function createHeist({ map, seed = 1, burglar, guards, lives = T.burglar.lives, clock = T.round }) {
  const M = G.compile(map), rnd = random(seed), dt = T.dt;
  const count = T.spots(guards.length);
  const chosen = { fuse: scatter(M.spots.fuse, count.fuse, rnd), art: scatter(M.spots.art, count.art, rnd), exit: scatter(M.spots.exit, count.exit, rnd) };
  const place = (kind) => chosen[kind].map((i) => ({ ...M.spots[kind][i], done: false, progress: 0 }));
  const starts = [...M.spots.start];
  const h = {
    M, t: 0, result: null, chosen, clock,
    fuse: place('fuse'), art: place('art'), exit: place('exit'),
    plinths: M.plinths.map((p) => ({ x: p.x, y: p.y, cell: p.cell, statue: p.statue, broken: false })),
    doors: M.doors.map(() => ({ open: 0, lock: 0, progress: 0 })),
    alarm: false, smokes: [], decoys: [], trail: [], sensors: [],
    log: [], // what the guards can hear or see happen: { n, t, type, … }
    whispers: [], // the same for the burglar's phone alone
    replay: { frames: [], marks: [] },
  };
  h.known = { fuse: h.fuse.map(() => false), art: h.art.map(() => false), plinths: h.plinths.map((p) => (p.statue ? 'statue' : 'empty')), locks: {}, doorsLit: new Set() };

  const makeInput = () => ({ x: 0, y: 0, tackle: false, tool: false, light: false, job: false, sack: false, pressed: {} });
  const guardList = guards.map((g) => {
    const s = starts.splice(Math.floor(rnd() * starts.length), 1)[0] || M.spots.start[0];
    const dir = Math.atan2(s.y - M.h / 2, s.x - M.w / 2);
    return {
      id: g.id, tool: g.tool || null, x: s.x, y: s.y, vx: 0, vy: 0, face: dir, dir, charge: 1, on: true, range: 0,
      state: 'ok', until: 0, stateAt: 0, boostUntil: 0, onTarget: false, immune: 0, ready: 0, heart: false, say: null, input: makeInput(),
      dog: g.tool === 'dog' ? { x: s.x, y: s.y, pull: null } : null, hasSensor: g.tool === 'sensor', passAt: -9, near: 9,
      stats: { catches: 0, statues: 0, friendly: 0, sacked: 0, misses: 0, passed: 0, walked: 0, freed: 0, zapped: 0 },
    };
  });
  h.guards = guardList;
  const byId = new Map(guardList.map((g) => [g.id, g]));
  const b = h.burglar = {
    id: burglar.id, tool: burglar.tool || null, x: 0, y: 0, vx: 0, vy: 0, face: 0, lives, running: false, lit: false, litBy: [], safeUntil: 0,
    pose: -1, poseFrom: null, uses: T[burglar.tool]?.uses || 0, sackReady: 0, doing: null, noiseAt: 0, past: [], input: makeInput(),
    stats: { sacks: 0, seen: 0, shave: 9, posed: 0, unseen: 0 },
  };
  const say = (type, data) => h.log.push({ n: h.log.length, t: h.t, type, ...data });
  const whisper = (type, data) => h.whispers.push({ n: h.whispers.length, t: h.t, type, ...data });
  const mark = (type, data) => h.replay.marks.push({ t: h.t, type, x: b.x, y: b.y, ...data });

  // The vent with the longest walk from the nearest guard
  function farVent() {
    const locked = lockedDoors(), fields = guardList.map((g) => G.field(M, G.cellAt(M, g.x, g.y), { locked }));
    let best = M.spots.vent[0], score = -1;
    for (const v of M.spots.vent) { const d = Math.min(...fields.map((f) => f[v.cell])); if (d > score && d < G.FAR) { score = d; best = v; } }
    return best;
  }
  const lockedDoors = () => h.doors.flatMap((d, i) => (d.lock > h.t ? [i] : []));
  h.lockedDoors = lockedDoors;
  { // somewhere far away, but not always the same place
    const d = (v) => Math.min(...guardList.map((g) => G.field(M, G.cellAt(M, g.x, g.y))[v.cell]));
    const far = [...M.spots.vent].sort((p, q) => d(q) - d(p)).slice(0, 4), v = far[Math.floor(rnd() * far.length)];
    b.x = v.x; b.y = v.y; b.face = Math.atan2(M.h / 2 - v.y, M.w / 2 - v.x);
  }

  // Tools are chosen after everyone has seen the museum, so they can come late
  h.equip = (id, tool) => {
    if (id === b.id) { b.tool = tool; b.uses = T[tool]?.uses || 0; return; }
    const g = byId.get(id);
    g.tool = tool; g.hasSensor = tool === 'sensor'; g.dog = tool === 'dog' ? { x: g.x, y: g.y, pull: null } : null;
  };

  // ---------- input ----------
  const BUTTONS = ['tackle', 'tool', 'light', 'job', 'sack'];
  const unit = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);
  h.input = (id, data) => {
    const who = id === b.id ? b : byId.get(id);
    if (!who || !data || typeof data !== 'object') return;
    const i = who.input;
    let x = unit(data.x), y = unit(data.y);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    i.x = x; i.y = y;
    for (const k of BUTTONS) { const on = data[k] === true; if (on && !i[k]) i.pressed[k] = true; i[k] = on; } // a tap shorter than a step still counts
  };
  const pressed = (who, k) => { const p = who.input.pressed[k]; who.input.pressed[k] = false; return !!p; };

  // ---------- what light touches ----------
  const beamOf = (g) => {
    const L = g.tool === 'beam' ? T.beam : T.light;
    return { x: g.x, y: g.y, dir: g.dir, half: L.half, range: g.on ? L.range * (T.light.crowd[guards.length] || 1) * Math.min(1, g.charge / T.light.full) : 0 };
  };
  h.beamOf = beamOf;
  let world = { shut: [], smokes: [] };
  const shutDoors = () => h.doors.flatMap((d, i) => (d.open ? [] : [i]));
  h.world = () => world;
  function touched(l, x, y, r = 0.22) {
    if (Math.hypot(x - l.x, y - l.y) > l.range + r) return false;
    if (G.lights(M, l, x, y, world)) return true;
    const a = Math.atan2(y - l.y, x - l.x) + Math.PI / 2, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    return G.lights(M, l, x + dx, y + dy, world) || G.lights(M, l, x - dx, y - dy, world);
  }

  // ---------- being caught ----------
  function caught(g) {
    b.lives--;
    g.stats.catches++;
    say('catch', { by: g.id, x: b.x, y: b.y, lives: b.lives });
    mark('catch', { by: g.id });
    b.doing = null; b.pose = -1; b.lit = false; b.litBy = []; h.trail = []; b.past = [];
    if (b.lives <= 0) return finish('caught');
    const v = farVent();
    b.x = v.x; b.y = v.y; b.vx = b.vy = 0; b.safeUntil = h.t + T.burglar.safe;
    whisper('vent', { x: v.x, y: v.y });
  }
  const catchable = () => h.t >= b.safeUntil && !h.result;
  function finish(reason) {
    if (h.result) return;
    const fuses = h.fuse.filter((s) => s.done).length, art = h.art.filter((s) => s.done).length, escaped = reason === 'escaped';
    const P = T.points;
    h.result = { reason, escaped, fuses, art, lives: b.lives, time: h.t, points: fuses * P.fuse + art * P.art + (escaped ? P.escape + b.lives * P.life : 0) };
    say('end', { reason });
    mark(reason === 'escaped' ? 'escape' : reason === 'time' ? 'time' : 'end');
    record();
  }
  const setState = (g, state, time) => { g.state = state; g.stateAt = h.t; g.until = h.t + time; };
  // A guard went for plinth i. True if there was anything on it
  function hitPlinth(g, i) {
    const p = h.plinths[i];
    if (b.pose === i && catchable()) { say('unmask', { x: p.x, y: p.y, by: g.id, i }); caught(g); h.known.plinths[i] = 'empty'; return 'caught'; }
    if (!p.statue || p.broken) return null;
    p.broken = true; h.known.plinths[i] = 'broken';
    g.stats.statues++;
    say('topple', { i, x: p.x, y: p.y, by: g.id });
    mark('topple', { i, x: p.x, y: p.y, by: g.id });
    return 'statue';
  }

  // ---------- guards ----------
  function guardTool(g) {
    if (h.t < g.ready) return;
    if (g.tool === 'taser') {
      g.ready = h.t + T.taser.cooldown;
      const dx = Math.cos(g.dir), dy = Math.sin(g.dir), shut = lockedDoors().concat(shutDoors());
      let reach = G.ray(M, g.x, g.y, dx, dy, T.taser.range, { shut }, M.hard), hit = null;
      const along = (x, y, r) => { const ox = x - g.x, oy = y - g.y, f = ox * dx + oy * dy; return f > 0 && f < reach && Math.abs(ox * dy - oy * dx) < r ? f : null; };
      const test = (x, y, r, what) => { const f = along(x, y, r); if (f !== null) { reach = f; hit = what; } };
      for (const o of guardList) if (o !== g && o.state !== 'zapped') test(o.x, o.y, T.taser.width, o);
      h.plinths.forEach((p, i) => { if ((p.statue && !p.broken) || b.pose === i) test(p.x, p.y, 0.4, i); });
      if (b.pose < 0 && catchable()) test(b.x, b.y, T.taser.width + 0.08, b);
      say('zap', { by: g.id, x: g.x, y: g.y, x2: g.x + dx * reach, y2: g.y + dy * reach, hit: hit === b ? 'burglar' : hit?.id || null });
      if (hit === b) caught(g);
      else if (typeof hit === 'number') hitPlinth(g, hit);
      else if (hit) { setState(hit, 'zapped', T.taser.stun); g.stats.friendly++; hit.stats.zapped++; mark('friendly', { x: hit.x, y: hit.y, by: g.id, hit: hit.id }); }
    } else if (g.tool === 'sensor') {
      const mine = h.sensors.findIndex((s) => s.by === g.id);
      if (g.hasSensor) { h.sensors.push({ by: g.id, x: g.x, y: g.y, last: -9 }); g.hasSensor = false; say('sensor', { by: g.id, x: g.x, y: g.y }); } else if (mine >= 0 && Math.hypot(h.sensors[mine].x - g.x, h.sensors[mine].y - g.y) < 1.2) { h.sensors.splice(mine, 1); g.hasSensor = true; say('pickup', { by: g.id }); }
      g.ready = h.t + 0.5;
    } else if (g.tool === 'keys') {
      const locked = lockedDoors();
      let best = -1, bd = T.keys.reach;
      M.doors.forEach((d, i) => { const q = Math.hypot(Math.max(0, Math.abs(d.x - g.x) - d.w / 2), Math.max(0, Math.abs(d.y - g.y) - d.h / 2)); if (q < bd && !locked.includes(i)) { bd = q; best = i; } });
      if (best < 0) return;
      for (const d of h.doors) d.lock = 0; // one at a time in the whole museum
      h.known.locks = { [best]: h.t + T.keys.time };
      Object.assign(h.doors[best], { lock: h.t + T.keys.time, progress: 0, open: 0 });
      g.ready = h.t + T.keys.cooldown;
      say('lock', { by: g.id, door: best });
    }
  }
  function stepGuard(g, i, locked) {
    const I = g.input, ox = g.x, oy = g.y;
    if (g.state !== 'ok' && h.t >= g.until && g.state !== 'lunge') {
      if (g.state === 'sacked') { g.immune = h.t + T.sack.immune; say('free', { id: g.id, by: null }); }
      g.state = 'ok';
    }
    let mx = I.x, my = I.y, m = Math.hypot(mx, my);
    if (m < T.guard.dead) mx = my = m = 0;
    if (g.state === 'ok' && !h.result) {
      if (pressed(g, 'tool')) guardTool(g);
      if (pressed(g, 'tackle') && g.state === 'ok') {
        let a = m ? Math.atan2(my, mx) : g.dir;
        // A little help, only towards a burglar everybody can see
        const to = Math.atan2(b.y - g.y, b.x - g.x);
        if (b.lit && b.pose < 0 && Math.hypot(b.x - g.x, b.y - g.y) < T.tackle.assistRange && Math.abs(G.angle(to - a)) < T.tackle.assist) a = to;
        g.face = a; if (!I.light) g.dir = a;
        setState(g, 'lunge', T.tackle.time);
        say('tackle', { by: g.id });
      }
    } else { g.input.pressed = {}; }
    if (g.state === 'ok' && m) {
      const boost = h.t < g.boostUntil ? T.guard.boost : 1, v = T.guard.speed * boost * Math.min(1, m / 0.6);
      g.face = Math.atan2(my, mx);
      const p = G.walk(M, g.x, g.y, Math.cos(g.face) * v, Math.sin(g.face) * v, dt, T.body, locked);
      g.x = p.x; g.y = p.y;
    } else if (g.state === 'sacked') {
      const a = Math.sin(h.t * 1.7 + i * 2) * 1.6 + h.t * 0.9, q = G.walk(M, g.x, g.y, (mx * 0.6 + Math.cos(a) * 0.7) * T.guard.speed * T.sack.speed, (my * 0.6 + Math.sin(a) * 0.7) * T.guard.speed * T.sack.speed, dt, T.body, locked);
      g.face = g.dir = a; g.x = q.x; g.y = q.y;
    } else if (g.state === 'lunge') {
      const v = T.tackle.reach / T.tackle.time, p = G.walk(M, g.x, g.y, Math.cos(g.face) * v, Math.sin(g.face) * v, dt, T.body, locked);
      g.x = p.x; g.y = p.y;
      const dx = Math.cos(g.face), dy = Math.sin(g.face);
      let hit = null;
      if (b.pose < 0 && catchable() && Math.hypot(b.x - g.x, b.y - g.y) < T.tackle.hit && !G.blocked(M, g.x, g.y, b.x, b.y, { shut: locked }, M.hard)) { caught(g); hit = 'caught'; } else {
        const k = h.plinths.findIndex((q) => { const d = Math.hypot(q.x - g.x, q.y - g.y); return d < 0.95 && ((q.x - g.x) * dx + (q.y - g.y) * dy) / d > 0.72; });
        if (k >= 0) hit = hitPlinth(g, k);
      }
      if (hit === 'caught') setState(g, 'won', T.tackle.won);
      else if (hit === 'statue') setState(g, 'shame', T.tackle.shame);
      else if (h.t >= g.until) { setState(g, 'down', T.tackle.down); g.stats.misses++; say('miss', { by: g.id, x: g.x, y: g.y }); }
    }
    g.vx = (g.x - ox) / dt; g.vy = (g.y - oy) / dt;
    const v = Math.hypot(g.vx, g.vy);
    g.stats.walked += v * dt;
    // The wind-up light
    g.charge = Math.max(0, Math.min(1, g.charge + (v > 0.8 ? dt / T.light.charge : -dt / T.light.drain)));
    g.on = !['sacked', 'zapped'].includes(g.state) && g.charge > 0;
    if (!I.light && g.state === 'ok') g.dir += Math.max(-T.guard.turn * dt, Math.min(T.guard.turn * dt, G.angle(g.face - g.dir)));
    g.dir = G.angle(g.dir);
  }

  // ---------- the burglar ----------
  function jobNear() {
    let best = null, bd = T.reach;
    const tryAll = (kind) => h[kind].forEach((s, i) => { if (s.done) return; const d = Math.hypot(s.x - b.x, s.y - b.y); if (d < bd) { bd = d; best = { kind, i }; } });
    if (h.alarm) tryAll('exit');
    else tryAll(fusesLeft() ? 'fuse' : 'art');
    if (!best) lockedDoors().forEach((i) => { const d = M.doors[i]; if (Math.hypot(Math.max(0, Math.abs(d.x - b.x) - d.w / 2), Math.max(0, Math.abs(d.y - b.y) - d.h / 2)) < 0.9) best = { kind: 'lock', i }; });
    return best;
  }
  const fusesLeft = () => Math.max(0, T.need.fuse - h.fuse.filter((s) => s.done).length);
  const artLeft = () => Math.max(0, T.need.art - h.art.filter((s) => s.done).length);
  h.jobNear = jobNear; h.fusesLeft = fusesLeft; h.artLeft = artLeft;
  function sackable() {
    if (b.pose >= 0 || h.t < b.sackReady) return null;
    for (const g of guardList) {
      const dx = b.x - g.x, dy = b.y - g.y, d = Math.hypot(dx, dy);
      if (d > T.sack.reach || h.t < g.immune || ['sacked', 'lunge'].includes(g.state)) continue;
      if (d > 0.05 && (dx * Math.cos(g.dir) + dy * Math.sin(g.dir)) / d > T.sack.behind) continue;
      if (!G.blocked(M, b.x, b.y, g.x, g.y, {}, M.hard)) return g;
    }
    return null;
  }
  h.sackable = sackable;
  const plinthNear = () => { let best = -1, bd = T.statue.reach; h.plinths.forEach((p, i) => { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < bd && !p.statue && !p.broken) { bd = d; best = i; } }); return best; };
  h.plinthNear = plinthNear;
  function burglarTool(mx, my, m) {
    if (b.tool === 'statue') {
      if (b.pose >= 0) return stepDown(mx, my, m);
      const i = plinthNear();
      if (i < 0) return;
      b.poseFrom = { x: b.x, y: b.y }; b.pose = i; b.x = h.plinths[i].x; b.y = h.plinths[i].y; b.doing = null; b.stats.posed++; b.wobble = h.t + T.statue.wobble;
      whisper('pose');
      return;
    }
    if (b.uses <= 0) return;
    if (b.tool === 'smoke') { b.uses--; h.smokes.push({ x: b.x, y: b.y, r: T.smoke.radius, until: h.t + T.smoke.time, seen: false }); whisper('smoke'); }
    if (b.tool === 'decoy') { b.uses--; const a = m ? Math.atan2(my, mx) : b.face; h.decoys.push({ x: b.x, y: b.y, vx: Math.cos(a) * T.burglar.run, vy: Math.sin(a) * T.burglar.run, until: h.t + T.decoy.time, next: h.t + 0.15 }); whisper('decoy'); }
  }
  function stepDown(mx, my, m) {
    const p = h.plinths[b.pose], a = m ? Math.atan2(my, mx) : 0;
    const q = m ? G.slide(M, p.x + Math.cos(a) * 0.8, p.y + Math.sin(a) * 0.8, T.body + 0.01) : null;
    const to = q && Math.hypot(q.x - p.x, q.y - p.y) < 1.2 ? q : b.poseFrom;
    b.x = to.x; b.y = to.y; b.pose = -1;
    whisper('unpose');
  }
  const noise = (x, y, big) => { const j = () => (rnd() - 0.5) * 2 * T.noise.jitter; say('noise', { x: Math.round((x + j()) * 10) / 10, y: Math.round((y + j()) * 10) / 10, ...(big ? { big: true } : {}) }); };
  function stepBurglar(locked) {
    const I = b.input, ox = b.x, oy = b.y;
    let mx = I.x, my = I.y, m = Math.hypot(mx, my);
    if (m < T.burglar.dead) mx = my = m = 0;
    b.running = false;
    if (pressed(b, 'tool')) burglarTool(mx, my, m);
    if (pressed(b, 'sack')) {
      const g = sackable();
      if (g) {
        setState(g, 'sacked', T.sack.time); g.stats.sacked++; b.stats.sacks++; b.sackReady = h.t + T.sack.cooldown;
        say('sack', { id: g.id, x: g.x, y: g.y }); noise(b.x, b.y, true); mark('sack', { id: g.id });
      }
    }
    if (b.pose >= 0) { b.doing = null; if (m > 0.5) stepDown(mx, my, m); else { b.vx = b.vy = 0; return; } }
    // Jobs: hold the button and stay put
    const near = I.job && m < T.burglar.dead + 0.31 ? jobNear() : null;
    b.doing = near;
    if (near) {
      const s = near.kind === 'lock' ? h.doors[near.i] : h[near.kind][near.i];
      s.progress += dt;
      b.vx = b.vy = 0;
      if (near.kind === 'lock' && h.t >= b.noiseAt) { b.noiseAt = h.t + 0.55; noise(b.x, b.y); }
      if (s.progress >= T.hold[near.kind] - 1e-6) {
        b.doing = null;
        if (near.kind === 'lock') { s.lock = 0; s.progress = 0; whisper('picked'); } else {
          s.done = true;
          whisper('done', { kind: near.kind, i: near.i });
          mark(near.kind, { x: s.x + s.fx * 0.5, y: s.y + s.fy * 0.5, i: near.i });
          if (near.kind === 'exit') return finish('escaped');
          if (!fusesLeft() && !artLeft()) { h.alarm = true; say('alarm', {}); mark('alarm'); }
        }
      }
      return;
    }
    if (m) {
      const B = T.burglar, fast = h.t < b.safeUntil ? B.safeBoost : 1;
      b.running = m >= B.runAt;
      const v = (b.running ? B.run : Math.min(1, m / 0.5) * B.sneak) * fast;
      b.face = Math.atan2(my, mx);
      const p = G.walk(M, b.x, b.y, Math.cos(b.face) * v, Math.sin(b.face) * v, dt, T.body, locked);
      b.x = p.x; b.y = p.y;
    }
    b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt;
    if (b.running && Math.hypot(b.vx, b.vy) > 1 && h.t >= b.noiseAt) {
      b.noiseAt = h.t + T.noise.every;
      const old = b.past[Math.max(0, b.past.length - 1 - Math.round(T.noise.late / dt))] || b;
      noise(old.x, old.y);
    }
  }

  // ---------- everything else ----------
  function stepDoors(locked) {
    M.doors.forEach((d, i) => {
      const D = h.doors[i];
      if (locked.includes(i)) { D.open = 0; return; }
      const near = (p) => Math.abs(p.x - d.x) < d.w / 2 + (d.upright ? 0.55 : 0) && Math.abs(p.y - d.y) < d.h / 2 + (d.upright ? 0 : 0.55);
      if (guardList.some(near) || (b.pose < 0 && near(b))) D.open = 0.5;
      else D.open = Math.max(0, D.open - dt);
    });
    for (const [id, until] of Object.entries(h.known.locks)) if (h.t >= until) delete h.known.locks[id];
  }
  function stepLight(slow) {
    world = { shut: shutDoors(), smokes: h.smokes };
    const beams = guardList.map(beamOf), was = b.lit;
    b.litBy = [];
    guardList.forEach((g, i) => {
      g.range = beams[i].range;
      g.onTarget = b.pose < 0 && touched(beams[i], b.x, b.y);
      if (g.onTarget) { b.litBy.push(g.id); g.boostUntil = h.t + T.guard.boostHold; }
    });
    b.lit = b.litBy.length > 0;
    if (b.lit && !was) {
      if (h.t - (b.spottedAt ?? -9) > 3) { b.stats.seen++; say('spotted', { x: b.x, y: b.y, by: b.litBy[0] }); mark('spotted', { by: b.litBy[0] }); }
    }
    if (b.lit) b.spottedAt = h.t;
    if (!slow) return;
    // What the guards remember only changes under a light
    const lit = (x, y, r) => beams.some((l) => touched(l, x, y, r));
    for (const kind of ['fuse', 'art']) h[kind].forEach((s, i) => {
      if (h.known[kind][i] !== s.done && lit(s.x + s.fx * 0.35, s.y + s.fy * 0.35, 0.3)) { h.known[kind][i] = s.done; say('found', { kind, i }); }
    });
    h.plinths.forEach((p, i) => {
      const now = p.broken ? 'broken' : p.statue || b.pose === i ? 'statue' : 'empty';
      if (h.known.plinths[i] === now || !lit(p.x, p.y, 0.35)) return;
      h.known.plinths[i] = now; say('plinth', { i, now });
    });
    if (b.pose >= 0 && h.t >= b.wobble) { b.wobble = h.t + T.statue.wobble * (0.8 + rnd() * 0.5); whisper('wobble'); if (lit(b.x, b.y, 0.35)) say('wobble', { i: b.pose }); }
    h.known.doorsLit = new Set(M.doors.flatMap((d, i) => {
      if (!h.doors[i].open && !h.known.locks[i]) return [];
      const others = { shut: world.shut.filter((k) => k !== i), smokes: h.smokes };
      const seen = guardList.some((g) => Math.hypot(d.x - g.x, d.y - g.y) < 1.6) || beams.some((l) => l.range > 0 && (G.lights(M, l, d.x, d.y, others) || (d.w > 1 && (G.lights(M, l, d.x - 0.7, d.y, others) || G.lights(M, l, d.x + 0.7, d.y, others))) || (d.h > 1 && (G.lights(M, l, d.x, d.y - 0.7, others) || G.lights(M, l, d.x, d.y + 0.7, others)))));
      if (seen && h.known.locks[i] && h.doors[i].lock <= h.t) { delete h.known.locks[i]; say('unlocked', { door: i }); }
      return seen ? [i] : [];
    }));
    for (const s of h.smokes) if (!s.seen) {
      // The edge a beam would hit first
      s.seen = beams.some((l) => { const d = Math.hypot(s.x - l.x, s.y - l.y); if (d < s.r) return true; const k = (d - s.r + 0.02) / d; return G.lights(M, l, l.x + (s.x - l.x) * k, l.y + (s.y - l.y) * k, { shut: world.shut }); });
      if (s.seen) say('smoke', { x: s.x, y: s.y });
    }
  }
  function stepSenses() {
    for (const g of guardList) {
      const d = Math.hypot(b.x - g.x, b.y - g.y);
      g.heart = b.pose < 0 && d < T.heart && !['sacked'].includes(g.state);
      if (g.state === 'sacked') {
        const by = guardList.find((o) => o !== g && !['sacked', 'zapped'].includes(o.state) && Math.hypot(o.x - g.x, o.y - g.y) < T.sack.free);
        if (by) { g.state = 'ok'; g.immune = h.t + T.sack.immune; by.stats.freed++; say('free', { id: g.id, by: by.id }); }
      }
      // Walking right past, for the replay
      if (!b.lit && h.t >= b.safeUntil && d < T.pass && g.state === 'ok' && !G.blocked(M, g.x, g.y, b.x, b.y, {}, M.opaque)) {
        b.stats.shave = Math.min(b.stats.shave, d);
        if (h.t - g.passAt > 5) { g.stats.passed++; mark('pass', { by: g.id, posed: b.pose >= 0 }); }
        g.passAt = h.t;
      }
      if (g.dog) {
        const D = g.dog, back = 0.85, tx = g.x - Math.cos(g.face + 0.7) * back, ty = g.y - Math.sin(g.face + 0.7) * back;
        const p = G.slide(M, D.x + (tx - D.x) * 0.35, D.y + (ty - D.y) * 0.35, 0.2); D.x = p.x; D.y = p.y;
        D.pull = null;
        for (let i = h.trail.length - 1; i >= 0; i--) {
          const s = h.trail[i];
          if (Math.hypot(s.x - D.x, s.y - D.y) > T.dog.nose) continue;
          const on = h.trail[Math.min(h.trail.length - 1, i + 6)];
          if (on !== s && Math.hypot(on.x - s.x, on.y - s.y) > 0.2) D.pull = Math.atan2(on.y - s.y, on.x - s.x);
          break;
        }
      }
    }
    for (const s of h.sensors) if (b.pose < 0 && h.t - s.last > T.sensor.again && Math.hypot(b.x - s.x, b.y - s.y) < T.sensor.radius && !G.blocked(M, s.x, s.y, b.x, b.y, { shut: world.shut }, M.hard)) { s.last = h.t; say('beep', { by: s.by, x: s.x, y: s.y }); }
  }
  function record() {
    const r = (v) => Math.round(v * 20) / 20;
    h.replay.frames.push([r(h.t), r(b.x), r(b.y), b.pose >= 0 ? 2 : b.lit ? 1 : 0, ...guardList.flatMap((g) => [r(g.x), r(g.y), Math.round(g.dir * 100) / 100])]);
  }

  let n = 0;
  stepLight(true);
  h.step = () => {
    if (h.result) return;
    n++; h.t = n * dt;
    const locked = lockedDoors();
    b.past.push({ x: b.x, y: b.y }); if (b.past.length > 12) b.past.shift();
    stepBurglar(locked);
    if (h.result) return;
    for (let i = 0; i < guardList.length && !h.result; i++) stepGuard(guardList[i], i, locked);
    if (h.result) return;
    stepDoors(locked);
    h.smokes = h.smokes.filter((s) => s.until > h.t);
    for (const d of h.decoys) {
      const p = G.walk(M, d.x, d.y, d.vx, d.vy, dt, T.body, locked); d.x = p.x; d.y = p.y;
      if (h.t >= d.next) { d.next = h.t + T.noise.every; noise(d.x, d.y); }
    }
    h.decoys = h.decoys.filter((d) => d.until > h.t);
    if (n % 6 === 0) { if (b.pose < 0) h.trail.push({ x: b.x, y: b.y, t: h.t }); while (h.trail.length && h.t - h.trail[0].t > T.dog.memory) h.trail.shift(); }
    stepLight(n % 3 === 0);
    if (n % 3 === 0) stepSenses();
    if (n % 6 === 0) record();
    if (h.t >= h.clock) finish('time');
  };
  return h;
}

module.exports = { createHeist, random, GUARD_TOOLS, BURGLAR_TOOLS };
