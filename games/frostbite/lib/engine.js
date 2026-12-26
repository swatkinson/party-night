// Sandcastle Siege: all the rules, with no sockets. The server calls step(dt) on a timer and the
// actions when phones send moves; tests and design/simulate.js call them directly with fast time.
const cfg = require('./config');
const WORDS = require('../public/words');

const { PATH, SLOTS, TOWERS, ENEMIES, WAVES, RULES, DIFFICULTY, IGLOO } = cfg;
const TYPES = Object.keys(ENEMIES); // index sent to clients instead of the name
const COLORS = ['#FF5A5F', '#3FA9F5', '#FFC93C', '#5ED17A', '#B388FF', '#FF8FB1', '#FF9F43', '#4ED6C9', '#F2F2F2', '#C49A6C'];

// Precomputed path: cumulative distance at each point, so a zombie is just "how far along" it is
const SEGS = [];
let LENGTH = 0;
for (let i = 0; i < PATH.length - 1; i++) {
  const [ax, ay] = PATH[i], [bx, by] = PATH[i + 1];
  const len = Math.hypot(bx - ax, by - ay);
  SEGS.push({ ax, ay, dx: (bx - ax) / len, dy: (by - ay) / len, len, from: LENGTH });
  LENGTH += len;
}
function pointAt(d, lane = 0) {
  let s = SEGS[SEGS.length - 1];
  for (const seg of SEGS) if (d < seg.from + seg.len) { s = seg; break; }
  const t = Math.min(d - s.from, s.len);
  return { x: s.ax + s.dx * t - s.dy * lane, y: s.ay + s.dy * t + s.dx * lane };
}

