// Sliceguard: the simulation. One sim is one flight (or the lobby's practice sky). It knows nothing
// about sockets: server.js feeds it phone input and ticks it, and tests drive it directly.
// Both themes fly the same sim. Its names are the original Christmas ones: santa is whoever is being
// protected, ginger dives, snowman is the gunner, bauble the mine, and presents are the pick-ups.
// What players see and read is themed in public/ (words.js, art-*.js, scene-*.js, songs.js).
// World units match the TV stage: 1600×900, x to the right (the direction of travel), y down.
'use strict';

const W = 1600;
const H = 900;
const OUTFITS = 8;

const BANNER = 3.5; // seconds of stage title card before a stage starts spawning
const INTRO = 7; // seconds of briefing before the first stage
const STAGES = [ // named per theme in public/words.js
  { len: 70, rates: { imp: 0.8, ginger: 0.1 }, formEvery: 14 },
  { len: 70, rates: { imp: 0.5, ginger: 0.26, snowman: 0.09 }, formEvery: 13 },
  { len: 70, rates: { imp: 0.42, ginger: 0.2, snowman: 0.08, bauble: 0.2 }, formEvery: 12 },
  { boss: true },
];

// dmg: Santa damage taken; speed: enemy bullet speed; rate: enemy spawn and fire rate
const DIFFICULTY = {
  cozy: { dmg: 0.4, speed: 0.8, rate: 0.7 },
  merry: { dmg: 0.6, speed: 0.85, rate: 0.82 },
  naughty: { dmg: 0.95, speed: 1, rate: 1 },
};

const ENEMY = {
  imp: { code: 1, hp: 3, r: 24, pts: 10, drop: 0.05 },
  ginger: { code: 2, hp: 4, r: 24, pts: 15, drop: 0.06 },
  snowman: { code: 3, hp: 16, r: 38, pts: 40, drop: 0.3 },
  bauble: { code: 4, hp: 6, r: 26, pts: 25, drop: 0.1 },
  boss: { code: 5, hp: 0, r: 125, pts: 500, drop: 0 },
};
const BULLET = {
  coal: { code: 1, r: 10, dmg: 2 },
  snow: { code: 2, r: 13, dmg: 3 },
  ember: { code: 3, r: 8, dmg: 2 },
  shard: { code: 4, r: 9, dmg: 2 },
};
const PRESENTS = ['spread', 'shield', 'bomb', 'cookies'];

const PLAYER_SPEED = 560;
const PLAYER_R = 13; // the reindeer is drawn much bigger; only its heart counts, so dodging is forgiving
const FIRE_EVERY = 0.15;
const SHOT_SPEED = 1050;
const DOWN_TIME = 3;
const INVULN = 2;
const SPREAD_TIME = 12;
const SHIELD_TIME = 10;
const SHIELD_R = 62;
const PICKUP_R = 40;
const SANTA_RX = 78; // the sleigh's hit ellipse
const SANTA_RY = 44;
const SANTA_HP = 100;
const GINGER_DMG = 5;
const COOKIE_HEAL = 15;
const MAX_BOMBS = 3;
const SPAWN_OFFSETS = [-110, 110, -190, 190, -40, 40, -260, 260];

