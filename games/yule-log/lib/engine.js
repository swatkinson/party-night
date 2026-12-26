// The rules, with no sockets and a clock passed in, so tests can run them directly.
// createEngine({ now }) returns an object whose methods return { error } or a result, plus any
// events for the TV in result.events.
const C = require('./catalog');
const { guess, isVerdict } = require('./letters');
const { THEMES, DEFAULT_THEME, isTheme } = require('./themes');

const NAME_MAX = 16;
const MAX_PLAYERS = 12;
const STALE_MS = 3 * 60 * 1000; // offline this long, a player's name and stocking (or mug) can go to someone new
const VERDICT_WAIT_MS = 2800; // a letter waits this long at most for its verdict (lib/letters.js)
const LETTER_MAX = 140;
const DRAW_MAX_STROKES = 120;
const DRAW_MAX_POINTS = 2400;
const DRAW_COLORS = 4; // public/items.js INKS has this many colours
const COLORS = ['#E8534A', '#3FA34D', '#F2C230', '#4A90D9', '#B565D6', '#F28C38', '#2BB3A6', '#E86FA6', '#9BC53D', '#D9A35F', '#7B8CDE', '#E0E0E0'];
const ITEM = Object.fromEntries(C.ITEMS.map((i) => [i.id, i]));