function createEngine({ rand = Math.random } = {}) {
  const g = {
    phase: 'lobby', // lobby → break → wave → break → … → over
    time: 0,
    difficulty: 'normal',
    theme: cfg.THEMES[0], // looks and words only; no rule reads it
    players: [],
    vip: null,
    wave: 0, // index of the current wave, or of the next one during a break
    breakEnds: 0,
    igloo: { hp: RULES.iglooHp, max: RULES.iglooHp },
    towers: SLOTS.map(() => null),
    enemies: [],
    spawns: [], // { at, type } still to come this wave
    hits: [], // projectiles in the air: { at, ... }
    hpMul: 1,
    aval: { meter: 0, holdT: 0 },
    cocoaUntil: 0,
    cocoaSaved: 0, // cocoa left over when a wave ends, restored when the next one starts
    result: null,
    nextId: 1,
  };
  let fx = []; // things that happened since the last drain, for the TV to animate

  const player = (id) => g.players.find((p) => p.id === id);
  const here = () => g.players.filter((p) => p.connected);
  const ensureVip = () => { if (!player(g.vip)?.connected) g.vip = here()[0]?.id || null; };
  const isPlaying = () => g.phase === 'break' || g.phase === 'wave';
  const freshStats = () => ({ kills: 0, throwKills: 0, throws: 0, spent: 0, dmg: 0 });

  const words = () => WORDS[g.theme];
  const needs = (cost) => ({ error: words().say.needs(cost) });

  // ---------- players ----------
  function join(id, name) {
    const back = id && player(id);
    if (back) { back.connected = true; ensureVip(); return { id: back.id }; }
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, cfg.NAME_MAX);
    if (!name) return { error: 'Type your name' };
    if (g.phase === 'over') return { error: 'The game is just ending. Join in a moment.' };
    if (g.players.length >= cfg.MAX_PLAYERS) return { error: words().say.full };
    const same = g.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same && !same.connected) { same.connected = true; ensureVip(); return { id: same.id }; } // back after losing their saved id
    if (same) return { error: 'Someone already has that name' };
    const used = new Set(g.players.map((p) => p.color));
    const p = {
      id: Math.random().toString(36).slice(2, 12), name, connected: true,
      color: COLORS.find((c) => !used.has(c)) || COLORS[g.players.length % COLORS.length],
      fish: isPlaying() ? RULES.lateFish(g.wave) : RULES.startFish, arm: 0, nextThrow: 0,
      ready: false, holding: false, stats: freshStats(),
    };
    g.players.push(p);
    ensureVip();
    return { id: p.id };
  }
  function leave(id) {
    const p = player(id);
    if (!p) return;
    p.connected = false;
    p.holding = false;
    if (g.phase === 'lobby') g.players = g.players.filter((x) => x !== p);
    ensureVip();
    checkReady();
  }
  function checkReady() {
    const on = here();
    if (g.phase === 'break' && on.length && on.every((x) => x.ready)) startWave();
  }

  // ---------- game flow ----------
  function start() {
    if (g.phase !== 'lobby') return { error: 'Already playing' };
    if (!here().length) return { error: 'Someone needs to join first' };
    Object.assign(g, {
      wave: 0, igloo: { hp: RULES.iglooHp, max: RULES.iglooHp }, towers: SLOTS.map(() => null),
      enemies: [], spawns: [], hits: [], aval: { meter: 0, holdT: 0 }, cocoaUntil: 0, cocoaSaved: 0, result: null,
    });
    for (const p of g.players) Object.assign(p, { fish: RULES.startFish, arm: 0, nextThrow: 0, ready: false, holding: false, stats: freshStats() });
    toBreak(RULES.firstBreak);
    return { ok: true };
  }
  function toBreak(secs) {
    g.cocoaSaved = Math.max(0, g.cocoaUntil - g.time);
    g.cocoaUntil = 0;
    g.hits = [];
    g.phase = 'break';
    g.breakEnds = g.time + secs;
    for (const p of g.players) p.ready = false;
  }
  function startWave() {
    const w = WAVES[g.wave];
    const n = Math.max(1, here().length);
    g.hpMul = (1 + RULES.hpPerWave * g.wave) * RULES.teamHp[Math.min(n, RULES.teamHp.length) - 1] * DIFFICULTY[g.difficulty].hp;
    g.spawns = [];
    for (const [type, count, gap, at] of w) for (let i = 0; i < count; i++) g.spawns.push({ at: g.time + at + i * gap, type });
    g.spawns.sort((a, b) => a.at - b.at);
    g.phase = 'wave';
    g.cocoaUntil = g.cocoaSaved ? g.time + g.cocoaSaved : 0;
    g.cocoaSaved = 0;
    for (const p of g.players) p.ready = false;
    fx.push({ k: 'wave', wave: g.wave });
  }
  function skipBreak() {
    if (g.phase !== 'break') return { error: 'Not between waves' };
    startWave();
    return { ok: true };
  }
  function setReady(id, ready) {
    const p = player(id);
    if (!p || g.phase !== 'break') return { error: 'Not now' };
    p.ready = !!ready;
    checkReady();
    return { ok: true };
  }
  function finish(won) {
    g.phase = 'over';
    g.enemies = [];
    g.spawns = [];
    g.hits = [];
    g.cocoaUntil = 0;
    const stars = !won ? 0 : g.igloo.hp >= 25 ? 3 : g.igloo.hp >= 12 ? 2 : 1;
    g.result = { won, wave: g.wave + 1, hp: Math.max(0, g.igloo.hp), stars, awards: awards() };
    fx.push({ k: won ? 'win' : 'lose' });
  }
  function backToLobby() {
    if (g.phase !== 'over') return { error: 'Finish the game first' };
    g.phase = 'lobby';
    g.players = g.players.filter((p) => p.connected);
    ensureVip();
    return { ok: true };
  }
  function setDifficulty(d) {
    if (g.phase !== 'lobby') return { error: 'Only in the lobby' };
    if (!Object.hasOwn(DIFFICULTY, d)) return { error: 'Unknown difficulty' };
    g.difficulty = d;
    return { ok: true };
  }

  function setTheme(t) {
    if (g.phase !== 'lobby') return { error: 'Only in the lobby' };
    if (!cfg.THEMES.includes(t)) return { error: 'Unknown theme' };
    g.theme = t;
    return { ok: true };
  }

  // Everyone gets a title, so the end screen has something for every player
  function awards() {
    const ps = g.players.filter((p) => p.connected || p.stats.kills || p.stats.spent);
    const list = [
      ['kills', (p) => p.stats.kills],
      ['throwKills', (p) => p.stats.throwKills],
      ['spent', (p) => p.stats.spent],
      ['dmg', (p) => p.stats.dmg],
      ['throws', (p) => p.stats.throws],
      ['fish', (p) => p.fish],
    ];
    const out = [];
    const taken = new Set();
    for (const [key, score] of list) {
      const best = ps.filter((p) => !taken.has(p.id)).sort((a, b) => score(b) - score(a))[0];
      if (!best || score(best) <= 0) continue;
      taken.add(best.id);
      const [title, why] = words().awards[key];
      out.push({ id: best.id, name: best.name, color: best.color, title, why, value: Math.round(score(best)) });
    }
    for (const p of ps) if (!taken.has(p.id)) out.push({ id: p.id, name: p.name, color: p.color, title: words().awards.support[0], why: words().awards.support[1], value: 0 });
    return out;
  }

  // ---------- building ----------
  const slotOk = (s) => Number.isInteger(s) && s >= 0 && s < SLOTS.length;
  function pay(p, cost) {
    if (p.fish < cost) return false;
    p.fish -= cost;
    p.stats.spent += cost;
    return true;
  }
  function build(id, slot, type) {
    const p = player(id);
    if (!p || !isPlaying()) return { error: 'Not now' };
    if (!slotOk(slot) || !Object.hasOwn(TOWERS, type)) return { error: 'Pick a pad and a tower' };
    if (g.towers[slot]) return { error: 'Something is already built there' };
    const cost = TOWERS[type].levels[0].cost;
    if (!pay(p, cost)) return needs(cost);
    g.towers[slot] = { type, level: 0, owner: p.id, invested: cost, cd: 0.3, target: null };
    fx.push({ k: 'build', s: slot, c: p.color });
    return { ok: true };
  }
  function upgrade(id, slot) {
    const p = player(id);
    if (!p || !isPlaying()) return { error: 'Not now' };
    const t = slotOk(slot) && g.towers[slot];
    if (!t) return { error: 'Nothing there to upgrade' };
    const next = TOWERS[t.type].levels[t.level + 1];
    if (!next) return { error: 'Already at the top level' };
    if (!pay(p, next.cost)) return needs(next.cost);
    t.level++;
    t.invested += next.cost;
    fx.push({ k: 'upgrade', s: slot, c: p.color });
    return { ok: true };
  }
  function sell(id, slot) {
    const p = player(id);
    if (!p || !isPlaying()) return { error: 'Not now' };
    const t = slotOk(slot) && g.towers[slot];
    if (!t) return { error: 'Nothing there' };
    if (t.owner !== p.id) return { error: 'Only whoever built it can scrap it' };
    const back = Math.floor(t.invested * cfg.SELL_BACK);
    p.fish += back;
    p.stats.spent = Math.max(0, p.stats.spent - back);
    g.towers[slot] = null;
    fx.push({ k: 'sell', s: slot });
    return { ok: true, fish: back };
  }
  function repair(id) {
    const p = player(id);
    if (!p || !isPlaying()) return { error: 'Not now' };
    if (g.igloo.hp >= g.igloo.max) return { error: words().say.whole };
    if (!pay(p, RULES.repair.cost)) return needs(RULES.repair.cost);
    g.igloo.hp = Math.min(g.igloo.max, g.igloo.hp + RULES.repair.hp);
    fx.push({ k: 'repair', c: p.color });
    return { ok: true };
  }
  function upgradeArm(id) {
    const p = player(id);
    if (!p || !isPlaying()) return { error: 'Not now' };
    const next = RULES.throw.levels[p.arm + 1];
    if (!next) return { error: 'Your arm is as strong as it gets' };
    if (!pay(p, next.cost)) return needs(next.cost);
    p.arm++;
    return { ok: true };
  }

  function cocoa(id) {
    const p = player(id);
    const C = RULES.cocoa;
    if (!p || g.phase !== 'wave') return { error: words().say.cocoaWait };
    const from = Math.max(g.time, g.cocoaUntil);
    if (from + C.secs > g.time + C.max) return { error: words().say.cocoaFull };
    if (!pay(p, C.cost)) return needs(C.cost);
    g.cocoaUntil = from + C.secs;
    fx.push({ k: 'cocoa', c: p.color, name: p.name });
    return { ok: true };
  }
  const cocoaLeft = () => Math.max(0, g.cocoaUntil - g.time);

  // ---------- throwing ----------
  function throwAt(id, x, y) {
    const p = player(id);
    if (!p || g.phase !== 'wave') return { error: words().say.throwWait };
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: 'Bad aim' };
    if (g.time < p.nextThrow - 1e-6) return { error: 'Reloading', wait: p.nextThrow - g.time };
    x = Math.max(0, Math.min(1600, x));
    y = Math.max(0, Math.min(900, y));
    const lv = RULES.throw.levels[p.arm];
    p.nextThrow = g.time + RULES.throw.cooldown;
    p.stats.throws++;
    g.hits.push({ at: g.time + RULES.throw.flight, kind: 'throw', x, y, dmg: lv.dmg, splash: lv.splash, owner: p.id });
    fx.push({ k: 'throw', x: Math.round(x), y: Math.round(y), c: p.color, t: RULES.throw.flight });
    return { ok: true };
  }
  function hold(id, on) {
    const p = player(id);
    if (!p) return { error: 'Not now' };
    p.holding = !!on;
    p.holdUntil = g.time + 1.2; // phones repeat this while the button is down, so a locked phone lets go
    return { ok: true };
  }
  const avalReady = () => g.aval.meter >= RULES.avalanche.kills;
  const holdNeed = () => Math.max(1, Math.ceil(here().length * RULES.avalanche.share));
  const holders = () => here().filter((p) => p.holding && p.holdUntil > g.time).length;

  // ---------- combat ----------
  function hurt(e, dmg, owner, { armour = true, kind } = {}) {
    if (e.hp <= 0) return;
    const real = armour && e.armour ? Math.max(dmg * 0.25, dmg - e.armour) : dmg;
    e.hp -= real;
    const p = owner && player(owner);
    if (p) p.stats.dmg += real;
    if (e.hp <= 0) {
      for (const q of g.players) q.fish += e.bounty;
      if (p) { p.stats.kills++; if (kind === 'throw') p.stats.throwKills++; }
      g.aval.meter = Math.min(RULES.avalanche.kills, g.aval.meter + (e.type === 'king' ? 20 : e.type === 'brute' ? 3 : 1));
      fx.push({ k: 'kill', x: Math.round(e.x), y: Math.round(e.y), e: TYPES.indexOf(e.type), f: e.bounty });
    }
  }
  function splash(x, y, r, dmg, owner, kind) {
    for (const e of g.enemies) if (Math.hypot(e.x - x, e.y - y) <= r + ENEMIES[e.type].r * 0.5) hurt(e, dmg, owner, { kind });
  }
  function spawn(type) {
    const d = ENEMIES[type];
    const hp = Math.round(d.hp * g.hpMul);
    const lane = type === 'king' ? 0 : (rand() - 0.5) * 34;
    const e = { id: g.nextId++, type, d: 0, lane, hp, max: hp, speed: d.speed * (0.92 + rand() * 0.16), armour: d.armour || 0, bounty: d.bounty, bite: d.bite, slowUntil: 0, slow: 0, frozenUntil: 0 };
    Object.assign(e, pointAt(0, lane));
    g.enemies.push(e);
  }
  function inRange(t, slot, range) {
    const [sx, sy] = SLOTS[slot];
    return g.enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - sx, e.y - sy) <= range);
  }
  const first = (list) => list.reduce((a, b) => (!a || b.d > a.d ? b : a), null);

  function towersAct(dt) {
    const k = g.time < g.cocoaUntil ? RULES.cocoa.boost : 1;
    g.towers.forEach((t, slot) => {
      if (!t) return;
      const st = TOWERS[t.type].levels[t.level];
      const [sx, sy] = SLOTS[slot];
      t.cd -= dt * k;
      if (t.type === 'aurora') {
        const list = inRange(t, slot, st.range);
        const cur = list.find((e) => e.id === t.target);
        const tgt = cur || list.reduce((a, b) => (!a || b.hp > a.hp ? b : a), null);
        t.target = tgt ? tgt.id : null;
        if (tgt) hurt(tgt, st.dps * dt * k, t.owner, { armour: false });
        return;
      }
      if (t.cd > 0) return;
      if (t.type === 'frost') {
        const list = inRange(t, slot, st.range);
        if (!list.length) return;
        t.cd = st.every;
        for (const e of list) {
          e.slow = e.slowUntil > g.time ? Math.max(e.slow, st.slow) : st.slow;
          e.slowUntil = g.time + 1.1;
          hurt(e, st.dmg, t.owner, { armour: false });
        }
        fx.push({ k: 'frost', s: slot });
      } else if (t.type === 'snowballer') {
        const tgt = first(inRange(t, slot, st.range));
        if (!tgt) return;
        t.cd = st.every;
        const flight = Math.hypot(tgt.x - sx, tgt.y - sy) / 900;
        g.hits.push({ at: g.time + flight, kind: 'ball', target: tgt.id, dmg: st.dmg, owner: t.owner });
        fx.push({ k: 'shot', s: slot, e: tgt.id, t: +flight.toFixed(2) });
      } else if (t.type === 'mortar') {
        const tgt = first(inRange(t, slot, st.range));
        if (!tgt) return;
        t.cd = st.every;
        const flight = 0.9;
        const speed = tgt.frozenUntil > g.time ? 0 : tgt.speed * (tgt.slowUntil > g.time ? 1 - tgt.slow : 1);
        const aim = pointAt(Math.min(LENGTH, tgt.d + speed * flight), tgt.lane);
        g.hits.push({ at: g.time + flight, kind: 'bomb', x: aim.x, y: aim.y, dmg: st.dmg, splash: st.splash, owner: t.owner });
        fx.push({ k: 'mortar', s: slot, x: Math.round(aim.x), y: Math.round(aim.y), t: flight, r: st.splash });
      }
    });
  }

  function step(dt) {
    g.time += dt;
    if (g.phase === 'break') {
      if (g.time >= g.breakEnds) startWave();
      return;
    }
    if (g.phase !== 'wave') return;

    while (g.spawns.length && g.spawns[0].at <= g.time) spawn(g.spawns.shift().type);

    for (const e of g.enemies) {
      const frozen = e.frozenUntil > g.time;
      const v = frozen ? 0 : e.speed * (e.slowUntil > g.time ? 1 - e.slow : 1);
      e.d += v * dt;
      Object.assign(e, pointAt(e.d, e.lane));
      if (e.d >= LENGTH && e.hp > 0) {
        g.igloo.hp -= e.bite;
        e.hp = 0;
        e.bit = true;
        fx.push({ k: 'bite', n: e.bite, e: TYPES.indexOf(e.type) });
      }
    }

    towersAct(dt);

    const due = g.hits.filter((h) => h.at <= g.time);
    g.hits = g.hits.filter((h) => h.at > g.time);
    for (const h of due) {
      if (h.kind === 'ball') {
        const e = g.enemies.find((x) => x.id === h.target);
        if (e) hurt(e, h.dmg, h.owner);
      } else {
        splash(h.x, h.y, h.splash, h.dmg, h.owner, h.kind);
        if (h.kind === 'bomb') fx.push({ k: 'boom', x: Math.round(h.x), y: Math.round(h.y), r: h.splash });
      }
    }

    if (avalReady()) {
      if (holders() >= holdNeed()) g.aval.holdT += dt;
      else g.aval.holdT = Math.max(0, g.aval.holdT - dt * 2);
      if (g.aval.holdT >= RULES.avalanche.hold) avalanche();
    } else g.aval.holdT = 0;

    g.enemies = g.enemies.filter((e) => e.hp > 0);

    if (g.igloo.hp <= 0) return finish(false);
    if (!g.spawns.length && !g.enemies.length) {
      if (g.wave >= WAVES.length - 1) return finish(true);
      const bonus = RULES.waveBonus(g.wave);
      for (const p of g.players) p.fish += bonus;
      fx.push({ k: 'cleared', wave: g.wave, bonus });
      g.wave++;
      toBreak(RULES.breakTime);
    }
  }
  function avalanche() {
    const a = RULES.avalanche;
    g.aval = { meter: 0, holdT: 0 };
    for (const p of g.players) p.holding = false;
    for (const e of g.enemies) {
      e.frozenUntil = g.time + a.freeze;
      hurt(e, a.dmg * g.hpMul, null, { armour: false });
    }
    fx.push({ k: 'avalanche' });
  }

  function drainFx() { const out = fx; fx = []; return out; }

  return {
    g, player, here, ensureVip, join, leave, start, skipBreak, setReady, backToLobby, setDifficulty, setTheme,
    build, upgrade, sell, repair, upgradeArm, cocoa, cocoaLeft, throwAt, hold, step, drainFx,
    avalReady, holdNeed, holders, pointAt, LENGTH, TYPES,
  };
}

module.exports = { createEngine, TYPES, COLORS, pointAt, LENGTH };
