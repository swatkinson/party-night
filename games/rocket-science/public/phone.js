// Rocket Science: the phone. Shows one person what they need, and sends what they do.
(() => {
  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const { esc, inWords } = Formats;
  const socket = PARTY.socket();
  const T = Board.tiles;
  const KEY = 'rocket-science-player';
  let s = null;
  let got = 0;
  let info = { powers: {}, hand: 3 };
  let picked = null; // the tile chosen on the map, not sent yet
  let placing = null; // 'hole' or 'wormhole' while choosing a target
  let draft = {}; // the answer being put together: kept if the screen is rebuilt
  let shown = ''; // what's on screen now
  let errTimer;
  const store = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch { /* private window */ } } };
  let token = store.get();

  fetch('powers.json').then((r) => r.json()).then((p) => { info = p; if (s || !token) render(true); });

  function oops(m) { $('err').textContent = m || ''; clearTimeout(errTimer); if (m) errTimer = setTimeout(() => { $('err').textContent = ''; }, 2600); }
  const act = (type, data) => socket.emit('act', { type, ...data }, (r) => oops(r?.error));
  socket.on('connect', () => {
    if (!token) return render(true);
    socket.emit('join', { id: token }, (r) => { if (r?.error !== undefined) { token = null; s = null; render(true); } });
  });
  socket.on('disconnect', () => oops('Lost contact. Reconnecting…'));
  socket.on('state', (next) => {
    if (!next.me) { s = null; render(true); return; }
    const buzz = s && next.phase === 'playing' && next.active === next.me.pid && next.step === 'turn' && s.seq !== next.seq;
    if (!s || s.seq !== next.seq) { picked = null; placing = null; }
    if (s?.q?.n !== next.q?.n || s?.phase !== next.phase || s?.step === 'showdown' !== (next.step === 'showdown')) draft = {};
    s = next;
    got = performance.now();
    if (buzz) navigator.vibrate?.(120);
    render();
  });

  const P = (pid) => s.players.find((p) => p.pid === pid) || { name: '?', color: 3, relics: [], powers: [] };
  const me = () => s.players.find((p) => p.pid === s.me.pid);
  const mine = () => s.active === s.me.pid;
  const ship = (p, o = {}) => Art.ship(p.color ?? 3, { relics: s.packs ? Art.relicFiles(s.packs, p.relics || []) : [], ...o });
  const name = (pid) => esc(P(pid).name);
  const on = (sel, fn) => app.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });

  // What a tile is called, and its little colour chip
  function spot(id) {
    const t = T[id];
    const k = t.slot === undefined ? null : s.packs[t.slot];
    const chip = k ? `<i style="--c:${Art.SLOTS[t.slot]}"><img src="icons/${k.icon}.svg" alt=""></i>` : `<i style="--c:${t.type === 'rainbow' ? 'linear-gradient(90deg,#ef4b56,#f7cf2f,#3fbf6b,#3f8bf5)' : '#5a4aa8'}">${t.type === 'event' ? '?' : t.type === 'hub' ? '✦' : ''}</i>`;
    const label = t.type === 'hub' ? (me()?.ready ? 'Launch pad!' : 'The shop') : t.type === 'event' ? 'Event' : t.type === 'rainbow' ? 'Any pack' : t.type === 'planet' ? `${me()?.relics.includes(t.slot) ? '' : '★ '}${k.title} planet` : k.title;
    return { chip, label };
  }
  // A map zoomed in on the tiles you can pick. Tap a ship's tile or use the list: both do the same.
  function map(options, from) {
    const near = [...options, from].map((i) => T[i]);
    const pad = 75;
    const box = [Math.min(...near.map((t) => t.x)) - pad, Math.min(...near.map((t) => t.y)) - pad, Math.max(...near.map((t) => t.x)) + pad, Math.max(...near.map((t) => t.y)) + pad];
    const size = Math.max(box[2] - box[0], (box[3] - box[1]) * 0.9, 330);
    const [cx, cy] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    const ships = s.players.map((p) => { const here = s.players.filter((x) => x.pos === p.pos); const o = Art.spread(here.indexOf(p), here.length, T[p.pos]); return `<g transform="translate(${T[p.pos].x + o.x} ${T[p.pos].y + o.y}) scale(.55)">${Art.rocket(p.color)}</g>`; }).join('');
    return `<svg class="map" viewBox="${cx - size / 2} ${cy - size * 0.55} ${size} ${size * 1.1}">${Art.board({ packs: s.packs, holes: s.holes, pad: s.players.some((p) => p.ready) })}
      ${options.map((i) => `<circle class="ring" data-ring="${i}" cx="${T[i].x}" cy="${T[i].y}" r="${T[i].type === 'planet' ? 50 : T[i].type === 'hub' ? 74 : 33}"/>`).join('')}<g pointer-events="none">${ships}</g>
      ${options.map((i) => `<circle class="hit" data-pick="${i}" cx="${T[i].x}" cy="${T[i].y}" r="${T[i].type === 'hub' ? 74 : 36}"/>`).join('')}</svg>
      <div class="spots">${options.length > 14 ? '' : options.map((i) => { const x = spot(i); return `<button data-pick="${i}">${x.chip}${esc(x.label)}</button>`; }).join('')}</div>`;
  }
  function wireMap(options, from, verb, send) {
    app.querySelectorAll('.tile').forEach((g) => { const i = Number(g.dataset.t); g.classList.toggle('opt', options.includes(i)); g.classList.toggle('here', i === from); });
    const go = $('send');
    const mark = () => {
      app.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('sel', Number(b.dataset.pick) === picked));
      app.querySelectorAll('[data-ring]').forEach((b) => b.classList.toggle('sel', Number(b.dataset.ring) === picked));
      go.disabled = picked === null;
      go.textContent = picked === null ? 'Tap a tile' : `${verb}${spot(picked).label.replace('★ ', '')}`;
    };
    on('[data-pick]', (b) => { picked = Number(b.dataset.pick); mark(); });
    go.onclick = () => { if (picked !== null) send(picked); };
    mark();
  }

  // Builds a screen only when `key` changes, so dragging a slider isn't interrupted by other players
  function screen(key, html, wire) {
    if (key === shown) return;
    const same = shown.split('|')[0] === key.split('|')[0];
    shown = key;
    app.innerHTML = html();
    if (!same) scrollTo(0, 0);
    wire?.();
  }
  const powerList = (keys, why) => (keys.length ? `<div class="pwrow">${keys.map((k, i) => `<button class="pwbtn" data-use="${k}" data-i="${i}">${Art.power(k)}<span><b>${esc(info.powers[k]?.name)}</b><small>${esc(info.powers[k]?.text)}</small></span><span class="cost">Use</span></button>`).join('')}</div>` : why ? `<p class="hint">${why}</p>` : '');
  const useNow = () => on('[data-use]', (b) => {
    const k = b.dataset.use;
    if (k === 'hole' || k === 'wormhole') { placing = k; picked = null; render(true); } else act('use', { power: k });
  });

  function render(force) {
    if (force && (s || shown !== 'join')) shown = ''; // never wipe a half-typed name
    top();
    if (!s) return join();
    if (s.phase === 'lobby') return lobby();
    if (s.phase === 'over') return over();
    playing();
  }

  function top() {
    const p = s && me();
    if (!p || s.phase !== 'playing') { $('top').innerHTML = ''; return; }
    $('top').innerHTML = `<div class="bar">${ship(p, { relics: [] })}<span class="nm">${esc(p.name)}</span><span class="dust">✦ ${p.dust}</span></div>
      ${mine() || s.step === 'question' ? `<div class="air" data-air><span>${mine() ? 'O₂' : `${name(s.active)}'s O₂`}</span><div class="tube"><i></i></div><b></b></div>` : ''}`;
    tick();
  }
  function tick() {
    if (!s || s.phase !== 'playing') return;
    const gone = performance.now() - got;
    const left = Math.max(0, s.left - gone);
    const everyone = s.step === 'question' && s.q.kind !== 'turn';
    const o = everyone || s.step === 'launch' ? left : Math.max(0, s.oxygen.left - (s.oxygen.draining ? gone : 0));
    const full = everyone ? (s.q.kind === 'meteor' ? 20000 : 10000) : s.step === 'launch' ? 60000 : s.oxygen.full;
    document.querySelectorAll('[data-air]').forEach((el) => {
      if (everyone || s.step === 'launch') el.querySelector('span').textContent = 'Time';
      el.querySelector('i').style.transform = `scaleX(${Math.min(1, o / full)})`;
      el.querySelector('b').textContent = Math.ceil(o / 1000);
      el.classList.toggle('low', o < full / 6);
    });
    document.querySelectorAll('[data-left]').forEach((el) => { el.textContent = Math.ceil(left / 1000); });
  }
  setInterval(tick, 200);

  // ---------- before the game ----------
  function join() {
    screen('join', () => `<h1 style="margin-top:20px">Rocket Science</h1><p class="muted">You're lost in space. The only way home is trivia.</p>
      <form id="f" class="stack"><label for="name" class="muted">Your name</label><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go"><button class="go">Climb aboard</button></form>`, () => {
      $('f').onsubmit = (e) => {
        e.preventDefault();
        socket.emit('join', { name: $('name').value }, (r) => { if (r?.id) { token = r.id; store.set(r.id); } else oops(r?.error); });
      };
    });
  }

  function lobby() {
    const p = me();
    if (!p) return screen('full', () => '<h1>The ship is full</h1><p class="muted">You\'ll get a seat if someone leaves. You can watch until then.</p>');
    const ready = s.players.length > 1;
    const key = `lobby|${JSON.stringify([s.players.map((x) => [x.pid, x.color, x.connected]), s.me, s.settings, s.library.map((k) => [k.seen, k.fans.length])])}`;
    const open = !!app.querySelector('details[open]');
    screen(key, () => `<div><h1>Hi, ${esc(s.me.name)}</h1><p class="muted">${s.players.length} aboard. ${s.me.boss ? 'You start the game.' : `${name(s.vip)} starts the game.`}</p></div>
      ${s.me.boss ? `<button class="go" id="start" ${ready ? '' : 'disabled'}>${ready ? "Everyone's in, launch!" : 'Waiting for one more player'}</button>
        <div class="stack"><b>Relics needed to fly home</b><div class="num">${[1, 2, 3, 4, 5, 6].map((n) => `<button data-r="${n}" class="${n === s.settings.relics ? 'on' : ''}">${n}</button>`).join('')}</div>
        <p class="muted" style="font-size:15px">${s.settings.relics >= 5 ? (s.players.length > 5 ? 'With this many players that\'s a very long game. Try 3 or 4.' : 'The full trip: about an hour with four players.') : 'Fewer relics, shorter game.'}</p></div>` : ''}
      <h2>Your rocket</h2><div class="colors">${Art.ROCKETS.map((r, i) => `<button data-c="${i}" class="${p.color === i ? 'sel' : ''}" ${s.players.some((x) => x !== p && x.color === i) ? 'disabled' : ''}>${Art.ship(i)}${r.name}</button>`).join('')}</div>
      <div><h2>Favourite packs</h2><p class="muted">Tap as many as you like. The six with the most hearts get played.</p></div>
      <div class="favs">${s.library.map((k) => `<button class="fav ${s.me.favs.includes(k.id) ? 'on' : ''}" data-f="${k.id}" aria-pressed="${s.me.favs.includes(k.id)}"><img src="icons/${k.icon}.svg" alt=""><span><b>${esc(k.title)}</b><small>${esc(k.blurb)}</small></span><span class="h">♥</span></button>`).join('')}</div>
      ${s.me.boss ? `<details ${open ? 'open' : ''}><summary>Question history</summary><p class="muted" style="font-size:15px">This TV remembers what it has asked, so you don't get repeats.</p>${s.library.map((k) => `<div class="line"><span>${esc(k.title)}: ${k.seen} of ${k.total}</span>${k.seen ? `<button data-k="${k.id}">Reset</button>` : ''}</div>`).join('')}</details>` : ''}`, () => {
      on('#start', () => act('start'));
      on('[data-r]', (b) => act('relics', { relics: Number(b.dataset.r) }));
      on('[data-c]', (b) => act('color', { color: Number(b.dataset.c) }));
      on('[data-f]', (b) => act('fav', { pack: b.dataset.f }));
      on('[data-k]', (b) => { if (b.dataset.sure) act('resetPack', { pack: b.dataset.k }); else { b.dataset.sure = 1; b.textContent = 'Sure?'; } });
    });
  }

  // ---------- during the game ----------
  function playing() {
    const p = me();
    const id = `${s.seq}`;
    const cont = (mine() || s.me.boss) && ['packs', 'order', 'tutorial', 'explain', 'reveal', 'showdownReveal', 'event', 'relic', 'launchReady'].includes(s.step);
    const next = cont ? `<button class="go alt" id="skip">Continue</button>${s.step === 'tutorial' ? '<button class="quiet" id="skipall">Skip the tutorial</button>' : ''}` : '';
    const wireNext = () => { on('#skip', () => act('skip', { seq: s.seq })); on('#skipall', () => act('skip', { seq: s.seq, all: true })); wireEnd(); };

    if (['launchIntro', 'launch', 'launchResult'].includes(s.step) && !mine()) return cheer();
    if (!p) return wait(id, next, wireNext);
    if (s.step === 'question') return question(p);
    if (s.step === 'reveal') return reveal(id, next, wireNext);
    if (s.step === 'showdown' && s.duel.sides.includes(p.pid)) return duel(id);
    if (s.step === 'throw' && s.duel.winner === p.pid) {
      return screen(`throw|${id}`, () => `<div><h2>Send ${name(s.duel.loser)} away</h2><p class="muted">Anywhere up to 6 tiles from here.</p></div><button class="go" id="send"></button>${map(s.info.options, P(s.duel.loser).pos)}`, () => wireMap(s.info.options, P(s.duel.loser).pos, 'Throw to: ', (tile) => act('throw', { tile })));
    }
    if (!mine()) return wait(id, next, wireNext);

    switch (s.step) {
      case 'ready':
        if (placing === 'hole' && s.me.holeSpots) return screen(`hole|${id}`, () => `<h2>Where does the black hole go?</h2><button class="go" id="send"></button>${map(s.me.holeSpots, p.pos)}<button class="quiet" id="back">Never mind</button>`, () => { wireMap(s.me.holeSpots, p.pos, 'Place it on: ', (target) => act('use', { power: 'hole', target })); on('#back', () => { placing = null; render(true); }); });
        if (placing === 'wormhole' && s.me.swaps) return screen(`swap|${id}`, () => `<h2>Swap places with…</h2><div class="who-list">${s.me.swaps.map((pid) => `<button data-w="${pid}">${ship(P(pid))}<span>${name(pid)}</span><small>${esc(spot(P(pid).pos).label.replace('★ ', ''))}</small></button>`).join('')}</div><button class="quiet" id="back">Never mind</button>`, () => { on('[data-w]', (b) => act('use', { power: 'wormhole', target: b.dataset.w })); on('#back', () => { placing = null; render(true); }); });
        return screen(`ready|${id}${p.powers}`, () => `<div class="banner mine">Your turn!</div>${s.retry ? `<button class="go" id="retry">Try the planet again</button>` : ''}<button class="go big ${s.retry ? 'alt' : ''}" id="roll">Roll</button>
          ${powerList(p.powers.filter((k) => !['half', 'reroute'].includes(k)), p.powers.length ? '' : 'No power-ups yet. Earn stardust by playing along, then visit the shop.')}${p.powers.some((k) => ['half', 'reroute'].includes(k)) ? '<p class="hint">Your question power-ups appear when a question opens.</p>' : ''}${relics(p)}${endGame()}`, () => { on('#roll', () => act('roll')); on('#retry', () => act('retry')); useNow(); wireEnd(); });
      case 'rolling': return screen(`roll|${id}`, () => '<div class="result"><h1>Rolling…</h1></div>');
      case 'route': return screen(`route|${id}`, () => `<h2>You rolled ${s.info.dice.join(' + ')}</h2><button class="go" id="send"></button>${map(s.info.options, p.pos)}`, () => wireMap(s.info.options, p.pos, 'Fly to: ', (tile) => act('go', { tile })));
      case 'shop': return screen(`shop|${id}${p.dust}${p.powers}`, () => `<div><h2>The shop</h2><p class="muted">You have ✦ ${p.dust} and room for ${info.hand - p.powers.length} more.</p></div><div class="pwrow">${Object.entries(info.powers).map(([k, v]) => `<button class="pwbtn" data-b="${k}" ${p.dust < v.cost || p.powers.length >= info.hand ? 'disabled' : ''}>${Art.power(k)}<span><b>${esc(v.name)}</b><small>${esc(v.text)}</small></span><span class="cost">✦ ${v.cost}</span></button>`).join('')}</div><button class="go" id="leave">Done, ask me a question</button>`, () => { on('[data-b]', (b) => act('buy', { power: b.dataset.b })); on('#leave', () => act('leave')); });
      case 'challenge': return screen(`chal|${id}`, () => `<div><h2>You've got company</h2><p class="muted">Closest number wins. The winner throws the loser up to 6 tiles away.</p></div><div class="who-list">${s.info.options.map((pid) => `<button data-w="${pid}">${ship(P(pid))}<span>Challenge ${name(pid)}</span></button>`).join('')}</div><button class="go alt" id="leave">No thanks, ask my question</button>`, () => { on('[data-w]', (b) => act('challenge', { target: b.dataset.w })); on('#leave', () => act('leave')); });
      case 'launch': return screen(`launch|${id}-${s.launch.i}`, () => `<div class="lamps">${p.lights.map((l) => `<i class="${l ? 'lit' : ''}"></i>`).join('')}</div>${s.launch.last ? `<p class="hint" style="color:var(--${s.launch.last.right ? 'good' : 'bad'})">${s.launch.last.right ? 'Right! Light on.' : 'Wrong. That one stays off.'}</p>` : ''}<div class="qtext">${esc(s.launch.text)}</div><div class="tf"><button class="t" data-a="1">True</button><button class="f" data-a="0">False</button></div>`, () => { const { i } = s.launch; on('[data-a]', (b) => { app.querySelectorAll('[data-a]').forEach((x) => { x.disabled = true; }); act('launch', { i, answer: b.dataset.a === '1' }); }); });
      case 'launchIntro': return screen(`li|${id}`, () => `<div class="result"><h1>Strap in</h1><p>${s.launch.of} statements. 60 seconds.\nTrue or false?</p></div>`);
      case 'launchResult': return screen(`lr|${id}`, () => `<div class="result ${s.info.won ? 'y' : 'n'}"><h1>${s.info.won ? "You're going home!" : `${s.info.lit} of 10`}</h1><p>${s.info.won ? 'Look at the TV.' : 'Lit lights stay lit. Try the rest on your next turn.'}</p></div>`);
      default: return wait(id, next, wireNext);
    }
  }

  const relics = (p) => `<div class="relics">${s.packs.map((k, i) => { const has = p.relics.includes(i); const far = s.me.far?.[i]; return `<div class="relic ${has ? 'got' : ''}"><span class="socket ${has ? 'got' : ''}" style="--c:${Art.SLOTS[i]}"><img src="${has ? `relics/${k.relic.art}` : `icons/${k.icon}.svg`}" alt=""></span><div>${esc(has ? k.relic.name : k.title)}</div>${has ? '' : `<small>${far === 0 ? "You're here" : `${far} step${far === 1 ? '' : 's'} away`}</small>`}</div>`; }).join('')}</div>`;
  const endGame = () => (s.me.boss ? '<details><summary>VIP options</summary><div class="line"><span>Stop playing now</span><button id="end">End the game</button></div></details>' : '');
  const wireEnd = () => on('#end', (b) => { if (b.dataset.sure) act('end'); else { b.dataset.sure = 1; b.textContent = 'Really end it?'; } });

  const SAY = {
    packs: 'Six packs are in. Look at the TV.', order: 'This is the flight order.', tutorial: 'How to play is on the TV.', explain: 'Something new: look at the TV.', turn: (a) => `${a} is up next`, ready: (a) => `${a} is about to roll`, rolling: (a) => `${a} is rolling`, route: (a) => `${a} is picking a route`,
    moving: (a) => `${a} is flying`, shop: (a) => `${a} is in the shop`, challenge: (a) => `${a} might start a showdown`, lead: 'Here comes a question', showdown: 'Showdown! Shout your guess at the TV', showdownReveal: 'Who was closer?', throw: () => `${P(s.duel.winner).name} is throwing ${P(s.duel.loser).name}`,
    relic: (a) => `${a} got a relic!`, launchReady: (a) => `${a} is ready to launch. Stop them!`, event: 'Look at the TV!', question: 'Question time', reveal: 'The answer is on the TV',
  };
  function wait(id, next, wire) {
    const p = me();
    const say = SAY[s.step];
    const line = mine() && s.step === 'lead' ? 'Get ready…' : mine() && s.step === 'turn' ? "You're up!" : typeof say === 'function' ? say(P(s.active).name) : say || '';
    screen(`wait|${id}${JSON.stringify(p)}`, () => `<div class="banner ${mine() ? 'mine' : ''}">${esc(line)}</div>${next}
      ${p ? `<div class="me-ship">${ship(p, { flame: true })}</div>${p.ready ? '<div class="banner mine">Launch-ready! Get to the middle.</div>' : ''}${relics(p)}${p.powers.length ? `<div class="pwrow">${p.powers.map((k) => `<div class="pwbtn">${Art.power(k)}<span><b>${esc(info.powers[k]?.name)}</b><small>${esc(info.powers[k]?.text)}</small></span></div>`).join('')}</div>` : ''}` : '<div class="result"><h2>You\'re watching this one</h2><p>You joined mid-game, so you play from the next one.</p></div>'}${endGame()}`, wire);
  }

  function question(p) {
    const { q } = s;
    const own = q.kind === 'turn' && mine();
    const k = s.packs[q.slot];
    const help = own && !s.me.locked ? p.powers.filter((x) => (x === 'half' && !q.halved) || x === 'reroute' || x === 'tank') : [];
    const banner = s.me.locked ? '<div class="banner">Locked in</div>' : own ? `<div class="banner mine">Your question${q.planet ? ': get it right for the relic!' : ''}</div>` : q.kind === 'turn' ? `<div class="banner dusty">Play along for ✦${s.storm ? ' ✦ double stardust' : ' stardust'}</div>` : `<div class="banner mine">${q.kind === 'lightning' ? 'Lightning! ✦✦ if you get it' : 'Meteors! Miss and you get knocked back'}</div>`;
    screen(`q${q.n}|${JSON.stringify([q.view, s.me.locked, help])}`, () => `${banner}<div class="qhead"><img src="icons/${k.icon}.svg" style="--c:${Art.SLOTS[q.slot]}" alt="">${esc(k.title)}${q.song ? ' · listen to the TV' : ''}</div><div class="qtext ${/[a-z]/i.test(q.text) ? '' : 'emoji'}">${esc(q.text)}</div><div id="ctl"></div>${powerList(help)}`, () => {
      Formats[q.format].phone($('ctl'), q.view, { draft, answer: s.me.answer ?? undefined, submit: (answer) => { navigator.vibrate?.(30); act('answer', { n: q.n, answer }); } });
      useNow();
    });
  }
  function reveal(id, next, wire) {
    const { q } = s;
    const r = q.results.find((x) => x.pid === s.me.pid);
    const own = q.kind === 'turn' && mine();
    const none = r.answer === undefined || r.answer === null;
    screen(`rev|${id}`, () => `<div class="result ${r.right ? 'y' : 'n'}"><h1>${r.right ? 'Right!' : none ? 'No answer' : 'Not quite'}</h1><p>${r.right ? (r.dust ? `+${r.dust} ✦` : own ? 'Keep going!' : '') : esc(inWords(q.format, q.view, q.solution))}</p></div>${q.fact ? `<p class="muted" style="text-align:center;font-size:18px">${esc(q.fact)}</p>` : ''}${next}`, wire);
  }
  function duel(id) {
    const locked = s.me.answer !== undefined && s.me.answer !== null;
    const foe = s.duel.sides.find((x) => x !== s.me.pid);
    screen(`duel|${id}${locked}`, () => `<div class="banner mine">Showdown with ${name(foe)}: <span data-left></span>s</div><div class="qtext">${esc(s.duel.text)}</div><div id="ctl"></div>${locked ? '<p class="hint">Locked in. Look at the TV.</p>' : ''}`, () => {
      Formats.slider.phone($('ctl'), s.duel.view, { draft, answer: locked ? s.me.answer : undefined, submit: (answer) => act('guess', { answer }) });
      tick();
    });
  }
  function cheer() {
    screen(`cheer|${s.active}`, () => `<div><h2>${name(s.active)} is trying to launch</h2><p class="muted">Help. Or don't.</p></div><div class="cheers"><button data-k="go">GO!</button><button data-k="boo">BOO!</button><button data-k="laugh">HA HA</button><button data-k="heart">♥</button></div>`, () => on('[data-k]', (b) => { navigator.vibrate?.(15); socket.emit('cheer', { kind: b.dataset.k }); }));
  }

  function over() {
    const rank = s.standings.findIndex((r) => r.pid === s.me.pid);
    screen(`over|${s.seq}${s.me.boss}`, () => `<div class="result ${s.winner === s.me.pid ? 'y' : ''}"><h1>${s.winner === s.me.pid ? 'You made it home!' : s.winner ? `${name(s.winner)} got home` : 'Mission aborted'}</h1>${rank < 0 ? '' : `<p>${s.winner === s.me.pid ? 'On a ship made of junk.' : `You came ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][rank]}, and you're still up there.`}</p>`}</div>
      ${s.awards.filter((a) => a.pid === s.me.pid).map((a) => `<div class="banner mine">${esc(a.title)}: ${esc(a.line)}</div>`).join('')}
      <div class="stack">${s.standings.map((r, i) => `<div class="rank ${r.pid === s.me.pid ? 'me' : ''}"><span>${i + 1}</span>${Art.ship(P(r.pid).color)}<span>${name(r.pid)}</span><small>${r.relics} relic${r.relics === 1 ? '' : 's'}, ${r.right} right</small></div>`).join('')}</div>
      ${s.me.boss ? '<button class="go" id="again">Play again</button>' : `<p class="hint">${name(s.vip)} can start another game.</p>`}${PARTY.backButton()}`, () => on('#again', () => act('again')));
  }
  render(true);
})();
