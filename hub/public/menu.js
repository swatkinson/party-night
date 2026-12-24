// Party Night menu: Big Picture-style home (hero + carousel) and an "All games" library grid.
// Works with mouse/touch, keyboard (arrows, Enter, Esc, J, L) and gamepads (D-pad/stick, A, B, X, Y, LB/RB).
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const NEW_DAYS = 14;

  let games = [];
  let view = location.pathname.startsWith('/library') ? 'library' : 'home';
  let idx = 0; // focused game (home: carousel; library: grid). Index games.length = the "All games" tile
  let zone = view === 'home' ? 'row' : 'grid'; // row | actions | tabs | grid
  let act = 0; // focused hero button
  let tabI = 0;
  let bdFlip = false;

  const isNew = (g) => (Date.now() - new Date(g.added + 'T12:00:00').getTime()) / 864e5 < NEW_DAYS;
  const players = (p) => (p[0] === p[1] ? `${p[0]} players` : `${p[0]}–${p[1]} players`);

  // ---------- render ----------
  function tile(g, i, where) {
    return `<div class="tile" role="option" tabindex="-1" data-i="${i}" data-where="${where}" style="--c:${esc(g.accent)}">
      <div class="cap"><img src="${esc(g.cover)}" alt="" loading="lazy" draggable="false"></div>
      <div class="name">${esc(g.title)}</div></div>`;
  }
  function build() {
    if (!games.length) {
      $('row').innerHTML = '<div class="empty">No games yet. Add one in games/&lt;name&gt;/ — see CLAUDE.md.</div>';
      $('hero').hidden = true;
      return;
    }
    $('row').innerHTML = games.map((g, i) => tile(g, i, 'row')).join('') +
      `<div class="tile more" role="option" tabindex="-1" data-i="${games.length}" data-where="row"><div class="cap"><span>All games<br>→</span></div><div class="name">Library</div></div>`;
    $('grid').innerHTML = games.map((g, i) => tile(g, i, 'grid')).join('');
    $('libCount').textContent = `(${games.length})`;
  }

  function hero(g) {
    document.documentElement.style.setProperty('--accent', g.accent);
    $('hKicker').textContent = `by ${g.by}`;
    $('hTitle').textContent = g.title;
    $('hTagline').textContent = g.tagline;
    $('hDesc').textContent = g.description;
    $('hChips').innerHTML = (isNew(g) ? '<li class="new">New</li>' : '') +
      [players(g.players), `~${g.minutes} min`, ...g.tags].map((t) => `<li>${esc(t)}</li>`).join('');
    $('hPlay').href = g.tv;
    $('hJoin').href = g.phone;
    $('hQr').hidden = false;
    $('hQrImg').src = `/api/qr/${g.slug}.png`;
    $('hQrImg').alt = `QR code to join ${g.title}`;
    // cross-fade the blurred backdrop
    const on = bdFlip ? $('bdA') : $('bdB');
    const off = bdFlip ? $('bdB') : $('bdA');
    bdFlip = !bdFlip;
    on.style.backgroundImage = `url("${g.cover}")`;
    on.classList.add('on');
    off.classList.remove('on');
  }

  function paint(scroll = true) {
    $('home').hidden = view !== 'home';
    $('library').hidden = view !== 'library';
    document.querySelectorAll('.tab').forEach((t, i) => {
      t.classList.toggle('on', t.dataset.view === view);
      t.classList.toggle('focus', zone === 'tabs' && i === tabI);
    });
    document.querySelectorAll('.tile').forEach((t) => t.classList.remove('focus'));
    document.querySelectorAll('.btn').forEach((b, i) => b.classList.toggle('focus', zone === 'actions' && i === act));
    const where = view === 'home' ? 'row' : 'grid';
    const el = document.querySelector(`.tile[data-where="${where}"][data-i="${idx}"]`);
    if (el && (zone === 'row' || zone === 'grid')) el.classList.add('focus');
    if (games[idx] && view === 'home') hero(games[idx]);
    if (el && scroll) {
      // scroll only the carousel/grid, never the page
      const box = el.parentElement;
      if (where === 'row') box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: 'smooth' });
      else {
        const sc = $('library');
        const top = el.offsetTop - sc.offsetTop;
        if (top < sc.scrollTop || top + el.offsetHeight > sc.scrollTop + sc.clientHeight) sc.scrollTo({ top: top - sc.clientHeight / 3, behavior: 'smooth' });
      }
    }
    if (games[idx]) history.replaceState(null, '', (view === 'library' ? '/library' : '/') + '#' + games[idx].slug);
  }

  // ---------- actions ----------
  function go(v, keepIdx = true) {
    view = v;
    zone = v === 'home' ? 'row' : 'grid';
    if (!keepIdx || idx >= games.length) idx = 0;
    history.pushState(null, '', v === 'library' ? '/library' : '/');
    paint();
    window.scrollTo({ top: 0 });
  }
  function activate() {
    if (zone === 'tabs') return go(tabI === 0 ? 'home' : 'library');
    if (zone === 'actions') return void (location.href = act === 0 ? games[idx].tv : games[idx].phone);
    if (idx === games.length) return go('library', false);
    if (view === 'library') { view = 'home'; zone = 'actions'; act = 0; history.pushState(null, '', '/'); return paint(); }
    location.href = games[idx].tv;
  }
  function back() {
    if (zone === 'actions' || zone === 'tabs') { zone = view === 'home' ? 'row' : 'grid'; return paint(); }
    if (view === 'library') go('home');
  }
  function move(dx, dy) {
    if (!games.length) return;
    if (zone === 'tabs') {
      if (dx) tabI = Math.max(0, Math.min(1, tabI + dx));
      if (dy > 0) zone = view === 'home' ? 'actions' : 'grid';
    } else if (zone === 'actions') {
      if (dx) act = Math.max(0, Math.min(1, act + dx));
      if (dy > 0) zone = 'row';
      if (dy < 0) { zone = 'tabs'; tabI = 0; }
    } else if (zone === 'row') {
      if (dx) idx = Math.max(0, Math.min(games.length, idx + dx));
      if (dy < 0) { if (idx === games.length) idx = games.length - 1; zone = 'actions'; act = 0; }
    } else if (zone === 'grid') {
      const tiles = [...document.querySelectorAll('#grid .tile')];
      const cols = Math.max(1, tiles.filter((t) => t.offsetTop === tiles[0].offsetTop).length);
      if (dx) idx = Math.max(0, Math.min(games.length - 1, idx + dx));
      if (dy) {
        const n = idx + dy * cols;
        if (n < 0) { zone = 'tabs'; tabI = 1; } else if (n < games.length) idx = n;
      }
    }
    paint();
  }

  // ---------- keyboard ----------
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (map[k]) { e.preventDefault(); usingPad(false); return move(...map[k]); }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); return activate(); }
    if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); return back(); }
    if (k === 'l' || k === 'L') return go(view === 'home' ? 'library' : 'home');
    if ((k === 'j' || k === 'J') && games[idx]) location.href = games[idx].phone;
  });

  // ---------- mouse / touch ----------
  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest('.tile');
    if (!t || +t.dataset.i === idx && (zone === 'row' || zone === 'grid')) return;
    if (matchMedia('(hover: hover)').matches) { idx = +t.dataset.i; zone = t.dataset.where; paint(false); }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.tile');
    if (t) {
      const i = +t.dataset.i;
      if (i === games.length) return go('library', false);
      const again = i === idx && zone === t.dataset.where;
      idx = i;
      zone = t.dataset.where;
      if (view === 'library' || !matchMedia('(hover: hover)').matches) {
        // library or touch: open the game's page (hero) rather than launching it
        view = 'home'; zone = 'row'; history.pushState(null, '', '/');
        paint(false);
        return window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return again ? activate() : paint(false);
    }
    const tab = e.target.closest('.tab');
    if (tab) { e.preventDefault(); go(tab.dataset.view); }
  });
  addEventListener('popstate', () => { view = location.pathname.startsWith('/library') ? 'library' : 'home'; zone = view === 'home' ? 'row' : 'grid'; paint(false); });
  addEventListener('mousemove', () => usingPad(false));

  // ---------- gamepad ----------
  function usingPad(on) { document.body.classList.toggle('gamepad', on); document.body.classList.toggle('pointer-off', on); }
  const held = {}; // button/direction → next repeat time
  function press(key, now, fn, repeat) {
    if (held[key] === undefined) { held[key] = now + 380; usingPad(true); fn(); } else if (repeat && now >= held[key]) { held[key] = now + 120; fn(); }
  }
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
      [[0, 'A'], [1, 'B'], [2, 'X'], [3, 'Y'], [4, 'LB'], [5, 'RB'], [9, 'Y']].forEach(([i, n]) => b(i) && down.add(n));
    }
    for (const k of Object.keys(held)) if (!down.has(k)) delete held[k];
    const acts = {
      L: () => move(-1, 0), R: () => move(1, 0), U: () => move(0, -1), D: () => move(0, 1),
      A: activate, B: back, X: () => games[idx] && (location.href = games[idx].phone),
      Y: () => go(view === 'home' ? 'library' : 'home'), LB: () => go('home'), RB: () => go('library'),
    };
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
    games = list;
    const want = location.hash.slice(1);
    const at = games.findIndex((g) => g.slug === want);
    if (at >= 0) idx = at;
    build();
    paint(false);
  });
})();
