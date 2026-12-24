// A player's phone. Screens are rebuilt only when the screen itself changes, so a new state from the
// server never wipes what someone is drawing or typing.
(() => {
  const { KINDS, SWEATERS, LAYOUTS, REACTIONS } = window.Kinds;
  const app = document.getElementById('app');
  const $ = (s) => app.querySelector(s);
  const $$ = (s) => [...app.querySelectorAll(s)];
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const KEY = 'treetopper-player', NAME = 'treetopper-name';
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const socket = PARTY.socket();
  const art = new Map(); // drawing id → { ops, shape, kind }
  let me = store.get(KEY), S = null, screen = '', skew = 0, resume = null, drawing = null;
  const now = () => Date.now() + skew;

  const send = (event, data = {}) => new Promise((res) => socket.timeout(6000).emit(event, data, (err, r) => res(err ? { error: 'No answer. Check your Wi-Fi and try again.' } : r || {})));
  let toastTimer;
  function toast(msg, ms = 2400) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }
  const act = async (event, data) => { const r = await send(event, data); if (r.error) toast(r.error); return r; };

  socket.on('connect', async () => {
    document.getElementById('off').hidden = true;
    if (!me) return render();
    const r = await send('join', { id: me, name: store.get(NAME) || '' });
    if (r.id) { if (r.id !== me) { me = r.id; store.set(KEY, me); } } else { me = null; S = null; screen = ''; render(); }
  });
  socket.on('disconnect', () => { document.getElementById('off').hidden = false; });
  socket.on('gone', () => { me = null; S = null; screen = ''; render(); });
  socket.on('art', (list) => { for (const d of list) art.set(d.id, d); if (S) { screen = screen.startsWith('assemble') || screen.startsWith('vote') ? '' : screen; render(); } });
  socket.on('resume', (r) => {
    if (screen === `draw${r.round}-${r.slot}` && drawing && drawing.count() > 0) return; // local strokes are newer
    resume = r; if (screen.startsWith('draw')) { screen = ''; render(); }
  });
  socket.on('state', (s) => { S = s; skew = s.now - Date.now(); render(); });

  function to(name, html, cls = '') {
    if (screen === name) return false;
    screen = name; app.className = cls; app.innerHTML = html;
    scrollTo(0, 0);
    return true;
  }
  const card = (inner, cls = '') => `<div class="card ${cls}">${inner}</div>`;
  const top = (title) => `<div class="top"><h2>${title}</h2><button class="hurry" hidden></button></div><div class="ribbon"><i></i></div>`;
  const kindName = () => KINDS[S.kind].one;

  function render() {
    if (!S || !S.me) return joinScreen();
    const { phase } = S;
    if (phase === 'lobby') return lobbyScreen();
    if (phase === 'showdown' && S.showdown) return voteScreen();
    if (S.me.aud && !['roundEnd', 'finale', 'podium'].includes(phase)) return audienceScreen();
    if (phase === 'intro') return introScreen();
    if (phase === 'draw') return S.draw && S.draw.slot >= 0 ? drawScreen() : waitScreen('draw', `Both ${kindName()}s are in!`, 'Waiting for the others to finish.');
    if (phase === 'write') return writeScreen();
    if (phase === 'assemble') return S.assemble && !S.assemble.done ? assembleScreen() : waitScreen('assemble', 'Entry in!', 'Get ready to vote on the TV.');
    if (phase === 'roundEnd') return standingScreen();
    if (phase === 'finale') return waitScreen('finale', 'Look at the TV!', 'The grand finale. Somebody is about to eat a cookie.');
    if (phase === 'podium') return podiumScreen();
    waitScreen(phase, 'Look at the TV', '');
  }

  // ---------- the clock and the VIP's button, on every screen that has them ----------
  const HURRY = { intro: 'Start', draw: 'Hurry up', write: 'Hurry up', assemble: 'Hurry up', showdown: 'Hurry up', roundEnd: 'Next', finale: 'Skip' };
  setInterval(() => {
    if (!S) return;
    const rib = $('.ribbon');
    if (rib) {
      const p = S.ends ? Math.max(0, Math.min(1, (S.ends - now()) / Math.max(1, S.ends - S.startedAt))) : 0;
      rib.querySelector('i').style.transform = `scaleX(${p})`;
      rib.classList.toggle('low', p < .2 && p > 0);
      rib.hidden = !S.ends;
    }
    const h = $('.hurry');
    if (h) {
      let label = S.me?.vip ? HURRY[S.phase] : null;
      if (S.phase === 'showdown' && S.showdown?.stage === 'result') label = S.me?.vip ? 'Next' : null;
      h.hidden = !label; if (label) h.textContent = label;
    }
  }, 200);
  app.addEventListener('click', (e) => { if (e.target.closest('.hurry')) act('advance', { seq: S.seq }); });

  // ---------- joining and the lobby ----------
  function joinScreen() {
    if (me) { to('wait-join', card('<h2 class="center">Finding your seat…</h2>')); return; }
    if (!to('join', `<div class="lights"></div><h1 class="center" style="margin-top:4vh;color:var(--gold)">Tree Topper</h1><p class="center small">Christmas crafts. Fierce competition.</p>
      <form>${card(`<h2>Who's crafting?</h2>
      <input type="text" id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name" value="${esc(store.get(NAME))}" style="margin-top:12px">
      <p class="err" id="err"></p><button>Join</button>`)}</form>`)) return;
    $('form').onsubmit = async (e) => {
      e.preventDefault();
      const name = $('#name').value.trim();
      const r = await send('join', { name });
      if (r.id) { me = r.id; store.set(KEY, me); store.set(NAME, name); render(); } else if ($('#err')) $('#err').textContent = r.error;
    };
  }
  function lobbyScreen() {
    const vip = S.me.vip;
    if (to('lobby' + vip, `<div class="lights"></div><p class="small">You're in,</p><h1 id="hi" style="color:var(--gold)"></h1>
      ${card(`<h2>How it works</h2><p style="margin-top:6px">Three rounds: ornaments, ugly sweaters, gingerbread. Draw things, write labels, mix them with everyone else's, then vote. The best one tops the tree.</p>`)}
      <div class="grow"></div>
      ${vip ? `${card(`<h2>You're the VIP</h2><p class="small" style="margin:4px 0 10px">Timers</p><div class="layouts" style="grid-template-columns:1fr 1fr"><button data-r="0">Normal</button><button data-r="1">Relaxed</button></div>`)}<button class="green" id="start"></button>` : '<p class="center" id="wait"></p>'}`)) {
      $$('[data-r]').forEach((b) => { b.onclick = () => act('relaxed', { on: b.dataset.r === '1' }); });
      if ($('#start')) $('#start').onclick = () => act('start');
    }
    $('#hi').textContent = S.me.name + (S.me.aud ? ' (watching)' : '');
    $$('[data-r]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.r === (S.relaxed ? '1' : '0'))));
    const need = S.min - S.count;
    if ($('#start')) { $('#start').disabled = need > 0; $('#start').textContent = need > 0 ? `Need ${need} more` : `Start with ${S.count} crafters!`; }
    if ($('#wait')) $('#wait').textContent = `${S.count} crafter${S.count === 1 ? '' : 's'} here. The VIP starts the game.`;
  }
  function audienceScreen() {
    to('aud' + S.phase, `${top("You're in the audience")}<div class="grow"></div>${card(`<h2>Grab a snack</h2><p style="margin-top:8px">This game started before you got here. Watch the TV: you'll get to vote when the showdown starts, and you'll play in the next game.</p>`, 'center')}<div class="grow"></div>`);
  }
  function introScreen() {
    const K = KINDS[S.kind];
    to('intro' + S.round, `${top(`Round ${S.round + 1} of 3`)}<div class="grow"></div>${card(`<p class="small">Next up</p><h1 style="color:var(--red)">${esc(K.name)}</h1><p style="margin-top:10px">Look at the TV for how this round works. You'll draw ${S.draw?.of || 2} ${esc(K.one)}s.</p>`, 'center')}<div class="grow"></div>`);
  }
  function waitScreen(key, title, body) {
    to('wait-' + key + S.round + title, `${top(KINDS[S.kind]?.name || '')}<div class="grow"></div>${card(`<h1>${esc(title)}</h1>${body ? `<p style="margin-top:8px">${esc(body)}</p>` : ''}`, 'center')}<div class="grow"></div>`);
  }

  // ---------- drawing ----------
  const tall = () => { document.documentElement.style.setProperty('--vh', (window.visualViewport?.height || innerHeight) + 'px'); };
  (window.visualViewport || window).addEventListener('resize', tall); tall();

  function drawScreen() {
    const kind = S.kind, slot = S.draw.slot, key = `draw${S.round}-${slot}`;
    if (screen === key) return;
    const K = KINDS[kind], SZ = K.size, OFF = kind === 'ornament' ? 110 : 0, shape = S.draw.shapes[slot];
    const verb = { ornament: 'Hang it on the tree!', sweater: 'Knit it!', cookie: 'Into the oven!' }[kind];
    const tools = kind === 'cookie'
      ? `<button data-t="pipe" aria-label="Icing">Icing</button><button data-t="sprinkle" aria-label="Sprinkles">✨ Sprinkles</button>`
      : `<button data-t="pen">Brush</button><button data-t="fill">Bucket</button><button data-t="erase">Eraser</button>`;
    to(key, `${top(`${K.one[0].toUpperCase() + K.one.slice(1)} ${slot + 1} of ${S.draw.of}`)}
      <div class="pad"><canvas class="paper" width="${SZ}" height="${SZ + OFF}" style="--ar:${SZ} / ${SZ + OFF};--arn:${SZ / (SZ + OFF)}"></canvas>${kind === 'sweater' ? '<span class="knitlbl">On the sweater:</span><canvas class="knit" width="264" height="264"></canvas>' : ''}</div>
      <div class="swatches" style="--n:${K.palette.length > 8 ? 6 : K.palette.length}">${K.palette.map((q, i) => `<button data-c="${i}" aria-label="Colour ${i + 1}" style="background:${q}"></button>`).join('')}</div>
      <div class="tools">${K.sizes.map((w, i) => `<button data-w="${i}" aria-label="Size ${i + 1}"><i class="dot" style="width:${8 + i * 8}px;height:${8 + i * 8}px"></i></button>`).join('')}</div><div class="tools">${tools}<button data-undo>Undo</button><button data-clear>Clear</button></div>
      <button class="green send">${verb}</button>`, 'draw');

    const cv = $('.paper'), dx = cv.getContext('2d');
    let ops = resume && resume.round === S.round && resume.slot === slot && Array.isArray(resume.ops) ? resume.ops.slice() : [];
    let cleared = null;
    const work = Art.canvas(SZ, SZ), temp = Art.canvas(SZ, SZ), clip = Art.canvas(SZ, SZ);
    const replay = () => { work.getContext('2d').clearRect(0, 0, SZ, SZ); for (const op of ops) Art.draw(work, kind, op); };
    replay();
    drawing = { count: () => ops.length };
    let cur = null, tool = kind === 'cookie' ? 'pipe' : 'pen', colour = 0, size = 1, dirty = false;
    const knit = $('.knit'), kx = knit?.getContext('2d');
    let knitDue = 0;

    function show() {
      const t = temp.getContext('2d');
      t.clearRect(0, 0, SZ, SZ); t.drawImage(work, 0, 0);
      if (cur) Art.draw(temp, kind, cur.op);
      dx.clearRect(0, 0, cv.width, cv.height);
      if (kind === 'ornament') {
        const g = dx.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#1B3A2C'); g.addColorStop(1, '#0E2219');
        dx.fillStyle = g; dx.fillRect(0, 0, cv.width, cv.height);
        dx.strokeStyle = 'rgba(255,255,255,.06)'; dx.lineWidth = 2; dx.strokeRect(1, OFF + 1, SZ - 2, SZ - 2);
        const all = cur ? ops.concat(cur.op) : ops, tp = Art.topOf(all);
        if (all.length) Art.shine(t, Art.boxOf(all));
        dx.drawImage(temp, 0, OFF);
        if (tp) {
          dx.strokeStyle = '#C8102E'; dx.lineWidth = 6; dx.beginPath(); dx.moveTo(tp.x, 0); dx.lineTo(tp.x, tp.y + OFF - 70); dx.stroke();
          Art.cap(dx, { x: tp.x, y: tp.y + OFF });
        } else { dx.fillStyle = 'rgba(255,255,255,.35)'; dx.font = '34px TTHand, sans-serif'; dx.textAlign = 'center'; dx.fillText('Draw a bauble any shape you like.', SZ / 2, OFF + SZ / 2 - 20); dx.fillText('The cap and hook go on the top.', SZ / 2, OFF + SZ / 2 + 24); }
      } else if (kind === 'sweater') {
        dx.fillStyle = SWEATERS[0]; dx.fillRect(0, 0, SZ, SZ);
        dx.drawImage(temp, 0, 0);
        dx.strokeStyle = 'rgba(0,0,0,.13)'; dx.lineWidth = 1;
        for (let i = 1; i < 20; i++) { dx.beginPath(); dx.moveTo(i * 20, 0); dx.lineTo(i * 20, SZ); dx.moveTo(0, i * 20); dx.lineTo(SZ, i * 20); dx.stroke(); }
        if (Date.now() > knitDue) { knitDue = Date.now() + 280; kx.clearRect(0, 0, 264, 264); kx.drawImage(Art.swatch(Art.stitchGrid(temp), 5.5, 2), 0, 0, 264, 264); }
        else if (!cur) setTimeout(() => { if (!cur && screen === key) { knitDue = 0; show(); } }, 300);
      } else {
        dx.fillStyle = '#5A3A26'; dx.fillRect(0, 0, SZ, SZ);
        dx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < SZ; i += 50) dx.fillRect(i, 0, 25, SZ);
        dx.drawImage(Art.dough(shape), 0, 0);
        const q = clip.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, SZ, SZ); q.drawImage(temp, 0, 0);
        q.globalCompositeOperation = 'destination-in'; q.fill(Art.shapePath(shape)); q.globalCompositeOperation = 'source-over';
        dx.drawImage(clip, 0, 0);
      }
    }
    show();
    document.fonts?.ready.then(() => { if (screen === key) show(); });

    const pick = () => {
      $$('[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === tool)));
      $$('[data-c]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.c === colour && tool !== 'erase' && tool !== 'sprinkle')));
      $$('[data-w]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.w === size)));
    };
    $$('[data-t]').forEach((b) => { b.onclick = () => { tool = b.dataset.t; pick(); }; });
    $$('[data-c]').forEach((b) => { b.onclick = () => { colour = +b.dataset.c; if (tool === 'erase' || tool === 'sprinkle') tool = kind === 'cookie' ? 'pipe' : 'pen'; pick(); }; });
    $$('[data-w]').forEach((b) => { b.onclick = () => { size = +b.dataset.w; if (tool === 'fill') tool = 'pen'; pick(); }; });
    $('[data-undo]').onclick = () => { if (cur) return; if (ops.length) ops.pop(); else if (cleared) { ops = cleared; cleared = null; } else return; replay(); show(); dirty = true; };
    $('[data-clear]').onclick = () => { if (cur || !ops.length) return; cleared = ops; ops = []; replay(); show(); dirty = true; toast('Cleared. Undo brings it back.', 1500); };
    pick();

    const lim = (v) => Math.max(-20, Math.min(SZ + 20, v)); // the server's clamp, so the cap sits where the TV puts it
    const point = (e) => { const r = cv.getBoundingClientRect(); return [lim(Math.round((e.clientX - r.left) / r.width * SZ)), lim(Math.round((e.clientY - r.top) / r.height * (SZ + OFF)) - OFF)]; };
    const INK = 20000; // lib/art.js MAX_NUMBERS: the server keeps nothing past this
    const used = () => ops.reduce((n, o) => n + (o.p ? o.p.length : 0), 0) + (cur ? cur.op.p.length : 0);
    const clampXY = ([x, y]) => [Math.max(0, Math.min(SZ - 1, x)), Math.max(0, Math.min(SZ - 1, y))];
    cv.onpointerdown = (e) => {
      const full = ops.length >= 300 || used() >= INK - 2;
      if (cur || full) { if (full) toast("That's all the ink there is! Undo frees some up."); return; }
      e.preventDefault();
      const [px, py] = point(e);
      if (tool === 'fill') {
        const [fx, fy] = clampXY([px, py]); const op = { k: 'f', c: colour, x: fx, y: fy };
        ops.push(op); Art.draw(work, kind, op); show(); dirty = true; cleared = null; return;
      }
      cv.setPointerCapture?.(e.pointerId);
      const w = tool === 'erase' ? K.erase : tool === 'sprinkle' ? K.sprinkle : K.sizes[size];
      cur = { id: e.pointerId, op: tool === 'sprinkle' ? { k: 'k', w, p: [px, py] } : { k: 's', c: tool === 'erase' ? -1 : colour, w, p: [px, py] } };
      show();
    };
    cv.onpointermove = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      const { op } = cur;
      for (const q of (e.getCoalescedEvents?.() || []).concat(e)) {
        const [px, py] = point(q), n = op.p.length;
        if (Math.hypot(px - op.p[n - 2], py - op.p[n - 1]) < (op.k === 'k' ? 8 : 4)) continue;
        if (op.p.length < 1200 && used() < INK) op.p.push(px, py);
      }
      if (!show.queued) { show.queued = true; requestAnimationFrame(() => { show.queued = false; show(); }); }
    };
    cv.onpointerup = cv.onpointercancel = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      ops.push(cur.op); Art.draw(work, kind, cur.op); cur = null; dirty = true; cleared = null; knitDue = 0; show();
    };

    let sent = false;
    $('.send').onclick = async () => {
      if (sent || cur) return;
      if (!ops.length) return toast(kind === 'cookie' ? 'Pipe some icing on it first!' : 'Draw something first!');
      sent = true; const b = $('.send'); b.disabled = true;
      const r = await send('drawing', { slot, ops });
      if (r.ok || r.slot != null) { resume = null; toast(['Lovely!', 'Gorgeous!', 'A masterpiece. Probably.', 'Into the box it goes!'][Math.floor(Math.random() * 4)], 1200); screen = ''; render(); } else { sent = false; b.disabled = false; toast(r.error); }
    };
    (function saveDraft() {
      if (screen !== key) return;
      // dirty clears only once the server has the draft, so strokes made offline go up after reconnecting
      if (dirty && !sent && socket.connected) { dirty = false; socket.timeout(5000).emit('draft', { slot, ops }, (err, r) => { if (err || !r || r.error) dirty = true; }); }
      setTimeout(saveDraft, 1500);
    })();
  }

  // ---------- writing ----------
  let prompts = null, typed = '';
  function writeScreen() {
    const W = S.write, K = KINDS[S.kind], key = 'write' + S.round;
    if (to(key, `${top(K.write)}${card(`<p>${esc(K.writeHow)}</p>`)}
      <form class="row"><input type="text" id="lab" maxlength="${W.limit}" autocomplete="off" enterkeyhint="send" placeholder="Write a ${esc(K.label)}…" aria-label="${esc(K.label)}"><button>Add</button></form>
      <p class="small" id="left"></p>
      <button class="plain" id="idea">Need an idea?</button><div class="idea" id="prompt" hidden></div>
      <div class="labels" id="mine"></div>`)) {
      const box = $('#lab'); box.value = typed; box.oninput = () => { typed = box.value; };
      $('form').onsubmit = async (e) => {
        e.preventDefault();
        const text = box.value.trim(); if (!text) return;
        const r = await act('label', { text });
        if (r.ok) { box.value = typed = ''; $('#prompt').hidden = true; }
        if (r.left) box.focus();
      };
      $('#idea').onclick = async () => {
        if (!prompts) { try { prompts = await (await fetch('prompts.json')).json(); } catch { return toast('No ideas right now. Wing it!'); } }
        const list = prompts[S.kind] || [], p = $('#prompt');
        p.textContent = '💡 ' + list[Math.floor(Math.random() * list.length)]; p.hidden = false;
      };
    }
    const n = W.labels.length;
    $('#mine').innerHTML = Array.from({ length: W.max }, (_, i) => (W.labels[i] ? `<div>${esc(W.labels[i])}</div>` : '<div class="empty">…</div>')).join('');
    $('#left').textContent = n >= W.max ? 'All done! Waiting for everyone else.' : `${W.max - n} to go. Short and funny wins.`;
    $('form').hidden = $('#idea').hidden = n >= W.max;
    if (n >= W.max) $('#prompt').hidden = true;
  }

  // ---------- building an entry ----------
  function thumb(cv, d, kind) {
    const x = cv.getContext('2d');
    x.clearRect(0, 0, cv.width, cv.height);
    if (!d) return;
    if (kind === 'sweater') { x.drawImage(Art.swatch(d.ops, 4, 1), 0, 0, cv.width, cv.height); return; }
    if (kind === 'ornament') { const o = Art.ornament(d.ops); Art.fit(x, o.canvas, 6, 6, cv.width - 12, cv.height - 12); return; }
    Art.fit(x, Art.cookie(d.ops, d.shape), 0, 0, cv.width, cv.height);
  }
  function assembleScreen() {
    const A = S.assemble, kind = S.kind, key = 'assemble' + S.round + ':' + A.drawings.map((d) => (art.has(d.id) ? 1 : 0)).join('');
    if (screen === key) return;
    const sweater = kind === 'sweater';
    const prev = assembleScreen.pick?.round === S.round ? assembleScreen.pick : null;
    const pickd = assembleScreen.pick = prev || { round: S.round, drawing: null, label: null, colour: 0, layout: 'grid' };
    to(key, `${top('Build your entry')}
      <canvas class="preview" width="800" height="600"></canvas>
      <p class="label">PICK ${kind === 'ornament' ? 'AN' : 'A'} ${esc(KINDS[kind].one.toUpperCase())}</p>
      <div class="choices">${A.drawings.map((d) => `<button data-d="${esc(d.id)}" aria-label="Drawing"><canvas width="200" height="200"></canvas></button>`).join('')}</div>
      <p class="label">PICK A ${esc(KINDS[kind].label.toUpperCase())}</p>
      <div class="words">${A.labels.map((l) => `<button data-l="${esc(l.id)}">${esc(l.text)}</button>`).join('')}</div>
      ${sweater ? `<p class="label">SWEATER COLOUR</p><div class="swatches" style="--n:8">${SWEATERS.map((q, i) => `<button data-c="${i}" aria-label="Colour ${i + 1}" style="background:${q}"></button>`).join('')}</div>
        <p class="label">PATTERN</p><div class="layouts">${LAYOUTS.map((l) => `<button data-y="${l.id}">${esc(l.name)}</button>`).join('')}</div>` : ''}
      <button class="green" id="go">Enter it!</button>`);
    $$('[data-d]').forEach((b) => { thumb(b.querySelector('canvas'), art.get(b.dataset.d), kind); b.onclick = () => { pickd.drawing = b.dataset.d; sync(); }; });
    $$('[data-l]').forEach((b) => { b.onclick = () => { pickd.label = b.dataset.l; sync(); }; });
    $$('[data-c]').forEach((b) => { b.onclick = () => { pickd.colour = +b.dataset.c; sync(); }; });
    $$('[data-y]').forEach((b) => { b.onclick = () => { pickd.layout = b.dataset.y; sync(); }; });
    const pv = $('.preview'), px = pv.getContext('2d');
    function sync() {
      $$('[data-d]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.d === pickd.drawing)));
      $$('[data-l]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === pickd.label)));
      $$('[data-c]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.c === pickd.colour)));
      $$('[data-y]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.y === pickd.layout)));
      $('#go').disabled = !pickd.drawing || !pickd.label;
      px.clearRect(0, 0, 800, 600);
      const d = art.get(pickd.drawing), label = A.labels.find((l) => l.id === pickd.label)?.text || '';
      if (!d) { px.fillStyle = 'rgba(255,255,255,.4)'; px.font = '44px TTHand, sans-serif'; px.textAlign = 'center'; px.fillText('Pick one of each below', 400, 300); return; }
      Scene.entry(px, { kind, label, colour: pickd.colour, layout: pickd.layout }, d, 20, 20, 760, 560, { s: 4 });
    }
    sync();
    document.fonts?.ready.then(() => { if (screen === key) sync(); });
    $('#go').onclick = async () => {
      if (!pickd.drawing || !pickd.label) return;
      $('#go').disabled = true;
      const r = await act('assemble', pickd);
      if (!r.ok) $('#go').disabled = false;
    };
  }

  // ---------- voting ----------
  const EMOJI = { snow: '❄️', cookie: '🍪', heart: '❤️', laugh: '😂' };
  function voteScreen() {
    const V = S.showdown, key = `vote${S.round}-${V.index}-${V.stage}-${art.has(V.a.drawing) && art.has(V.b.drawing)}`;
    if (to(key, `${top(V.stage === 'vote' ? (V.mine ? "You're in this one!" : 'Which is better?') : 'The votes are in')}
      <div class="vs"><button class="pickme" data-s="a"><canvas width="600" height="420"></canvas><span></span></button><p class="or">OR</p><button class="pickme" data-s="b"><canvas width="600" height="420"></canvas><span></span></button></div>
      <p class="center small" id="note"></p>
      <div class="reacts">${REACTIONS.map((r) => `<button data-r="${r}" aria-label="${r}">${EMOJI[r]}</button>`).join('')}</div>`)) {
      for (const side of ['a', 'b']) {
        const b = $(`[data-s=${side}]`), e = V[side];
        Scene.entry(b.querySelector('canvas').getContext('2d'), e, art.get(e.drawing), 10, 10, 580, 400, { s: 3, labels: false });
        b.querySelector('span').textContent = e.label;
        b.onclick = async () => {
          if (S.showdown.stage !== 'vote' || S.showdown.mine) return;
          const r = await act('vote', { side });
          if (r.ok) navigator.vibrate?.(30);
        };
      }
      $$('[data-r]').forEach((b) => { b.onclick = () => { send('react', { kind: b.dataset.r }); b.animate?.([{ transform: 'scale(1.3)' }, { transform: 'none' }], 200); }; });
    }
    for (const side of ['a', 'b']) {
      const b = $(`[data-s=${side}]`);
      b.setAttribute('aria-pressed', String(V.myVote === side || (V.stage === 'result' && V.winner === side)));
      b.disabled = V.mine || V.stage !== 'vote';
    }
    $('#note').textContent = V.stage === 'result' ? (V.tie ? "A tie! Santa's casting vote decides." : '') : V.mine ? 'Cheer them on with reactions.' : V.myVote ? 'Vote in! You can still change it.' : 'Tap your favourite.';
  }

  // ---------- scores ----------
  const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function standingScreen() {
    const st = S.standing;
    if (!st) return waitScreen('re', 'Look at the TV', '');
    to('standing' + S.round, `${top(`End of round ${S.round + 1}`)}<div class="grow"></div>${card(`<p>You're</p><h1 class="big" style="color:var(--red)">${ord(st.rank)}</h1><p style="margin-top:6px">${st.score} points${st.gained ? ` (+${st.gained} this round)` : ''}</p>`, 'center')}<div class="grow"></div>`);
  }
  function podiumScreen() {
    const st = S.standing, vip = S.me.vip;
    if (!to('podium' + vip, `<div class="lights"></div><div class="grow"></div>${card(st ? `<p>You finished</p><h1 class="big" style="color:var(--red)">${ord(st.rank)}</h1><p style="margin-top:6px">with ${st.score} points</p>` : '<h1>What a show!</h1><p style="margin-top:8px">Stay for the next game.</p>', 'center')}<div class="grow"></div>${vip ? '<button class="green" id="again">Play again</button>' : '<p class="center">The VIP can start another game.</p>'}${PARTY.backButton()}`)) return;
    if ($('#again')) $('#again').onclick = () => act('lobby');
  }

  render();
})();