// Small seeded RNG so tests are repeatable
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSim(opts = {}) {
  const rng = opts.rng || Math.random;
  const diffName = DIFFICULTY[opts.difficulty] ? opts.difficulty : 'merry';
  const diff = DIFFICULTY[diffName];
  const rand = (a, b) => a + rng() * (b - a);
  let nextId = 1;

  const sim = {
    difficulty: diffName,
    phase: opts.practice ? 'practice' : 'intro', // practice | intro | stage | won | lost
    T: 0,
    stage: 0,
    stageT: 0,
    santa: { x: 260, y: 450, hp: SANTA_HP, maxHp: SANTA_HP, hurtT: 0 },
    players: new Map(),
    enemies: [],
    bullets: [],
    shots: [],
    presents: [],
    boss: null,
    fx: [],
    acc: {},
    formT: 6,
    presentT: 14,
    paused: false,
    result: null,
    santaDamage: 0,
    damageBy: {},
  };

  const active = () => [...sim.players.values()].filter((p) => p.active);
  const alive = () => active().filter((p) => p.state === 'alive');
  const count = () => Math.max(1, active().length);
  const spawnScale = () => 0.7 + 0.3 * count();
  const hpScale = () => 1 + 0.12 * (count() - 1);
  const fx = (e) => { if (sim.fx.length < 120) sim.fx.push(e); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function spawnPoint(p) {
    const off = SPAWN_OFFSETS[p.outfit % SPAWN_OFFSETS.length];
    return { x: clamp(sim.santa.x + 190 + (p.outfit % 3) * 40, 60, W - 60), y: clamp(sim.santa.y + off, 80, H - 50) };
  }

  // ---------- players ----------
  function addPlayer(id, outfit) {
    let p = sim.players.get(id);
    if (!p) {
      p = { id, outfit: outfit % OUTFITS, x: 0, y: 0, ix: 0, iy: 0, active: true, state: 'alive', downT: 0, invT: INVULN, fireT: 0,
        spreadT: 0, shieldT: 0, bombs: 0, score: 0, kills: 0, blocked: 0, knocked: 0, presents: 0 };
      sim.players.set(id, p);
      Object.assign(p, spawnPoint(p));
      fx({ k: 'join', o: p.outfit });
    }
    return p;
  }
  function setActive(id, on) {
    const p = sim.players.get(id);
    if (!p || p.active === on) return;
    p.active = on;
    p.ix = 0; p.iy = 0;
    if (on) { p.state = 'alive'; p.invT = INVULN; Object.assign(p, spawnPoint(p)); }
  }
  function removePlayer(id) { sim.players.delete(id); }
  function setOutfit(id, outfit) { const p = sim.players.get(id); if (p) p.outfit = outfit % OUTFITS; }

  // x, y come from a phone's joystick: anything outside a unit disc is pulled back onto it
  function input(id, x, y) {
    const p = sim.players.get(id);
    if (!p) return;
    x = Number(x); y = Number(y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) { x = 0; y = 0; }
    x = clamp(x, -1, 1); y = clamp(y, -1, 1);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    p.ix = x; p.iy = y;
  }

  function bomb(id) {
    const p = sim.players.get(id);
    if (!p || !p.active || p.state !== 'alive' || p.bombs < 1) return false;
    if (sim.phase !== 'stage' && sim.phase !== 'practice') return false;
    p.bombs -= 1;
    fx({ k: 'bomb', x: Math.round(p.x), y: Math.round(p.y), o: p.outfit });
    sim.bullets.length = 0;
    for (const e of [...sim.enemies]) {
      if (e.type === 'boss') { damage(e, Math.max(15, Math.round(e.maxHp * 0.04)), p.id); continue; }
      damage(e, 12, p.id);
    }
    return true;
  }

  function knockOut(p) {
    p.state = 'down';
    p.downT = DOWN_TIME;
    p.spreadT = 0;
    p.knocked += 1;
    p.ix = 0; p.iy = 0;
    fx({ k: 'ko', o: p.outfit, x: Math.round(p.x), y: Math.round(p.y) });
  }

  function updatePlayers(dt) {
    for (const p of sim.players.values()) {
      if (!p.active) continue;
      if (p.state === 'down') {
        p.downT -= dt;
        p.y = Math.min(H + 80, p.y + 260 * dt);
        p.x = Math.max(-60, p.x - 120 * dt);
        if (p.downT <= 0) { p.state = 'alive'; p.invT = INVULN; Object.assign(p, spawnPoint(p)); fx({ k: 'back', o: p.outfit }); }
        continue;
      }
      p.x = clamp(p.x + p.ix * PLAYER_SPEED * dt, 50, W - 60);
      p.y = clamp(p.y + p.iy * PLAYER_SPEED * dt, 70, H - 40);
      p.invT = Math.max(0, p.invT - dt);
      p.spreadT = Math.max(0, p.spreadT - dt);
      p.shieldT = Math.max(0, p.shieldT - dt);
      p.fireT -= dt;
      if (p.fireT <= 0) {
        p.fireT += FIRE_EVERY;
        const angles = p.spreadT > 0 ? [-0.15, 0, 0.15] : [0];
        for (const a of angles) sim.shots.push({ x: p.x + 42, y: p.y - 26, vx: Math.cos(a) * SHOT_SPEED, vy: Math.sin(a) * SHOT_SPEED, owner: p.id, c: p.outfit });
      }
    }
  }

  // ---------- enemies ----------
  function spawnEnemy(type, x, y, extra) {
    const d = ENEMY[type];
    const hp = Math.ceil(d.hp * hpScale());
    const e = { id: nextId++, type, x, y, y0: y, hp, maxHp: hp, r: d.r, t: 0, fire: rand(1, 2.4), ph: rand(0, Math.PI * 2), vx: 0, vy: 0, state: 0, hitT: 0, ...extra };
    sim.enemies.push(e);
    return e;
  }
  function shoot(kind, from, ang, speed) {
    sim.bullets.push({ x: from.x, y: from.y, vx: Math.cos(ang) * speed * diff.speed, vy: Math.sin(ang) * speed * diff.speed, kind, r: BULLET[kind].r });
  }
  function aimed(kind, from, to, speed, n = 1, spread = 0) {
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    for (let i = 0; i < n; i++) shoot(kind, from, a + (i - (n - 1) / 2) * spread, speed);
  }
  function ring(kind, from, n, speed, off = 0) {
    for (let i = 0; i < n; i++) shoot(kind, from, off + (i / n) * Math.PI * 2, speed);
  }
  function someTarget(santaBias) {
    const a = alive();
    if (!a.length || rng() < santaBias) return sim.santa;
    return a[Math.floor(rng() * a.length)];
  }

  function formation() {
    const kind = sim.stage === 0 ? 0 : Math.floor(rng() * 3);
    const y = rand(200, H - 200);
    if (kind === 0) for (let i = 0; i < 5; i++) spawnEnemy('imp', W + 40 + Math.abs(i - 2) * 50, y + (i - 2) * 60, { ph: 0 });
    else if (kind === 1) for (let i = 0; i < 4; i++) spawnEnemy('ginger', W + 40 + i * 70, 140 + i * ((H - 280) / 3), { tx: 1120 + i * 40 });
    else for (let i = 0; i < 6; i++) spawnEnemy('imp', W + 40 + i * 55, i % 2 ? 160 : H - 160, { ph: i });
  }

  function spawnPresent(x, y, kind) {
    if (!kind) {
      const w = { spread: 3, shield: 2, bomb: 2, cookies: sim.santa.hp < 70 ? 4 : 1 };
      let r = rng() * (w.spread + w.shield + w.bomb + w.cookies);
      kind = PRESENTS.find((k) => (r -= w[k]) < 0) || 'spread';
    }
    sim.presents.push({ id: nextId++, kind, x, y: clamp(y, 90, H - 70), y0: clamp(y, 90, H - 70), t: 0 });
  }

  function damage(e, amount, ownerId) {
    e.hp -= amount;
    e.hitT = 0.08;
    if (e.hp > 0) return;
    const i = sim.enemies.indexOf(e);
    if (i < 0) return;
    sim.enemies.splice(i, 1);
    const owner = ownerId && sim.players.get(ownerId);
    if (owner) { owner.score += ENEMY[e.type].pts; owner.kills += 1; }
    if (e.type === 'boss') {
      sim.boss = null;
      fx({ k: 'bossdie', x: Math.round(e.x), y: Math.round(e.y) });
      for (const p of sim.players.values()) if (p.active) p.score += 200;
      sim.bullets.length = 0;
      finish('won');
      return;
    }
    fx({ k: e.type === 'bauble' ? 'defuse' : 'boom', x: Math.round(e.x), y: Math.round(e.y), s: e.r, o: owner ? owner.outfit : -1 });
    if (rng() < ENEMY[e.type].drop) spawnPresent(e.x, e.y);
  }

  function updateBoss(e, dt) {
    const s = sim.santa;
    if (e.state === 0) { // flying in
      e.x -= 150 * dt;
      e.y = 450 + Math.sin(e.t * 0.6) * 60;
      if (e.x <= 1330) { e.state = 1; e.t0 = e.t; fx({ k: 'roar' }); }
      return;
    }
    const bt = e.t - e.t0;
    e.x = 1330 + Math.sin(bt * 0.37) * 60;
    e.y = 450 + Math.sin(bt * 0.6) * 190;
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (phase !== e.phase) { e.phase = phase; if (phase > 1) { fx({ k: 'rage', p: phase }); e.minionT = 3; } }
    const mouth = { x: e.x - 95, y: e.y + 18 };
    const r = diff.rate;
    e.fanT = (e.fanT ?? 1.5) - dt * r;
    e.minionT = (e.minionT ?? 4) - dt * r;
    if (phase === 1) {
      if (e.fanT <= 0) { e.fanT = 1.9; aimed('coal', mouth, someTarget(0.6), 240, 5, 0.2); }
      if (e.minionT <= 0) { e.minionT = 5.5; spawnEnemy('imp', e.x - 40, clamp(e.y - 170, 90, H - 90)); spawnEnemy('imp', e.x - 40, clamp(e.y + 170, 90, H - 90)); }
    } else if (phase === 2) {
      e.spinT = (e.spinT ?? 0) - dt * r;
      if (e.spinT <= 0) { e.spinT = 0.13; e.spin = (e.spin || 0) + 0.27; shoot('ember', mouth, e.spin, 180); shoot('ember', mouth, e.spin + Math.PI, 180); }
      if (e.fanT <= 0) { e.fanT = 2.8; aimed('coal', mouth, someTarget(0.3), 250, 3, 0.18); }
      if (e.minionT <= 0) { e.minionT = 6.5; spawnEnemy('ginger', e.x - 60, clamp(e.y - 150, 100, H - 100), { tx: 1050 }); spawnEnemy('ginger', e.x - 60, clamp(e.y + 150, 100, H - 100), { tx: 1050 }); }
    } else {
      e.ringT = (e.ringT ?? 0.5) - dt * r;
      e.spinT = (e.spinT ?? 0) - dt * r;
      if (e.ringT <= 0) { e.ringT = 1.7; ring('ember', mouth, 16, 165, rng() * Math.PI); }
      if (e.spinT <= 0) { e.spinT = 0.2; e.spin = (e.spin || 0) - 0.31; shoot('shard', mouth, e.spin, 200); }
      if (e.fanT <= 0) { e.fanT = 2.6; aimed('coal', mouth, someTarget(0.5), 260, 3, 0.16); }
      if (e.minionT <= 0) { e.minionT = 7; spawnEnemy('bauble', e.x - 80, clamp(e.y + rand(-200, 200), 100, H - 100)); }
    }
  }

  function updateEnemies(dt) {
    const s = sim.santa;
    for (const e of [...sim.enemies]) {
      e.t += dt;
      e.hitT = Math.max(0, e.hitT - dt);
      let gone = false;
      if (e.type === 'imp') {
        e.x -= 150 * dt;
        e.y = clamp(e.y0 + Math.sin(e.t * 2.2 + e.ph) * 55, 50, H - 50);
        if (e.x < W - 40 && e.x > 330) {
          e.fire -= dt * diff.rate;
          if (e.fire <= 0) {
            e.fire = rand(3.2, 4.4);
            const t = someTarget(0.4);
            shoot('coal', e, Math.atan2(t.y - e.y, t.x - e.x) + rand(-0.12, 0.12), 220);
          }
        }
        gone = e.x < -60;
      } else if (e.type === 'ginger') {
        if (e.state === 0) {
          e.x -= 330 * dt;
          if (e.x <= (e.tx || 1180)) { e.state = 1; e.hold = 0.8; }
        } else if (e.state === 1) {
          e.hold -= dt;
          if (e.hold <= 0) {
            const a = Math.atan2(s.y - e.y, s.x - e.x);
            e.vx = Math.cos(a) * 520 * diff.speed; e.vy = Math.sin(a) * 520 * diff.speed;
            e.state = 2;
            fx({ k: 'dash', x: Math.round(e.x), y: Math.round(e.y) });
          }
        } else {
          e.x += e.vx * dt; e.y += e.vy * dt;
          gone = e.x < -80 || e.y < -80 || e.y > H + 80;
        }
      } else if (e.type === 'snowman') {
        if (e.tx === undefined) { e.tx = rand(1230, 1470); e.ty = rand(150, H - 150); }
        if (e.state === 0) {
          const k = Math.min(1, 1.8 * dt);
          e.x += (e.tx - e.x) * k; e.y += (e.ty + Math.sin(e.t * 1.3) * 30 - e.y) * k;
          if (e.t > 1.5) {
            e.fire -= dt * diff.rate;
            if (e.fire <= 0) { e.fire = 3; aimed('snow', { x: e.x - 30, y: e.y - 10 }, someTarget(0.55), 245, 3, 0.24); }
          }
          if (e.t > 14) e.state = 1;
        } else {
          e.x += 90 * dt; e.y -= 220 * dt;
          gone = e.y < -80;
        }
      } else if (e.type === 'bauble') {
        e.x -= 80 * dt;
        e.y = clamp(e.y0 + Math.sin(e.t * 1.5 + e.ph) * 40, 60, H - 60);
        if (e.t >= 7.5) {
          ring('shard', e, 14, 200, rng());
          fx({ k: 'burst', x: Math.round(e.x), y: Math.round(e.y) });
          gone = true;
        }
        if (e.x < -60) gone = true;
      } else if (e.type === 'boss') {
        updateBoss(e, dt);
      }
      if (gone) sim.enemies.splice(sim.enemies.indexOf(e), 1);
    }
  }

  // ---------- spawning and stages ----------
  function startStage(n) {
    sim.stage = n;
    sim.stageT = 0;
    sim.acc = {};
    sim.formT = 8;
    fx({ k: 'stage', n });
  }
  function spawn(dt) {
    const st = STAGES[sim.stage];
    if (sim.stageT < BANNER) return;
    sim.presentT -= dt;
    if (sim.presentT <= 0) { sim.presentT = 18; spawnPresent(W + 30, rand(140, H - 140)); }
    if (st.boss) {
      if (!sim.boss && !sim.bossSpawned) {
        sim.bossSpawned = true;
        const hp = Math.round(260 + 250 * count());
        sim.boss = spawnEnemy('boss', W + 260, 450, { hp, maxHp: hp, phase: 1 });
        fx({ k: 'warn' });
      }
      return;
    }
    if (sim.stageT > BANNER + st.len - 3) return; // a breather before the next title card
    const ramp = sim.stage === 0 ? Math.min(1, 0.3 + (sim.stageT - BANNER) / 20) : 1;
    const k = spawnScale() * diff.rate * ramp;
    for (const [type, rate] of Object.entries(st.rates)) {
      sim.acc[type] = (sim.acc[type] || 0) + rate * k * dt;
      while (sim.acc[type] >= 1) {
        sim.acc[type] -= 1;
        spawnEnemy(type, W + 40, rand(80, H - 80), type === 'ginger' ? { tx: rand(1050, 1300) } : undefined);
      }
    }
    sim.formT -= dt;
    if (sim.formT <= 0) { sim.formT = st.formEvery; formation(); }
  }

  // ---------- collisions ----------
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const hitsSanta = (o, r) => {
    const dx = (o.x - sim.santa.x) / (SANTA_RX + r);
    const dy = (o.y - sim.santa.y) / (SANTA_RY + r);
    return dx * dx + dy * dy < 1;
  };
  function hurtSanta(amount, src) {
    if (sim.phase !== 'stage') return;
    const dmg = amount * diff.dmg * (count() === 1 ? 0.75 : count() === 2 ? 0.9 : 1); // small groups get a little help
    sim.santa.hp = Math.max(0, sim.santa.hp - dmg);
    sim.santaDamage += dmg;
    sim.damageBy[src] = (sim.damageBy[src] || 0) + dmg;
    sim.santa.hurtT = 0.25;
    fx({ k: 'santa' });
    if (sim.santa.hp <= 0) finish('lost');
  }

  function collide() {
    // elf shots against enemies
    for (let i = sim.shots.length - 1; i >= 0; i--) {
      const b = sim.shots[i];
      for (const e of sim.enemies) {
        if (e.type === 'boss' && e.state === 0 && e.x > W) continue;
        if (d2(b, e) < (e.r + 6) ** 2) {
          sim.shots.splice(i, 1);
          damage(e, 1, b.owner);
          break;
        }
      }
      if (sim.result) return;
    }
    const ps = alive();
    // enemy bullets against shields, elves and the sleigh
    for (let i = sim.bullets.length - 1; i >= 0; i--) {
      const b = sim.bullets[i];
      let hit = false;
      for (const p of ps) {
        if (p.state !== 'alive') continue;
        if (p.shieldT > 0 && d2(b, p) < (SHIELD_R + b.r) ** 2) {
          p.blocked += 1; p.score += 2; hit = true;
          fx({ k: 'block', x: Math.round(b.x), y: Math.round(b.y) });
          break;
        }
        if (p.invT <= 0 && d2(b, p) < (PLAYER_R + b.r) ** 2) { p.blocked += 1; knockOut(p); hit = true; break; }
      }
      if (!hit && hitsSanta(b, b.r)) { hit = true; hurtSanta(BULLET[b.kind].dmg, b.kind); }
      if (hit) sim.bullets.splice(i, 1);
      if (sim.result) return;
    }
    // diving gingerbread against elves and the sleigh
    for (const e of [...sim.enemies]) {
      if (e.type !== 'ginger' || e.state !== 2) continue;
      for (const p of ps) {
        if (p.state !== 'alive') continue;
        if (d2(e, p) < (PLAYER_R + e.r) ** 2 && (p.shieldT > 0 || p.invT <= 0)) {
          if (p.shieldT <= 0) knockOut(p);
          damage(e, 999, p.id);
          break;
        }
      }
      if (sim.enemies.includes(e) && hitsSanta(e, e.r * 0.7)) {
        sim.enemies.splice(sim.enemies.indexOf(e), 1);
        fx({ k: 'boom', x: Math.round(e.x), y: Math.round(e.y), s: 40, o: -1 });
        hurtSanta(GINGER_DMG, 'ginger');
      }
      if (sim.result) return;
    }
    // presents
    for (let i = sim.presents.length - 1; i >= 0; i--) {
      const g = sim.presents[i];
      const p = ps.find((q) => q.state === 'alive' && d2(g, q) < (PLAYER_R + PICKUP_R) ** 2);
      if (!p) continue;
      sim.presents.splice(i, 1);
      p.presents += 1; p.score += 5;
      if (g.kind === 'spread') p.spreadT = SPREAD_TIME;
      else if (g.kind === 'shield') p.shieldT = SHIELD_TIME;
      else if (g.kind === 'bomb') p.bombs = Math.min(MAX_BOMBS, p.bombs + 1);
      else if (g.kind === 'cookies') { sim.santa.hp = Math.min(sim.santa.maxHp, sim.santa.hp + COOKIE_HEAL); fx({ k: 'heal' }); }
      fx({ k: 'gift', kind: g.kind, o: p.outfit, x: Math.round(g.x), y: Math.round(g.y) });
    }
  }

  function finish(result) {
    if (sim.result) return;
    sim.result = result;
    sim.phase = result;
    fx({ k: result });
  }

  // ---------- the tick ----------
  function step(dt) {
    if (sim.result || sim.paused) return;
    sim.T += dt;
    const s = sim.santa;
    if (sim.phase === 'practice') { // the lobby: Santa circles in the open sky between the panels
      s.x = 900 + Math.sin(sim.T * 0.3) * 120;
      s.y = 330 + Math.sin(sim.T * 0.5) * 50;
    } else {
      s.x = 250 + Math.sin(sim.T * 0.27) * 50;
      s.y = 450 + Math.sin(sim.T * 0.45) * 160 + Math.sin(sim.T * 1.1) * 30;
    }
    s.hurtT = Math.max(0, s.hurtT - dt);

    if (sim.phase === 'intro' && sim.T >= INTRO) { sim.phase = 'stage'; startStage(0); }
    if (sim.phase === 'stage') {
      sim.stageT += dt;
      spawn(dt);
      const st = STAGES[sim.stage];
      if (!st.boss && sim.stageT >= BANNER + st.len) startStage(sim.stage + 1);
    }
    updatePlayers(dt);
    for (const b of sim.shots) { b.x += b.vx * dt; b.y += b.vy * dt; }
    sim.shots = sim.shots.filter((b) => b.x < W + 30 && b.y > -30 && b.y < H + 30);
    updateEnemies(dt);
    for (const b of sim.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    sim.bullets = sim.bullets.filter((b) => b.x > -40 && b.x < W + 60 && b.y > -40 && b.y < H + 40);
    for (const g of sim.presents) { g.t += dt; g.x -= 110 * dt; g.y = g.y0 + Math.sin(g.t * 2) * 20; }
    sim.presents = sim.presents.filter((g) => g.x > -50);
    collide();
  }

  // The TV's snapshot: compact arrays, whole numbers. Bullets carry their velocity so the TV can move
  // them smoothly between snapshots. fx are the events since the last snapshot (sounds, explosions).
  function frame() {
    const r = Math.round;
    const s = sim.santa;
    const b = [];
    for (const x of sim.bullets) b.push(r(x.x), r(x.y), r(x.vx), r(x.vy), BULLET[x.kind].code);
    const pb = [];
    for (const x of sim.shots) pb.push(r(x.x), r(x.y), r(x.vx), r(x.vy), x.c);
    const out = {
      ph: sim.phase,
      st: sim.stage,
      sT: Math.round(sim.stageT * 10) / 10,
      T: Math.round(sim.T * 10) / 10,
      pz: sim.paused ? 1 : 0,
      s: [r(s.x), r(s.y), Math.ceil(s.hp), s.maxHp, s.hurtT > 0 ? 1 : 0],
      p: active().map((p) => [p.id, r(p.x), r(p.y), p.state === 'down' ? 1 : p.invT > 0 ? 2 : 0, (p.spreadT > 0 ? 1 : 0) | (p.shieldT > 0 ? 2 : 0), p.outfit, p.bombs]),
      e: sim.enemies.map((e) => [e.id, ENEMY[e.type].code, r(e.x), r(e.y), e.hitT > 0 ? 1 : 0,
        e.type === 'bauble' ? Math.max(0, Math.ceil(7.5 - e.t)) : e.type === 'boss' ? e.phase || 1 : e.state]),
      b,
      pb,
      g: sim.presents.map((g) => [g.id, PRESENTS.indexOf(g.kind), r(g.x), r(g.y)]),
      boss: sim.boss ? [Math.max(0, sim.boss.hp), sim.boss.maxHp, sim.boss.phase || 1] : null,
      fx: sim.fx,
    };
    sim.fx = [];
    return out;
  }

  function stats() {
    return [...sim.players.values()].map((p) => ({ id: p.id, outfit: p.outfit, score: p.score, kills: p.kills, blocked: p.blocked, knocked: p.knocked, presents: p.presents }));
  }

  Object.assign(sim, { addPlayer, setActive, removePlayer, setOutfit, input, bomb, step, frame, stats, spawnEnemy, spawnPresent, alive, active });
  return sim;
}

module.exports = { createSim, mulberry32, STAGES, DIFFICULTY, ENEMY, BULLET, PRESENTS, OUTFITS, W, H, INTRO, BANNER, SANTA_HP, PLAYER_R };
