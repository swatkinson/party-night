// Forgery's phone: what one player holds. It only ever knows its own frame (see lib/views.js). Each
// screen is built when its key changes, so typing and drawing survive every update from the server.
(() => {
  const { esc, face, draw, COLOURS, SIZES, stroke } = Look;
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const app = $('#app'), bar = $('#bar');
  const socket = PARTY.socket();
  const store = { get: (k) => { try { return localStorage.getItem('forgery-' + k); } catch { return null; } }, set: (k, v) => { try { if (v === null) localStorage.removeItem('forgery-' + k); else localStorage.setItem('forgery-' + k, v); } catch {} } };
  const art = {};
  let S = null, skew = 0, key = '', myId = store.get('player'), live = null, sel = null, menuOpen = false;
  const now = () => Date.now() + skew;
  const P = (n) => S.players.find((p) => p.n === n) || { name: '?', look: 0 };
  let toastT;
  const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); };
  const send = (event, data = {}) => new Promise((res) => socket.timeout(6000).emit(event, data, (e, r) => { r = e ? { error: 'No answer from the museum. Try again.' } : r || {}; if (r.error) toast(r.error); res(r); }));

  const join = (d) => new Promise((res) => socket.timeout(6000).emit('join', d, (e, r) => res(e ? { error: 'No answer. Try again.' } : r || {})));
  socket.on('connect', async () => {
    if (!myId) return render();
    const r = await join({ id: myId, name: store.get('name') || '', look: +store.get('look') });
    if (r.id) { myId = r.id; store.set('player', r.id); } else { myId = null; S = null; render(); }
  });
  socket.on('gone', () => { S = null; myId = null; store.set('player', null); render(); });
  socket.on('art', (a) => { Object.assign(art, a); paint(); });
  socket.on('state', (s) => { S = s; skew = s.now - Date.now(); if (s.me.look !== undefined) store.set('look', s.me.look); render(); });
  // A phone that slept may think it's still connected
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket.connected) socket.connect(); });

  const paint = () => $$('canvas[data-art]').forEach((c) => { if (art[c.dataset.art]) draw(c, art[c.dataset.art]); });
  function to(k, html, setup) {
    if (key === k) return false;
    key = k; live = null;
    app.innerHTML = html;
    scrollTo(0, 0);
    paint();
    if (setup) setup();
    return true;
  }
  const wait = (h, p, more = '') => `<div class="mid"><h1>${h}</h1><p>${p}</p>${more}</div>`;
  const REACT = ['Ha!', 'Gasp', 'Bravo', 'Liar!', 'No…', 'Same'];
  const reacts = `<div class="reacts">${REACT.map((r, i) => `<button data-r="${i}">${r}</button>`).join('')}</div>`;
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) socket.emit('react', { r: +b.dataset.r }); });
  const plate = (q, who) => `<div class="plate"><small>${who ? `The ${esc(who)} Collection` : 'The Master Forgery'}</small><b>${esc(q)}</b></div>`;
  const busy = () => { const w = S.players.filter((p) => p.busy && p.n !== S.me.n); return w.length ? `<p class="muted">Still ${S.phase === 'create' ? 'at work' : 'deciding'}:</p><div class="who">${w.map((p) => `<span class="p">${face(p)}${esc(p.name)}</span>`).join('')}</div>` : ''; };
  const set = (q, html) => { const e = $(q); if (e && e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } };

  // ---------- header and menu ----------
  function header() {
    const { me } = S;
    set('#bar', me.audience ? `<b>${esc(me.name)}</b><span class="muted">visitor</span><button data-m aria-label="Menu">⋯</button>` : `${face(me)}<b>${esc(me.name)}${me.vip ? ' · VIP' : ''}</b><span class="pts">${me.score}</span><button data-m aria-label="Menu">⋯</button>`);
    const b = $('[data-m]', bar); if (b) b.onclick = menu;
  }
  function menu() {
    if (menuOpen) return;
    menuOpen = true;
    const m = document.createElement('div'); m.className = 'menu';
    const mid = !['lobby', 'final'].includes(S.phase);
    m.innerHTML = `${S.me.vip && mid ? '<button class="btn plain" data-end>End the game now</button>' : ''}<button class="btn plain" data-leave>Leave the game</button><button class="btn" data-x>Back</button>`;
    document.body.append(m);
    const close = () => { m.remove(); menuOpen = false; };
    const sure = (b, text, fn) => { if (!b) return; b.onclick = () => { if (b.dataset.sure) { fn(); close(); } else { b.dataset.sure = 1; b.textContent = text; } }; };
    $('[data-x]', m).onclick = close;
    m.onclick = (e) => { if (e.target === m) close(); };
    sure($('[data-end]', m), 'Tap again to end it for everyone', () => send('endGame'));
    sure($('[data-leave]', m), 'Tap again to leave', async () => { await send('leave'); myId = null; S = null; store.set('player', null); render(); });
  }

  // ---------- screens ----------
  function render() {
    if (!S || !S.me) return joinScreen();
    header();
    if (S.me.audience) return visitor();
    (SCREENS[S.phase] || (() => {}))();
  }
  function joinScreen() {
    bar.innerHTML = ''; delete bar.dataset.h;
    to('join', `<div class="mid"><h1 class="logo">Forgery</h1><p>Tonight's exhibition is your friends. Some of it is real.</p>
      <form style="width:100%;display:grid;gap:12px"><input id="name" maxlength="14" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Your name" aria-label="Your name"><button class="btn">Enter the museum</button><p class="err" role="alert"></p></form></div>`, () => {
      $('#name').value = store.get('name') || '';
      $('form').onsubmit = async (e) => {
        e.preventDefault();
        const name = $('#name').value, look = store.get('look');
        const r = await join({ name, look: look === null ? undefined : +look });
        if (r.id) { myId = r.id; store.set('player', r.id); store.set('name', name.trim()); } else if ($('.err')) $('.err').textContent = r.error;
      };
    });
  }
  function visitor() {
    if (S.phase === 'final') return SCREENS.final();
    to('visitor' + S.me.full, wait(S.me.full ? 'The guest list is full' : 'You\'re a visitor', S.me.full ? 'You can watch and react. If someone leaves, you can join the next game.' : 'A game is on. Watch, react, and you\'ll be on the wall in the next one.', reacts));
  }

  const SCREENS = {
    lobby() {
      const { me } = S, vip = me.vip;
      to('lobby' + vip, `<div style="display:flex;align-items:center;gap:16px"><button id="look" style="background:none;padding:0" aria-label="Change portrait"></button><div><h1>You're on the wall</h1><p class="muted" style="font-size:18px">Tap your portrait to change it.</p></div></div>
        ${vip ? '<div class="card"><h2>You\'re the VIP</h2><div class="seg" id="len"><button data-v="full">Full (~30 min)</button><button data-v="quick">Quick, no drawing</button></div><div class="seg" id="more"><button data-v="">Normal time</button><button data-v="1">Longer to write</button></div><button class="btn" id="start"></button></div>' : '<p class="muted" id="waits"></p>'}
        <div class="card"><h2>Add a question</h2><p class="muted" style="font-size:17px">It's saved for this TV, so it can turn up tonight or another night. You'll never get your own.</p>
          <div class="seg" id="kind"><button data-v="collection" aria-pressed="true">Answer in words</button><button data-v="sketchbook" aria-pressed="false">Draw it</button></div>
          <textarea id="q" rows="3" maxlength="100" aria-label="Your question"></textarea>
          <div class="btns"><button class="btn plain" id="ins">Insert name</button><button class="btn" id="add">Add</button></div>
          <p class="muted" id="n" style="font-size:17px"></p></div><div id="lib"></div>`, () => {
        let kind = 'collection';
        const q = $('#q'), hint = () => { q.placeholder = kind === 'collection' ? 'What would {name} never eat again?' : 'Draw {name} on a horse'; };
        hint();
        $$('#kind button').forEach((b) => { b.onclick = () => { kind = b.dataset.v; $$('#kind button').forEach((x) => x.setAttribute('aria-pressed', x === b)); hint(); }; });
        $('#look').onclick = () => send('look');
        $('#ins').onclick = () => { const a = q.selectionStart ?? q.value.length; if (q.value.length > 94) return; q.setRangeText('{name}', a, q.selectionEnd ?? a, 'end'); q.focus(); };
        $('#add').onclick = async () => { const r = await send('addq', { round: kind, q: q.value }); if (r.ok) { q.value = ''; toast('In the question box'); } };
        if (vip) {
          $('#start').onclick = () => send('start');
          $$('#len button').forEach((b) => { b.onclick = () => send('settings', { length: b.dataset.v }); });
          $$('#more button').forEach((b) => { b.onclick = () => send('settings', { more: !!b.dataset.v }); });
        }
      });
      set('#look', face(me, 'big'));
      $('#n').textContent = S.questions ? `${S.questions} in the question box` : 'The question box is empty';
      if (vip) {
        const short = S.min - S.players.filter((p) => p.on).length, b = $('#start');
        b.disabled = short > 0; b.textContent = short > 0 ? `${short} more to start` : "Everyone's here, open the museum";
        $$('#len button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === S.settings.length));
        $$('#more button').forEach((x) => x.setAttribute('aria-pressed', !!x.dataset.v === S.settings.more));
        const list = S.library || [];
        set('#lib', list.length ? `<div class="card"><h2>The question box</h2><ul class="qs">${list.map((x) => `<li><span>${esc(x.q)} <i class="muted">${esc(x.by)}</i></span><button data-del="${esc(x.id)}">Delete</button></li>`).join('')}</ul></div>` : '');
        $$('[data-del]').forEach((x) => { x.onclick = () => send('delq', { id: x.dataset.del }); });
      } else { const v = S.players.find((p) => p.vip); $('#waits').textContent = `${v ? v.name : 'The VIP'} opens the museum when everyone's here.`; }
    },
    tutorial() { to('tut' + S.me.vip, wait('Look at the TV', 'Here\'s how it works.', skip()), skipOn); },
    intro() { to('intro' + S.round + S.me.vip, wait('Look at the TV', { collection: 'The Collection is about to open.', sketchbook: 'Time to draw.', master: 'The final exhibition.' }[S.round], skip('Start now')), skipOn); },
    commission() {
      const { ex } = S;
      if (!ex.mine) return to('com' + ex.key, wait(`${esc(P(ex.artist).name)} is next`, 'They\'re picking a question. Get ready to think like them.'));
      to('mycom' + ex.key + ex.swaps, `<div class="mid"><p class="role"><b>You're the artist.</b> You'll answer this honestly:</p><div style="width:100%">${plate(ex.q, S.me.name)}</div><p class="time"></p></div>
        <div class="btns"><button class="btn plain" id="swap" ${ex.swaps ? '' : 'disabled'}>Swap (${ex.swaps} left)</button><button class="btn" id="hang">Hang it</button></div>`, () => {
        $('#swap').onclick = () => send('swap'); $('#hang').onclick = () => send('accept');
      });
    },
    create() {
      const w = S.master || S.ex, who = S.ex && P(S.ex.artist).name;
      if (w.done) {
        to('done' + w.key, `${wait('Handed in', S.ex && !S.ex.mine ? 'Your forgery is drying.' : 'The curator has it.', '<div id="busy" style="display:grid;gap:10px"></div>')}${skipQ()}`, skipQOn);
        return set('#busy', busy());
      }
      const role = S.master ? 'Answer honestly. Everyone will guess who wrote what.' : S.ex.mine ? '<b>Tell the truth.</b> Everyone else is faking it.' : `<b>Forge it.</b> What would ${esc(who)} really ${S.ex.kind === 'art' ? 'draw' : 'say'}?`;
      const isArt = S.ex?.kind === 'art';
      to('create' + w.key, `${plate(w.q, who)}<p class="role">${role}</p>${isArt ? easel() : '<textarea class="hand" id="a" maxlength="60" rows="3" enterkeyhint="done" autocomplete="off" aria-label="Your answer"></textarea><p class="count"></p>'}<p class="time"></p><button class="btn" id="hand">Hand it in</button>${skipQ()}`, () => {
        skipQOn();
        live = isArt ? drawing(w.key) : writing(w.key);
        $('#hand').onclick = async () => { const b = $('#hand'); b.disabled = true; const r = await send('submit', { key: w.key, value: live.value() }); if (r.ok) store.set('draft', null); else if ($('#hand') === b) b.disabled = false; };
      });
    },
    curate() { to('curate', wait('Look at the TV', 'The pictures are going up.')); },
    stolen() { to('stolen' + S.me.next, `${wait('Stolen!', 'There was no real answer to hang, so the museum moves on.')}${S.me.next ? '<button class="btn" data-next>Next exhibit</button>' : ''}`, nextOn); },
    hang() { to('hang' + S.ex.key, wait(S.ex.mine ? 'Keep a straight face' : 'Look at the TV', S.ex.mine ? 'Your answer is up there with the fakes. Give nothing away.' : 'Read them all before you choose.')); },
    vote() {
      const { ex } = S;
      if (ex.knew) return to('knew' + ex.key, wait('You know them too well', `You forged the actual truth, so your vote is already in. Say nothing until the reveal.`));
      if (ex.vote) { to('voted' + ex.key, `${wait(ex.mine ? 'Noted' : 'Your vote is in', ex.mine ? 'Its forger gets a ribbon. Keep a straight face.' : 'Watch their face.', '<div id="busy" style="display:grid;gap:10px"></div>')}${extend(ex)}`, extendOn); return set('#busy', busy()); }
      to('vote' + ex.key, `${plate(ex.q, P(ex.artist).name)}<p class="role">${ex.mine ? '<b>Pick your favourite fake:</b> the one you wish you\'d said.' : `Which one is <b>really</b> ${esc(P(ex.artist).name)}?`}</p>${frames(ex.frames, ex.own)}
        <div class="sticky"><div class="clockrow"><p class="time"></p>${extend(ex, true)}</div><button class="btn" id="cast" disabled>Pick a frame</button></div>`, () => {
        extendOn(); sel = null;
        $$('.pick').forEach((b) => { b.onclick = () => { sel = b.dataset.f; $$('.pick').forEach((x) => x.classList.toggle('sel', x === b)); const c = $('#cast'); c.disabled = false; c.textContent = ex.mine ? 'This is my favourite' : 'This is the real one'; }; });
        $('#cast').onclick = () => send(ex.mine ? 'favourite' : 'vote', { frame: sel });
      });
    },
    reveal() { to('reveal' + S.ex.key, wait('Look at the TV', 'The knife is coming out.', reacts)); },
    talk() {
      const { ex, me } = S, WHY = { found: 'You found the truth', fooled: 'People you fooled', artist: 'People who found yours', favourite: 'Artist\'s favourite fake', knew: 'You know them too well' };
      to('talk' + ex.key + me.next, `<div class="mid"><h1>${ex.mine ? 'Explain yourself' : `Ask ${esc(P(ex.artist).name)} about it`}</h1><div class="pts-list card">${ex.points.length ? ex.points.map((p) => `<div><span>${WHY[p.why]}</span><b>+${p.pts}</b></div>`).join('') : '<div><span>Nothing this time</span><b>0</b></div>'}</div>${reacts}</div>${me.next ? '<button class="btn" data-next>Next exhibit</button><p class="muted" style="text-align:center;font-size:17px">Take your time. Nothing moves until you tap it.</p>' : ''}`, nextOn);
    },
    match() {
      const m = S.master;
      if (m.done) { to('mdone' + m.key, `${wait('Matches in', 'The authors are about to step into the light.', '<div id="busy" style="display:grid;gap:10px"></div>')}${extend(m)}`, extendOn); return set('#busy', busy()); }
      if (to('match' + m.key, `${plate(m.q)}<p class="role">Tap an answer, then tap who wrote it.</p><div id="rows" class="wallist"></div><div class="sticky"><div id="faces"></div><div class="clockrow"><p class="time"></p>${extend(m, true)}</div><button class="btn" id="cast">Hand in my matches</button></div>`, () => { extendOn(); $('#cast').onclick = () => send('matchDone'); })) sel = m.frames.find((f) => f.id !== m.own)?.id || null;
      matchRows();
    },
    unveil() { const m = S.master, b = S.me.vip && m.shown; to('unveil' + S.seq, `${wait('Look at the TV', m.shown ? 'Well, well.' : 'Who could it be?', reacts)}${b ? `<button class="btn" data-next>${m.last ? 'To the main hall' : 'Next'}</button>` : ''}`, nextOn); },
    final() {
      const { final: F, me } = S, rank = [...S.players].sort((a, b) => b.score - a.score);
      to('final' + me.vip + (S.players.map((p) => p.n)), `<div style="text-align:center;display:grid;gap:8px;justify-items:center">${me.n ? face(me, 'big') : ''}<h1>${F.winners.includes(me.n) ? 'You hang in the main hall' : esc(F.winners.map((n) => P(n).name).join(' & ')) + ' hangs in the main hall'}</h1></div>
        <div class="pts-list card">${rank.map((p) => `<div><span>${rank.findIndex((x) => x.score === p.score) + 1}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join('')}</div>
        ${me.vip ? '<button class="btn" id="again">Play again</button>' : '<p class="muted" style="text-align:center">The VIP can start another game.</p>'}
        ${PARTY.backButton()}
        ${S.catalogue.length ? '<h2 style="margin-top:12px">The catalogue</h2>' : ''}${S.catalogue.map((c) => `<div class="item"><p>${esc(c.q)}</p>${c.art ? `<canvas width="600" height="480" data-art="${esc(c.art)}"></canvas>` : `<div class="hand">${esc(c.value)}</div>`}<b>${esc(P(c.n).name)}</b></div>`).join('')}`, () => { const b = $('#again'); if (b) b.onclick = () => send('lobby'); });
    },
  };
  const skip = (t = 'Skip') => (S.me.vip ? `<button class="btn plain" data-next>${t}</button>` : '');
  const nextOn = () => { const b = $('[data-next]'); if (b) b.onclick = async () => { b.disabled = true; await send('next', { seq: S.seq }); b.disabled = false; }; };
  const skipOn = nextOn;
  const skipQ = () => (S.master && S.me.vip ? '<button class="btn plain" id="skipq">Nobody likes this one, skip it</button>' : '');
  const skipQOn = () => { const b = $('#skipq'); if (b) b.onclick = () => send('skipQuestion'); };
  const extend = (w, small) => (S.me.vip && w.more ? `<button class="btn plain ${small ? 'small' : ''}" data-ext>${small ? '+15 seconds' : 'Give everyone 15 more seconds'}</button>` : '');
  const extendOn = () => { const b = $('[data-ext]'); if (b) b.onclick = async () => { const r = await send('extend'); if (r.ok) b.remove(); }; };
  const frames = (list, own) => `<div class="wallist ${list[0].art ? 'arts' : ''}">${list.map((f, i) => `<button class="pick" data-f="${esc(f.id)}" ${f.id === own ? 'disabled' : ''}><span class="l">${'ABCDEFGH'[i]}</span>${f.art ? `<canvas width="400" height="320" data-art="${esc(f.id)}"></canvas>` : `<span class="hand">${esc(f.text)}</span>`}${f.id === own ? '<em>yours</em>' : ''}</button>`).join('')}</div>`;

  function matchRows() {
    const m = S.master;
    set('#rows', m.frames.map((f, i) => { const g = m.guesses[f.id], own = f.id === m.own; return `<button class="pick ${sel === f.id ? 'sel' : ''}" data-f="${esc(f.id)}" ${own ? 'disabled' : ''}><span class="l">${'ABCDEFGH'[i]}</span><span class="hand">${esc(f.text)}</span>${g ? face(P(g)) : '<em>who?</em>'}</button>`; }).join(''));
    const used = Object.values(m.guesses);
    set('#faces', `<div class="faces" style="--n:${Math.max(4, m.faces.length - m.faces.includes(S.me.n))}">${m.faces.filter((n) => n !== S.me.n).map((n) => `<button data-n="${n}" class="${used.includes(n) ? 'used' : ''}">${face(P(n))}<span>${esc(P(n).name)}</span></button>`).join('')}</div>`);
    $$('#rows .pick').forEach((b) => { b.onclick = () => { sel = b.dataset.f; matchRows(); }; });
    $$('#faces button').forEach((b) => { b.onclick = async () => {
      if (!sel) return toast('Tap an answer first');
      const f = sel, n = +b.dataset.n;
      for (const k of Object.keys(m.guesses)) if (m.guesses[k] === n) delete m.guesses[k];
      m.guesses[f] = n;
      sel = m.frames.find((x) => x.id !== m.own && !m.guesses[x.id])?.id || null; // on to the next empty one
      matchRows();
      await send('match', { frame: f, n });
    }; });
    $('#cast').disabled = m.frames.some((f) => !m.guesses[f.id]);
  }

  // ---------- writing and drawing: kept on this phone too, so a reload loses nothing ----------
  const saved = (k) => { try { const d = JSON.parse(store.get('draft')); return d && d.key === k ? d.value : null; } catch { return null; } };
  function keeper(k, value) {
    let t = null;
    const flush = () => { clearTimeout(t); t = null; store.set('draft', JSON.stringify({ key: k, value: value() })); socket.emit('draft', { key: k, value: value() }); };
    return { flush, touch: () => { if (!t) t = setTimeout(flush, 400); } };
  }
  function writing(k) {
    const a = $('#a'), count = () => { $('.count').textContent = `${a.value.length}/60`; };
    const keep = keeper(k, () => a.value);
    a.value = saved(k) || '';
    a.oninput = () => { count(); keep.touch(); };
    a.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#hand').click(); } };
    count(); a.focus();
    if (a.value) keep.touch();
    return { value: () => a.value, flush: keep.flush };
  }
  const easel = () => `<div class="pad"><canvas width="1000" height="800"></canvas></div>
    <div class="tools">${COLOURS.map((c, i) => `<button data-c="${i}" aria-label="${['Black', 'Red', 'Blue', 'Green', 'Yellow', 'Brown'][i]}"><i style="background:${c};width:28px;height:28px;border:2px solid var(--cream)"></i></button>`).join('')}</div>
    <div class="tools"><button data-w="0" aria-label="Thin brush"><i style="width:9px;height:9px"></i></button><button data-w="1" aria-label="Thick brush"><i style="width:25px;height:25px"></i></button><button data-undo>Undo</button><button data-clear>Clear</button></div>`;
  function drawing(k) {
    const cv = $('.pad canvas'), x = cv.getContext('2d');
    let list = saved(k), cur = null, box, c = 0, w = 0, cleared = null, points = 0;
    if (!Array.isArray(list)) list = [];
    const keep = keeper(k, () => list);
    const all = () => { draw(cv, list); points = Look.length(list); };
    all();
    const press = () => { $$('[data-c]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.c === c)); $$('[data-w]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.w === w)); };
    $$('[data-c]').forEach((b) => { b.onclick = () => { c = +b.dataset.c; press(); }; });
    $$('[data-w]').forEach((b) => { b.onclick = () => { w = +b.dataset.w; press(); }; });
    press();
    // Undo also brings back a cleared drawing
    $('[data-undo]').onclick = () => { if (cur) return; if (!list.length && cleared) { list = cleared; cleared = null; } else list.pop(); all(); keep.touch(); };
    $('[data-clear]').onclick = () => { if (cur || !list.length) return; cleared = list; list = []; all(); keep.touch(); };
    const at = (e) => [Math.max(0, Math.min(1000, Math.round((e.clientX - box.left) / box.width * 1000))), Math.max(0, Math.min(800, Math.round((e.clientY - box.top) / box.height * 800)))];
    cv.onpointerdown = (e) => {
      e.preventDefault();
      if (cur) return;
      if (list.length >= 300 || points >= 13900) return toast('The canvas is full');
      box = cv.getBoundingClientRect();
      try { cv.setPointerCapture(e.pointerId); } catch {}
      cur = { id: e.pointerId, s: { c, w, p: at(e) } };
      x.setTransform(1, 0, 0, 1, 0, 0); stroke(x, cur.s);
    };
    cv.onpointermove = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      const { p } = cur.s, from = Math.max(0, p.length - 2), more = e.getCoalescedEvents?.() || [];
      for (const q of more.length ? more : [e]) { const [a, b] = at(q); if (Math.hypot(a - p[p.length - 2], b - p[p.length - 1]) >= 5 && points + p.length < 14000) p.push(a, b); }
      x.setTransform(1, 0, 0, 1, 0, 0);
      if (p.length - from > 2) stroke(x, { ...cur.s, p: p.slice(from) });
    };
    cv.onpointerup = cv.onpointercancel = (e) => { if (!cur || e.pointerId !== cur.id) return; list.push(cur.s); cur = null; all(); keep.touch(); };
    for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    if (list.length) keep.touch();
    return { value: () => { if (cur) { list.push(cur.s); cur = null; } return list; }, flush: () => { if (cur) { list.push(cur.s); cur = null; } keep.flush(); } };
  }

  let flushed = '';
  setInterval(() => {
    const t = $('.time'); if (!S || !S.ends || !t) return;
    const left = S.ends - now(), s = Math.max(0, Math.ceil(left / 1000));
    t.textContent = S.ex?.extended && S.phase === 'create' && S.ex.mine ? `Anything! ${s}` : s; t.classList.toggle('low', s <= 10);
    // Just before time's up, hand over whatever's on the phone
    if (live && left < 150 && flushed !== key + S.ends) { flushed = key + S.ends; live.flush(); }
  }, 100);
  render();
})();