function createEngine({ now = Date.now, rng = Math.random } = {}) {
  const state = {
    players: [],
    fire: [], // { uid, item, by, until, used:Set<comboId> }
    found: new Set(),
    burned: 0,
    log: [], // recent ticker lines for the TV, newest last
    showJoin: true,
    music: true,
    theme: DEFAULT_THEME, // which words, art and sounds to use: a key of THEMES
  };
  let seq = 0;
  const uid = () => (++seq).toString(36) + rng().toString(36).slice(2, 6);
  const player = (id) => state.players.find((p) => p.id === id);
  // Every name and joke comes from the current theme, by id
  const words = () => THEMES[state.theme];
  const itemWords = (id) => words().items[id];
  const pick = (a) => a[Math.floor(rng() * a.length)];

  const tier = () => {
    let t = 1;
    for (const r of C.TIERS) if (r && (state.found.size >= r.combos || state.burned >= r.burned)) t = Math.max(t, r.tier);
    return t;
  };
  const say = (line) => { state.log.push({ t: now(), line }); if (state.log.length > 6) state.log.shift(); };
  const liveFire = () => { const t = now(); state.fire = state.fire.filter((f) => f.until > t); return state.fire; };

  function join({ id, name } = {}) {
    const back = id && player(id);
    if (back) { back.connected = true; back.leftAt = 0; return { id: back.id, back: true }; }
    name = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX);
    if (!name) return { error: 'Type your name' };
    // The fire runs all night, so people who left a while ago give up their name and their stocking or mug
    const gone = (p) => !p.connected && now() - p.leftAt >= STALE_MS;
    const same = state.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same && !gone(same)) return { error: 'Someone already has that name' };
    if (same) state.players.splice(state.players.indexOf(same), 1);
    if (state.players.length >= MAX_PLAYERS) {
      const oldest = state.players.filter(gone).sort((a, b) => a.leftAt - b.leftAt)[0];
      if (!oldest) return { error: words().say.full };
      state.players.splice(state.players.indexOf(oldest), 1);
    }
    const used = new Set(state.players.map((p) => p.color));
    const p = {
      id: uid() + uid(), pub: uid(), name, connected: true, leftAt: 0, coal: C.START_COAL, mailbox: [], burned: 0, combos: 0, stokeAt: 0,
      color: COLORS.find((c) => !used.has(c)) || pick(COLORS),
    };
    state.players.push(p);
    say(words().say.joined.replace('{p}', () => name));
    return { id: p.id };
  }

  // Custom content for letters and doodles, cleaned up. Returns { error } or the content to keep.
  function cleanCustom(item, data) {
    if (item.custom === 'text') {
      const text = String(data.text ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, LETTER_MAX);
      if (!text) return { error: 'Write something first' };
      return { text };
    }
    if (item.custom === 'drawing') {
      const strokes = Array.isArray(data.drawing) ? data.drawing.slice(0, DRAW_MAX_STROKES) : [];
      let points = 0;
      const out = [];
      for (const s of strokes) {
        if (!s || !Array.isArray(s.p)) continue;
        const pts = [];
        for (let i = 0; i + 1 < s.p.length && points < DRAW_MAX_POINTS; i += 2, points++) {
          const x = Math.round(Number(s.p[i])), y = Math.round(Number(s.p[i + 1]));
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          pts.push(Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y)));
        }
        if (pts.length >= 2) out.push({ c: Math.max(0, Math.min(DRAW_COLORS - 1, Math.floor(Number(s.c) || 0))), w: Math.max(1, Math.min(3, Math.floor(Number(s.w) || 2))), p: pts });
      }
      if (!out.length) return { error: 'Draw something first' };
      return { drawing: out };
    }
    return {};
  }

  function buy(id, data = {}) {
    const p = player(id);
    if (!p) return { error: 'Join first' };
    const item = ITEM[data.item];
    if (!item) return { error: 'That isn\'t in the catalog' };
    if (item.tier > tier()) return { error: 'Not unlocked yet' };
    if (p.mailbox.length >= C.MAILBOX_MAX) return { error: 'Your mailbox is full. Burn something first.' };
    if (p.coal < item.cost) return { error: words().say.poor };
    const custom = cleanCustom(item, data);
    if (custom.error) return custom;
    p.coal -= item.cost;
    // A letter waits in the mailbox while it's being read; setVerdict lets it through early
    const wait = item.custom === 'text' && data.judged ? VERDICT_WAIT_MS : item.ship * 1000;
    const parcel = { uid: uid(), item: item.id, arrivesAt: now() + wait, ...custom };
    p.mailbox.push(parcel);
    return { ok: true, uid: parcel.uid, arrivesAt: parcel.arrivesAt };
  }

  // x: where it lands, -1 (left) to 1 (right). power: 0 to 1, how hard it was flicked
  function burn(id, data = {}) {
    const p = player(id);
    if (!p) return { error: 'Join first' };
    const i = p.mailbox.findIndex((m) => m.uid === data.uid);
    if (i < 0) return { error: 'You don\'t have that' };
    const parcel = p.mailbox[i];
    if (parcel.arrivesAt > now()) return { error: 'Still on its way' };
    p.mailbox.splice(i, 1);
    const item = ITEM[parcel.item];
    const x = Math.max(-1, Math.min(1, Number(data.x) || 0));
    const power = Math.max(0, Math.min(1, Number.isFinite(Number(data.power)) ? Number(data.power) : 0.6));
    const tierBefore = tier();

    p.coal += item.reward;
    p.burned++;
    state.burned++;
    const line = pick(itemWords(item.id).lines).replace(/\{p\}/g, () => p.name);
    say(line);
    const events = [{
      type: 'throw', uid: parcel.uid, item: item.id, name: itemWords(item.id).name, by: p.name, color: p.color, x, power, line,
      burn: item.burn, fx: item.fx, reward: item.reward, text: parcel.text, drawing: parcel.drawing,
      verdict: item.custom === 'text' ? parcel.verdict || guess(parcel.text, state.theme) : undefined,
    }];

    // Combos: everything in the combo must be in the fire right now. Each burning thing counts once per combo.
    const fire = liveFire();
    const mine = { uid: parcel.uid, item: item.id, by: p.id, until: now() + item.burn * 1000, used: new Set() };
    for (const combo of C.COMBOS.filter((c) => c.items.includes(item.id))) {
      const parts = [mine];
      for (const need of combo.items) {
        if (need === item.id) continue;
        const f = fire.find((x) => x.item === need && !x.used.has(combo.id) && !parts.includes(x));
        if (!f) break;
        parts.push(f);
      }
      if (parts.length !== combo.items.length) continue;
      parts.forEach((f) => f.used.add(combo.id));
      const first = !state.found.has(combo.id);
      state.found.add(combo.id);
      const who = [...new Set(parts.map((f) => f.by))].map(player).filter(Boolean);
      const bonus = first ? combo.bonus : C.REPEAT_BONUS;
      for (const w of who) { w.coal += bonus; if (first) w.combos++; }
      const { name, line: quip } = words().combos[combo.id];
      say(first ? `COMBO: ${name}! ${quip}` : `${name} again. ${quip}`);
      events.push({ type: 'combo', id: combo.id, name, line: quip, first, bonus, by: who.map((w) => w.name), items: combo.items });
    }
    fire.push(mine);

    const t = tier();
    if (t > tierBefore) {
      say(`New stock in the catalog! Tier ${t} unlocked.`);
      events.push({ type: 'unlock', tier: t, items: C.ITEMS.filter((it) => it.tier === t).map((it) => itemWords(it.id).name) });
    }
    return { ok: true, reward: item.reward, events };
  }

  // The verdict on a letter arrives a moment after it's written (lib/letters.js)
  function setVerdict(id, uid, verdict) {
    const parcel = player(id)?.mailbox.find((m) => m.uid === uid);
    if (!parcel) return;
    if (isVerdict(verdict)) parcel.verdict = verdict;
    parcel.arrivesAt = Math.min(parcel.arrivesAt, now());
  }

  function stoke(id) {
    const p = player(id);
    if (!p) return { error: 'Join first' };
    if (now() < p.stokeAt) return { error: 'The bellows need a moment', wait: p.stokeAt - now() };
    p.stokeAt = now() + C.STOKE_COOLDOWN * 1000;
    return { ok: true, events: [{ type: 'stoke', by: p.name, color: p.color }] };
  }

  function settings(data = {}) {
    if (typeof data.showJoin === 'boolean') state.showJoin = data.showJoin;
    if (typeof data.music === 'boolean') state.music = data.music;
    return { ok: true };
  }

  // Switching the theme only changes words, art and sound. Ids are shared, so everything owned, on its
  // way, burning, unlocked or found carries over as its twin.
  function setTheme(theme) {
    if (!isTheme(theme)) return { error: 'No such theme' };
    if (theme !== state.theme) { state.theme = theme; state.log = []; } // old lines name the other theme's things
    return { ok: true };
  }

  function disconnect(id) { const p = player(id); if (p) { p.connected = false; p.leftAt = now(); } }

  const nextTier = () => C.TIERS.find((r) => r && r.tier === tier() + 1) || null;

  function tvView() {
    const t = now();
    return {
      // pub, not id: the id is a player's key for rejoining, and the TV's view could be read by anyone
      players: state.players.map((p) => ({ id: p.pub, name: p.name, coal: p.coal, connected: p.connected, color: p.color, burned: p.burned })),
      found: state.found.size, combos: C.COMBOS.length, burned: state.burned, tier: tier(),
      theme: state.theme, showJoin: state.showJoin, music: state.music, log: state.log.map((l) => l.line),
      // Lets a reloaded TV put back what's still burning
      fire: liveFire().map((f) => ({ uid: f.uid, item: f.item, fx: ITEM[f.item].fx, left: f.until - t })),
    };
  }

  function phoneView(id) {
    const p = player(id);
    if (!p) return { me: null, theme: state.theme };
    const t = now();
    const tr = tier();
    const nt = nextTier();
    return {
      me: { name: p.name, coal: p.coal, color: p.color, burned: p.burned, combos: p.combos, stokeIn: Math.max(0, p.stokeAt - t) },
      mailbox: p.mailbox.map((m) => ({ uid: m.uid, item: m.item, arrivesIn: Math.max(0, m.arrivesAt - t), text: m.text, hasDrawing: !!m.drawing })),
      mailboxMax: C.MAILBOX_MAX,
      catalog: C.ITEMS.map((it) => (it.tier <= tr
        ? { id: it.id, name: itemWords(it.id).name, tier: it.tier, cost: it.cost, reward: it.reward, ship: it.ship, blurb: itemWords(it.id).blurb, custom: it.custom || null }
        : { id: null, tier: it.tier, locked: true })),
      combos: C.COMBOS.map((c) => (state.found.has(c.id)
        ? { ...words().combos[c.id], found: true, items: c.items.map((x) => itemWords(x).name) }
        : { name: words().combos[c.id].name, found: false, size: c.items.length })),
      tier: tr,
      next: nt && { tier: nt.tier, combos: nt.combos, burned: nt.burned, haveCombos: state.found.size, haveBurned: state.burned },
      theme: state.theme, showJoin: state.showJoin, music: state.music,
    };
  }

  // When the next parcel anywhere arrives, so the server can push a fresh view at that moment
  const nextArrival = () => {
    const t = now();
    const times = state.players.flatMap((p) => p.mailbox.map((m) => m.arrivesAt)).filter((a) => a > t);
    return times.length ? Math.min(...times) : null;
  };

  return { state, join, buy, burn, setVerdict, stoke, settings, setTheme, disconnect, tvView, phoneView, tier, nextArrival, player };
}

module.exports = { createEngine, ITEM, LETTER_MAX };
