// Sticky Fingers: who may know what. Everything the TV, the phones and the bots get about a running heist
// comes from here, so this is the file to check when you add something. The rule: the TV (and so the
// guards) must never be sent anything they couldn't see or hear. test/leaks.test.js holds it to that.
const T = require('../public/shared/tuning.js');
const r2 = (v) => Math.round(v * 100) / 100;

// What never changes during a round. Same for everyone
const board = (h) => ({ map: h.M.id, chosen: h.chosen, clock: h.clock });

// The TV, and the guard bots
function tv(h) {
  const b = h.burglar;
  return {
    t: r2(h.t), alarm: h.alarm, lives: b.lives,
    guards: h.guards.map((g) => ({
      id: g.id, tool: g.tool, x: r2(g.x), y: r2(g.y), dir: r2(g.dir), face: r2(g.face), range: r2(g.range), half: g.tool === 'beam' ? T.beam.half : T.light.half,
      state: g.state, left: g.state === 'ok' ? 0 : r2(Math.max(0, g.until - h.t)), moving: Math.hypot(g.vx, g.vy) > 0.5, boost: h.t < g.boostUntil, heart: g.heart,
      ...(g.dog ? { dog: { x: r2(g.dog.x), y: r2(g.dog.y), pull: g.dog.pull === null ? null : r2(g.dog.pull) } } : {}),
      ...(g.tool === 'sensor' ? { hasSensor: g.hasSensor } : {}),
      ...(g.say && g.say.until > h.t ? { say: g.say.text } : {}),
    })),
    // Only while a light is on them, and never when posing: then they're just another statue
    burglar: b.lit && b.pose < 0 ? { x: r2(b.x), y: r2(b.y), face: r2(b.face), moving: Math.hypot(b.vx, b.vy) > 0.3, busy: !!b.doing, safe: h.t < b.safeUntil } : null,
    known: { fuse: [...h.known.fuse], art: [...h.known.art], plinths: [...h.known.plinths], locks: Object.keys(h.known.locks).map(Number) },
    // A door standing open in the dark would give the burglar away
    open: h.doors.flatMap((d, i) => (d.open && h.known.doorsLit.has(i) ? [i] : [])),
    smokes: h.smokes.filter((s) => s.seen).map((s) => ({ x: r2(s.x), y: r2(s.y), r: s.r, left: r2(s.until - h.t) })),
    sensors: h.sensors.map((s) => ({ x: r2(s.x), y: r2(s.y), by: s.by, on: h.t - s.last < 1 })),
  };
}

// The burglar's phone, and the burglar bot: the whole truth
function burglar(h) {
  const b = h.burglar, near = b.pose < 0 ? h.jobNear() : null;
  const todo = (kind) => h[kind].map((s) => (s.done ? 1 : s.progress ? r2(Math.min(0.99, s.progress / T.hold[kind])) : 0));
  return {
    t: r2(h.t), alarm: h.alarm, lives: b.lives,
    me: { x: r2(b.x), y: r2(b.y), face: r2(b.face), moving: Math.hypot(b.vx, b.vy) > 0.3, running: b.running, lit: b.lit, pose: b.pose, safe: r2(Math.max(0, b.safeUntil - h.t)), tool: b.tool, uses: b.uses },
    guards: h.guards.map((g) => ({
      id: g.id, tool: g.tool, x: r2(g.x), y: r2(g.y), dir: r2(g.dir), face: r2(g.face), range: r2(g.range), half: g.tool === 'beam' ? T.beam.half : T.light.half, state: g.state, moving: Math.hypot(g.vx, g.vy) > 0.5, boost: h.t < g.boostUntil,
      ...(g.dog ? { dog: { x: r2(g.dog.x), y: r2(g.dog.y), pull: g.dog.pull === null ? null : r2(g.dog.pull) } } : {}),
    })),
    fuse: todo('fuse'), art: todo('art'), exit: todo('exit'), left: { fuse: h.fusesLeft(), art: h.artLeft() },
    plinths: h.plinths.map((p, i) => (p.broken ? 'broken' : p.statue ? 'statue' : b.pose === i ? 'me' : 'empty')),
    open: h.doors.flatMap((d, i) => (d.open ? [i] : [])), locks: h.lockedDoors(),
    smokes: h.smokes.map((s) => ({ x: r2(s.x), y: r2(s.y), r: s.r, left: r2(s.until - h.t) })), decoys: h.decoys.map((d) => ({ x: r2(d.x), y: r2(d.y) })),
    sensors: h.sensors.map((s) => ({ x: r2(s.x), y: r2(s.y), on: h.t - s.last < 1 })),
    can: { job: near && near.kind, part: near ? r2((near.kind === 'lock' ? h.doors[near.i].progress : h[near.kind][near.i].progress) / T.hold[near.kind]) : 0, doing: !!b.doing, sack: !!h.sackable(), sackWait: r2(Math.max(0, b.sackReady - h.t)), tool: b.tool === 'statue' ? b.pose >= 0 || h.plinthNear() >= 0 : b.uses > 0 },
  };
}

// A guard's phone: a controller, so only what's about them, and all of it is on the TV too
function guard(h, id) {
  const g = h.guards.find((x) => x.id === id);
  if (!g) return null;
  return { t: r2(h.t), charge: r2(g.charge), state: g.state, left: r2(Math.max(0, g.until - h.t)), wait: r2(Math.max(0, g.ready - h.t)), tool: g.tool, hasSensor: g.hasSensor, boost: h.t < g.boostUntil };
}

module.exports = { board, tv, burglar, guard };
