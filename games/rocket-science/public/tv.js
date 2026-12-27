// Rocket Science: the TV. It draws whatever the server sends and decides nothing.
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc } = Formats;
  const socket = PARTY.socket();
  const T = Board.tiles;
  const stage = $('stage');
  let s = null; // the last state
  let prev = null;
  let got = 0; // when it arrived
  let powers = {};
  fetch('powers.json').then((r) => r.json()).then((p) => { powers = p.powers; });

  // This TV's id, so it remembers which questions it has asked (see lib/history.js)
  const KEY = 'rocket-science-tv';
  let tvId = null;
  try {
    tvId = localStorage.getItem(KEY);
    if (!/^[a-z0-9]{16,40}$/.test(tvId || '')) {
      tvId = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 36).toString(36)).join('');
      localStorage.setItem(KEY, tvId);
    }
  } catch { /* private window: no history */ }

  const fit = () => {
    const k = Math.min(innerWidth / 1600, innerHeight / 900);
    stage.style.transform = `scale(${k}) translate(-50%, -50%)`;
    stars();
  };
  function stars() {
    const c = $('stars');
    const g = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    const glow = (x, y, r, col) => { const a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, col); a.addColorStop(1, 'transparent'); g.fillStyle = a; g.fillRect(0, 0, c.width, c.height); };
    glow(c.width * 0.2, c.height * 0.9, c.width * 0.5, '#3a1f6a88');
    glow(c.width * 0.95, c.height * 0.1, c.width * 0.45, '#1c3a7a77');
    for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(255,255,255,${0.12 + Math.random() * 0.5})`; const r = Math.random() * 1.7 + 0.3; g.beginPath(); g.arc(Math.random() * c.width, Math.random() * c.height, r, 0, 7); g.fill(); }
  }
  addEventListener('resize', fit);
  fit();

  // ---------- controls: a click or a key ----------
  const act = (type, data) => socket.emit('act', { type, ...data });
  async function sound() {
    if (Sound.on()) return;
    if (await Sound.start()) { $('gate').hidden = true; socket.emit('tv:audio', { on: true }); if (s) music(); }
  }
  $('gate').onclick = (e) => { e.stopPropagation(); sound(); };
  document.addEventListener('pointerdown', sound);
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const quiet = !Sound.on();
    sound();
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); return; }
    if (!s) return;
    if (s.phase === 'lobby' && /^[1-6]$/.test(e.key)) return act('relics', { relics: Number(e.key) });
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (quiet && s.phase === 'lobby') return; // the first press only turns the sound on
    if (s.phase === 'lobby') act('start');
    else if (s.phase === 'over') act('again');
    else act('skip', { seq: s.seq });
  });

  socket.on('connect', () => { socket.emit('tv:hello', { tvId }); if (Sound.on()) socket.emit('tv:audio', { on: true }); });
  socket.on('state', (next) => { prev = s; s = next; got = performance.now(); render(); });
  socket.on('cheer', ({ kind, color, name }) => {
    const d = document.createElement('div');
    d.className = 'cheer';
    d.style.left = `${8 + Math.random() * 84}%`;
    d.style.color = Art.ROCKETS[color]?.c || '#fff';
    d.innerHTML = `${{ go: 'GO!', boo: 'BOO!', laugh: 'HA HA', heart: '♥' }[kind]}<small>${esc(name)}</small>`;
    $('cheers').append(d);
    setTimeout(() => d.remove(), 3300);
    Sound.play('cheer');
  });

  // ---------- helpers ----------
  const P = (pid) => s.players.find((p) => p.pid === pid) || { name: '?', color: 3, relics: [] };
  const junk = (p) => Art.relicFiles(s.packs, p.relics || []);
  const ship = (pid, opts = {}) => Art.ship(P(pid).color, { relics: s.packs ? junk(P(pid)) : [], ...opts });
  const mini = (pid) => Art.ship(P(pid).color, { badge: true });
  const name = (pid) => esc(P(pid).name);
  let toastAt = '';
  function toast(html, key) {
    if (key === toastAt) return;
    toastAt = key;
    const d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = html;
    $('toasts').append(d);
    setTimeout(() => d.remove(), 3800);
  }
  // Sets innerHTML only when it changed, so animations aren't restarted
  const last = new WeakMap();
  function put(el, html) { if (last.get(el) !== html) { last.set(el, html); el.innerHTML = html; return true; } return false; }

  // ---------- render ----------
  function render() {
    const fresh = !prev || prev.phase !== s.phase || prev.seq !== s.seq;
    $('gate').hidden = Sound.on();
    $('game').hidden = s.phase !== 'playing';
    if (s.phase !== 'playing') Sound.stopSong();
    if (s.phase === 'lobby') { lobby(); if (prev && s.players.length > prev.players.length) Sound.play('join'); } else if (s.phase === 'over') over(fresh);
    else play(fresh);
    music();
  }
  function music() {
    if (s.phase === 'lobby') return Sound.music('lobby');
    if (s.phase === 'over') return Sound.music('over');
    if (['launchIntro', 'launch'].includes(s.step)) return Sound.music('launch', s.players.find((p) => p.pid === s.active).lights.filter(Boolean).length / 2);
    if (s.q?.planet) return Sound.music('planet', s.step === 'question' ? 1 : 0);
    if (s.step === 'showdown') return Sound.music('planet', 3);
    if (s.step === 'question') return Sound.music('question', Math.min(5, s.streak + 1));
    Sound.music('board', Math.min(5, s.streak));
  }

  function lobby() {
    const n = s.library.length;
    const cols = n > 16 ? 5 : 4;
    const rows = Math.ceil(n / cols);
    put($('overlay'), `<div class="lobby"><div>
        <h1 class="logo">Rocket<i>Science</i></h1>
        <div class="join"><img src="qr.png" alt="Scan to join"><div class="code">${esc(s.room)}</div><div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        <div class="goal">Relics needed to fly home<div class="pick">${[1, 2, 3, 4, 5, 6].map((r) => `<button data-r="${r}" class="${r === s.settings.relics ? 'on' : ''}">${r}</button>`).join('')}</div></div>
      </div><div>
        <div class="wall-head"><h2>Tap your favourite packs</h2><span>The six with the most hearts get played</span></div>
        <div class="wall" style="--cols:${cols};--h:${Math.min(172, Math.floor(560 / rows) - 13)}px">${s.library.map((k) => `<div class="pack ${k.fans.length ? 'liked' : ''}"><div class="top"><img src="icons/${k.icon}.svg" alt="">${esc(k.title)}</div>
          <div class="fans">${k.fans.length ? `<span class="heart">♥ ${k.fans.length}</span>${k.fans.slice(0, 6).map(mini).join('')}` : ''}</div>
          <div class="seen"><i style="--p:${(100 * k.seen) / k.total}%"></i>${k.seen} of ${k.total} seen${k.seen ? `<button class="reset" data-k="${k.id}" title="Forget what this TV has asked">↺</button>` : ''}</div></div>`).join('')}</div>
        <div class="crew">${s.players.map((p) => `<div class="mate ${p.connected ? '' : 'off'}">${Art.ship(p.color, { flame: true })}${p.pid === s.vip ? '👑 ' : ''}${esc(p.name)}</div>`).join('')}
          <div class="say">${s.players.length < 2 ? 'Scan the code to climb aboard. You need at least two.' : `${name(s.vip)} can start the game${s.players.length < 6 ? '' : '.'}`}</div></div>
      </div></div>`);
    $('overlay').querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => act('relics', { relics: Number(b.dataset.r) }); });
    $('overlay').querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { if (b.dataset.sure) act('resetPack', { pack: b.dataset.k }); else { b.dataset.sure = 1; b.textContent = 'Reset?'; } }; });
  }

  // ---------- the board ----------
  const boardEl = $('board');
  function drawBoard() {
    const picking = ['route', 'throw'].includes(s.step);
    const pad = s.players.some((p) => p.ready);
    // A hole that just caught someone stays until they've landed on it
    put($('tiles'), Art.board({ packs: s.packs, holes: s.holes, pad }));
    boardEl.classList.toggle('picking', picking);
    const options = new Set(picking ? s.info.options : []);
    $('tiles').querySelectorAll('.tile').forEach((g) => g.classList.toggle('opt', options.has(Number(g.dataset.t))));
    put($('marks'), picking ? s.info.options.map((t) => `<circle class="mark" cx="${T[t].x}" cy="${T[t].y}" r="30"/>`).join('') : `<circle class="mark still" cx="${T[P(s.active).pos].x}" cy="${T[P(s.active).pos].y}" r="31" opacity="${s.step === 'moving' ? 0 : 0.8}"/>`);
  }
  const at = new Map(); // pid → where its ship is drawn
  let flying = null;
  function seats() { // where every ship belongs when nothing is moving
    const out = {};
    for (const t of new Set(s.players.map((p) => p.pos))) {
      const here = s.players.filter((p) => p.pos === t);
      here.forEach((p, i) => { const o = Art.spread(i, here.length, T[t]); out[p.pid] = { x: T[t].x + o.x, y: T[t].y + o.y, k: here.length > 3 ? 0.5 : 0.64, r: 0 }; });
    }
    return out;
  }
  function drawShips(fresh) {
    const home = seats();
    put($('ships'), s.players.map((p) => `<g class="s ${p.connected ? '' : 'off'}" data-p="${p.pid}"><g class="body">${Art.rocket(p.color, { relics: junk(p), flame: s.step === 'moving' && s.info.moves.some((m) => m.pid === p.pid) })}</g></g>`).join(''));
    const place = (pid, o) => { at.set(pid, o); $('ships').querySelector(`[data-p="${pid}"]`)?.setAttribute('transform', `translate(${o.x} ${o.y}) scale(${o.k}) rotate(${o.r})`); };
    if (s.step === 'moving' && fresh) {
      cancelAnimationFrame(flying);
      const t0 = performance.now();
      const movers = s.info.moves;
      const kind = movers[0].kind;
      const total = s.left - 350;
      const per = total / Math.max(...movers.map((m) => m.path.length - 1));
      const from = Object.fromEntries(s.players.map((p) => [p.pid, at.get(p.pid) || home[p.pid]]));
      let puffs = 0;
      Sound.play(kind === 'fly' ? 'puff' : 'whoosh');
      const frame = (now) => {
        const t = Math.max(0, now - t0); // the first frame's time can be a little before t0
        for (const p of s.players) {
          const m = movers.find((x) => x.pid === p.pid);
          const a = from[p.pid];
          const z = home[p.pid];
          if (!m) { const e = Math.min(1, t / 500); place(p.pid, { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e, k: z.k, r: 0 }); continue; }
          const n = m.path.length - 1;
          const f = Math.min(n, kind === 'fly' ? t / per : (t / total) * n);
          const i = Math.min(n - 1, Math.floor(f));
          const u = f - i;
          const e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
          const A = i === 0 ? a : { x: T[m.path[i]].x, y: T[m.path[i]].y - 8 };
          const Z = i === n - 1 ? z : { x: T[m.path[i + 1]].x, y: T[m.path[i + 1]].y - 8 };
          const lift = kind === 'fly' ? Math.sin(Math.PI * e) * 12 : Math.sin(Math.PI * e) * 90;
          const turn = kind === 'fly' ? (Math.atan2(Z.y - A.y, Z.x - A.x) * 180) / Math.PI + 90 : kind === 'swap' ? 720 * e : 540 * e;
          const settle = f > n - 0.25 ? Math.max(0, (n - f) / 0.25) : 1;
          const r = kind === 'fly' ? (((turn + 540) % 360) - 180) * settle : turn;
          place(p.pid, { x: A.x + (Z.x - A.x) * e, y: A.y + (Z.y - A.y) * e - lift, k: z.k * (1 + Math.sin(Math.PI * Math.min(1, f / n)) * 0.25), r: f >= n ? 0 : r });
          if (kind === 'fly' && i > puffs && f < n) { puffs = i; puff(A); Sound.play('puff'); }
        }
        if (t < total) flying = requestAnimationFrame(frame);
        else { for (const p of s.players) place(p.pid, home[p.pid]); if (s.info?.caught) { Sound.play('hole'); toast(`${name(s.active)} fell into a black hole!`, `hole${s.seq}`); } }
      };
      flying = requestAnimationFrame(frame);
    } else if (s.step !== 'moving') {
      cancelAnimationFrame(flying);
      for (const p of s.players) place(p.pid, home[p.pid]);
    }
  }
  function puff({ x, y }) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [k, v] of Object.entries({ class: 'puff', cx: x, cy: y + 8, r: 7 })) c.setAttribute(k, v);
    $('trail').append(c);
    setTimeout(() => c.remove(), 850);
  }
  // Push the camera in on a planet
  function camera() {
    let to = 'none';
    if ((s.step === 'lead' && s.q.planet) || s.step === 'relic') {
      const t = T[P(s.active).pos];
      const k = s.step === 'relic' ? 1.5 : 2.1;
      to = `translate(${800 - (475 + t.x * 0.909) * k}px, ${430 - (450 + t.y * 0.909) * k}px) scale(${k})`;
    }
    boardEl.style.transform = to;
    $('side').style.opacity = to === 'none' ? 1 : 0;
  }

  const DOING = {
    turn: () => 'Get ready…', ready: () => (s.retry ? 'Try the planet again, or roll' : 'Roll the dice, or use a power-up'), rolling: () => 'Rolling…', route: () => 'Pick where to go', moving: () => 'Off we go',
    shop: () => 'Shopping', challenge: () => 'Start a showdown?', throw: () => `${P(s.duel.winner).name} is choosing where ${P(s.duel.loser).name} goes`, relic: () => 'A new relic!',
  };
  function side() {
    const a = P(s.active);
    put($('side'), `<div class="now"><div class="row">${mini(s.active)}<div style="min-width:0"><h2>${esc(a.name)}</h2><div class="do">${esc((DOING[s.step] || (() => ''))())}</div></div>${s.streak ? `<div class="streak">${s.streak}<small>IN A ROW</small></div>` : ''}</div>${air()}</div>
      ${s.storm ? `<div class="storm">✦ Stardust storm: playing along pays double</div>` : ''}
      <div class="crew-list ${s.players.length > 5 ? 'many' : ''}">${s.players.map((p) => `<div class="pl ${p.pid === s.active ? 'on' : ''} ${p.connected ? '' : 'off'}">${mini(p.pid)}<div style="min-width:0"><div class="name">${esc(p.name)}${p.ready ? '<em>READY TO LAUNCH</em>' : ''}</div>
        <div class="got">${p.ready ? p.lights.map((l) => `<span class="lamp ${l ? 'lit' : ''}"></span>`).join('') : Art.sockets(s.packs, p.relics)}</div></div>
        <div class="right"><div class="dust">✦ ${p.dust}</div><div class="pws">${p.powers.map(Art.power).join('')}</div></div></div>`).join('')}</div>`);
  }
  const air = () => '<div class="air" data-air><span>O₂</span><div class="tube"><i></i></div><b></b></div>';

  // ---------- what's over the board ----------
  const card = (html, { c, planet } = {}) => `<div class="shade ${planet ? 'planet' : ''}" style="--c:${c || 'var(--line)'}"></div><div class="card" style="--c:${c || 'var(--line)'}">${html}</div>`;
  const foot = (t) => `<div class="foot">${t}</div>`;
  const dice = (list, small) => `<div class="dice ${small ? 'small' : ''}">${list.map((n) => `<div class="die">${Array.from({ length: 9 }, (_, i) => `<span style="display:grid">${PIPS[n].includes(i) ? '<i></i>' : ''}</span>`).join('')}</div>`).join('')}</div>`;
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const relicImg = (slot) => `<img src="relics/${s.packs[slot].relic.art}" alt="">`;
  const planetArt = (slot) => `<svg viewBox="-62 -52 124 104">${Art.planet(slot)}</svg>`;

  const TUTORIAL = [
    () => [`<div class="art">${Art.ship(s.players[0].color, { flame: true })}${planetArt(0)}${relicImg(0)}</div><h2>Roll, fly, answer</h2>`, `Roll the dice and pick a tile on your phone. <b>Get the question right and you go again.</b> Get it wrong and your turn is over. You have <b>90 seconds of oxygen</b> for the whole turn.`],
    () => [`<div class="art">${s.packs.map((_, i) => relicImg(i)).join('')}</div><h2>${s.settings.relics === 6 ? 'Collect a relic from all six planets' : `Collect ${s.settings.relics} relic${s.settings.relics > 1 ? 's' : ''}`}</h2>`, 'Planets ask <b>hard</b> questions. Nobody can take a relic off you. Then fly back to the middle, light up <b>ten launch lights</b>, and go home.'],
    () => ['<div class="art"><b style="font-size:170px;color:#ffe89a">✦</b></div><h2>Play along on every turn</h2>', "It's not your turn? <b>Answer anyway.</b> Each one you get right earns stardust ✦, and the shop in the middle sells power-ups for it."],
  ];
  const EXPLAIN = {
    shop: () => [`<div class="art">${Object.keys(powers).map(Art.power).join('')}</div><h2>The shop</h2>`, 'Spend your stardust on power-ups whenever you reach the middle. You can carry <b>three</b>, and everyone can see them.'],
    showdown: () => [`<div class="art">${ship(s.active)}<b class="disp" style="font-size:90px;color:var(--bad)">VS</b>${mini(s.players.find((p) => p.pid !== s.active && p.pos === P(s.active).pos)?.pid || s.active)}</div><h2>Two ships, one tile</h2>`, 'You can start a <b>showdown</b>. You both guess a number, and the closest wins. <b>The winner throws the loser up to 6 tiles away</b>, so careful who you pick on.'],
    event: () => ['<div class="art"><b class="disp" style="font-size:180px;color:var(--gold)">?</b></div><h2>Something\'s out there</h2>', 'Get an event tile right and something happens: usually free salvage, sometimes a meteor shower.'],
  };
  const EVENTS = {
    salvage: () => (s.info.power ? [`<div class="art">${Art.power(s.info.power)}</div><h2>Salvage!</h2>`, `${name(s.active)} finds a <b>${esc(powers[s.info.power]?.name)}</b> floating past.`] : ['<div class="art"><b style="font-size:160px;color:#ffe89a">✦✦✦</b></div><h2>Salvage!</h2>', `${name(s.active)}'s hands are full, so it's <b>3 stardust</b> instead.`]),
    lightning: () => ['<div class="art"><b style="font-size:170px;color:var(--gold)">ϟ</b></div><h2>Lightning round</h2>', 'Three quick questions for <b>everyone</b>, 10 seconds each, <b>2 stardust</b> for every one you get right.'],
    meteor: () => ['<div class="art"><svg viewBox="0 0 200 120"><g fill="#ff8a2b"><path d="M20 10l70 40-18 24z"/><path d="M90 4l60 46-20 20z" opacity=".8"/></g><circle cx="86" cy="66" r="24" fill="#9a8f86"/><circle cx="146" cy="66" r="20" fill="#7d7470"/></svg></div><h2>Meteor shower!</h2>', 'One question for <b>everyone</b>. Miss it and you get knocked back 2 tiles. Planets and the shop are shelter.'],
    storm: () => ['<div class="art"><b style="font-size:150px;color:#ffe89a">✦ ✦ ✦</b></div><h2>Stardust storm</h2>', 'Playing along pays <b>double</b> for one full lap.'],
    junk: () => ['<div class="art"><svg viewBox="-34 -34 68 68"><circle r="27" fill="#000"/><circle class="swirl" r="24" fill="none" stroke="#c58bff" stroke-width="5" stroke-dasharray="26 12"/></svg></div><h2>Space junk</h2>', 'Three <b>black holes</b> open up around the ring, and they catch anyone.'],
  };

  function question(reveal) {
    const { q } = s;
    const k = s.packs[q.slot];
    const c = Art.SLOTS[q.slot];
    const turn = q.kind === 'turn';
    const r = reveal ? { solution: q.solution, results: q.results, who: mini } : null;
    const emoji = !/[a-z]/i.test(q.text);
    const winners = reveal ? q.results.filter((x) => x.dust) : [];
    const label = turn ? `<span class="for">${mini(s.active)}${name(s.active)}</span>` : `<span class="for">${q.kind === 'lightning' ? `ϟ Lightning ${q.of} of 3` : 'Meteor shower'}: everyone answers</span>`;
    let bottom;
    if (!reveal) bottom = `<span id="locked"></span>${q.halved ? `<span>· ${name(s.active)} used Half-Life</span>` : ''}`;
    else {
      const verdict = turn ? `<span class="verdict ${q.right ? 'yes' : 'no'}">${q.right ? 'Right!' : 'Wrong'}</span>` : `<span class="verdict ${q.right ? 'yes' : 'no'}">${q.results.filter((x) => x.right).length} of ${q.results.length} right</span>`;
      bottom = `${verdict}${q.fact ? `<span class="fact">${esc(q.fact)}</span>` : ''}${winners.length ? `<span class="gain"><span>${winners.map((x) => mini(x.pid)).join('')}</span><span>+${winners[0].dust}✦</span></span>` : ''}`;
    }
    return `<div class="shade ${q.planet ? 'planet' : ''}" style="--c:${c};animation:none"></div><div class="q" style="--c:${c}">
      <div class="head"><span class="chip"><img src="icons/${k.icon}.svg" alt="">${esc(k.title)}</span>${q.planet ? '<span class="chip hard">Hard, for the relic</span>' : ''}${label}${reveal ? '' : turn ? air() : '<div class="air" data-time><div class="tube"><i></i></div><b></b></div>'}</div>
      ${q.image ? `<img class="pic" src="pictures/${esc(q.image)}" alt="">` : ''}${q.song ? `<div class="wave">${Array.from({ length: 17 }, (_, i) => `<i style="animation-delay:-${(i * 0.37) % 1}s"></i>`).join('')}</div>` : ''}
      <div class="text ${q.text.length > 85 ? 'long' : ''} ${emoji ? 'emoji' : ''}" ${reveal ? 'style="animation:none"' : ''}>${esc(q.text)}</div>
      ${Formats[q.format].tv(q.view, r)}<div class="bottom">${bottom}</div></div>`;
  }

  function showdown(reveal) {
    const d = s.duel;
    const side1 = (pid) => `<div data-side="${pid}" class="${reveal && d.winner && d.winner !== pid ? 'lost' : ''}">${ship(pid)}<span>${name(pid)}</span></div>`;
    const r = reveal ? { solution: d.solution, results: d.sides.map((pid) => ({ pid, answer: d.answers[pid] })), who: mini } : null;
    return `<div class="shade" style="animation:none"></div><div class="q"><div class="vs">${side1(d.sides[0])}<span class="bolt">VS</span>${side1(d.sides[1])}</div><div class="text ${d.text.length > 85 ? 'long' : ''}">${esc(d.text)}</div>${Formats.slider.tv(d.view, r)}
      <div class="bottom">${reveal ? `<span class="verdict yes" style="animation-delay:2s;animation-fill-mode:backwards">${d.winner ? `${name(d.winner)} wins!` : 'Nobody guessed'}</span>${d.fact ? `<span class="fact" style="animation-delay:2.4s">${esc(d.fact)}</span>` : ''}` : '<div class="air" data-time style="max-width:900px"><div class="tube"><i></i></div><b></b></div>'}</div></div>`;
  }

  function launch() {
    const p = P(s.active);
    const l = s.launch;
    const on = p.lights.filter(Boolean).length;
    const res = s.step === 'launchResult';
    const right = l.last && `<div class="last ${l.last.right ? 'y' : 'n'}">${l.last.right ? '✓' : '✗'} ${esc(l.last.text)} ${l.last.answer ? 'True' : 'False'}.</div>`;
    return `<div class="shade" style="animation:none;background:#0a0620"></div><div class="launch"><div class="tower"><div class="${res && s.info.won ? 'liftoff' : res ? '' : 'shake'}" style="position:absolute;inset:0">${ship(s.active, { flame: res ? s.info.won : on > 0 })}</div></div><div class="say">
      <div class="lamps">${p.lights.map((x, i) => `<i class="${x ? 'lit' : ''} ${s.step === 'launch' && i === l.light ? 'at' : ''}"></i>`).join('')}</div>
      ${s.step === 'launchIntro' ? `<div class="st disp" style="font-size:96px">${name(s.active)} is on the launch pad<p style="font:500 38px/1.3 Figtree;color:var(--muted);margin-top:24px">True or false, 60 seconds. Every right answer lights a light.<br>${l.of === 10 ? 'Light all ten to fly home.' : `${l.of} to go. The lit ones stay lit.`}</p></div>`
        : res ? `<div class="st disp" style="font-size:110px">${s.info.won ? 'LIFT-OFF!' : `${s.info.lit} of 10. The engine stalls…`}</div>${l.last ? right : ''}`
          : `<div class="clock" data-clock></div><div class="st">${esc(l.text)}</div>${right || '<div class="last"></div>'}<div class="tf"><span>True</span><span>False</span></div>`}
    </div></div>`;
  }

  function overlay() {
    const a = P(s.active);
    const skip = foot('Space on the TV, or tap Continue on your phone');
    switch (s.step) {
      case 'packs': return `<div class="shade"></div><div class="card" style="border:0;background:none;box-shadow:none"><h2 style="margin-bottom:30px">Six packs are in</h2><div class="six">${s.packs.map((k, i) => `<div style="--c:${Art.SLOTS[i]};animation-delay:${0.3 + i * 0.35}s"><img class="i" src="icons/${k.icon}.svg" alt="">${esc(k.title)}<small>Relic: ${esc(k.relic.name)}</small></div>`).join('')}</div></div>`;
      case 'order': return card(`<h2>Flight order</h2><div class="orderly">${s.players.map((p, i) => `<div style="animation-delay:${0.25 * i}s">${mini(p.pid)}${i + 1}. ${esc(p.name)}</div>`).join('')}</div>`);
      case 'tutorial': { const [h, p] = TUTORIAL[s.info.page](); return card(`${h}<p>${p}</p>`) + skip; }
      case 'explain': { const [h, p] = EXPLAIN[s.info.topic](); return card(`${h}<p>${p}</p>`) + skip; }
      case 'event': { const [h, p] = EVENTS[s.info.event](); return card(`${h}<p>${p}</p>`, { c: 'var(--gold)' }); }
      case 'turn': return card(`<div class="art">${ship(s.active, { flame: true })}</div><h2>${esc(a.name)}, you're up</h2>`, { c: Art.ROCKETS[a.color].c });
      case 'rolling': return dice(s.info.dice);
      case 'route': return dice(s.info.dice, true);
      case 'lead': {
        const k = s.packs[s.q.slot];
        const c = Art.SLOTS[s.q.slot];
        if (s.q.planet) return `<div class="card" style="--c:${c};top:76%"><h2>${esc(k.title)}</h2><p>A <b>hard</b> one, for the <b>${esc(k.relic.name)}</b></p></div>`;
        return card(`<div class="art"><img src="icons/${k.icon}.svg" alt="" style="height:150px"></div><h2>${esc(k.title)}</h2>`, { c });
      }
      case 'question': return question(false);
      case 'reveal': return question(true);
      case 'relic': { const k = s.packs[s.info.slot]; return `<div class="card bolting" style="--c:${Art.SLOTS[s.info.slot]}"><div class="art">${relicImg(s.info.slot)}${ship(s.active)}</div><h2>${esc(k.relic.name)}</h2><p><b>${esc(a.name)}</b> bolts it on. That's ${a.relics.length} of ${s.settings.relics}.</p></div>`; }
      case 'launchReady': return card(`<div class="art" style="height:260px">${ship(s.active, { flame: true })}</div><h2 style="color:var(--gold)">${esc(a.name)} is ready to launch!</h2><p>A launch pad opens in the middle of the board. <b>Stop them before they get there.</b></p>`, { c: 'var(--gold)' });
      case 'shop': return card(`<h2>The shop</h2><p><b>${esc(a.name)}</b> has ✦ ${a.dust} to spend</p><div class="art" style="height:96px;margin-top:20px">${Object.keys(powers).map(Art.power).join('')}</div>`, { c: 'var(--gold)' });
      case 'showdown': return showdown(false);
      case 'showdownReveal': return showdown(true);
      case 'launchIntro': case 'launch': case 'launchResult': return launch();
      default: return '';
    }
  }

  let songOn = null;
  function play(fresh) {
    side();
    drawBoard();
    drawShips(fresh);
    camera();
    put($('overlay'), overlay());
    // Small things that change while a screen is up
    const lock = $('locked');
    if (lock) {
      const all = s.players.filter((p) => p.connected).length;
      lock.textContent = s.q.closing ? 'Last seconds! Lock in!' : `${s.q.locked} of ${all} locked in`;
      if (prev?.q?.n === s.q.n && s.q.locked > prev.q.locked) Sound.play('lock');
    }
    if (s.step === 'showdown') $('overlay').querySelectorAll('[data-side]').forEach((d) => d.classList.toggle('in', s.duel.locked.includes(d.dataset.side)));
    // Songs
    const url = s.q?.audio && `audio/${s.q.audio.slice(6)}`;
    if (url && s.step === 'question') { songOn = url; Sound.song(url); } else if (url && s.step === 'reveal') { /* keep playing */ } else if (songOn) { songOn = null; Sound.stopSong(); }
    // Power-ups as they're used (Half-Life is written on the question)
    $('toasts').classList.toggle('high', ['question', 'reveal', 'lead'].includes(s.step)); // clear of the answers
    if (prev?.phase === 'playing') for (const p of s.players) {
      const was = P2(prev, p.pid);
      if (was && p.powers.length < was.powers.length) {
        const k = was.powers.find((x) => was.powers.filter((y) => y === x).length > p.powers.filter((y) => y === x).length);
        if (k !== 'half') toast(`${Art.power(k)} ${esc(p.name)} used ${esc(powers[k]?.name || '')}`, `use${s.seq}${k}${p.dust}`);
        Sound.play(k === 'hole' ? 'hole' : 'event');
      }
    }
    tick();
    if (s.step === 'launch' && prev?.step === 'launch' && s.launch.i !== prev.launch.i) Sound.play(s.launch.last.right ? 'light' : 'dud', P(s.active).lights.filter(Boolean).length);
    if (fresh) cue();
  }
  const P2 = (st, pid) => st.players.find((p) => p.pid === pid);
  function cue() {
    const c = {
      packs: 'fanfare', order: 'pop', tutorial: 'pop', explain: 'open', turn: 'open', rolling: 'roll', route: 'pop', question: 'open', relic: 'relic', launchReady: 'fanfare', event: 'event',
      showdown: 'duel', shop: 'coin', launchIntro: 'alarm', launch: 'rumble', challenge: 'pop', throw: 'pop',
    }[s.step];
    if (c) Sound.play(c);
    if (s.step === 'lead') Sound.play(s.q.planet ? 'planet' : 'pop');
    if (s.step === 'reveal') Sound.play(s.q.right ? 'right' : 'wrong', s.streak);
    if (s.step === 'showdownReveal') setTimeout(() => Sound.play('boom'), 1500);
    if (s.step === 'launchResult') { Sound.play(s.info.won ? 'rumble' : 'stall'); if (s.info.won) setTimeout(() => Sound.play('fanfare'), 1500); }
    if (s.step === 'event' && s.info.event === 'meteor') setTimeout(() => Sound.play('boom'), 600);
  }

  // Clocks, ten times a second
  let beep = 0;
  function tick() {
    if (!s || s.phase !== 'playing') return;
    const gone = performance.now() - got;
    const o = Math.max(0, s.oxygen.left - (s.oxygen.draining ? gone : 0));
    const show = (el, ms, full) => {
      el.querySelector('i').style.transform = `scaleX(${Math.min(1, ms / full)})`;
      el.querySelector('b').textContent = Math.ceil(ms / 1000);
      el.classList.toggle('low', ms < (full > 30000 ? 15000 : 4000));
    };
    document.querySelectorAll('[data-air]').forEach((el) => show(el, o, s.oxygen.full));
    const left = Math.max(0, s.left - gone);
    document.querySelectorAll('[data-time]').forEach((el) => show(el, left, s.step === 'showdown' || s.q?.kind === 'meteor' ? 20000 : 10000));
    document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = Math.ceil(left / 1000); el.classList.toggle('low', left < 10000); });
    const hot = s.oxygen.draining ? o : s.step === 'launch' || s.step === 'showdown' ? left : 1e9;
    const sec = Math.ceil(hot / 1000);
    if (sec <= 10 && sec > 0 && sec !== beep) { beep = sec; Sound.play('tick'); }
  }
  setInterval(tick, 100);

  // ---------- the end ----------
  function over(fresh) {
    if (fresh) Sound.play('fanfare');
    const w = s.winner && P(s.winner);
    const losers = s.players.filter((p) => p.pid !== s.winner);
    const earth = '<svg class="earth" viewBox="-110 -110 220 220"><circle r="106" fill="#58b6ff" opacity=".25"/><circle r="94" fill="#2f86e0"/><g fill="#55c26b"><path d="M-70-40q20-40 60-34l10 26-24 18-6 34-26-10zM14-6l40-14 26 20-14 44-32 14-20-30zM-40 44l30-6 10 22-22 18z"/></g><g fill="#fff" opacity=".75"><path d="M-60 10q30-14 60 0t54-4v9q-30 12-54 4t-60 2zM-20-66q30-8 56 6v7q-26-10-56-4z"/></g></svg>';
    put($('overlay'), `<div class="over">${w ? `<div class="home">${earth}${Art.ship(w.color, { flame: true, relics: junk(w) }).replace('class="ship"', 'class="ship win"')}
        ${losers.map((p, i) => Art.ship(p.color, { relics: junk(p) }).replace('class="ship"', `class="ship drift" style="left:${46 + i * 7}%;top:${62 + (i % 3) * 11}%;rotate:${i * 47}deg"`)).join('')}<h1>${esc(w.name)} made it home!<small>On a ship made of junk. Everyone else is waving.</small></h1></div>` : ''}
      <div class="results ${w ? '' : 'now2'}"><div><h2>${w ? 'Final standings' : 'Mission aborted'}</h2>${s.standings.map((r, i) => `<div class="rank"><span>${i + 1}</span>${mini(r.pid)}<span>${name(r.pid)}</span><small>${r.relics} relic${r.relics === 1 ? '' : 's'}${r.lights ? ` · ${r.lights} lights` : ''} · ${r.right} right</small></div>`).join('')}</div>
      <div><h2>Awards</h2>${s.awards.map((a) => `<div class="award">${mini(a.pid)}<div><b>${esc(a.title)}: ${name(a.pid)}</b><span>${esc(a.text)} (${esc(a.line)})</span></div></div>`).join('')}
        <h2 style="font-size:34px;margin:18px 0 4px">How the packs went</h2>${s.packStats.map((k, i) => !k.asked ? '' : `<div class="pstat"><img src="icons/${s.packs[i].icon}.svg" alt=""><span>${esc(s.packs[i].title)}</span><span>${k.right} of ${k.asked}</span><i style="background:linear-gradient(90deg, ${Art.SLOTS[i]} ${k.asked ? (100 * k.right) / k.asked : 0}%, #120c2e 0)"></i></div>`).join('')}</div></div>
      ${foot('Space on the TV, or the VIP\'s phone, to play again')}</div>`);
  }
})();
