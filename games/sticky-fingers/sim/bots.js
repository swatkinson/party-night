// Sticky Fingers: the bots. They play fair: guard bots are handed exactly what the TV gets (views.tv) and
// the burglar bot what the burglar's phone gets (views.burglar), and they press the same buttons.
//
//   const team = guardBots({ M, board, skill, rnd })
//   team.think(view, news, ids) → { [id]: { input, say } }     about 10 times a second; news: new public events
//   const thief = burglarBot({ M, board, skill, rnd, humans })
//   thief.think(view) → input
const G = require('../public/shared/geo.js');
const T = require('../public/shared/tuning.js');
const { GUARD_TOOLS, BURGLAR_TOOLS } = require('./heist.js');

// react: seconds before acting on what they see. lunge: how close they get before a tackle, from and to (closer
// is better). aim: how straight a taser shot has to look. patrol: how hard they push the stick on their rounds. ears: how often a noise is worth a look, and from how
// far. mob: how many go looking for someone they lost. statue: how often a new statue looks wrong.
// Burglar: calm is how far off a guard has to be before running feels safe; nerve, how close one may get.
const SKILLS = {
  easy: { name: 'Easy', react: 0.75, aim: 0.3, lunge: [1.5, 2.6], ears: 0.4, hear: 9, patrol: 0.34, statue: 0.12, search: 3, mob: 1, wander: 0.5, team: false, calm: 13, nerve: 3, plan: 0.9, slip: 0.35 },
  normal: { name: 'Normal', react: 0.6, aim: 0.22, lunge: [1.15, 2.1], ears: 0.5, hear: 11, patrol: 0.36, statue: 0.35, search: 3, mob: 1, wander: 0.4, team: true, calm: 25, nerve: 4.5, plan: 0.4, slip: 0.02 },
  mean: { name: 'Mean', react: 0.3, aim: 0.15, lunge: [1.1, 1.45], ears: 0.8, hear: 13, patrol: 0.46, statue: 0.8, search: 5, mob: 1, wander: 0.1, team: true, calm: 24, nerve: 5.5, plan: 0.3, slip: 0 },
};
const LINES = {
  fuse: ['Fuse box is dead!', 'This box is cut!', 'Sparks here!'], art: ['This one’s gone!', 'Painting’s gone!', 'They robbed this wall!'],
  seen: ['There!', 'Got eyes on them!', 'Over here!', 'STOP!'], lost: ['Lost them!', 'Where’d they go?', 'They were right here…'],
  noise: ['Heard something…', 'Footsteps!', 'What was that?'], heart: ['They’re close…', 'I can feel them…'], statue: ['Was that always there?', 'Hang on…'],
  miss: ['Oof.', 'Missed!'], topple: ['It was real.', 'Sorry, sorry!'], beep: ['Sensor!', 'My sensor!'], alarm: ['Watch the exits!', 'Get to the doors!'], free: ['Got you, pal.', 'You’re free!'],
};
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const OUT = new Set(['sacked', 'zapped', 'down', 'shame']);

// Walk towards a spot; pushes: how hard the stick is pushed
function head(M, who, cell, locked, push = 1) {
  const f = G.field(M, cell, locked?.length ? { locked } : {}), to = G.follow(M, f, who.x, who.y);
  if (!to) return { x: 0, y: 0 };
  const dx = to[0] - who.x, dy = to[1] - who.y, m = Math.hypot(dx, dy);
  return m < 0.08 ? { x: 0, y: 0 } : { x: (dx / m) * push, y: (dy / m) * push };
}
const straight = (a, x, y, push = 1) => { const m = Math.hypot(x - a.x, y - a.y) || 1; return { x: ((x - a.x) / m) * push, y: ((y - a.y) / m) * push }; };

