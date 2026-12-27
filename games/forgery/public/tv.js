// Forgery's TV: the museum. It shows what the server sends and never decides anything. Each scene is
// built once, when its key changes; `patch` then updates it. The reveal follows the server's steps:
// each has a pause (lights down, a spotlight wandering) and then its moment.
(() => {
  const { esc, face, portrait, draw, length, fit } = Look;
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const stage = $('#stage'), scene = $('#scene'), dark = $('#dark'), strip = $('#strip'), over = $('#over');
  const socket = PARTY.socket();
  const art = {}; // frame id → strokes
  let S = null, skew = 0, key = '', timers = [], done = 0, holdScores = false, scores = {}, roaming = null, finalSkip = 0;
  const now = () => Date.now() + skew;
  const later = (fn, ms) => timers.push(setTimeout(fn, Math.max(0, ms)));
  const P = (n) => S.players.find((p) => p.n === n) || { name: '?', look: 0 };
  const names = (ns) => { const a = ns.map((n) => P(n).name); return a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1]; };
  const poss = (n) => `${n}${/s$/i.test(n) ? "'" : "'s"}`;

  const size = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', size); size();

  // The TV's own random id: its players' questions are filed under it, for this TV only
  let tvId = '';
  try { tvId = localStorage.getItem('forgery-tv') || ''; } catch {}
  if (!/^[a-z0-9]{32}$/.test(tvId)) {
    tvId = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
    try { localStorage.setItem('forgery-tv', tvId); } catch {}
  }
  socket.on('connect', () => socket.emit('tv:hello', { library: tvId }));
  socket.on('art', (a) => { Object.assign(art, a); $$('canvas[data-art]').forEach(paint); });
  socket.on('state', (s) => { S = s; skew = s.now - Date.now(); render(); });
  socket.on('react', ({ r, name }) => {
    const e = document.createElement('div');
    e.className = 'react'; e.style.left = 80 + Math.random() * 1240 + 'px'; e.style.setProperty('--r', Math.random() * 24 - 12 + 'deg');
    e.innerHTML = `${['Ha!', 'Gasp', 'Bravo', 'Liar!', 'No…', 'Same'][r]}<small>${esc(name)}</small>`;
    $('#reacts').append(e); Sound.react(); setTimeout(() => e.remove(), 3400);
  });

  // ---------- controls ----------
  const go = (e, d) => socket.emit(e, d);
  function advance() {
    if (!S) return;
    if (S.phase === 'lobby') go('start');
    else if (S.phase === 'final') { if (finalStage().type !== 'catalogue') { finalSkip++; render(); } else go('lobby'); } else go('next', { seq: S.seq });
  }
  const unlock = () => { Sound.init(); $('#sound').hidden = true; };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { e.preventDefault(); advance(); }
    if (k === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
    if (k === 'm') Sound.mute();
    if (k === 'l') toggle('length');
    if (k === 't') toggle('more');
    if (k === 'q' && S?.phase === 'lobby') box();
    if (k === 'escape') over.innerHTML = '';
  });
  const toggle = (what) => S?.phase === 'lobby' && go('settings', what === 'length' ? { length: S.settings.length === 'full' ? 'quick' : 'full' } : { more: !S.settings.more });
  // Player-written questions, to delete with a mouse
  function box() {
    if (over.innerHTML) { over.innerHTML = ''; return; }
    socket.emit('library', {}, (r) => {
      const list = r.list || [];
      over.innerHTML = `<div class="panel"><h2 class="caps">The question box</h2><p>${list.length ? 'Questions your players wrote. They come back in future games on this TV.' : 'Nobody has written a question yet. Players can add some from their phones.'}</p><ul>${list.map((q) => `<li><span>${esc(q.q)} <i>(${esc(q.by)})</i></span><button data-id="${esc(q.id)}">Delete</button></li>`).join('')}</ul><button data-x>Close</button></div>`;
      $('[data-x]', over).onclick = () => { over.innerHTML = ''; };
      $$('[data-id]', over).forEach((b) => { b.onclick = () => { go('delq', { id: b.dataset.id }); b.closest('li').remove(); }; });
    });
  }

  // ---------- pieces ----------
  function paint(cv) { const a = art[cv.dataset.art]; if (a) draw(cv, a); }
  const sheet = (f) => `<div class="sheet">${f.art ? `<canvas width="800" height="640" data-art="${f.id}"></canvas>` : `<div class="hand">${esc(f.text)}</div>`}</div>`;
  const frameHtml = (f, tag, style, cls = '') => `<div class="frame ${cls}" data-f="${f.id || ''}" style="${style}"><div class="inner"><div class="under"></div>${sheet(f)}</div>${tag ? `<div class="tag">${tag}</div>` : ''}</div>`;
  // Frames as big as the wall allows, in one or two rows
  function layout(n, isArt) {
    const rows = n <= 3 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
    const h = rows.length === 1 ? 400 : 212, gap = 46, cols = rows[0];
    let w = isArt ? (h - 34) * 1.25 + 34 : Math.min(rows.length === 1 ? 470 : 520, (1500 - gap * (cols - 1)) / cols);
    const out = [];
    rows.forEach((c, r) => { const x0 = 800 - (c * w + (c - 1) * gap) / 2, y = rows.length === 1 ? 240 : 188 + r * (h + 60); for (let i = 0; i < c; i++) out.push([x0 + i * (w + gap), y, w, h]); });
    return out;
  }
  const wall = (frames, cls = '') => { const l = layout(frames.length, frames[0]?.art); return frames.map((f, i) => frameHtml(f, 'ABCDEFGH'[i], `left:${l[i][0]}px;top:${l[i][1]}px;width:${l[i][2]}px;height:${l[i][3]}px`, cls)).join(''); };
  const el = (id) => $(`.frame[data-f="${id}"]`, scene);
  const fitAll = () => { $$('.sheet .hand', scene).forEach((h) => { const b = h.clientHeight; fit(h, b > 380 ? 110 : b > 300 ? 74 : 58, 20); }); $$('canvas[data-art]', scene).forEach(paint); };
  const plaque = (q, who) => `<div class="plaque"><div class="caps">${who ? `The ${esc(who)} Collection` : 'The Master Forgery'}</div><div class="q">${esc(q)}</div></div>`;
  function head(html) { const h = $('.head', scene); if (h && h.dataset.h !== html) { h.dataset.h = html; h.innerHTML = `<div>${html}</div>`; const p = $('.plaque .q', h); if (p) while (p.offsetHeight > 102 && parseFloat(getComputedStyle(p).fontSize) > 26) p.style.fontSize = parseFloat(getComputedStyle(p).fontSize) - 2 + 'px'; } }
  const clock = '<div class="clock" hidden></div>';
  const rope = `<svg class="rope" viewBox="0 0 1600 210">${[250, 800, 1350].map((x) => `<g><rect x="${x - 7}" y="42" width="14" height="150" fill="url(#br)"/><circle cx="${x}" cy="34" r="17" fill="url(#br)"/><ellipse cx="${x}" cy="196" rx="44" ry="11" fill="#8a5f1c"/><ellipse cx="${x}" cy="192" rx="40" ry="9" fill="url(#br)"/></g>`).join('')}<defs><linearGradient id="br"><stop stop-color="#8a5f1c"/><stop offset=".4" stop-color="#f6dd92"/><stop offset="1" stop-color="#8a5f1c"/></linearGradient></defs>${[[-300, 250], [250, 800], [800, 1350], [1350, 1900]].map(([a, b]) => `<path d="M${a + 8} 62 Q${(a + b) / 2} 210 ${b - 8} 62" fill="none" stroke="#4e0f16" stroke-width="24" stroke-linecap="round"/><path d="M${a + 8} 58 Q${(a + b) / 2} 204 ${b - 8} 58" fill="none" stroke="#9c2733" stroke-width="15" stroke-linecap="round"/>`).join('')}</svg>`;
  const rosette = '<svg class="rosette" viewBox="0 0 100 140"><path d="M36 74 L24 136 L42 122 L52 138 L56 78Z M64 74 L78 134 L62 122 L52 138 L46 78Z" fill="#7c1d26"/>' + Array.from({ length: 14 }, (_, i) => `<ellipse cx="50" cy="16" rx="11" ry="16" fill="${i % 2 ? '#a92f2a' : '#c4453d'}" transform="rotate(${i * 360 / 14} 50 48)"/>`).join('') + '<circle cx="50" cy="48" r="25" fill="#e2bf62" stroke="#8a5f1c" stroke-width="3"/><path d="M50 32 l5 10 11 1 -8 8 2 11 -10 -5 -10 5 2 -11 -8 -8 11 -1z" fill="#7c1d26"/></svg>';

  // ---------- lights ----------
  function light(id, all) {
    dark.className = 'dark on' + (all ? ' all' : '');
    const f = id && el(id);
    if (f) dark.style.transform = `translate(${f.offsetLeft + f.offsetWidth / 2 - 800}px, ${f.offsetTop + f.offsetHeight / 2 - 450}px)`;
  }
  const lights = () => { dark.className = 'dark'; clearInterval(roaming); roaming = null; };
  // The spotlight wanders over whatever still hangs, so nobody knows who's next
  function roam(ids) {
    clearInterval(roaming);
    let last = null;
    const step = () => { const next = ids.filter((i) => i !== last); last = next[Math.floor(Math.random() * next.length)] || ids[0]; light(last); };
    step(); roaming = setInterval(step, 950);
  }

  // ---------- the strip ----------
  function people() {
    const show = !['lobby', 'tutorial', 'intro', 'final'].includes(S.phase) || (S.phase === 'final' && finalStage().type === 'catalogue');
    strip.classList.toggle('off', !show);
    for (const e of $$('.sitter', strip)) if (!S.players.some((p) => p.n === +e.dataset.n)) e.remove();
    for (const p of S.players) {
      let e = $(`.sitter[data-n="${p.n}"]`, strip);
      if (!e || e.dataset.look !== String(p.look)) {
        const fresh = document.createElement('div');
        fresh.className = 'sitter'; fresh.dataset.n = p.n; fresh.dataset.look = p.look;
        fresh.innerHTML = `${face(p)}<div><div class="n"></div><div class="s"></div><div class="w"></div></div>`;
        if (e) e.replaceWith(fresh); else strip.append(fresh);
        e = fresh;
      }
      if (!holdScores) scores[p.n] = p.score;
      $('.n', e).textContent = p.name; $('.n', e).style.fontSize = Math.max(17, Math.min(25, 215 / p.name.length)) + 'px';
      $('.s', e).textContent = scores[p.n] ?? 0;
      const artist = S.ex?.artist === p.n, waits = ['create', 'vote', 'match'].includes(S.phase);
      const w = p.away ? 'away' : waits ? (p.busy ? { create: artist ? 'thinking…' : S.ex ? 'forging…' : 'writing…', vote: artist ? 'judging fakes…' : 'deciding…', match: 'matching…' }[S.phase] : { create: 'done', vote: artist ? 'has picked' : 'voted', match: 'done' }[S.phase]) : artist ? 'the artist' : '';
      if (waits && !p.busy && !p.away && e.dataset.busy === '1') Sound.done();
      e.dataset.busy = waits && p.busy ? '1' : '';
      $('.w', e).textContent = w;
      e.classList.toggle('artist', artist); e.classList.toggle('away', p.away); e.classList.toggle('ready', waits && !p.busy);
    }
  }
  const raise = (ns) => { for (const e of $$('.sitter', strip)) { const up = ns && ns.includes(+e.dataset.n); e.classList.toggle('up', !!up); e.classList.toggle('dim', !!ns && !up); } };
  const at = (e) => { const r = e.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = s.width / 1600; return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k]; };
  // Points fly from a frame to their owner; the scores change when they land
  function fly(points, from) {
    const a = from ? at(from) : [800, 400];
    points.forEach(({ n, pts }, i) => {
      const e = $(`.sitter[data-n="${n}"]`, strip); if (!e) return;
      const b = at($('.s', e)), c = document.createElement('div');
      c.className = 'chip'; c.textContent = '+' + pts; stage.append(c);
      c.animate([{ transform: `translate(${a[0] - 40}px, ${a[1]}px) scale(.3)`, opacity: 0 }, { transform: `translate(${a[0] + (i - points.length / 2) * 90}px, ${a[1] - 60}px) scale(1.2)`, opacity: 1, offset: .35 }, { transform: `translate(${a[0] + (i - points.length / 2) * 90}px, ${a[1] - 66}px) scale(1.2)`, opacity: 1, offset: .55 }, { transform: `translate(${b[0] - 30}px, ${b[1] - 24}px) scale(.8)`, opacity: 1 }], { duration: 1700, delay: i * 90, easing: 'ease-in-out', fill: 'both' }).onfinish = () => c.remove();
    });
    holdScores = true;
    later(() => { holdScores = false; if (S) people(); Sound.coins(); }, 1700);
  }

  // ---------- scenes ----------
  function to(k, html, setup) {
    if (key === k) return false;
    key = k; done = 0;
    timers.forEach(clearTimeout); timers = []; lights(); raise(null); Sound.heartbeat(0); holdScores = false;
    scene.innerHTML = html;
    if (S.phase !== 'lobby') over.innerHTML = '';
    fitAll();
    if (setup) setup();
    return true;
  }
  const MUSIC = { lobby: 'pluck', tutorial: 'pluck', intro: 'pluck', commission: 'pluck', create: 'quartet', curate: 'low', hang: 'low', vote: 'quartet', match: 'quartet', final: 'pluck' };

  function render() {
    if (!S) return;
    Sound.play(MUSIC[S.phase] || null);
    (SCENES[S.phase] || (() => {}))();
    people();
    clockTick();
  }
  const SCENES = {
    lobby() {
      const { length: len, more } = S.settings, here = S.players.filter((p) => p.on).length;
      to('lobby', `<div class="scene lobby"><div class="title">Forgery</div><div class="sub">An exhibition of your friends. Some of it is real.</div>
        <div class="frame qr"><div class="inner"><img src="qr.png" alt="Scan to join"></div></div>
        <div class="code"><div class="plaque"><b>${esc(S.room)}</b><span>${esc(S.joinUrl.replace(/^https?:\/\//, '').replace(/\/[A-Z]{4}$/, ''))}</span></div></div>
        <div class="guests"></div><div class="aud"></div><div class="options"></div></div>`);
      const list = S.players.map((p) => `<div class="guest ${p.on ? '' : 'off'}" data-k="${p.n}.${p.look}">${face(p)}<b>${esc(p.name)}</b></div>`);
      while (list.length < 8) list.push('<div class="guest empty" data-k="e"><span class="face"></span><b>&nbsp;</b></div>');
      const g = $('.guests', scene), html = list.join('');
      if (g.dataset.h !== html) { if (S.players.length > (+g.dataset.c || 0)) Sound.hang(); g.dataset.c = S.players.length; g.dataset.h = html; g.innerHTML = html; }
      $('.aud', scene).textContent = S.audience.length ? 'Visitors: ' + S.audience.join(', ') : '';
      const o = $('.options', scene), oh = `<button data-o="length">Length: <b>${len === 'full' ? 'Full' : 'Quick'}</b></button><button data-o="more">Writing time: <b>${more ? 'Longer' : 'Normal'}</b></button><button data-o="box">Question box: <b>${S.questions}</b></button><button class="go" ${here < S.min ? 'disabled' : ''}>${here < S.min ? `${S.min - here} more to open` : 'Open the museum'}</button>`;
      if (o.dataset.h !== oh) {
        o.dataset.h = oh; o.innerHTML = oh;
        $('[data-o=length]', o).onclick = () => toggle('length'); $('[data-o=more]', o).onclick = () => toggle('more'); $('[data-o=box]', o).onclick = box; $('.go', o).onclick = () => go('start');
      }
    },
    tutorial() {
      const ids = ['a', 'b', 'c', 'd'], text = ['putting a duck in my coat', 'pretending to be a doctor', 'shouting at a parking meter', 'riding a horse to the bank'];
      to('tutorial', `<div class="scene tut"><div class="head"></div>${wall(ids.map((id, i) => ({ id, text: text[i] })), 'wait').replace(/top:(\d+)px/g, (_m, y) => `top:${+y - 10}px`)}<div class="cast">${face({ look: 1 }, 'huge')}</div><div class="say"></div></div><div class="hint">Space or the VIP's phone skips this</div>`, () => {
        const say = (t) => { const s = $('.say', scene), n = s.cloneNode(); n.innerHTML = t; s.replaceWith(n); };
        const span = (S.ends - S.at) / 26, start = S.at - now();
        const plan = [
          [0, () => { head(plaque('What would Margaret get arrested for?', 'Margaret')); say('<br>Each exhibit is about one of you: the artist.'); }],
          [4, () => { $('.cast', scene).insertAdjacentHTML('beforeend', [6, 8, 9].map((l) => face({ look: l })).join('')); say('<br>The artist answers honestly. <b>Everyone else forges their answer.</b>'); }],
          [8.5, () => { say(''); $('.cast', scene).remove(); $$('.frame', scene).forEach((f, i) => later(() => { f.classList.remove('wait'); Sound.hang(); }, i * 450 * span / 1000)); }],
          [11, () => say('')],
          [13, () => head('<div class="call">Vote for the one that\'s <b>authentic</b></div>')],
          [16.5, () => { head('<div class="call">Then the fakes are slashed…</div>'); slash('b', '<i>a forgery</i>'); }],
          [18.3, () => slash('d', '<i>a forgery</i>')], [19.6, () => slash('a', '<i>a forgery</i>')],
          [21.5, () => { stamp('c'); head('<div class="call">…until only the truth is left.</div>'); }],
        ];
        for (const [t, fn] of plan) if (start + t * span > -1500) later(fn, start + t * span);
      });
    },
    intro() {
      const T = {
        collection: ['Round one', 'The Collection', 'One of you answers a question. The rest of you forge their answer.', `100 for finding the truth. 100 for everyone you fool.`],
        sketchbook: ['Round two', 'The Sketchbook', 'The same again, but now you draw. Copy their style as well as their taste.', "Don't write anyone's name on the art."],
        master: ['The finale', 'The Master Forgery', 'Everyone answers the same question, honestly. Then match every answer to its author.', 'Everything is worth triple.'],
      }[S.round];
      to('intro' + S.round, `<div class="scene center above"><div class="caps" style="font-size:38px">${S.round === 'master' && S.settings.length === 'quick' ? 'The finale' : T[0]}</div><div class="big-title">${T[1]}</div><p class="say">${T[2]}</p><p class="say small">${T[3]}</p></div>${rope}`, () => Sound.step());
    },
    commission() {
      const p = P(S.ex.artist);
      to('com' + S.ex.key, `<div class="scene center above"><div class="caps" style="font-size:32px;color:#dccb9f">Exhibit ${S.no} of ${S.total}</div>${face(p, 'huge')}<div class="big-title">The ${esc(p.name)} Collection</div><p class="say small">${esc(p.name)} is choosing a question in private.</p></div>`, () => {
        Sound.step(); const t = $('.big-title', scene); let z = 104; while (t.scrollWidth > 1500 && z > 50) t.style.fontSize = (z -= 4) + 'px';
      });
    },
    create() {
      const m = S.master, ex = S.ex, q = m ? m.q : ex.q, who = ex && P(ex.artist).name;
      to('create' + (m || ex).key, `<div class="scene create center above">${plaque(q, who)}<p class="say">${m ? 'Everyone answers this honestly.' : ex.kind === 'art' ? `${esc(who)} draws the truth. Everyone else forges it.` : `${esc(who)} tells the truth. Everyone else forges it.`}</p><p class="extended"></p></div>${clock}`, () => Sound.hang());
      const line = $('.extended', scene), t = ex?.extended ? `The museum is holding the doors for ${who}. Anything. Please.` : '';
      if (line.textContent !== t) { line.textContent = t; Sound.gasp(); }
    },
    curate() { to('curate', '<div class="scene center above"><div class="big-title" style="font-size:76px">Hanging the pictures</div><p class="say small">The curator asks for silence.</p></div>' + rope); },
    stolen() {
      to('stolen' + S.seq, `<div class="scene center above"><div class="big-title">Stolen!</div><div class="frame" style="position:relative;width:420px;height:270px"><div class="inner"><div class="under" style="opacity:1">nothing to see here</div></div></div><p class="say">The ${esc(P(S.ex.artist).name)} Collection has been stolen from the museum. The police have no answers either.</p></div>`, () => Sound.stolen());
    },
    hang() {
      const ex = S.ex;
      gallery();
      if (scene.dataset.hung === ex.key) return;
      scene.dataset.hung = ex.key;
      const start = S.at - now();
      $$('.frame', scene).forEach((f, i) => {
        f.classList.add('wait');
        later(() => { $$('.small-pop', scene).forEach((x) => x.classList.remove('small-pop')); f.classList.remove('wait'); f.classList.add('small-pop'); Sound.hang(); }, start + i * ex.each + 100);
      });
      later(() => $$('.small-pop', scene).forEach((x) => x.classList.remove('small-pop')), start + ex.frames.length * ex.each);
    },
    vote() {
      gallery();
      $$('.frame', scene).forEach((f) => f.classList.remove('wait', 'small-pop'));
    },
    reveal() { gallery(); steps(); },
    talk() { talk(); },
    match() {
      const m = S.master;
      to('match' + m.key, `<div class="scene"><div class="head"></div>${wall(m.frames)}${clock}</div>`, () => { Sound.hang(); });
      head(plaque(m.q, ''));
    },
    unveil() {
      const m = S.master, cur = m.open[m.open.length - 1];
      to('unveil' + m.key, `<div class="scene"><div class="head"></div>${wall(m.frames)}</div>`);
      for (const f of m.open) if (f.shown) { const e = el(f.id); $('.tag', e).textContent = P(f.author).name; }
      const k = cur.id + (cur.shown ? 1 : 0);
      if (scene.dataset.un === k) return;
      scene.dataset.un = k;
      light(cur.id); raise(null);
      $$('.small-pop', scene).forEach((x) => x.classList.remove('small-pop')); el(cur.id).classList.add('small-pop');
      if (!cur.shown) {
        const groups = new Map(); for (const g of cur.guesses) groups.set(g.guess, [...(groups.get(g.guess) || []), g.n]);
        head(`<div class="claims">${groups.size ? [...groups].map(([g, by], i) => `<div class="claim" style="animation-delay:${.4 + i * .35}s">${face(P(g))}<div><b>${esc(P(g).name)}?</b><span class="by">${by.map((n) => face(P(n))).join('')}</span></div></div>`).join('') : '<div class="call">Nobody dared to guess</div>'}</div>`);
        Sound.gasp(); Sound.heartbeat(m.last ? 620 : 900);
      } else {
        Sound.heartbeat(0); Sound.ribbon();
        const right = cur.guesses.filter((g) => g.ok).map((g) => g.n);
        head(`<div class="call">${face(P(cur.author))}<span>It was <b>${esc(P(cur.author).name)}</b></span><span>${right.length ? `${esc(names(right))} knew` : 'and nobody knew'}</span></div>`);
        raise([cur.author, ...right]);
        if (cur.points.length) fly(tot(cur.points), el(cur.id));
      }
    },
    final() { finale(); },
  };
  const tot = (list) => { const m = new Map(); for (const { n, pts } of list) m.set(n, (m.get(n) || 0) + pts); return [...m].map(([n, pts]) => ({ n, pts })); };

  function gallery() {
    const ex = S.ex;
    to('gallery' + ex.key, `<div class="scene"><div class="head"></div>${wall(ex.frames)}${clock}</div>`);
    if (S.phase !== 'reveal') head(plaque(ex.q, P(ex.artist).name));
  }

  // ---------- the reveal ----------
  function slash(id, under, quick) {
    const f = el(id); if (!f || f.classList.contains('slashed')) return;
    const s = $('.sheet', f);
    if (quick) s.remove(); else {
      const halves = ['a', 'b'].map((h) => { const d = document.createElement('div'); d.className = 'half ' + h; d.append(s.cloneNode(true)); return d; });
      s.replaceWith(...halves);
      $$('canvas', f).forEach(paint);
      const b = document.createElement('div'); b.className = 'blade'; $('.inner', f).append(b);
      f.offsetWidth; // so the fall animates
      Sound.slash();
    }
    $('.under', f).innerHTML = under;
    f.classList.add('cut', 'slashed');
  }
  function stamp(id, quick) {
    const f = el(id); if (!f || $('.stamp', f)) return;
    f.classList.add('true');
    const s = document.createElement('div'); s.className = 'stamp'; s.textContent = 'Authentic'; s.style.textTransform = 'uppercase';
    s.style.fontSize = Math.min(58, f.offsetWidth / 7.4) + 'px';
    if (quick) s.style.animation = 'none'; else { Sound.stamp(); later(() => { scene.classList.add('shake'); setTimeout(() => scene.classList.remove('shake'), 360); }, 200); }
    f.append(s);
  }
  const forger = (s) => (s.museum ? 'the museum' : names(s.by));
  const under = (s) => (s.museum ? '<span>museum fake</span>' : `<span class="faces">${s.by.map((n) => face(P(n))).join('')}</span><span>${esc(names(s.by))}</span>`);
  function moment(s, quick) {
    const show = (h) => { if (!quick) head(h); };
    Sound.heartbeat(0); lights(); raise(null);
    if (s.type === 'sweep') { s.fakes.forEach((f, i) => { if (quick) slash(f.frame, under(f), true); else later(() => slash(f.frame, under(f)), i * 170); }); show(`<div class="call">${s.fakes.length === 1 ? 'This one fooled nobody' : 'These fooled nobody'}</div>`); }
    if (s.type === 'slash') {
      slash(s.frame, under(s), quick);
      if (!quick) { light(s.frame); raise(s.fell); later(Sound.gasp, 500); }
      show(`<div class="call">${s.fell.map((n, i) => face(P(n)).replace('class="face ', `style="animation-delay:${.5 + i * .12}s" class="face `)).join('')}<span>${esc(names(s.fell))} fell for it</span><span class="late">${s.museum ? '' : face(P(s.by[0]))}<span>${s.museum ? 'A fake by <b>the museum</b>' : `Forged by <b>${esc(forger(s))}</b>`}</span></span></div>`);
    }
    if (s.type === 'stamp') { stamp(s.frame, quick); if (!quick) { light(s.frame); raise([S.ex.artist, ...s.found]); } show(`<div class="call">${s.found.map((n) => face(P(n))).join('')}<span>${s.found.length ? `<b>${esc(names(s.found))}</b> found it` : '<b>Nobody</b> found it'}</span></div>`); }
    if (s.type === 'ribbon') { const f = el(s.frame); if (f) f.insertAdjacentHTML('beforeend', rosette); if (!quick) Sound.ribbon(); show(`<div class="call">${face(P(S.ex.artist))}<span>${esc(P(S.ex.artist).name)} wishes they'd said this. Ribbon for <b>${esc(forger(s))}</b></span></div>`); if (!quick) raise(s.by); }
    if (s.type === 'knew') { show(`<div class="call">${s.who.map((n) => face(P(n))).join('')}<span><b>You know them too well</b><br>${esc(names(s.who))} forged the actual truth</span></div>`); if (!quick) { Sound.knew(); raise(s.who); } }
    if (s.type === 'points' && !quick) { head(plaque(S.ex.q, P(S.ex.artist).name)); fly(s.points, $('.frame.true', scene)); }
    const h = $('.head .call', scene); if (h && !quick) { let z = 40; while (h.scrollWidth > 1240 && z > 22) { z -= 2; h.style.fontSize = z + 'px'; $$('b', h).forEach((b) => { b.style.fontSize = z + 5 + 'px'; }); $$('.face', h).forEach((x) => { x.style.width = z * 2.2 + 'px'; }); } }
  }
  function steps() {
    const list = S.ex.steps;
    $$('.frame', scene).forEach((f) => f.classList.remove('wait', 'small-pop'));
    while (done < list.length) {
      const s = list[done++], wait = s.at + s.pause - now();
      if (done < list.length || wait < -1500) { moment(s, true); continue; }
      if (s.type === 'points') holdScores = true;
      if (wait <= 0) { moment(s); continue; }
      const left = $$('.frame:not(.slashed)', scene).map((f) => f.dataset.f);
      head(`<div class="call">${s.type === 'sweep' ? 'The museum has examined these works…' : left.length === 1 ? 'And the last one standing…' : left.length === 2 ? 'Two left. One is a fake.' : 'The next fake is…'}</div>`);
      raise(null); roam(left);
      Sound.heartbeat(s.type === 'sweep' ? 1050 : Math.max(520, 480 + left.length * 90));
      later(() => moment(s), wait);
    }
  }

  // ---------- after the stamp ----------
  function talk() {
    const ex = S.ex, who = P(ex.artist), truth = ex.steps.find((s) => s.type === 'stamp'), f = ex.frames.find((x) => x.id === truth.frame);
    if (key === 'talk' + ex.key) return;
    const fav = ex.steps.find((s) => s.type === 'ribbon')?.frame, knew = ex.steps.find((s) => s.type === 'knew')?.who || [];
    const fakes = ex.steps.flatMap((s) => (s.type === 'sweep' ? s.fakes.map((x) => ({ ...x, fell: [] })) : s.type === 'slash' ? [s] : [])).reverse();
    const line = (x) => { const g = ex.frames.find((y) => y.id === x.frame), n = x.fell.length; return `<div class="f ${x.frame === fav ? 'fav' : ''}">${g.art ? `<canvas width="250" height="200" data-art="${g.id}"></canvas>` : `<span class="hand">${esc(g.text)}</span>`}<b>${esc(x.museum ? 'The museum' : names(x.by))}</b><small>${x.frame === fav ? `${esc(poss(who.name))} favourite` : n ? `fooled ${n}` : 'fooled nobody'}</small></div>`; };
    const box = ex.kind === 'art' ? 'left:210px;top:195px;width:650px;height:527px' : 'left:90px;top:215px;width:830px;height:470px';
    to('talk' + ex.key, `<div class="scene talk"><div class="head"></div>${frameHtml(f, 'Authentic', box, 'true')}<div class="story">
      <div class="row"><i>Found by</i>${truth.found.length || knew.length ? [...truth.found, ...knew].map((n) => face(P(n))).join('') + `<span>${esc(names([...truth.found, ...knew]))}</span>` : '<span>nobody at all</span>'}</div>
      <div class="fakes ${ex.kind === 'art' ? 'arts' : ''}" style="--cols:${fakes.length > 4 ? 4 : fakes.length > 1 ? 2 : 1}">${fakes.map(line).join('')}</div>
      <div class="explain"><b>${esc(who.name)}, please explain this to the visitors.</b><i>Next exhibit: ${esc(poss(who.name))} phone, the VIP's phone or Space</i></div></div></div>`, () => {
      const box = $('.story', scene); // a full wall of fakes has to shrink to fit
      for (let z = 1; z > .5 && box.scrollHeight > box.clientHeight + 1; z -= .04) { box.style.zoom = z; box.style.height = 545 / z + 'px'; box.style.width = 560 / z + 'px'; box.style.left = 990 / z + 'px'; box.style.top = 186 / z + 'px'; box.style.right = 'auto'; }
      const cv = f.art && $('.frame canvas', scene);
      if (cv) { // the drawing is drawn again, stroke by stroke
        const t0 = performance.now(), ms = 7000;
        delete cv.dataset.art;
        const run = (t) => { if (!cv.isConnected) return; const a = art[f.id]; const p = Math.min(1, (t - t0) / ms); if (a) draw(cv, a, Math.ceil(length(a) * p)); if (p < 1 || !a) requestAnimationFrame(run); };
        requestAnimationFrame(run);
      }
    });
    head(plaque(ex.q, who.name));
  }

  // ---------- the finale: a portrait, the awards, then the catalogue, page after page ----------
  function finalStage() {
    const t = now() - S.at, awards = S.final.awards.length ? 9000 + S.final.awards.length * 1800 : 0;
    if (t < 9000 && finalSkip < 1) return { type: 'portrait' };
    if (t < 9000 + awards && finalSkip < 2 && awards) return { type: 'awards' };
    const pages = Math.max(1, Math.ceil(S.catalogue.length / 8));
    return { type: 'catalogue', page: Math.floor(t / 11000) % pages, pages };
  }
  function finale() {
    const f = finalStage(), F = S.final;
    if (f.type === 'portrait') {
      const many = F.winners.length > 2;
      to('portrait', `<div class="scene final"><div class="hall"><div class="caps" style="font-size:32px">Now hanging in the main hall</div><div class="big-title" style="font-size:88px;display:inline-block;white-space:nowrap">${esc(names(F.winners))}</div></div><div class="winners ${many ? 'many' : ''}">${F.winners.map((n) => `<div class="frame true"><div class="inner">${portrait(P(n).look)}</div><div class="tag">${esc(P(n).name)} · ${P(n).score}</div></div>`).join('')}</div></div>${rope}`, () => { Sound.stamp(); const t = $('.big-title', scene); let z = 88; while (t.scrollWidth > 1560 && z > 40) t.style.fontSize = (z -= 4) + 'px'; });
    } else if (f.type === 'awards') {
      to('awards', `<div class="scene final"><div class="hall big-title" style="font-size:80px;top:40px">The honours</div><div class="awards">${F.awards.map((a, i) => `<div class="award" style="animation-delay:${.4 + i * 1.5}s"><div>${a.who.slice(0, 4).map((n) => face(P(n))).join('')}</div><div><h3>${esc(a.title)}</h3><p><b>${esc(names(a.who))}</b> ${esc(a.what)}</p></div></div>`).join('')}</div></div>${rope}`, () => F.awards.forEach((_a, i) => later(Sound.ribbon, 400 + i * 1500)));
    } else {
      const page = S.catalogue.slice(f.page * 8, f.page * 8 + 8);
      to('cat' + f.page, `<div class="scene final"><div class="hall big-title" style="font-size:66px">The catalogue</div><div class="cat">${page.map((c) => `<div class="item"><div class="q">${esc(c.q)}</div><div class="a hand">${c.art ? `<canvas width="400" height="320" data-art="${c.art}"></canvas>` : esc(c.value)}</div><div class="by">${esc(P(c.n).name)}</div></div>`).join('')}</div></div><div class="hint" style="bottom:auto;top:44px">${f.pages > 1 ? `Page ${f.page + 1} of ${f.pages} · ` : ''}Space: play again</div>`, () => $$('.item .a.hand', scene).forEach((a) => fit(a, 38, 17)));
    }
  }

  let lastSec = null;
  function clockTick() {
    const c = $('.clock', scene); if (!c) return;
    const on = S.ends && ['create', 'vote', 'match'].includes(S.phase);
    c.hidden = !on; if (!on) return;
    const left = Math.max(0, S.ends - now()), s = Math.ceil(left / 1000);
    c.textContent = s; c.style.setProperty('--p', 100 - left / Math.max(1, S.ends - S.at) * 100 + '%'); c.classList.toggle('low', s <= 10);
    if (s !== lastSec && s <= 5 && s > 0) Sound.tick();
    lastSec = s;
  }
  setInterval(() => { if (!S) return; clockTick(); if (S.phase === 'final') { const f = finalStage(), k = key; finale(); if (k !== key) people(); } else finalSkip = 0; }, 200);
  document.fonts.ready.then(() => { if (S) fitAll(); });
})();
