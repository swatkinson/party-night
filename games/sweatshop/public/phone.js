// A player's phone. Screens are rebuilt only when the screen itself changes, so a new state from the
// server never wipes what someone is typing or drawing.
(() => {
  const app = document.getElementById('app');
  const $ = (s) => app.querySelector(s);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const KEY = 'sweatshop-player', NAME = 'sweatshop-name';
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const socket = PARTY.socket();
  let me = store.get(KEY), S = null, screen = '', job = null, skew = 0, lastNotice = 0, shipping = false;
  let TH = null, W = null; // the theme on screen (themes/) and its words
  const now = () => Date.now() + skew;

  const send = (event, data = {}) => new Promise((res) => socket.timeout(6000).emit(event, data, (err, r) => res(err ? { error: W.noAnswer } : r || {})));
  let toastTimer;
  function toast(msg, ms = 2600) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }
  const act = async (event, data) => { const r = await send(event, data); if (r.error) toast(r.error); return r; };

  socket.on('connect', async () => {
    document.getElementById('off').hidden = true;
    if (!me) return;
    const r = await send('join', { id: me, name: '' });
    if (!r.id) { me = null; S = null; render(); }
  });
  socket.on('disconnect', () => { document.getElementById('off').hidden = false; });
  socket.on('gone', () => { me = null; S = null; job = null; render(); });
  socket.on('job', (j) => { skew = j.now - Date.now(); if (!job || job.order !== j.order) { job = j; screen = ''; } render(); });
  // Until somebody has joined, this is all the server sends them
  socket.on('theme', ({ theme }) => { if (wear(theme) || !screen) render(); });
  socket.on('state', (s) => {
    wear(s.theme);
    S = s; skew = s.now - Date.now();
    // The server took the toy away: the kid left, or time ran out
    if (job && !shipping && (s.phase !== 'shift' || !s.job || s.job.order !== job.order)) job = null;
    if (s.notice && s.notice.id !== lastNotice) { lastNotice = s.notice.id; toast(s.notice.text, 4200); navigator.vibrate?.([80, 60, 160]); }
    render();
  });

  // Everything changes at once, except what somebody is halfway through typing
  let typed = null;
  function wear(name) {
    if (TH === Themes[name] || !Themes[name]) return false;
    TH = Themes[name]; W = TH.words.phone;
    document.title = TH.title; document.documentElement.dataset.theme = name;
    document.querySelector('meta[name=theme-color]').content = TH.bar;
    const box = $('#name, #toy');
    if (box) typed = { id: box.id, value: box.value, focus: document.activeElement === box, at: box.selectionStart };
    screen = '';
    return true;
  }
  function retype() {
    const box = typed && $('#' + typed.id);
    if (box) { box.value = typed.value; if (typed.focus) { box.focus(); box.setSelectionRange(typed.at, typed.at); } }
    typed = null;
  }

  function to(name, html, cls = '') {
    if (screen === name) return false;
    screen = name; app.className = cls; app.innerHTML = html;
    scrollTo(0, 0);
    return true;
  }
  const card = (inner, cls = '') => `<div class="shadow"><div class="card ${cls}">${inner}</div></div>`;
  function portrait() {
    const cv = $('#worker'); if (!cv || !S?.me) return;
    cv.width = 276; cv.height = 312;
    const x = cv.getContext('2d'); x.scale(276 / 92, 276 / 92);
    Paper.person(x, { x: 44, y: 101, s: .3, look: TH.cast.worker(S.me.n), mood: 'happy' });
  }

  function render() {
    if (!TH) return; // the server says how it looks as soon as we're connected
    build();
    if (typed) retype();
  }
  function build() {
    if (!S || !S.me) return joinScreen();
    if (S.phase === 'shift') return job ? workScreen() : binScreen();
    if (S.phase === 'lobby') return lobbyScreen();
    if (S.phase === 'gallery') return galleryScreen();
    if (S.phase === 'final') return finalScreen();
    waitScreen();
  }

  function joinScreen() {
    if (me) { to('wait-join', card('<h2 class="center">Clocking in…</h2>')); return; }
    if (!to('join', `<h1 class="center" style="margin-top:6vh">${TH.title}</h1>
      <form>${card(`<h2>${W.paperwork}</h2><p class="small" style="margin:6px 0 12px">Your name goes on everything you make. Choose wisely.</p>
      <input type="text" id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name" value="${esc(store.get(NAME))}">
      <p class="err" id="err"></p><button>Clock in</button>`)}</form>`)) return;
    $('form').onsubmit = async (e) => {
      e.preventDefault();
      const name = $('#name').value.trim();
      const r = await send('join', { name });
      if (r.id) { me = r.id; store.set(KEY, me); store.set(NAME, name); render(); } else if ($('#err')) $('#err').textContent = r.error;
    };
  }

  const EXAMPLES = ['A walrus with a jetpack', 'A grumpy waffle', 'A moose in high heels', 'A sandwich that fights back', 'A kazoo with hair', 'A goose with a briefcase'];
  function lobbyScreen() {
    if (to('lobby', `<div class="me"><div><p class="small">${W.you}</p><h1 id="hi"></h1></div><canvas id="worker" aria-hidden="true"></canvas></div>
      <form>${card(`<h2>Add a toy to the pile</h2><p class="small" style="margin:6px 0 10px">Keep it simple: one thing plus one twist. Someone has to draw it in a hurry.</p>
        <div class="row"><input type="text" id="toy" maxlength="60" autocomplete="off" enterkeyhint="send" aria-label="Toy idea" placeholder="${EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]}"><button>Add</button></div>
        <p class="small" id="count" style="margin-top:8px"></p>`)}</form>
      <div class="grow"></div>
      <div id="vip">${card('<button type="button" class="switch" role="switch" id="tts"><span><b>Talking voices</b><br><span class="small" id="ttsnote"></span></span><i></i></button><button type="button" class="switch" role="switch" id="xmas"><span><b>Christmas mode</b><br><span class="small" id="xmasnote"></span></span><i></i></button>')}
        <div style="height:12px"></div><button class="red" id="start"></button></div>
      <p class="center" id="wait"></p>`)) {
      $('form').onsubmit = async (e) => {
        e.preventDefault();
        const box = $('#toy'), text = box.value.trim(); if (!text) return;
        const r = await act('toy', { text });
        if (r.ok) { box.value = ''; box.placeholder = 'Another one!'; }
        box.focus();
      };
      $('#start').onclick = () => act('start');
      $('#tts').onclick = () => act('tts', { on: !S.tts });
      $('#xmas').onclick = () => act('theme', { theme: S.theme === 'christmas' ? 'classic' : 'christmas' });
      portrait();
    }
    const { vip, toys, name } = S.me, need = S.min - S.count;
    $('#hi').textContent = name;
    $('#count').textContent = toys ? `${toys} toy${toys === 1 ? '' : 's'} added. They'll all show up.` : 'Add as many as you like.';
    $('#vip').hidden = !vip;
    $('#tts').setAttribute('aria-checked', S.tts);
    $('#ttsnote').textContent = !S.tts ? 'Off. Everyone just babbles.' : S.voices === 0 ? 'This TV has no voices, so they babble.' : 'On. The TV reads everything out loud.';
    $('#xmas').setAttribute('aria-checked', S.theme === 'christmas');
    $('#xmasnote').textContent = S.theme === 'christmas' ? 'On. Santa runs the place.' : 'Off. Regular miserable factory.';
    $('#start').disabled = need > 0;
    $('#start').textContent = need > 0 ? W.need(need) : W.open;
    $('#wait').hidden = vip;
    $('#wait').textContent = W.here(S.count);
  }

  function waitScreen() {
    const intro = S.phase === 'intro', key = 'wait-' + S.phase + S.shift + S.me.vip;
    if (!to(key, `<div class="grow"></div>${card(`<h1>${esc(intro ? S.shiftName : 'Shift over!')}</h1><p style="margin-top:8px">${intro ? 'Look at the TV. Your bins open in a moment.' : W.over}</p>`, 'red center')}<div class="grow"></div>${intro && S.me.vip ? '<button id="go">Start the shift</button>' : ''}`)) return;
    if ($('#go')) $('#go').onclick = () => act('advance');
  }

  function binScreen() {
    if (to('bins', `<div class="row" style="justify-content:space-between"><h2 id="hi"></h2><p id="letters"></p></div>${['draw', 'paint', 'wrap'].map((s) => `<div class="shadow grow" style="display:flex"><button class="bin ${s}" data-s="${s}"><b>${TH.stations[s].name}</b><span></span><em></em><i class="wait"><i></i></i></button></div>`).join('')}`)) {
      app.querySelectorAll('.bin').forEach((b) => { b.onclick = async () => {
        b.disabled = true;
        const r = await act('claim', { station: b.dataset.s });
        if (r.job) { job = r.job; skew = job.now - Date.now(); screen = ''; navigator.vibrate?.(30); }
        render();
      }; });
    }
    $('#hi').textContent = 'Grab a job!';
    $('#letters').textContent = S.letters ? '' : W.closed;
    S.bins.forEach(({ station, count, open, arrived, expires }) => {
      const b = $(`.bin.${station}`);
      b.disabled = !open; b.classList.toggle('hot', count >= 5);
      b.dataset.from = open ? arrived : ''; b.dataset.to = open ? expires : '';
      b.querySelector('em').textContent = count;
      b.querySelector('span').textContent = count && !open ? 'You worked on ' + (count === 1 ? 'this one!' : 'these!') : !count ? 'Nothing here yet' : W.how[station];
    });
  }

  // How much patience the kid you'd get at each bin has left
  setInterval(() => {
    if (screen !== 'bins') return;
    app.querySelectorAll('.bin').forEach((b) => {
      const { from, to: end } = b.dataset, p = end ? Math.max(0, (end - now()) / (end - from)) : 0;
      b.querySelector('.wait').hidden = !end; b.querySelector('.wait i').style.transform = `scaleX(${p})`;
      b.classList.toggle('late', !!end && p < .25);
    });
  }, 250);
  // Shrink with the on-screen keyboard, so the picture and the box you're typing in both stay visible
  const tall = () => { document.documentElement.style.setProperty('--vh', (window.visualViewport?.height || innerHeight) + 'px'); if (app.classList.contains('work')) scrollTo(0, 0); };
  (window.visualViewport || window).addEventListener('resize', tall); tall();

  // ---------- working on a toy ----------
  function workScreen() {
    if (screen === 'work' + job.order) return;
    const mine = job, { station } = mine, draw = station === 'draw', wrap = station === 'wrap';
    const top = draw ? `<div class="big">${esc(mine.letter)}</div>` : `<canvas id="soggy" role="img" aria-label="${W.smudged}"></canvas>`;
    const tools = wrap ? '<input type="text" id="tag" maxlength="60" autocomplete="off" enterkeyhint="send" placeholder="It\'s a…" aria-label="Name this toy">'
      : draw ? `<div class="tools"><button data-t="thin" aria-label="Thin pen"><i class="dot" style="width:9px;height:9px"></i></button><button data-t="thick" aria-label="Thick pen"><i class="dot" style="width:22px;height:22px"></i></button><button data-t="erase">Eraser</button><button data-undo>Undo</button></div>`
        : `<div class="swatches">${Art.PALETTE.map((q, i) => `<button data-c="${i}" aria-label="Colour ${i + 1}" style="background:${q}"></button>`).join('')}</div>
           <div class="tools"><button data-t="fill">Bucket</button><button data-t="brush">Brush</button><button data-t="fat">Big brush</button><button data-t="erase">Eraser</button><button data-undo>Undo</button></div>`;
    const pad = '<div class="pad"><canvas width="1000" height="800"></canvas><div class="hurry"></div></div>', timer = '<div class="kid"><canvas width="168" height="168" aria-hidden="true"></canvas><div class="timer" role="img" aria-label="How long this kid will still wait"><div></div></div></div>', button = '<button class="ship red">Ship it!</button>';
    // The wrapper types above the picture, so the keyboard doesn't cover either
    to('work' + mine.order, wrap ? `<h2 class="center">What on earth is this?</h2>${timer}<div class="name">${tools}${button}</div>${pad}` : `${card(top, 'letter')}${timer}${pad}${tools}${button}`, 'work ' + station);

    const cv = $('.pad canvas'), x = cv.getContext('2d');
    const ops = station !== 'wrap' && Array.isArray(mine.draft) ? mine.draft : [];
    const sheet = Art.sheet(draw ? ops : mine.sketch, draw ? [] : wrap ? mine.paint : ops);
    const show = (l = 0, t = 0, r = 1000, b = 800) => {
      x.save(); x.beginPath(); x.rect(l, t, r - l, b - t); x.clip();
      x.fillStyle = '#FFFDF6'; x.fillRect(l, t, r - l, b - t); sheet.drawTo(x, 0, 0, 1000, 800); x.restore();
    };
    show();
    if (station === 'paint') {
      const s = $('#soggy'), fit = () => { const w = s.clientWidth || 300, r = Math.min(3, devicePixelRatio || 1); s.width = w * r; s.height = 72 * r; const q = s.getContext('2d'); q.scale(r, r); const len = mine.smudge.reduce((n, p) => n + (p.h || p.t.length), 0); const two = len > 26; Paper.smudged(q, mine.smudge, w / 2, two ? 31 : 45, two ? 26 : 30, two ? w * .8 : w - 10, TH.blot); };
      fit(); Paper.fonts.then(() => { if (job === mine) fit(); });
      addEventListener('resize', function again() { if (job === mine) fit(); else removeEventListener('resize', again); });
    }

    let dirty = false, cur = null, tool = draw ? 'thin' : 'fill', colour = 0;
    const work = () => (wrap ? $('#tag')?.value ?? '' : ops);
    if (!wrap) {
      const pick = () => { app.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === tool)); app.querySelectorAll('[data-c]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.c === colour)); };
      app.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { tool = b.dataset.t; pick(); }; });
      app.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { colour = +b.dataset.c; if (tool === 'erase') tool = 'fill'; pick(); }; });
      $('[data-undo]').onclick = () => { if (cur || !ops.length) return; ops.pop(); if (!sheet.back(station)) sheet.redo(station, ops); show(); dirty = true; };
      pick();
      const SIZE = { thin: 13, thick: 32, brush: 34, fat: 84, erase: draw ? 54 : 70 };
      // An Apple Pencil reports up to 240 points a second. They're only collected here, and drawn
      // once per screen refresh, touching just the part of the picture that changed.
      let box = null, drawn = 0, waiting = false, pen = false;
      const point = (e) => [Math.round((e.clientX - box.left) / box.width * 1000), Math.round((e.clientY - box.top) / box.height * 800)];
      const flush = () => {
        waiting = false;
        if (!cur || cur.op.p.length <= drawn) return;
        const { op } = cur, part = op.p.slice(Math.max(0, drawn - 2)), pad = op.w / 2 + 3;
        drawn = op.p.length;
        sheet.add(station, { ...op, p: part });
        let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
        for (let i = 0; i < part.length; i += 2) { l = Math.min(l, part[i]); r = Math.max(r, part[i]); t = Math.min(t, part[i + 1]); b = Math.max(b, part[i + 1]); }
        show(Math.floor(l - pad), Math.floor(t - pad), Math.ceil(r + pad), Math.ceil(b + pad));
      };
      const drop = () => { cur = null; if (!sheet.back(station)) sheet.redo(station, ops); show(); };
      cv.onpointerdown = (e) => {
        e.preventDefault();
        // With a pen in hand, a touch is a palm. A palm that landed first makes way for the pen.
        if (e.pointerType === 'pen') { pen = true; if (cur && cur.type !== 'pen') drop(); } else if (pen && e.pointerType === 'touch') return;
        if (cur || ops.length >= 400) return;
        box = cv.getBoundingClientRect();
        const [px, py] = point(e);
        sheet.mark(station);
        if (tool === 'fill') { const op = { k: 'f', c: colour, x: Math.max(0, Math.min(999, px)), y: Math.max(0, Math.min(799, py)) }; ops.push(op); sheet.add(station, op); show(); dirty = true; return; }
        try { cv.setPointerCapture(e.pointerId); } catch {}
        cur = { id: e.pointerId, type: e.pointerType, op: { k: 's', c: tool === 'erase' ? -1 : draw ? 0 : colour, w: SIZE[tool], p: [px, py] } };
        drawn = 0; flush();
      };
      cv.onpointermove = (e) => {
        if (!cur || e.pointerId !== cur.id) return;
        const { p } = cur.op, all = e.getCoalescedEvents?.() || [];
        for (const q of all.length ? all : [e]) {
          const [px, py] = point(q), n = p.length;
          if (Math.hypot(px - p[n - 2], py - p[n - 1]) >= 4) p.push(px, py);
        }
        if (!waiting) { waiting = true; requestAnimationFrame(flush); }
      };
      cv.onpointerup = cv.onpointercancel = (e) => {
        if (!cur || e.pointerId !== cur.id) return;
        const { op } = cur;
        cur = null; ops.push(op); dirty = true;
        // Draw the stroke again the way everyone else will see it: smooth, not in pieces
        if (sheet.back(station)) { sheet.mark(station); sheet.add(station, op); show(); }
      };
      // Keeps iPadOS from holding strokes back to see whether they're handwriting or a gesture
      for (const type of ['touchstart', 'touchmove']) cv.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    } else {
      const tag = $('#tag');
      if (typeof mine.draft === 'string') tag.value = mine.draft;
      tag.oninput = () => { dirty = true; };
      tag.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ship(); } };
      tag.focus();
    }

    let sent = false;
    async function ship() {
      if (sent || job !== mine) return;
      sent = shipping = true;
      if (cur) { ops.push(cur.op); cur = null; }
      const b = $('.ship'); if (b) { b.disabled = true; b.textContent = 'Shipping…'; }
      const r = await send('ship', { order: mine.order, work: work() });
      shipping = false;
      if (r.ok) toast(W.shipped[Math.floor(Math.random() * W.shipped.length)], 1100);
      else if (/No answer/.test(r.error)) { sent = false; if (b) { b.disabled = false; b.textContent = 'Ship it!'; } toast(r.error); return; }
      if (job === mine) job = null;
      render();
    }
    $('.ship').onclick = ship;

    // The only clock is the kid's patience, and it's shared with whoever has the toy next
    const bar = $('.timer'), fill = $('.timer div'), hurry = $('.hurry'), face = $('.kid canvas').getContext('2d'), look = TH.cast.kid(mine.look);
    let felt = '';
    let lastDraft = Date.now();
    (function tick() {
      if (job !== mine) return;
      const kid = mine.expires - now(), p = Math.max(0, Math.min(1, kid / (mine.expires - mine.arrived))), mood = p < .15 ? 'furious' : p < .36 ? 'angry' : 'normal';
      fill.style.transform = `scaleX(${p})`;
      bar.classList.toggle('low', p < .36);
      if (mood !== felt) { felt = mood; face.clearRect(0, 0, 168, 168); Paper.person(face, { x: 84, y: 236, s: .76, look, mood, open: mood === 'normal' ? 0 : 16 }); }
      hurry.textContent = kid < 10000 && kid > 0 ? `The kid leaves in ${Math.ceil(kid / 1000)}!` : '';
      if (dirty && !cur && Date.now() - lastDraft > 1500) { dirty = false; lastDraft = Date.now(); socket.emit('draft', { order: mine.order, work: work() }); }
      setTimeout(tick, 100);
    })();
  }

  // ---------- after a shift ----------
  function galleryScreen() {
    const { vip } = S.me;
    if (to('gallery' + vip, vip ? `${card("<h2>You're running the show</h2><p class=\"small\" style=\"margin-top:6px\">Nothing moves until you press the button.</p>")}<div class="grow"></div><button class="vip" id="next"></button><div class="grow"></div>` : `<div class="grow"></div>${card(`<h1>Look at the TV</h1><p style="margin-top:8px">${W.gallery}</p>`, 'center')}<div class="grow"></div>`)) {
      const b = $('#next');
      if (b) b.onclick = async () => { b.disabled = true; await act('advance', { step: S.step, stage: S.stage }); b.disabled = false; };
    }
    const b = $('#next'); if (!b) return;
    const next = S.stage === 'playing' ? 'Skip' : S.last ? (S.lastShift ? 'Final results' : 'Next shift') : S.nextType === 'toy' ? 'Next toy' : S.nextType === 'coal' ? W.duds : 'See the score';
    b.textContent = next; b.classList.toggle('red', S.stage === 'playing');
  }
  function finalScreen() {
    if (!to('final' + S.me.vip, `<div class="grow"></div>${card(`<p>Final score</p><h1 style="font-size:76px">${S.final.total < 0 ? '−' : ''}${Math.abs(S.final.total)}</h1><h2>${esc(S.final.title)}</h2>`, 'center')}<div class="grow"></div>${S.me.vip ? '<button id="again">Back to the lobby</button>' : `<p class="center">${W.again}</p>`}${PARTY.backButton()}`)) return;
    if ($('#again')) $('#again').onclick = () => act('lobby');
  }
  render();
})();