function guardBots({ M, board, skill = 'normal', rnd }) {
  const S = SKILLS[skill], N = M.nav;
  const jobs = ['fuse', 'art'].flatMap((kind) => board.chosen[kind].map((i, k) => ({ kind, k, ...M.spots[kind][i], checked: -20 - rnd() * 40 })));
  const exits = board.chosen.exit.map((i) => ({ kind: 'exit', ...M.spots.exit[i], checked: -20 }));
  const places = M.spots.vent.map((v) => ({ kind: 'vent', ...v, checked: -rnd() * 30 }));
  const open = []; // every cell, to pick search points from
  for (let c = 0; c < N.ok.length; c++) if (N.ok[c]) open.push(c);
  const mem = { seen: null, visible: 0, noises: [], empty: null, odd: new Map(), brains: new Map(), burglarAt: null };
  const brain = (id) => { if (!mem.brains.has(id)) mem.brains.set(id, { goal: null, until: 0, sight: 0, side: rnd() < 0.5 ? -1 : 1, quiet: 0, stuck: 0, last: null, tick: 0 }); return mem.brains.get(id); };
  let prev = 0;

  function think(view, news, ids) {
    const t = view.t, dt = Math.min(0.5, Math.max(0.03, t - prev)), out = {};
    prev = t;
    const talk = (id, topic, chance = 1) => { const br = brain(id); if (out[id] && !out[id].say && t > br.quiet && rnd() < chance) { br.quiet = t + 3; out[id].say = pick(LINES[topic], rnd); } };
    for (const id of ids) out[id] = { input: { x: 0, y: 0 } };
    const nearestBot = (p) => view.guards.filter((g) => ids.includes(g.id)).sort((a, b) => gap(a, p) - gap(b, p))[0]?.id;
    // Everyone remembers what the plinths looked like at the start
    if (!mem.empty) mem.empty = new Set(view.known.plinths.flatMap((p, i) => (p === 'empty' ? [i] : [])));
    for (const e of news) {
      if (e.type === 'noise') mem.noises.push({ x: e.x, y: e.y, t, big: e.big, worth: rnd() < S.ears || e.big });
      if (e.type === 'beep') { mem.noises.push({ x: e.x, y: e.y, t, worth: true, big: true }); talk(nearestBot(e), 'beep'); }
      if (e.type === 'found') { const j = jobs.find((q) => q.kind === e.kind && q.k === e.i); if (j) { talk(nearestBot(j), e.kind); mem.noises.push({ x: j.x, y: j.y, t: t - 1.5, worth: rnd() < S.ears }); } }
      if (e.type === 'plinth' && e.now === 'statue' && mem.empty.has(e.i) && !mem.odd.has(e.i)) mem.odd.set(e.i, rnd() < S.statue);
      if (e.type === 'plinth' && e.now === 'empty') mem.odd.delete(e.i);
      if (e.type === 'wobble' && !mem.odd.get(e.i) && rnd() < S.statue * 0.5) mem.odd.set(e.i, true);
      if (e.type === 'alarm') for (const id of ids) talk(id, 'alarm', 0.5);
      if (e.type === 'catch') { mem.seen = null; mem.noises = []; }
      if (e.type === 'miss') talk(e.by, 'miss', 0.5);
      if (e.type === 'topple') talk(e.by, 'topple');
      if (e.type === 'free' && e.by) talk(e.by, 'free');
    }
    mem.noises = mem.noises.filter((n) => t - n.t < 5).slice(-12);
    const B = view.burglar;
    if (B) {
      const old = mem.seen, k = old && t - old.t < 0.4 && t > old.t;
      const vx = k ? (B.x - old.x) / (t - old.t) : 0, vy = k ? (B.y - old.y) / (t - old.t) : 0;
      mem.seen = { x: B.x, y: B.y, vx: k ? old.vx * 0.5 + vx * 0.5 : vx, vy: k ? old.vy * 0.5 + vy * 0.5 : vy, t };
      if (!mem.visible) { const id = nearestBot(B); if (id) talk(id, 'seen', 0.8); }
      mem.visible += dt;
    } else { if (mem.visible > 0.6 && mem.seen) { const id = nearestBot(mem.seen); if (id) talk(id, 'lost', 0.6); } mem.visible = 0; }
    // What our lights have just passed over
    const world = { shut: M.doors.flatMap((d, i) => (view.open.includes(i) ? [] : [i])), smokes: view.smokes };
    for (const p of [...jobs, ...exits, ...places]) for (const g of view.guards) if (gap(g, p) < g.range && (gap(g, p) < 1 || G.lights(M, g, p.x, p.y, world))) { p.checked = t; break; }

    const locked = view.known.locks, claimed = [];
    const able = view.guards.filter((g) => !OUT.has(g.state));
    const order = B || (mem.seen && t - mem.seen.t < S.search) ? [...able].sort((a, b) => gap(a, mem.seen) - gap(b, mem.seen)) : able;
    let chasers = 0;
    for (const g of order) {
      if (!ids.includes(g.id)) { chasers++; continue; } // a person: count them, they do as they please
      const br = brain(g.id), o = out[g.id], me = o.input;
      const go = (cell, push) => Object.assign(me, head(M, g, cell, locked, push));
      const walkTo = (x, y) => (gap(g, { x, y }) < 3.5 && G.roomy(M, g.x, g.y, x, y) ? Object.assign(me, straight(g, x, y)) : go(G.cellAt(M, x, y)));
      br.sight = B ? br.sight + dt : 0;

      // 1. There they are
      if (B && br.sight >= S.react && (chasers <= S.mob || gap(g, B) < 5)) {
        const s = mem.seen, d = gap(g, B);
        if (!B.safe) {
          const clear = !G.blocked(M, g.x, g.y, B.x, B.y, { shut: locked }, M.hard);
          const px = B.x + s.vx * 0.12, py = B.y + s.vy * 0.12;
          const mates = view.guards.some((m) => m !== g && gap(m, g) < 4 && Math.abs(G.angle(Math.atan2(m.y - g.y, m.x - g.x) - g.dir)) < 0.3);
          if (clear && d < (br.dare ??= S.lunge[0] + rnd() * (S.lunge[1] - S.lunge[0])) && (br.nextLunge || 0) < t) { Object.assign(me, straight(g, px, py)); me.tackle = true; br.dare = null; br.nextLunge = t + 0.4 + rnd() * 0.3; continue; }
          if (g.tool === 'taser' && clear && d < 3.7 && d > 1.2 && Math.abs(G.angle(Math.atan2(py - g.y, px - g.x) - g.dir)) < S.aim && (br.zap || 0) < t && (!mates || !S.team)) { me.tool = true; br.zap = t + T.taser.cooldown + rnd(); Object.assign(me, straight(g, px, py)); continue; }
          if (g.tool === 'keys' && (br.key || 0) < t && d > 3 && M.doors.some((q) => gap(q, g) < 2.5 && gap(q, B) < d - 1)) { me.tool = true; br.key = t + T.keys.cooldown + 1; }
        }
        const rank = chasers++;
        if (rank === 0 || !S.team || d < 3.5) { walkTo(B.x + s.vx * 0.25, B.y + s.vy * 0.25); continue; }
        // Cut them off: somewhere ahead of them that I reach first
        const mine = G.field(M, G.cellAt(M, g.x, g.y), { locked }), theirs = G.field(M, G.cellAt(M, B.x, B.y));
        if (!br.cut || t > br.cutUntil || mine[br.cut] < 8) {
          let best = -1, score = -1e9;
          for (let k = 0; k < 40; k++) {
            const c = pick(open, rnd), a = mine[c], z = theirs[c];
            if (z < 25 || z > 90 || a > z + 15 || claimed.some((q) => theirs[q] !== G.FAR && Math.abs(q - c) < 6)) continue;
            const [x, y] = G.cellXY(M, c), ahead = (x - B.x) * s.vx + (y - B.y) * s.vy;
            const v = ahead * 4 - a + (N.door[c] >= 0 ? 25 : 0);
            if (v > score) { score = v; best = c; }
          }
          br.cut = best >= 0 ? best : null; br.cutUntil = t + 1.2;
        }
        if (br.cut) { claimed.push(br.cut); go(br.cut); } else walkTo(B.x, B.y);
        continue;
      }
      // 2. A friend with a sack on their head
      const friend = view.guards.find((m) => m.state === 'sacked' && gap(m, g) < 14 && nearestAble(m) === g.id);
      if (friend) { walkTo(friend.x, friend.y); continue; }
      // 3. A statue that shouldn't be there
      const odd = [...mem.odd].find(([i, sure]) => sure && view.known.plinths[i] === 'statue' && gap(M.plinths[i], g) < 9);
      if (odd) {
        const p = M.plinths[odd[0]], d = gap(p, g);
        if (d < 1.9 && G.roomy(M, g.x, g.y, g.x + (p.x - g.x) * 0.4, g.y + (p.y - g.y) * 0.4)) { Object.assign(me, straight(g, p.x, p.y)); if ((br.nextLunge || 0) < t) { me.tackle = true; br.nextLunge = t + 1.2; } } else { walkTo2(p); talk(g.id, 'statue', 0.05); }
        continue;
      }
      // 4. They were just here
      const s = mem.seen;
      if (s && t - s.t < S.search && chasers < S.mob) {
        const k = chasers++;
        if (!br.hunt || br.huntOf !== s.t || gap(g, { x: G.cellXY(M, br.hunt)[0], y: G.cellXY(M, br.hunt)[1] }) < 0.9) {
          // First where they were going, then around there
          const first = br.huntOf !== s.t, far = first ? 1.2 : 2 + (t - s.t);
          br.huntOf = s.t;
          const from = G.field(M, G.cellAt(M, s.x, s.y));
          let best = -1, score = -1e9;
          for (let q = 0; q < 30; q++) {
            const c = pick(open, rnd); if (from[c] > 34 * far || from[c] < 8 * far) continue;
            const [x, y] = G.cellXY(M, c), v = ((x - s.x) * s.vx + (y - s.y) * s.vy) * (k ? 0.4 : 2) + rnd() * 8 - Math.hypot(x - g.x, y - g.y) * 0.3;
            if (v > score) { score = v; best = c; }
          }
          br.hunt = best >= 0 ? best : G.cellAt(M, s.x, s.y);
        }
        go(br.hunt); continue;
      }
      // 5. A noise worth a look, for the nearest one or two
      const n = [...mem.noises].reverse().find((q) => q.worth && gap(q, g) < (q.big ? 20 : S.hear) && view.guards.filter((m) => !OUT.has(m.state) && gap(m, q) < gap(g, q) - 0.01).length < Math.max(1, S.mob - 1));
      if (n && (!br.heard || t > br.heard.t + 1.2)) { br.heard = n; talk(g.id, 'noise', 0.15); }
      if (br.heard && t - br.heard.t < 4.5) {
        if (gap(br.heard, g) > 1) { walkTo(br.heard.x, br.heard.y); continue; }
        br.heard = null;
      }
      if (g.dog && g.dog.pull !== null) { const x = g.x + Math.cos(g.dog.pull) * 2.5, y = g.y + Math.sin(g.dog.pull) * 2.5; go(G.cellAt(M, x, y), 0.45); continue; }
      // 6. Heart pounding: sweep the light about
      if (g.heart && rnd() < 0.9 && (br.heartFrom || t) > t - 4) {
        br.heartFrom ??= t; talk(g.id, 'heart', 0.04);
        const a = t * 2.4 * br.side + br.tick; Object.assign(me, { x: Math.cos(a), y: Math.sin(a) }); continue;
      }
      if (!g.heart) br.heartFrom = undefined;
      // 7. The rounds: whatever nobody has looked at for longest, not too far away
      if (g.tool === 'sensor' && g.hasSensor && br.goal && gap(br.goal, g) < 2.2 && (br.key || 0) < t && rnd() < 0.3) { me.tool = true; br.key = t + 5; }
      if (br.last && gap(br.last, g) < 0.15) br.stuck += dt; else { br.stuck = 0; br.last = { x: g.x, y: g.y }; }
      const goal = br.goal;
      if (!goal || t > br.until || t - goal.checked < 0.6 || br.stuck > 1.5 || gap(goal, g) < 1) {
        const mine = G.field(M, G.cellAt(M, g.x, g.y), { locked });
        const taken = [...mem.brains].filter(([id]) => id !== g.id).map(([, q]) => q.goal).filter(Boolean);
        const list = view.alarm ? exits : [...jobs, ...places];
        let best = null, score = -1e9;
        for (const p of list) {
          if (p === goal) continue;
          const done = p.kind in view.known && view.known[p.kind][p.k];
          const age = Math.min(60, t - p.checked), v = age * (p.kind === 'vent' ? 0.5 : done ? 0.45 : 1) - mine[p.cell] / 10 * 1.6 - (taken.includes(p) ? 40 : 0) - (S.team ? taken.filter((q) => gap(q, p) < 6).length * 8 : 0) + rnd() * 60 * S.wander;
          if (v > score) { score = v; best = p; }
        }
        br.goal = best; br.until = t + 14; br.stuck = 0; br.tick = rnd() * 6;
      }
      if (br.goal) go(br.goal.cell, S.patrol);

      function walkTo2(p) { go(p.cell); }
    }
    function nearestAble(m) { return able.filter((q) => ids.includes(q.id)).sort((a, b) => gap(a, m) - gap(b, m))[0]?.id; }
    return out;
  }
  return { think };
}

