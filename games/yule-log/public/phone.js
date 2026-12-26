// Fire Sale (Burn After Unwrapping in Christmas mode), the phone. Buy things from the catalog, wait for
// the raccoons to deliver them, then flick them up off the screen and into the fire on the TV. What
// differs by theme is in words.js, items-*.js and classic.css.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const KEY = 'yule-log-player';
  const socket = PARTY.socket();
  const { INKS, WORDS, fmt } = window.YULE;
  const icon = (canvas, id, extra) => window.YULE.icon(canvas, theme, id, extra);
  let myId = null;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  let state = null;
  let theme = 'classic';
  let words = WORDS[theme];
  // Returns true if it changed
  function setTheme(next) {
    if (!WORDS[next] || (next === theme && document.documentElement.dataset.theme)) return false;
    theme = next; words = WORDS[next];
    document.documentElement.dataset.theme = next;
    document.title = words.title;
    document.querySelector('meta[name="theme-color"]').content = words.themeColor;
    document.querySelector('.toast')?.classList.remove('show');
    return true;
  }
  let stateAt = 0;
  let error = '';
  const ui = { tab: 'hearth', item: null, sel: null, busy: false, err: '' };
  const compose = { strokes: [], ink: 0, w: 2, text: '' };

  // Buying and burning ignore a second tap until the first one is answered
  let inFlight = false;
  const send = (event, data) => {
    const guarded = event === 'buy' || event === 'burn';
    if (guarded && inFlight) return Promise.resolve({ skip: true });
    if (guarded) inFlight = true;
    return new Promise((res) => socket.emit(event, data, (r) => { if (guarded) inFlight = false; res(r || {}); }));
  };
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

  // Without an id, ask for a view anyway: it says which theme the join screen is in
  socket.on('connect', () => { if (!myId) socket.emit('hello'); else send('join', { id: myId }).then((r) => { if (r.error || !r.id) { myId = null; render(); } }); });
  socket.on('state', (s) => {
    const before = state?.me?.coal;
    const wasIn = !!state?.me;
    state = s; stateAt = Date.now();
    const switched = setTheme(s.theme);
    if (!s.me) { if (myId && socket.connected) return; if (wasIn || switched || !app.firstChild) render(); return; }
    renderTop(before);
    // A theme switch redraws even a half-written letter: its text and strokes are kept in `compose`
    if (switched || !ui.busy) renderPage();
  });
  socket.on('news', (e) => {
    if (!state?.me) return;
    if (e.type === 'combo') { toast(e.first ? 'New combo!' : 'Combo!', `${e.name}: +${e.bonus} ${words.coal} to ${e.by.join(', ')}`); buzz([40, 60, 40]); }
    if (e.type === 'unlock') toast('New in the catalog', e.items.join(', '));
  });

  let toastTimer = 0;
  function toast(title, text) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.innerHTML = `<b>${esc(title)}</b>${esc(text)}`;
    t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  const etaOf = (m) => Math.max(0, m.arrivesIn - (Date.now() - stateAt));
  const ready = () => (state?.mailbox || []).filter((m) => etaOf(m) <= 0);

  // ---------- join ----------
  function render() {
    if (!state || !state.me) {
      const typed = document.getElementById('name')?.value || '';
      ui.busy = false;
      app.innerHTML = `<div class="join-screen">
        <h1><small>${esc(words.phone.presents)}</small>${esc(words.title)}</h1>
        <p class="muted" style="font-size:19px">${esc(words.phone.intro)}</p>
        <form id="f" style="display:flex;flex-direction:column;gap:12px"><input id="name" maxlength="16" autocomplete="off" placeholder="Your name">
        <p class="err">${esc(error)}</p><button class="btn">${esc(words.phone.joinButton)}</button></form></div>`;
      document.getElementById('name').value = typed;
      document.getElementById('f').onsubmit = async (e) => {
        e.preventDefault();
        const r = await send('join', { name: document.getElementById('name').value });
        if (r.id) { myId = r.id; try { localStorage.setItem(KEY, r.id); } catch { /* fine */ } error = ''; } else { error = r.error || 'Could not join'; render(); }
      };
      return;
    }
    app.innerHTML = '<div class="top" id="top"></div><div class="tabs" id="tabs"></div><div class="page" id="page"></div>';
    renderTop();
    renderPage();
  }

  function renderTop(before) {
    if (!document.getElementById('top')) return render();
    const { me } = state;
    const top = document.getElementById('top');
    top.style.setProperty('--c', me.color);
    top.innerHTML = `<div class="who">${esc(me.name)}</div><div class="coal" id="coal"><i></i>${me.coal}</div>`;
    if (before !== undefined && me.coal !== before) document.getElementById('coal').classList.add('bump');
    const n = ready().length;
    document.getElementById('tabs').innerHTML = [['hearth', words.phone.fireTab, n], ['catalog', 'Catalog', 0], ['combos', 'Combos', 0]]
      .map(([k, label, c]) => `<button class="tab ${ui.tab === k ? 'on' : ''}" data-tab="${k}">${label}${c ? `<span class="n">${c}</span>` : ''}</button>`).join('');
    for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { ui.tab = b.dataset.tab; ui.item = null; ui.err = ''; ui.busy = false; renderTop(); renderPage(); };
  }

  function renderPage() {
    const page = document.getElementById('page');
    if (!page) return render();
    if (ui.tab === 'catalog') return ui.item ? renderDetail(page) : renderCatalog(page);
    if (ui.tab === 'combos') return renderCombos(page);
    return renderHearth(page);
  }

  // ---------- catalog ----------
  function renderCatalog(page) {
    const { catalog, me, next, mailbox, mailboxMax } = state;
    const full = mailbox.length >= mailboxMax;
    page.innerHTML = `<h2>${esc(words.phone.catalog)}</h2>
      <div class="note">${esc(words.phone.catalogNote)}</div>
      ${full ? '<div class="unlock">Your mailbox is full. Go burn something.</div>' : ''}
      <div class="grid">${catalog.map((c, i) => (c.locked
        // One card per locked page, not one per item
        ? (catalog[i - 1]?.locked && catalog[i - 1].tier === c.tier ? '' : `<div class="card locked">Page ${c.tier}<br>${catalog.filter((x) => x.locked && x.tier === c.tier).length} more things<br>Coming soon</div>`)
        : `<button class="card ${me.coal < c.cost ? 'poor' : ''}" data-i="${i}"><canvas data-icon="${c.id}"></canvas><div class="nm">${esc(c.name)}</div>
            <div class="meta"><span class="price"><i class="lump"></i>${c.cost}</span><span>${c.ship ? fmt(words.phone.ship, { n: c.ship }) : c.custom === 'drawing' ? 'Draw it now' : 'Write it now'}</span></div></button>`)).join('')}</div>
      ${next ? `<div class="unlock"><b>Page ${next.tier} unlocks</b> when the room finds ${next.combos} combos (${next.haveCombos} so far) or burns ${next.burned} things (${next.haveBurned} so far).</div>` : ''}`;
    for (const c of page.querySelectorAll('canvas[data-icon]')) icon(c, c.dataset.icon);
    for (const b of page.querySelectorAll('[data-i]')) b.onclick = () => { ui.err = ''; ui.item = catalog[Number(b.dataset.i)].id; renderPage(); window.scrollTo(0, 0); };
  }

  function renderDetail(page) {
    const c = state.catalog.find((x) => x.id === ui.item);
    if (!c) { ui.item = null; return renderCatalog(page); }
    const afford = state.me.coal >= c.cost;
    const full = state.mailbox.length >= state.mailboxMax;
    if (c.custom === 'text') return renderLetter(page, c, afford && !full);
    if (c.custom === 'drawing') return renderDoodle(page, c, afford && !full);
    ui.busy = false;
    page.innerHTML = `<div class="detail"><button class="btn alt" id="back">Back to the catalog</button><canvas id="big"></canvas>
      <h2>${esc(c.name)}</h2><div class="blurb">${esc(c.blurb)}</div>
      <div class="stats"><span>Costs ${c.cost} ${words.coal}</span><span>Burns for ${c.reward} ${words.coal}</span><span>${c.ship}s shipping</span></div>
      <p class="err" id="err">${esc(ui.err)}</p>
      <button class="btn" id="buy" ${afford && !full ? '' : 'disabled'}>${full ? 'Mailbox full' : afford ? `Buy for ${c.cost} ${words.coal}` : `Not enough ${words.coal}`}</button></div>`;
    icon(document.getElementById('big'), c.id);
    document.getElementById('back').onclick = () => { ui.err = ''; ui.item = null; renderPage(); };
    document.getElementById('buy').onclick = async () => {
      const r = await send('buy', { item: c.id });
      if (r.skip) return;
      if (r.error) { ui.err = r.error; document.getElementById('err').textContent = r.error; return; }
      ui.err = '';
      buzz(20);
      toast('Ordered!', `${c.name} is on its way. ${fmt(words.phone.ship, { n: c.ship })}.`);
    };
  }

  function renderLetter(page, c, can) {
    ui.busy = true;
    page.innerHTML = `<div class="detail compose"><button class="btn alt" id="back">Back to the catalog</button>
      <h2>${esc(c.name)}</h2><div class="blurb">${esc(c.blurb)}</div>
      <textarea id="txt" maxlength="140" placeholder="${esc(words.phone.letterPlaceholder)}"></textarea>
      <div class="note" id="left"></div><p class="err" id="err">${esc(ui.err)}</p>
      <button class="btn" id="go" ${can ? '' : 'disabled'}>Seal it (${c.cost} ${words.coal})</button></div>`;
    const ta = document.getElementById('txt');
    ta.value = compose.text;
    const left = () => { document.getElementById('left').textContent = `${140 - ta.value.length} letters left`; };
    ta.oninput = () => { compose.text = ta.value; left(); }; left();
    document.getElementById('back').onclick = () => { ui.err = ''; ui.item = null; ui.busy = false; renderPage(); };
    document.getElementById('go').onclick = async () => {
      const r = await send('buy', { item: 'letter', text: ta.value });
      if (r.skip) return;
      if (r.error) { ui.err = r.error; document.getElementById('err').textContent = r.error; return; }
      ui.err = '';
      compose.text = ''; ui.item = null; ui.busy = false; ui.tab = 'hearth'; ui.sel = r.uid;
      renderTop(); renderPage();
    };
  }

  function renderDoodle(page, c, can) {
    ui.busy = true;
    page.innerHTML = `<div class="detail compose"><button class="btn alt" id="back">Back to the catalog</button>
      <h2>${esc(c.name)}</h2><div class="blurb">${esc(c.blurb)}</div>
      <canvas class="pad" id="pad"></canvas>
      <div class="inks">${INKS.map((k, i) => `<button class="ink ${compose.ink === i ? 'on' : ''}" data-ink="${i}" style="background:${k}"></button>`).join('')}
        <span class="sp"></span><button class="tool" id="size">${['', 'Thin', 'Medium', 'Thick'][compose.w]}</button><button class="tool" id="undo">Undo</button></div>
      <p class="err" id="err">${esc(ui.err)}</p>
      <button class="btn" id="go" ${can ? '' : 'disabled'}>Done (${c.cost} ${words.coal})</button></div>`;
    const pad = document.getElementById('pad');
    const ctx = pad.getContext('2d');
    const size = () => { const r = pad.getBoundingClientRect(); pad.width = r.width * 2; pad.height = r.width * 2; draw(); };
    const total = () => compose.strokes.reduce((n, s) => n + s.p.length / 2, 0);
    function draw() {
      ctx.setTransform(pad.width / 1000, 0, 0, pad.height / 1000, 0, 0);
      ctx.clearRect(0, 0, 1000, 1000); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const s of compose.strokes) {
        ctx.beginPath(); for (let i = 0; i < s.p.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, s.p[i], s.p[i + 1]);
        if (s.p.length === 2) ctx.lineTo(s.p[0] + 0.1, s.p[1]);
        ctx.strokeStyle = INKS[s.c]; ctx.lineWidth = [0, 14, 27, 49][s.w]; ctx.stroke();
      }
    }
    size();
    let cur = null;
    const pt = (e) => { const r = pad.getBoundingClientRect(); return [Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * 1000), Math.round(clamp((e.clientY - r.top) / r.height, 0, 1) * 1000)]; };
    // The server keeps 120 strokes and about 2,400 points
    pad.onpointerdown = (e) => { if (total() > 2350 || compose.strokes.length >= 120) return; pad.setPointerCapture(e.pointerId); cur = { c: compose.ink, w: compose.w, p: pt(e) }; compose.strokes.push(cur); draw(); };
    pad.onpointermove = (e) => {
      if (!cur || total() > 2390) return;
      const [x, y] = pt(e); const n = cur.p.length;
      if (Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) > 8) { cur.p.push(x, y); draw(); }
    };
    pad.onpointerup = pad.onpointercancel = () => { cur = null; };
    for (const b of page.querySelectorAll('[data-ink]')) b.onclick = () => { compose.ink = Number(b.dataset.ink); page.querySelectorAll('.ink').forEach((x) => x.classList.toggle('on', x === b)); };
    document.getElementById('size').onclick = (e) => { compose.w = compose.w % 3 + 1; e.target.textContent = ['', 'Thin', 'Medium', 'Thick'][compose.w]; };
    document.getElementById('undo').onclick = () => { compose.strokes.pop(); draw(); };
    document.getElementById('back').onclick = () => { ui.err = ''; ui.item = null; ui.busy = false; renderPage(); };
    document.getElementById('go').onclick = async () => {
      const r = await send('buy', { item: 'doodle', drawing: compose.strokes });
      if (r.skip) return;
      if (r.error) { ui.err = r.error; document.getElementById('err').textContent = r.error; return; }
      ui.err = '';
      compose.strokes = []; ui.item = null; ui.busy = false; ui.tab = 'hearth'; ui.sel = r.uid;
      renderTop(); renderPage();
    };
  }

  // ---------- the fire: flick to throw ----------
  function renderHearth(page) {
    ui.busy = false;
    const box = state.mailbox;
    const arrived = ready();
    if (!arrived.find((m) => m.uid === ui.sel)) ui.sel = arrived[0]?.uid || null;
    const sel = box.find((m) => m.uid === ui.sel);
    const stokeIn = Math.max(0, state.me.stokeIn - (Date.now() - stateAt));
    const slots = [];
    for (let i = 0; i < state.mailboxMax; i++) {
      const m = box[i];
      if (!m) { slots.push('<div class="slot emptyslot"></div>'); continue; }
      const it = state.catalog.find((c) => c.id === m.item);
      const eta = etaOf(m);
      slots.push(`<button class="slot ${m.uid === ui.sel ? 'sel' : ''}" data-uid="${m.uid}"><canvas data-icon="${m.item}" data-uidc="${m.uid}"></canvas><div class="lb">${esc(it?.name || m.item)}</div>
        ${eta > 0 ? `<div class="eta" data-eta="${m.uid}">${m.item === 'letter' ? words.phone.reading : words.phone.carrier}<b>${Math.ceil(eta / 1000)}s</b></div>` : ''}</button>`);
    }
    page.innerHTML = `<div class="hearth">
      <div class="throwzone" id="zone"><div class="flames"></div>
        ${sel ? '<div class="hint">Flick it up into the fire</div><canvas class="held" id="held"></canvas>'
        : `<div class="empty">${box.length ? words.phone.waiting : 'Nothing to burn.<br>Buy something from the catalog.'}</div>`}
      </div>
      <div class="tray">${slots.join('')}</div>
      <div class="stoke">
        ${sel ? '<button class="btn" id="toss">Toss it in</button>' : '<button class="btn green" id="shop">Open the catalog</button>'}
        <button class="btn alt" id="stoke" ${stokeIn > 0 ? 'disabled' : ''}>Stoke</button>
      </div></div>`;
    for (const c of page.querySelectorAll('canvas[data-icon]')) {
      const m = box.find((x) => x.uid === c.dataset.uidc);
      icon(c, c.dataset.icon, { text: m?.text });
    }
    for (const b of page.querySelectorAll('[data-uid]')) b.onclick = () => { if (etaOf(box.find((m) => m.uid === b.dataset.uid)) > 0) return; ui.sel = b.dataset.uid; renderPage(); };
    document.getElementById('stoke').onclick = async () => { const r = await send('stoke'); if (!r.error) buzz(30); };
    const shop = document.getElementById('shop');
    if (shop) shop.onclick = () => { ui.tab = 'catalog'; renderTop(); renderPage(); };
    if (!sel) return;
    const held = document.getElementById('held');
    icon(held, sel.item, { text: sel.text });
    document.getElementById('toss').onclick = () => fling(held, 0, 0.6, sel.uid);
    flickable(document.getElementById('zone'), held, sel.uid);
  }

  function flickable(zone, held, uid) {
    let start = null, last = null, hist = [];
    zone.onpointerdown = (e) => {
      zone.setPointerCapture(e.pointerId);
      ui.busy = true;
      start = { x: e.clientX, y: e.clientY }; last = start; hist = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
      held.style.transition = 'none';
    };
    zone.onpointermove = (e) => {
      if (!start) return;
      last = { x: e.clientX, y: e.clientY };
      hist.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (hist.length > 6) hist.shift();
      const dx = last.x - start.x, dy = last.y - start.y;
      held.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * 0.08}deg) scale(${1 + Math.min(0, dy) / -900})`;
    };
    zone.onpointerup = zone.onpointercancel = () => {
      if (!start) return;
      const a = hist[0], b = hist[hist.length - 1];
      const dt = Math.max(1, b.t - a.t);
      const vy = (b.y - a.y) / dt, vx = (b.x - a.x) / dt; // px per ms
      const dy = last.y - start.y;
      start = null;
      if (dy < -70 && vy < -0.3) {
        const w = zone.clientWidth;
        fling(held, clamp((last.x - zone.getBoundingClientRect().left) / w * 2 - 1 + vx * 0.4, -1, 1), clamp(-vy / 3, 0.1, 1), uid);
      } else {
        held.style.transition = 'transform .35s cubic-bezier(.3,1.6,.5,1)';
        held.style.transform = '';
        ui.busy = false;
      }
    };
  }

  async function fling(held, x, power, uid) {
    if (inFlight) return;
    ui.busy = true;
    held.style.transition = 'transform .45s cubic-bezier(.5,0,.9,.6), opacity .45s';
    held.style.transform = `translate(${x * 80}px, -460px) rotate(${x * 90 + 200}deg) scale(.4)`;
    held.style.opacity = '0';
    buzz(25);
    const r = await send('burn', { uid, x, power });
    setTimeout(() => {
      ui.busy = false;
      if (r.error) toast('Hmm', r.error);
      else toast('On the fire!', `+${r.reward} ${words.coal}`);
      ui.sel = null;
      renderTop(); renderPage();
    }, 420);
  }

  // ---------- combos and settings ----------
  function renderCombos(page) {
    ui.busy = false;
    const { combos } = state;
    const found = combos.filter((c) => c.found).length;
    page.innerHTML = `<h2>Combos: ${found} of ${combos.length}</h2>
      <div class="note">Burn the right things at the same time, from any phone, and everyone who helped gets a pile of ${words.coal}. The names are the only hints you get.</div>
      ${combos.map((c) => `<div class="combo ${c.found ? 'found' : ''}"><div class="ck">${c.found ? '✓' : '?'}</div><div>
        <div class="cn">${esc(c.name)}</div><div class="ci">${c.found ? esc(c.items.join(' + ')) : `${c.size} things`}</div></div></div>`).join('')}
      <div class="vip">${state.isVip ? `<h3>VIP: the TV</h3>
        <button class="btn alt" id="sj">${state.showJoin ? 'Hide' : 'Show'} the join code on the TV</button>
        <button class="btn alt" id="mu">${state.music ? 'Turn off' : 'Turn on'} ${words.phone.music}</button>
        <button class="switch ${theme === 'christmas' ? 'on' : ''}" id="xm" role="switch" aria-checked="${theme === 'christmas'}"><span>Christmas mode</span><b>${theme === 'christmas' ? 'On' : 'Off'}</b><i></i></button>` : '<div class="note">The VIP (first one in) can hide the join code and turn off the music.</div>'}</div>
      <div class="note">You've burned ${state.me.burned} thing${state.me.burned === 1 ? '' : 's'} and helped find ${state.me.combos} combo${state.me.combos === 1 ? '' : 's'}.</div>
      ${PARTY.backButton()}`;
    const sj = document.getElementById('sj'), mu = document.getElementById('mu');
    if (sj) sj.onclick = () => send('settings', { showJoin: !state.showJoin });
    if (mu) mu.onclick = () => send('settings', { music: !state.music });
    const xm = document.getElementById('xm');
    if (xm) xm.onclick = () => send('theme', { theme: theme === 'christmas' ? 'classic' : 'christmas' });
  }

  // Shipping countdowns tick down locally between updates from the server
  setInterval(() => {
    if (!state?.me) return;
    let landed = false;
    for (const el of document.querySelectorAll('[data-eta]')) {
      const m = state.mailbox.find((x) => x.uid === el.dataset.eta);
      const eta = m ? etaOf(m) : 0;
      if (eta <= 0) landed = true; else el.querySelector('b').textContent = `${Math.ceil(eta / 1000)}s`;
    }
    const st = document.getElementById('stoke');
    if (st && st.disabled && state.me.stokeIn - (Date.now() - stateAt) <= 0) st.disabled = false;
    if (landed && !ui.busy) { renderTop(); renderPage(); }
  }, 250);

  // The first view usually arrives at once and says which theme to draw; don't wait for it forever
  setTimeout(() => { if (!app.firstChild) { setTheme(theme); render(); } }, 1500);
})();
