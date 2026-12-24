// Party Night menu: Big Picture-style hero + one carousel, filtered by tag (including who made it).
// Works with mouse/touch, keyboard (arrows, Enter, Esc, J, [ ]) and gamepads (D-pad/stick, A, B, X, LB/RB).
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const NEW_DAYS = 14;

  let all = []; // every game
  let games = []; // the ones the current filter shows
  let filters = []; // [{ key, label, author }]
  let fi = 0; // selected filter
  let idx = 0; // focused game in the carousel
  let zone = 'row'; // row | filters | actions
  let act = 0; // focused hero button
  let bdFlip = false;

  const isNew = (g) => (Date.now() - new Date(g.added + 'T12:00:00').getTime()) / 864e5 < NEW_DAYS;
  const players = (p) => (p[0] === p[1] ? `${p[0]} players` : `${p[0]}–${p[1]} players`);
  const tagsOf = (g) => [g.by, ...g.tags]; // who made it counts as a tag
  const norm = (t) => t.toLowerCase();

  // ---------- filters ----------
  function buildFilters() {
    const authors = [...new Set(all.map((g) => g.by))].sort();
    const count = new Map();
    for (const g of all) for (const t of g.tags) count.set(norm(t), { label: t, n: (count.get(norm(t))?.n || 0) + 1 });
    const tags = [...count.entries()]
      .filter(([k]) => !authors.some((a) => norm(a) === k))
      .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))
      .map(([key, v]) => ({ key, label: v.label }));
    filters = [{ key: '', label: 'All games' }, ...authors.map((a) => ({ key: norm(a), label: a, author: true })), ...tags];
    $('filters').innerHTML = filters.map((f, i) =>
      `<button class="filter${f.author ? ' author' : ''}" role="tab" tabindex="-1" data-f="${i}">${f.author ? '<span class="by">by</span> ' : ''}${esc(f.label)}</button>`).join('');
  }
  function applyFilter(keepSlug) {
    const f = filters[fi];
    games = f.key ? all.filter((g) => tagsOf(g).some((t) => norm(t) === f.key)) : all.slice();
    const at = keepSlug ? games.findIndex((g) => g.slug === keepSlug) : -1;
    idx = at >= 0 ? at : 0;
    $('row').innerHTML = games.map((g, i) => `<div class="tile" role="option" tabindex="-1" data-i="${i}" style="--c:${esc(g.accent)}">
      <div class="cap"><img src="${esc(g.cover)}" alt="" draggable="false"></div><div class="name">${esc(g.title)}</div></div>`).join('');
    $('row').scrollTo({ left: 0 });
  }
  function setFilter(i) {
    fi = (i + filters.length) % filters.length;
    applyFilter(games[idx]?.slug);
    paint();
    const el = document.querySelector(`.filter[data-f="${fi}"]`);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // ---------- render ----------
  function hero(g) {
    document.documentElement.style.setProperty('--accent', g.accent);
    $('hKicker').textContent = `by ${g.by}`;
    $('hTitle').textContent = g.title;
    $('hTagline').textContent = g.tagline;
    $('hDesc').textContent = g.description;
    $('hChips').innerHTML = (isNew(g) ? '<li class="new">New</li>' : '') +
      `<li class="author">${esc(g.by)}</li>` +
      [players(g.players), `~${g.minutes} min`, ...(g.controllers ? ['🎮 Controllers'] : []), ...g.tags].map((t) => `<li>${esc(t)}</li>`).join('');
    $('hPlay').href = g.tv;
    $('hJoin').href = g.join;
    const on = bdFlip ? $('bdA') : $('bdB');
    const off = bdFlip ? $('bdB') : $('bdA');
    bdFlip = !bdFlip;
    on.style.backgroundImage = `url("${g.cover}")`;
    on.classList.add('on');
    off.classList.remove('on');
  }
  let shown = null;
  function paint(scroll = true) {
    document.querySelectorAll('.filter').forEach((b, i) => {
      b.classList.toggle('on', i === fi);
      b.classList.toggle('focus', zone === 'filters' && i === fi);
    });
    document.querySelectorAll('.tile').forEach((t, i) => t.classList.toggle('focus', zone === 'row' && i === idx));
    document.querySelectorAll('.actions .btn').forEach((b, i) => b.classList.toggle('focus', zone === 'actions' && i === act));
    const g = games[idx];
    if (g && g !== shown) { hero(g); shown = g; }
    const el = document.querySelector(`.tile[data-i="${idx}"]`);
    if (el && scroll) {
      const box = $('row');
      box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
    }
    if (g) history.replaceState(null, '', '/' + (filters[fi].key ? `?tag=${encodeURIComponent(filters[fi].key)}` : '') + '#' + g.slug);
  }

  // ---------- actions ----------
  const play = () => games[idx] && (location.href = games[idx].tv);
  const join = () => games[idx] && (location.href = games[idx].join);
  function activate() {
    if (zone === 'actions') return act === 0 ? play() : join();
    if (zone === 'filters') { zone = 'row'; return paint(); }
    play();
  }
  function back() {
    if (zone !== 'row') { zone = 'row'; paint(); } else if (fi !== 0) setFilter(0);
  }
  const ZONES = ['actions', 'filters', 'row'];
  function move(dx, dy) {
    if (!all.length) return;
    if (dy) { zone = ZONES[Math.max(0, Math.min(2, ZONES.indexOf(zone) + dy))]; act = 0; return paint(); }
    if (zone === 'filters') return setFilter(fi + dx);
    if (zone === 'actions') act = Math.max(0, Math.min(1, act + dx));
    else idx = Math.max(0, Math.min(games.length - 1, idx + dx));
    paint();
  }

  // ---------- keyboard ----------
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (map[e.key]) { e.preventDefault(); usingPad(false); return move(...map[e.key]); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return activate(); }
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); return back(); }
    if (e.key === '[') return setFilter(fi - 1);
    if (e.key === ']') return setFilter(fi + 1);
    if (e.key === 'j' || e.key === 'J') join();
  });

  // ---------- mouse / touch ----------
  const hover = () => matchMedia('(hover: hover)').matches;
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest('.tile');
    if (!t || !hover() || (zone === 'row' && +t.dataset.i === idx)) return;
    idx = +t.dataset.i; zone = 'row'; paint(false);
  });
  document.addEventListener('click', (e) => {
    const f = e.target.closest('.filter');
    if (f) { zone = 'row'; return setFilter(+f.dataset.f); }
    const t = e.target.closest('.tile');
    if (!t) return;
    const i = +t.dataset.i;
    const again = i === idx && zone === 'row';
    idx = i; zone = 'row';
    if (!hover()) { paint(false); return window.scrollTo({ top: 0, behavior: 'smooth' }); } // touch: show its details
    again ? play() : paint(false);
  });
  addEventListener('mousemove', () => usingPad(false));

  // ---------- gamepad ----------
  function usingPad(on) { document.body.classList.toggle('gamepad', on); document.body.classList.toggle('pointer-off', on); }
  const held = {};
  function press(key, now, fn, repeat) {
    if (held[key] === undefined) { held[key] = now + 380; usingPad(true); fn(); } else if (repeat && now >= held[key]) { held[key] = now + 120; fn(); }
  }
  const acts = {
    L: () => move(-1, 0), R: () => move(1, 0), U: () => move(0, -1), D: () => move(0, 1),
    A: activate, B: back, X: join, LB: () => setFilter(fi - 1), RB: () => setFilter(fi + 1),
  };
  function poll(now) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const down = new Set();
    for (const p of pads) {
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      if (b(14) || ax < -0.5) down.add('L');
      if (b(15) || ax > 0.5) down.add('R');
      if (b(12) || ay < -0.5) down.add('U');
      if (b(13) || ay > 0.5) down.add('D');
      [[0, 'A'], [1, 'B'], [2, 'X'], [4, 'LB'], [5, 'RB']].forEach(([i, n]) => b(i) && down.add(n));
    }
    for (const k of Object.keys(held)) if (!down.has(k)) delete held[k];
    for (const k of down) press(k, now, acts[k], 'LRUD'.includes(k));
    requestAnimationFrame(poll);
  }
  requestAnimationFrame(poll);

  // ---------- clock ----------
  const tick = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  tick();
  setInterval(tick, 10000);

  // ---------- load ----------
  fetch('/api/games').then((r) => r.json()).then((list) => {
    all = list;
    if (!all.length) { $('row').innerHTML = '<div class="empty">No games yet. Add one in games/&lt;name&gt;/ (see CLAUDE.md).</div>'; $('hero').hidden = true; return; }
    buildFilters();
    const tag = new URLSearchParams(location.search).get('tag');
    fi = Math.max(0, filters.findIndex((f) => f.key === tag));
    applyFilter(location.hash.slice(1));
    paint(false);
  });
})();