function burglarBot({ M, board, skill = 'normal', rnd }) {
  const S = SKILLS[skill], N = M.nav;
  const spots = {}; for (const kind of ['fuse', 'art', 'exit']) spots[kind] = board.chosen[kind].map((i) => M.spots[kind][i]);
  const taste = {}; for (const kind of ['fuse', 'art', 'exit']) taste[kind] = spots[kind].map(() => rnd() * 60); // tenths of a tile
  const open = []; for (let c = 0; c < N.ok.length; c++) if (N.ok[c]) open.push(c);
  const xy = open.map((c) => G.cellXY(M, c));
  const cost = new Uint16Array(N.ok.length);
  const st = { planAt: -9, path: [], target: null, flee: null, fleeUntil: 0, scaredAt: -9, was: new Map(), sackAt: 0, waitFrom: 0, toolAt: 0, poseAt: 0, coat: null };

  function think(view) {
    const t = view.t, me = view.me, cell = G.cellAt(M, me.x, me.y), input = { x: 0, y: 0 };
    // Behind schedule means taking chances
    const done = 5 - view.left.fuse - view.left.art, late = Math.max(0, Math.min(1, (t / (board.clock * 0.75) - done / 5) * 2));
    const nerve = S.nerve * (1 - 0.55 * late);
    const guards = view.guards.filter((g) => !['sacked', 'zapped'].includes(g.state) || g.state === 'zapped');
    const active = guards.filter((g) => g.state === 'ok' || g.state === 'won' || g.state === 'lunge');
    const fields = active.map((g) => G.field(M, G.cellAt(M, g.x, g.y), view.locks.length ? { locked: view.locks } : {}));
    const world = { shut: M.doors.flatMap((d, i) => (view.open.includes(i) ? [] : [i])), smokes: view.smokes };
    // How worried to be about each guard: near by foot, and more so if they can see me or are coming my way
    let worst = 0, nearest = Infinity, chaser = null, close = 99, inView = false;
    active.forEach((g, i) => {
      const walk = fields[i][cell] / 10, d = gap(g, me), sees = !G.blocked(M, g.x, g.y, me.x, me.y, world);
      const facing = Math.abs(G.angle(Math.atan2(me.y - g.y, me.x - g.x) - g.dir)) < g.half + 0.35;
      close = Math.min(close, d);
      if (walk < nearest) nearest = walk;
      const old = st.was.get(g.id); // coming my way?
      const rate = old && t > old.t ? old.rate * 0.7 + ((old.walk - walk) / (t - old.t)) * 0.3 : 0;
      st.was.set(g.id, { walk, t, rate });
      const near = Math.max(0, (nerve + 1.5 - walk) / nerve);
      const f = Math.max(rate > 0.9 && walk < nerve + 2.5 ? 0.8 : 0, (sees && facing && d < g.range + 1.5 ? 2 : sees ? 0.9 : 0.55) * near);
      if (sees && facing && d < g.range + 1) inView = true;
      if (f > worst) { worst = f; chaser = g; }
    });

    // Posing: hold still until the coast is clear
    if (me.pose >= 0) {
      const clear = nearest > 6 || (t - st.poseAt > 6 && nearest > 4) || t - st.poseAt > 16;
      if (clear && t - st.poseAt > 2) { const p = follow(t) || { x: 1, y: 0 }; Object.assign(input, p, { tool: t - st.toolAt > 0.4 }); st.toolAt = t; }
      return input;
    }
    // Sack: they're in reach, facing away, and somebody is a problem
    if (view.can.sack && t > st.sackAt) { st.sackAt = t + 0.4; if (rnd() < (S.slip ? 0.5 : 0.8)) input.sack = true; }

    const loud = me.lit || inView || close < 3 || view.alarm, pace = loud ? 1 : 0.6;
    const scared = me.safe <= 0.6 && (me.lit || worst > 0.75);
    if (scared) st.scaredAt = t;
    // Tools
    if (scared && t - st.toolAt > 1.5) {
      if (me.tool === 'smoke' && me.uses && me.lit && chaser && close < 4.5) { input.tool = true; st.toolAt = t; }
    }
    if (me.tool === 'decoy' && me.uses && t - st.toolAt > 10 && !me.lit && nearest < 8 && nearest > 3) {
      const a = chaser || active[0];
      if (a) { const away = straight(a, me.x, me.y, 0.3), side = rnd() < 0.5 ? 1 : -1; Object.assign(input, { x: -away.y * side, y: away.x * side, tool: true }); st.toolAt = t; return input; }
    }
    if (me.tool === 'statue' && view.can.tool && !me.lit && nearest < 7 && active.length && t - st.toolAt > 1) { input.tool = true; st.toolAt = t; st.poseAt = t; return input; }

    // Run for it: somewhere I reach well before any guard, out of sight
    if (scared || (st.flee !== null && t < st.fleeUntil)) {
      if (st.flee === null || t > st.fleePlan || cell === st.flee) {
        const mine = G.field(M, cell, view.locks.length ? { locked: view.locks } : {});
        let best = -1, score = -1e9;
        for (let k = 0; k < 90; k++) {
          const c = pick(open, rnd), a = mine[c];
          if (a < 25 || a > 170) continue;
          let lead = 200;
          for (const f of fields) lead = Math.min(lead, f[c] - a * (loud ? 1 : 1.9));
          // The first steps matter most: not towards a guard
          const [x, y] = G.cellXY(M, c), hidden = active.every((g) => G.blocked(M, g.x, g.y, x, y, {}));
          let v = Math.min(80, lead) + (hidden ? (loud ? 60 : 35) : 0) - a * (loud ? 0.45 : 0.15);
          let q = c; for (let i = 0; i < 60 && mine[q] > 20; i++) { let b = q; const nb = N.next[q]; for (let j = 0; j < nb.length; j += 2) if (mine[nb[j]] < mine[b]) b = nb[j]; q = b; }
          for (const f of fields) if (f[q] < f[cell] && f[cell] < 60) v -= 45;
          if (view.alarm) for (const s of spots.exit) if (s.cell === c) v += 60;
          if (me.tool === 'statue' && M.plinths.some((p, i) => view.plinths[i] === 'empty' && p.cell === c)) v += 25;
          if (v > score) { score = v; best = c; }
        }
        st.flee = best >= 0 ? best : null; st.fleePlan = t + 0.5; if (scared) st.fleeUntil = t + 1.1;
      }
      if (st.flee !== null) { Object.assign(input, head(M, me, st.flee, view.locks, pace)); st.target = null; st.planAt = -9; return finishJob(input, view, worst); }
    }
    st.flee = null;

    // Working
    if (view.can.job && view.can.job !== 'lock' && (view.can.job !== 'fuse' || view.left.fuse) && (worst < 0.7 || (!me.lit && view.can.part > 0.75))) { input.job = true; return input; }
    // The plan: the cheapest job, counting danger on the way
    if (t - st.planAt > S.plan) {
      st.planAt = t;
      cost.fill(0);
      active.forEach((g, i) => {
        const f = fields[i], gx = g.x + Math.cos(g.face) * (g.moving ? 1.5 : 0), gy = g.y + Math.sin(g.face) * (g.moving ? 1.5 : 0);
        for (let k = 0; k < open.length; k++) {
          const c = open[k];
          if (f[c] < 75) cost[c] += (75 - f[c]) * 0.55;
          const dx = xy[k][0] - g.x, dy = xy[k][1] - g.y;
          if (dx * dx + dy * dy < (g.range + 1) ** 2 && Math.abs(G.angle(Math.atan2(dy, dx) - g.dir)) < g.half + 0.2 && !G.blocked(M, g.x, g.y, xy[k][0], xy[k][1], {})) cost[c] += 70;
        }
        void gx; void gy;
      });
      for (const s of view.sensors) for (let k = 0; k < open.length; k++) if (Math.hypot(xy[k][0] - s.x, xy[k][1] - s.y) < T.sensor.radius + 0.2) cost[open[k]] += 40;
      const from = G.field(M, cell, { cost, locked: view.locks });
      const kind = view.alarm ? 'exit' : view.left.fuse ? 'fuse' : 'art';
      let best = null, score = Infinity;
      spots[kind].forEach((s, i) => {
        if (view[kind][i] === 1) return;
        let v = from[s.cell] + taste[kind][i] + rnd() * 300 * S.slip - (view[kind][i] ? 60 : 0) - (st.target === s ? 30 : 0);
        if (from[s.cell] === G.FAR) v = 1e6;
        fields.forEach((f) => { if (f[s.cell] < 60) v += (60 - f[s.cell]) * 4; });
        if (v < score) { score = v; best = s; }
      });
      st.target = best;
      st.path = [];
      const route = (from, end) => { st.path = []; let c = end; for (let i = 0; i < 400 && c !== cell; i++) { st.path.push(c); let b = c; const nb = N.next[c]; for (let j = 0; j < nb.length; j += 2) if (from[nb[j]] < from[b]) b = nb[j]; if (b === c) break; c = b; } st.path.reverse(); };
      if (best && from[best.cell] !== G.FAR) route(from, best.cell);
      st.end = best;
      // Somebody's there: wait in the dark, out of sight, until they've gone
      const hot = best && (Math.min(999, ...fields.map((f) => f[best.cell])) < nerve * 10 + 15 || from[best.cell] > 1500);
      if (hot && t - st.waitFrom < 12 * (1 - late)) {
        let c0 = cell, sc = -1e9;
        for (let k = 0; k < 60; k++) {
          const c = k ? pick(open, rnd) : cell; if (from[c] > 700) continue;
          const [x, y] = G.cellXY(M, c), v = Math.min(130, ...fields.map((f) => f[c])) + (active.every((g) => G.blocked(M, g.x, g.y, x, y, world)) ? 40 : 0) - from[c] * 0.2 - Math.min(60, Math.hypot(x - best.x, y - best.y) * 3);
          if (v > sc) { sc = v; c0 = c; }
        }
        route(from, c0);
      } else if (!hot) st.waitFrom = t; else if (t - st.waitFrom > 20) st.waitFrom = t;
    }
    const p = follow(t);
    if (p) {
      const hurry = view.alarm || close > S.calm || me.lit || (S.slip && Math.sin(t * 0.7 + taste.fuse[0]) > 1 - S.slip * 0.8);
      const k = hurry ? 1 : 0.6;
      Object.assign(input, { x: p.x * k, y: p.y * k });
    }
    return finishJob(input, view, worst);

    function follow() {
      const path = st.path;
      while (path.length && Math.hypot(G.cellXY(M, path[0])[0] - me.x, G.cellXY(M, path[0])[1] - me.y) < 0.3) path.shift();
      if (!path.length) return st.target && gap(st.target, me) < 1.6 ? straight(me, st.target.x, st.target.y) : null;
      let to = G.cellXY(M, path[0]);
      for (let i = 1; i < Math.min(6, path.length); i++) { const q = G.cellXY(M, path[i]); if (!G.roomy(M, me.x, me.y, q[0], q[1])) break; to = q; }
      return straight(me, to[0], to[1]);
    }
  }
  // Locked in? Pick it, unless they're right behind
  function finishJob(input, view, worst) {
    if (view.can.job === 'lock' && worst < 0.5 && st.target) { const from = G.cellAt(M, view.me.x, view.me.y); if (G.field(M, st.target.cell, { locked: view.locks })[from] > G.field(M, st.target.cell)[from] + 150) return { x: 0, y: 0, job: true }; }
    return input;
  }
  return { think };
}

