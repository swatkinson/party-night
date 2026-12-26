// Hat Trick: phone controller. Join, pick the anime, see how you did.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'hat-trick-player';
  const ORD = (n) => {
    const t = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return n + t;
  };
  const socket = PARTY.socket();
  let myId = null;
  try { myId = localStorage.getItem(KEY); } catch { /* private mode */ }
  let state = null;
  let error = '';
  let phaseKey = '';
  let phaseStart = 0;
  let typed = '';

  // Colours follow <html data-theme>, words follow THEMES
  let themeName = '';
  let T = null;
  function setTheme(name) {
    if (name === themeName || !THEMES[name]) return false;
    themeName = name;
    T = THEMES[name];
    document.documentElement.dataset.theme = name;
    document.querySelector('meta[name="theme-color"]').content = T.themeColor;
    return true;
  }
  setTheme('classic');

  const send = (event, data) => new Promise((res) => socket.emit(event, data || {}, (r) => {
    error = r && r.error ? r.error : '';
    render();
    res(r);
  }));

  // Rejoin with the stored id; an id from an older room is just forgotten, without an error on screen
  socket.on('connect', () => {
    if (!myId) return;
    socket.emit('join', { id: myId }, (r) => {
      if (r && r.id) return;
      myId = null;
      try { localStorage.removeItem(KEY); } catch { /* ignore */ }
      render();
    });
  });
  // Phones that haven't joined only hear about the theme, so the join screen matches the TV
  socket.on('theme', ({ theme }) => { if (setTheme(theme)) render(); });
  socket.on('state', (s) => {
    setTheme(s.theme);
    const pk = s.phase + ':' + s.round;
    if (pk !== phaseKey) { phaseKey = pk; phaseStart = performance.now() - (s.elapsed || 0); error = ''; if (navigator.vibrate && s.phase === 'guess') navigator.vibrate(40); }
    state = s;
    render();
  });

  const vipBar = (html) => (state.isVip ? html : '');

  function render() {
    if (!state || !state.me) {
      const name = document.getElementById('name');
      const typing = name && name === document.activeElement;
      if (name) typed = name.value;
      app.innerHTML = `<div class="brand">${T.phoneMark} Hat Trick</div><p class="muted">${T.phoneIntro}</p>
        <form id="f"><input id="name" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Your name" value="${esc(typed)}"><p class="err">${esc(error)}</p>
        <button class="big" style="width:100%">Join</button></form>`;
      if (typing) document.getElementById('name').focus();
      document.getElementById('f').onsubmit = async (e) => {
        e.preventDefault();
        const r = await send('join', { name: document.getElementById('name').value });
        if (r && r.id) { myId = r.id; try { localStorage.setItem(KEY, r.id); } catch { /* ignore */ } }
      };
      return;
    }
    const s = state;
    const me = s.me;
    const hdr = `<div class="hdr"><span>${esc(me.name)}${me.streak >= 3 ? ' 🔥' : ''}</span><span><b>${me.score}</b> pts</span></div>`;

    if (s.phase === 'lobby') {
      app.innerHTML = `${hdr}<h1>You're in!</h1>
        <p class="muted">${s.count} player${s.count === 1 ? '' : 's'} so far. Eyes on the TV.</p>
        ${s.isVip ? `<p class="muted" style="margin-bottom:0">👑 You're the VIP. How many rounds?</p>
          <div class="seg">${[6, 10, 15].map((n) => `<button data-r="${n}" class="${s.rounds === n ? 'on' : ''}">${n}</button>`).join('')}</div>
          <button class="switch" id="themeSwitch" type="button" role="switch" aria-checked="${s.theme === 'christmas'}">Christmas mode<i></i></button>
          <button class="big" id="start">Everyone's in. Start!</button>` : '<p class="muted">The 👑 VIP starts the game.</p>'}
        <p class="err">${esc(error)}</p>`;
      app.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => send('rounds', { rounds: +b.dataset.r }); });
      const x = document.getElementById('themeSwitch');
      if (x) x.onclick = () => send('theme', { theme: s.theme === 'christmas' ? 'classic' : 'christmas' });
      const b = document.getElementById('start');
      if (b) b.onclick = () => send('start');
    } else if (s.phase === 'intro') {
      app.innerHTML = `${hdr}<div class="center"><div class="muted">${s.final ? 'Final round' : `Round ${s.round} of ${s.rounds}`}</div>
        <div class="huge">${s.final ? '×2' : s.round}</div><p class="muted">Watch the TV. Answer fast!</p></div>
        ${vipBar('<button class="alt" id="next">Skip</button>')}`;
      bindNext();
    } else if (s.phase === 'guess') {
      const locked = s.myAnswer != null;
      app.innerHTML = `${hdr}<div class="ptime"><div id="ptime"></div></div>
        <div class="worth" id="worth">${locked ? `Locked in. Waiting for the others…` : 'Worth <b id="pts">1000</b> if right'}</div>
        <div class="answers ${locked ? 'locked' : ''}">${s.choices.map((c, i) => `<button class="c${i} ${s.myAnswer === i ? 'picked' : ''}" data-i="${i}" ${locked ? 'disabled' : ''}><span class="ic">${T.icons[i]}</span><span>${esc(c)}</span></button>`).join('')}</div>
        <p class="err">${esc(error)}</p>`;
      app.querySelectorAll('[data-i]').forEach((b) => {
        b.onclick = () => { if (navigator.vibrate) navigator.vibrate(25); send('answer', { choice: +b.dataset.i }); };
      });
    } else if (s.phase === 'reveal') {
      const answered = s.myAnswer != null;
      app.innerHTML = `${hdr}<div class="verdict">
          <div class="mark">${s.right ? '🎉' : answered ? '❌' : '⏰'}</div>
          <div class="pts">${s.right ? '+' + s.gained : answered ? 'Nope!' : 'Too slow!'}</div>
          <div class="sub">It was <b>${esc(s.answer)}</b></div>
          ${s.right && me.streak >= 3 ? `<div class="sub">🔥 ${me.streak} in a row: streak bonus!</div>` : ''}
          <div class="sub">You're ${ORD(s.place)} with ${me.score}</div>
        </div>
        ${vipBar('<button class="big" id="next">Next picture</button>')}`;
      bindNext();
    } else if (s.phase === 'podium') {
      app.innerHTML = `${hdr}<div class="center"><div class="muted">Game over! You came</div>
        <div class="huge">${s.place === 1 ? '🏆' : ORD(s.place)}</div><p>${me.score} points</p></div>
        ${vipBar('<button class="big" id="again">Play again</button><button class="alt" id="lobby">Back to lobby</button>')}
        ${PARTY.backButton()}
        <p class="err">${esc(error)}</p>`;
      const a = document.getElementById('again');
      if (a) a.onclick = () => send('start');
      const l = document.getElementById('lobby');
      if (l) l.onclick = () => send('backToLobby');
    }
  }

  function bindNext() {
    const n = document.getElementById('next');
    if (n) n.onclick = () => send('next', { from: state.phase });
  }

  // The time bar and the points ticker run locally between server updates
  function tick() {
    requestAnimationFrame(tick);
    if (!state || state.phase !== 'guess') return;
    const t = performance.now() - phaseStart;
    const left = Math.max(0, 1 - t / state.guessMs);
    const bar = document.getElementById('ptime');
    if (bar) { bar.style.width = left * 100 + '%'; bar.style.background = left < 0.3 ? 'var(--main)' : ''; }
    const pts = document.getElementById('pts');
    const bonus = state.me && state.me.streak >= 2 ? 150 : 0; // the third right answer in a row earns the streak bonus
    if (pts) pts.textContent = (Math.round((100 + 900 * left) / 10) * 10 + bonus) * (state.final ? 2 : 1);
  }
  requestAnimationFrame(tick);
  render();
})();
