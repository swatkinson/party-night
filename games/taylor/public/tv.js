// Taylor's Highly Specific Music Game — TV screen. Renders the server's state and plays the music
// it's told to (audio.js). The server decides everything; the TV only says when a song is ready.
(() => {
  const stage = document.getElementById('stage');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const socket = PARTY.socket();
  const SHAPES = ['▲', '◆', '●', '■', '★', '♥'];

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  let s = null; // latest state
  let endsAt = 0; // local clock time the current timer runs out
  let shown = ''; // which screen is rendered, so we only rebuild it when it changes
  let readyFor = 0; // token we've already reported ready (or failed) for
  let playedFor = ''; // what's already playing, e.g. "guess:12" or "step:12:3"
  let ticked = -1;
  let timerKey = '';
  let timerTotal = 1;

  // ---------- sound gate: browsers block audio until a click or a key ----------
  async function enableSound() {
    const on = await Tunes.unlock().catch(() => false);
    socket.emit('tv:audio', { on });
    render(true);
  }
  addEventListener('pointerdown', () => { if (!Tunes.isOn()) enableSound(); });

  socket.on('connect', () => { socket.emit('tv:hello'); socket.emit('tv:audio', { on: Tunes.isOn() }); });
  socket.on('state', (st) => {
    s = st;
    endsAt = performance.now() + st.msLeft;
    const tk = `${st.phase}:${st.token}:${st.step}`;
    if (tk !== timerKey) { timerKey = tk; timerTotal = Math.max(1, st.msLeft); }
    sync();
    render();
  });

  // ---------- keyboard / remote ----------
  addEventListener('keydown', (e) => {
    if (!Tunes.isOn()) { enableSound(); return; }
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); return; }
    if (!s) return;
    const lobbyish = s.phase === 'lobby' || s.phase === 'final';
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (lobbyish) socket.emit('start', {}, () => {}); else socket.emit('advance', {}, () => {});
    }
    if (lobbyish && (e.key === 'l' || e.key === 'L')) {
      const ks = Object.keys(s.lengths);
      socket.emit('settings', { length: ks[(ks.indexOf(s.settings.length) + 1) % ks.length] });
    }
    if (lobbyish && (e.key === 'e' || e.key === 'E')) {
      const ks = Object.keys(s.eras);
      socket.emit('settings', { era: ks[(ks.indexOf(s.settings.era) + 1) % ks.length] });
    }
    if (e.key === 'Escape' && !lobbyish) socket.emit('backToLobby');
  });

  // ---------- audio: follow the state ----------
  function sync() {
    for (const id of s.upcoming || []) Tunes.load(id).catch(() => {}); // preload the next songs
    if (s.phase === 'loading' && s.play && readyFor !== s.token) {
      const token = s.token;
      readyFor = token;
      Tunes.stopAll();
      Promise.all(s.play.ids.map(Tunes.load))
        .then(() => socket.emit('tv:ready', { token }))
        .catch(() => socket.emit('tv:failed', { token }));
    }
    if (!Tunes.isOn()) return;
    let want = '';
    if (s.phase === 'guess') want = s.round.key === 'ladder' ? `step:${s.token}:${s.step}` : `guess:${s.token}`;
    else if (s.phase === 'reveal') want = `reveal:${s.token}`;
    if (want === playedFor) return;
    playedFor = want;
    if (!want) { Tunes.stopAll(0.6); return; }
    if (s.phase === 'reveal') {
      Tunes.sting('reveal');
      // The payoff: the real chorus, untouched
      Tunes.play(s.play.ids, 'normal', { dur: Math.max(3, s.msLeft / 1000 - 0.8), volume: 0.95, fadeIn: 0.4 });
    } else if (s.round.key === 'ladder') {
      Tunes.play(s.play.ids, 'normal', { dur: s.ladder.steps[s.step] / 1000 });
    } else {
      Tunes.play(s.play.ids, s.play.fx === 'mashup' ? 'normal' : s.play.fx);
    }
  }

  // ---------- rendering ----------
  const shape = (i) => `<div class="shape" style="background:var(--o${i})">${SHAPES[i]}</div>`;
  const eq = (n = 9) => `<div class="eq">${Array.from({ length: n }, (_, i) => `<i style="animation-delay:${(i * 137) % 900 / 1000}s"></i>`).join('')}</div>`;
  const chips = (ps, cls = () => '') => ps.map((p) => `<div class="chip ${p.connected ? '' : 'off'} ${cls(p)}">${p.id === s.vipId ? '👑' : ''}${esc(p.name)}</div>`).join('');
  const top = () => `<div class="topbar"><span class="pill">${s.round.icon} <b>${esc(s.round.name)}</b></span><span class="pill">Round <b>${s.round.n}</b>/${s.round.of} · Song <b>${s.round.q}</b>/${s.round.qOf}</span><span class="pill">Room <b>${esc(s.room)}</b></span></div>`;
  const timerBar = () => `<div class="timer"><i id="tbar"></i></div>`;

  function render(force) {
    if (!s) return;
    const key = [s.phase, s.token, s.round?.n, s.phase === 'lobby' || s.phase === 'final' ? JSON.stringify([s.players, s.settings, s.vipId]) : '', s.phase === 'reveal' || s.phase === 'scores' ? s.players.map((p) => p.score).join() : '', s.audioOn].join('|');
    if (key !== shown || force) { shown = key; build(); }
    update();
    gate();
  }

  function gate() {
    let g = stage.querySelector('.gate');
    if (Tunes.isOn()) { g?.remove(); return; }
    if (!g) {
      g = document.createElement('div');
      g.className = 'gate';
      g.innerHTML = '<div><div class="big">🔊</div><h2>Click or press any key to turn on the sound</h2><p>It\'s a music game. The TV needs to be loud.</p></div>';
      stage.appendChild(g);
    }
  }

  function build() {
    const p = s.phase;
    if (p === 'lobby') {
      stage.innerHTML = `
        <div class="lobby">
          <div>
            <div class="logo"><div class="l1">TAYLOR'S</div><div class="l2 grad">Highly Specific</div><div class="l3">Music Game</div></div>
            <div class="tagline">Name the 2010s hit. No intros, no skits, just the hook… mostly.</div>
            <div class="players">${s.players.length ? chips(s.players) : '<span class="muted" style="font-size:28px">Scan the code to join. 1–12 players.</span>'}</div>
            <div class="settings"><span><kbd>L</kbd>${esc(s.lengths[s.settings.length].label)}</span><span><kbd>E</kbd>${esc(s.eras[s.settings.era].label)}</span></div>
            <div class="hint">${s.players.length ? 'The 👑 VIP starts from their phone, or press <b>Enter</b>.' : 'Phones are the buzzers. The TV is the speaker.'}</div>
          </div>
          <div class="qrbox"><div class="qr"><img src="qr.png" alt="Scan to join"></div>
            <div class="code">Room code<b>${esc(s.room)}</b></div><div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        </div>`;
    } else if (p === 'intro') {
      Tunes.sting('round');
      stage.innerHTML = `<div class="center intro">
        <div class="num">Round ${s.round.n} of ${s.round.of}</div>
        <div class="icon">${s.round.icon}</div>
        <h2 class="grad">${esc(s.round.name)}</h2>
        <p>${esc(s.round.blurb)}</p>
        ${s.round.key === 'ladder' ? `<div class="ladder">${s.ladder.steps.map((ms, i) => `<div><b>${ms / 1000}s</b><span>${s.ladder.points[i]} pts</span></div>`).join('')}</div>` : ''}
      </div>${timerBar()}`;
    } else if (p === 'loading') {
      stage.innerHTML = `${top()}<div class="center"><div class="vinyl"></div><p class="muted" style="font-size:34px;margin-top:40px">Cueing up the track…</p></div>`;
    } else if (p === 'guess') {
      const six = s.options.length > 4;
      stage.innerHTML = `${top()}
        ${s.round.key === 'ladder' ? `<div class="ladder" id="ladder">${s.ladder.steps.map((ms, i) => `<div data-i="${i}"><b>${ms / 1000}s</b><span>${s.ladder.points[i]} pts</span></div>`).join('')}</div>` : ''}
        <div class="viz"><canvas id="viz" width="1200" height="230"></canvas></div>
        ${six ? '<div class="muted" style="text-align:center;font-size:28px;font-weight:800;margin-top:-10px">Two songs are playing. Pick both!</div>' : ''}
        <div class="options ${six ? 'six' : ''}">${s.options.map((o, i) => `<div class="opt" style="animation-delay:${i * 60}ms">${shape(i)}<div><div class="t">${esc(o.title)}</div><div class="a">${esc(o.artist)}</div></div></div>`).join('')}</div>
        ${timerBar()}
        <div class="players" id="locks" style="margin-top:18px"></div>`;
      vizLoop();
    } else if (p === 'reveal') {
      const a = s.answer;
      const mash = a.songs.length > 1;
      const gains = [...s.players].sort((x, y) => y.gained - x.gained);
      stage.innerHTML = `${top()}
        <div class="reveal ${mash ? 'mash' : ''}">
          <div class="arts">${a.songs.map((x) => `<div class="art ${mash ? 'two' : ''}" style="background-image:url(art/${x.id})"></div>`).join('')}</div>
          <div>
            ${a.songs.map((x) => `<div class="song"><h2>${esc(x.title)}</h2><h3>${esc(x.artist)}</h3><span class="year">${x.year}</span></div>`).join('')}
            <div class="first">${a.first ? `⚡ ${esc(a.first.name)} knew it in ${(a.first.ms / 1000).toFixed(1)}s (+100)` : s.players.some((x) => x.wasRight) ? '' : 'Nobody got it. Embarrassing for everyone.'}</div>
            <div class="gains">${gains.map((x) => `<div class="chip ${x.gained ? '' : 'miss'}">${esc(x.name)} ${x.gained ? `<b>+${x.gained}</b>` : '✗'}</div>`).join('')}</div>
          </div>
        </div>${timerBar()}`;
    } else if (p === 'scores') {
      const max = Math.max(1, ...s.players.map((x) => x.score));
      stage.innerHTML = `<div class="topbar"><span class="pill">After round <b>${s.round.n}</b> of ${s.round.of}</span><span class="pill">Room <b>${esc(s.room)}</b></span></div>
        <div class="center" style="justify-content:flex-start"><h2 style="font-size:80px;margin:20px 0 0" class="grad">Leaderboard</h2>
        <div class="board">${s.players.slice(0, 8).map((x, i) => `<div class="row" style="animation-delay:${i * 80}ms"><div class="pos">#${i + 1}</div><div>${esc(x.name)}<div class="bar" style="width:${(x.score / max) * 100}%"></div></div><div class="sc">${x.score}</div></div>`).join('')}</div></div>${timerBar()}`;
    } else if (p === 'final') {
      Tunes.sting('win');
      const f = s.final;
      const order = [1, 0, 2].filter((i) => f.podium[i]);
      stage.innerHTML = `<div class="center" style="justify-content:flex-start">
        <h2 style="font-size:84px;margin:0" class="grad">${f.podium[0] ? `${esc(f.podium[0].name)} wins!` : 'Game over'}</h2>
        <div class="podium">${order.map((i) => `<div class="p p${i + 1}"><div class="name">${esc(f.podium[i].name)}</div><div class="pts">${f.podium[i].score} pts</div><div class="block">${i + 1}</div></div>`).join('')}</div>
        <div class="awards">${f.awards.map((w) => `<div>${esc(w.title)}: <b>${esc(w.name)}</b> (${esc(w.detail)})</div>`).join('')}</div>
        <div class="hint">VIP: play again from your phone, or press <b>Enter</b> · <b>L</b>/<b>E</b> change length and era</div>
      </div>`;
    }
  }

  // Cheap per-state updates without rebuilding the screen
  function update() {
    const p = s.phase;
    if (p === 'guess') {
      const locks = document.getElementById('locks');
      if (locks) locks.innerHTML = chips(s.players.filter((x) => x.connected), (x) => (x.answered ? 'in' : ''));
      document.querySelectorAll('#ladder div').forEach((d) => {
        const i = Number(d.dataset.i);
        d.className = i === s.step ? 'now' : i < s.step ? 'done' : '';
      });
    }
    if (p === 'reveal' && s.answer) {
      document.querySelectorAll('.opt').forEach((d, i) => d.classList.add(s.answer.correct.includes(i) ? 'right' : 'wrong'));
    }
  }

  // Timer bar and the last-five-seconds tick
  (function frame() {
    requestAnimationFrame(frame);
    const bar = document.getElementById('tbar');
    if (!bar || !s) return;
    const left = Math.max(0, endsAt - performance.now());
    bar.style.transform = `scaleX(${Math.min(1, left / timerTotal)})`;
    const sec = Math.ceil(left / 1000);
    if (s.phase === 'guess' && s.round?.key !== 'ladder' && sec <= 5 && sec > 0 && sec !== ticked) { ticked = sec; Tunes.sting('tick'); }
  })();

  // Live visualiser of whatever's playing
  function vizLoop() {
    const c = document.getElementById('viz');
    if (!c) return;
    const g = c.getContext('2d');
    const bars = 64;
    const draw = () => {
      if (!c.isConnected) return;
      requestAnimationFrame(draw);
      const d = Tunes.spectrum();
      g.clearRect(0, 0, c.width, c.height);
      const w = c.width / bars;
      const grad = g.createLinearGradient(0, 0, c.width, 0);
      grad.addColorStop(0, '#29E4FF'); grad.addColorStop(0.5, '#FF2E93'); grad.addColorStop(1, '#FFD23F');
      g.fillStyle = grad;
      for (let i = 0; i < bars; i++) {
        const v = (d[Math.floor(i * 1.4) + 1] || 0) / 255;
        const h = Math.max(6, v * c.height * 0.95);
        const x = i * w + 3;
        const y = (c.height - h) / 2;
        g.beginPath();
        g.roundRect ? g.roundRect(x, y, w - 6, h, 6) : g.rect(x, y, w - 6, h);
        g.fill();
      }
    };
    draw();
  }
})();