// What bots bring. taken: guard tools already gone
const guardTool = (taken, rnd) => { const free = GUARD_TOOLS.filter((x) => !taken.includes(x)); return pick(free.length ? free : GUARD_TOOLS, rnd); };
const burglarTool = (rnd) => pick(BURGLAR_TOOLS, rnd);

// Runs one side or both for a heist: call drive() after every step. people: ids that bots leave alone
function driver(h, { board, skill, rnd, people = () => false }) {
  const team = guardBots({ M: h.M, board, skill, rnd }), thief = burglarBot({ M: h.M, board, skill, rnd });
  const views = require('./views.js');
  let n = 0, heard = 0;
  return () => {
    if (n++ % 3) return;
    const ids = h.guards.map((g) => g.id).filter((id) => !people(id));
    if (ids.length) {
      const news = h.log.slice(heard); heard = h.log.length;
      const out = team.think(views.tv(h), news, ids);
      for (const id of ids) { h.input(id, out[id].input); if (out[id].say) h.guards.find((g) => g.id === id).say = { text: out[id].say, until: h.t + 2.2 }; }
    } else heard = h.log.length;
    if (!people(h.burglar.id)) h.input(h.burglar.id, thief.think(views.burglar(h)));
  };
}

module.exports = { guardBots, burglarBot, driver, guardTool, burglarTool, SKILLS };
