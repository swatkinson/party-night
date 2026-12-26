// Trap Tank — phone controller. Joins with a name, then shows only what this player needs: their room,
// a drawing pad, the reaction buttons during pitches and the ballot.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const $ = (q) => app.querySelector(q);
  const KEY = 'trap-tank-player';
  const REACTS = [['💰', "I'm in!"], ['🔥', 'Genius'], ['😂', 'LOL'], ['😬', 'Yikes'], ['🤯', 'Mind blown']];
  const socket = PARTY.socket();
  const art = {};
  let myId = localStorage.getItem(KEY);
  let s = null, error = '', screen = '', endsAt = 0;
  // The drawing in progress. Survives re-renders; restored from the server after a reload.
  let strokes = [], trap = '', colour = 0, brush = 1, erasing = false, draftTimer = 0, sentLast = false, clearArmed = 0, drawRound = 0;
  let picked = null;

  try { myId = localStorage.getItem(KEY); } catch { myId = null; }
  const send = (event, data) => new Promise((res) => socket.emit(event, data, (r) => {
    error = r && r.error ? r.error : '';
    const e = $('#err'); if (e) e.textContent = error;
    res(r || {});
  }));

  socket.on('connect', () => {
    if (!myId) return;
    send('join', { id: myId }).then((r) => {
      if (r.error || !r.id) { myId = null; render(true); return; }
      // Strokes drawn while the connection was down never reached the server: send them now
      if (s?.phase === 'draw' && drawRound === s.round && strokes.length) sendDraft(true);
    });
  });
  socket.on('art', (a) => { Object.assign(art, a); fillSheets(); });
  // The server's copy of this round's drawing, sent on rejoin. Only used when this page has nothing
  // newer of its own (a reload), never over strokes drawn during a short drop.
  socket.on('mine', (m) => {
    if (drawRound === m.round && strokes.length) return;
    strokes = m.strokes || []; trap = trap || m.trap || ''; drawRound = m.round;
    redrawPad(); const n = $('#trapname'); if (n) n.value = trap;
  });
  // Sent on connecting and on every switch, so the join screen is dressed right before there's a state
  socket.on('theme', ({ theme }) => Theme.apply(theme, s?.me ? s.phase : 'join'));
  socket.on('state', (next) => {
    const prevRound = s?.round;
    s = next;
    endsAt = s.left ? Date.now() + s.left : 0;
    if (s.round !== prevRound && s.phase === 'brief') { strokes = []; trap = ''; drawRound = s.round; sentLast = false; }
    if (s.phase !== 'vote') picked = null;
    Theme.apply(s.theme, s.phase);
    render();
  });

  const vibrate = (ms) => { try { navigator.vibrate?.(ms); } catch {} };
  const itemsHtml = (items) => `<div class="items">${items.map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>`;
  const sheet = (k) => `<div class="sheet paper" data-art="${esc(k)}"><canvas width="500" height="375"></canvas></div>`;
  function fillSheets() {
    app.querySelectorAll('[data-art]').forEach((el) => { const c = el.querySelector('canvas'); if (c && art[el.dataset.art]) Art.render(c, art[el.dataset.art]); });
  }
  const vipNext = (label) => (s.isVip ? `<button class="ghost vip" id="advance">${label}</button>` : '');
  // Skips carry the step they were pressed on, so a double tap can't skip two things
  const bindNext = () => { const b = $('#advance'); if (b) b.onclick = () => { b.disabled = true; send('advance', { step: s.step }); }; };

  // The clock pill and last-second draft
  setInterval(() => {
    const left = endsAt ? Math.max(0, endsAt - Date.now()) : 0, secs = Math.ceil(left / 1000);
    app.querySelectorAll('[data-clock]').forEach((p) => { p.textContent = endsAt ? `${secs}s` : ''; p.classList.toggle('hot', !!endsAt && secs <= 10); });
    if (s?.phase === 'draw' && s.mine && !s.mine.done && endsAt && left < 2500 && !sentLast) { sentLast = true; sendDraft(true); }
  }, 250);

  function render(force) {
    if (!s || !s.me) return renderJoin();
    const m = s.mine;
    const key = [s.theme, s.phase, s.phase === 'lobby' ? JSON.stringify(s.settings) : '', s.round, s.pitch?.idx ?? '', s.phase === 'draw' ? '' : m?.done, s.myVote, s.isVip].join('|');
    if (key === screen && !force) return patch();
    screen = key;
    (SCREENS[s.phase] || (() => { app.innerHTML = ''; }))();
    fillSheets();
    bindNext();
  }

  function patch() {
    if (s.phase === 'lobby') { const c = $('#count'); if (c) c.textContent = countLine(); }
    if (s.phase === 'draw') renderLockOverlay();
  }

  function renderJoin() {
    screen = '';
    app.innerHTML = `<div class="logo">TRAP<br><span>TANK</span></div>
      <p class="center muted">The burglars come at midnight. Your trap had better be good.</p>
      <form id="f" class="box" style="display:flex;flex-direction:column;gap:12px"><input id="name" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Your name">
      <p class="err" id="err">${esc(error)}</p><button class="big">Join the Den</button></form>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      Sound.unlock();
      const r = await send('join', { name: $('#name').value });
      if (r.id) { myId = r.id; try { localStorage.setItem(KEY, r.id); } catch {} }
    };
  }

  const countLine = () => `${s.count} inventor${s.count === 1 ? '' : 's'} in the Den${s.count < s.minPlayers ? `. Need ${s.minPlayers}.` : '.'}`;
  const SETTING_LABELS = { rounds: ['Rounds', ''], drawSecs: ['Drawing time', 's'], pitchSecs: ['Pitch time', 's'] };

  const SCREENS = {
    lobby() {
      app.innerHTML = `<h1>You're in, ${esc(s.me.name)}!</h1>
        <p class="muted" id="count">${countLine()}</p>
        <div class="box"><h2>How it works</h2><p>Each round you get a room of the house and three bits of junk. Draw a trap, name it, then pitch it out loud to everyone. The Den votes, and only the winning trap gets built.</p></div>
        ${s.isVip ? `<div class="box" style="display:flex;flex-direction:column;gap:10px"><h2>👑 You're the VIP</h2>${Object.keys(SETTING_LABELS).map((k) => `<div class="setting"><span>${SETTING_LABELS[k][0]}</span><div class="row">${s.choices[k].map((v) => `<button data-k="${k}" data-v="${v}" class="${s.settings[k] === v ? 'on' : ''}">${v}${SETTING_LABELS[k][1]}</button>`).join('')}</div></div>`).join('')}${Theme.switchHtml()}</div>
          <button class="big gold" id="start">Everyone's in. Start!</button>` : '<p class="muted center">The VIP starts the game.</p>'}
        <p class="err" id="err">${esc(error)}</p>`;
      app.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => send('settings', { [b.dataset.k]: Number(b.dataset.v) }); });
      const t = $('#theme'); if (t) t.onclick = () => { vibrate(20); send('theme', { theme: Theme.other() }); };
      const b = $('#start'); if (b) b.onclick = () => { Sound.unlock(); send('start'); };
    },
    brief() {
      const m = s.mine;
      vibrate(80);
      app.innerHTML = `<p class="muted">Round ${s.round} of ${s.rounds}. You're defending the</p>
        <div class="huge">${m.room.icon}</div><h1 class="center">${esc(m.room.name)}</h1>
        <div class="box"><h2>Your junk</h2><p class="muted" style="font-size:17px">Use at least one.</p>${itemsHtml(m.items)}</div>
        <div class="box"><h2>Tonight</h2><p>${esc(s.twist)}</p></div>
        ${vipNext('Start drawing now')}`;
    },
    draw() {
      if (!s.mine) { app.innerHTML = '<h1>Sit tight</h1><p class="muted">You will be in the next game.</p>'; return; }
      if (drawRound !== s.round) { strokes = []; trap = ''; drawRound = s.round; }
      const m = s.mine;
      app.innerHTML = `<div class="room-head"><div><span class="ic">${m.room.icon}</span> <span class="lucky" style="font-size:22px">${esc(m.room.name)}</span></div><div class="pill" data-clock></div></div>
        ${itemsHtml(m.items)}
        <div class="pad paper"><canvas width="1000" height="750" id="pad"></canvas></div>
        <div class="tools">${Art.COLOURS.map((c, i) => `<button class="sw" data-c="${i}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>
        <div class="tools">${Art.BRUSHES.map((w, i) => `<button class="tool" data-b="${i}" aria-label="Brush ${i + 1}"><span class="dot" style="width:${6 + i * 7}px;height:${6 + i * 7}px"></span></button>`).join('')}
          <button class="tool" id="erase" aria-label="Eraser">🧽</button><button class="tool" id="undo" aria-label="Undo">↩️</button><button class="tool" id="clear" aria-label="Clear">🗑️</button></div>
        <input id="trapname" maxlength="40" placeholder="Name your trap" autocomplete="off" value="${esc(trap)}">
        <div class="card-secret"><h2>🤫 Secret pitch card</h2><p>${esc(m.card)}</p></div>
        <p class="err" id="err">${esc(error)}</p>
        <button class="big gold" id="lock">Lock it in</button>
        ${vipNext('Everyone\'s done: start the pitches')}
        <div id="ov"></div>`;
      setupPad();
      renderLockOverlay();
    },
    pitch() {
      const p = s.pitch, mineNow = p.pid === s.me.id;
      if (mineNow) {
        vibrate([100, 60, 100]);
        app.innerHTML = `<p class="muted">Pitch ${p.idx + 1} of ${p.total}</p><h1>🎤 You're on!</h1>
          <div class="box"><p class="muted">Sell the Den on</p><h2 style="font-size:28px">“${esc(p.trap)}”</h2><p>for the ${p.room.icon} ${esc(p.room.name)}</p></div>
          <div class="card-secret"><h2>🤫 Work this in</h2><p>${esc(s.mine?.card || '')}</p></div>
          <p class="center"><span class="pill" data-clock></span></p>
          <button class="big gold" id="done" style="margin-top:auto">I'm done pitching</button><p class="err" id="err"></p>`;
        $('#done').onclick = () => { $('#done').disabled = true; send('pitchDone', { step: s.step }); };
        return;
      }
      app.innerHTML = `<p class="muted">Pitch ${p.idx + 1} of ${p.total} <span class="pill" data-clock style="float:right"></span></p>
        <h1>${esc(p.name)}</h1><p>is pitching <b>“${esc(p.trap)}”</b>. React!</p>
        <div class="reacts">${REACTS.map(([e, l], i) => `<button data-r="${i}">${e}<small>${l}</small></button>`).join('')}</div>
        ${vipNext('Skip to the next pitch')}`;
      app.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { vibrate(20); send('react', { k: Number(b.dataset.r) }); }; });
    },
    vote() {
      if (s.myVote) {
        const o = s.options.find((x) => x.pid === s.myVote);
        app.innerHTML = `<h1>💰 Invested!</h1><p>You backed <b>“${esc(o?.trap)}”</b> by ${esc(o?.name)}.</p><p class="muted">Waiting for the rest of the Den…</p>${vipNext('Close the vote')}`;
        return;
      }
      if (!s.canVote) { app.innerHTML = `<h1>The Den is voting</h1><p class="muted">Nothing for you to vote on this time.</p>${vipNext('Close the vote')}`; return; }
      app.innerHTML = `<div class="room-head"><h1>Pick one trap</h1><div class="pill" data-clock></div></div>
        <p class="muted">Only first place gets built. You can't back your own.</p>
        ${s.options.map((o) => `<button class="opt ${picked === o.pid ? 'sel' : ''}" data-p="${esc(o.pid)}">${sheet(o.key)}<div><b>“${esc(o.trap)}”</b><span>${esc(o.name)} · ${o.room.icon} ${esc(o.room.name)}</span></div></button>`).join('')}
        <p class="err" id="err">${esc(error)}</p>
        <button class="big gold" id="invest" ${picked ? '' : 'disabled'}>Invest in this trap</button>${vipNext('Close the vote')}`;
      app.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => {
        picked = b.dataset.p;
        app.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('sel', x === b));
        $('#invest').disabled = false;
      }; });
      $('#invest').onclick = () => { if (picked) { vibrate(40); send('vote', { pid: picked }); } };
    },
    reveal() {
      const r = s.result, won = r.winners.some((w) => w.pid === s.me.id);
      if (won) vibrate([80, 60, 80, 60, 200]);
      app.innerHTML = won
        ? `<div class="huge" style="margin-top:30px">🏆</div><h1 class="center">Your trap got built!</h1><p class="center">That's ${s.me.trophies} trophy${s.me.trophies === 1 ? '' : 's'} so far.</p>`
        : r.winners.length ? `<div class="huge" style="margin-top:30px">🔨</div><h1 class="center">${r.winners.map((w) => esc(w.name)).join(' & ')} won</h1><p class="center">“${r.winners.map((w) => esc(w.trap)).join('” and “')}” got built. Watch the TV!</p>`
          : '<div class="huge" style="margin-top:30px">💸</div><h1 class="center">Nothing got built</h1><p class="center">Watch the TV…</p>';
      app.innerHTML += vipNext(s.round < s.rounds ? 'Next round' : 'Final results');
    },
    final() {
      const champ = s.champions.includes(s.me.id);
      app.innerHTML = `<div class="huge" style="margin-top:20px">${champ ? '🏆' : Theme.now.words.savedIcon}</div><h1 class="center">${champ ? 'Master Trapsmith!' : Theme.now.words.saved}</h1>
        <div class="box">${s.standings.map((p) => `<p style="display:flex;justify-content:space-between"><span>${esc(p.name)}</span><span>🏆 ${p.trophies}</span></p>`).join('')}</div>
        ${s.isVip ? '<button class="big gold vip" id="again">Play again</button>' : '<p class="muted center">The VIP can start another game.</p>'}
        ${PARTY.backButton()}`;
      const b = $('#again'); if (b) b.onclick = () => send('again');
    },
  };

  // ---------- the drawing pad ----------
  function redrawPad() { const c = $('#pad'); if (c) Art.render(c, strokes); }
  function sendDraft(now) {
    clearTimeout(draftTimer);
    const go = () => send('draft', { strokes, trap });
    // In the last seconds there's no time to debounce: every change goes straight out
    if (now || (endsAt && endsAt - Date.now() < 3000)) go(); else draftTimer = setTimeout(go, 900);
  }
  function setupPad() {
    const cv = $('#pad'), c = cv.getContext('2d');
    redrawPad();
    const tools = () => {
      app.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', !erasing && Number(b.dataset.c) === colour));
      app.querySelectorAll('[data-b]').forEach((b) => b.classList.toggle('on', Number(b.dataset.b) === brush));
      $('#erase').classList.toggle('on', erasing);
    };
    tools();
    app.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { colour = Number(b.dataset.c); erasing = false; tools(); }; });
    app.querySelectorAll('[data-b]').forEach((b) => { b.onclick = () => { brush = Number(b.dataset.b); tools(); }; });
    $('#erase').onclick = () => { erasing = !erasing; tools(); };
    $('#undo').onclick = () => { strokes.pop(); redrawPad(); sendDraft(); };
    $('#clear').onclick = () => {
      const b = $('#clear');
      if (Date.now() - clearArmed > 2500) { clearArmed = Date.now(); b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) b.textContent = '🗑️'; }, 2500); return; }
      clearArmed = 0; strokes = []; redrawPad(); sendDraft(); b.textContent = '🗑️';
    };
    const name = $('#trapname');
    name.oninput = () => { trap = name.value; sendDraft(); };
    $('#lock').onclick = async () => {
      trap = name.value;
      const r = await send('submit', { strokes, trap });
      if (!r.error) { vibrate(40); }
    };

    let cur = null;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [Math.round((e.clientX - r.left) / r.width * Art.W), Math.round((e.clientY - r.top) / r.height * Art.H)];
    };
    cv.onpointerdown = (e) => {
      if (cur || s.mine?.done) return;
      e.preventDefault();
      cv.setPointerCapture?.(e.pointerId);
      const [x, y] = pt(e);
      cur = { id: e.pointerId, s: { c: erasing ? -1 : colour, w: Art.BRUSHES[brush], p: [x, y] } };
      Art.stroke(c, cur.s, 1);
    };
    cv.onpointermove = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      const [x, y] = pt(e), p = cur.s.p, lx = p[p.length - 2], ly = p[p.length - 1];
      if (Math.hypot(x - lx, y - ly) < 4 || p.length >= 2998) return;
      p.push(x, y);
      Art.stroke(c, { ...cur.s, p: [lx, ly, x, y] }, 1);
    };
    cv.onpointerup = cv.onpointercancel = (e) => {
      if (!cur || e.pointerId !== cur.id) return;
      strokes.push(cur.s);
      cur = null;
      sendDraft();
    };
  }

  function renderLockOverlay() {
    const ov = $('#ov');
    if (!ov || !s.mine) return;
    if (!s.mine.done) { ov.innerHTML = ''; return; }
    if (ov.innerHTML) return;
    ov.innerHTML = `<div class="overlay"><div class="huge">🔒</div><h1 class="center">Locked in!</h1>
      <p class="center">“${esc(s.mine.trap)}”</p>
      <div class="card-secret"><h2>🤫 Rehearse your pitch</h2><p>${esc(s.mine.card)}</p></div>
      <p class="muted center">Waiting for the other inventors… <span class="pill" data-clock></span></p>
      <button class="ghost" id="unlock">Wait, let me change it</button></div>`;
    $('#unlock').onclick = () => send('unsubmit');
  }

  Theme.apply('classic', 'join');
  render();
})();
