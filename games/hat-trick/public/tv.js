// Hat Trick: TV screen. Renders whatever state the server sends; never decides anything itself.
(() => {
  const stage = document.getElementById('stage');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const socket = PARTY.socket();
  const FRAME_W = 1060;
  const FRAME_H = 640;

  const fit = () => { stage.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  // Colours follow <html data-theme>, words and art follow THEMES, sounds follow SFX.use
  const backdrop = document.getElementById('backdrop');
  let themeName = '';
  let T = null;
  function setTheme(name) {
    if (name === themeName || !THEMES[name]) return;
    themeName = name;
    T = THEMES[name];
    document.documentElement.dataset.theme = name;
    backdrop.innerHTML = T.backdrop();
    SFX.use(name);
  }
  setTheme('classic');
  const toggleTheme = () => socket.emit('theme', { theme: themeName === 'christmas' ? 'classic' : 'christmas' }, () => {});

  // Sound unlocks on the first click or key; Space/Enter advances, C toggles Christmas mode, F is fullscreen
  const hint = document.getElementById('soundHint');
  const unlock = () => { SFX.unlock(); setTimeout(() => { if (SFX.on) hint.classList.add('gone'); }, 100); };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', (e) => {
    unlock();
    if (e.key === 'f' || e.key === 'F') {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {});
    } else if ((e.key === 'c' || e.key === 'C') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (state && state.phase === 'lobby') toggleTheme();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!state) return;
      if (state.phase === 'lobby' || state.phase === 'podium') socket.emit('start', {}, () => {});
      else socket.emit('next', { from: state.phase }, () => {});
    } else if (e.key === 'Escape' && state && state.phase === 'podium') socket.emit('backToLobby', {}, () => {});
  });

  let state = null;
  let screenKey = '';
  let phaseKey = '';
  let phaseStart = 0;
  let lastTick = -1;

  socket.on('connect', () => socket.emit('tv:hello', {}, () => {}));
  socket.on('state', (s) => {
    setTheme(s.theme);
    const pk = s.phase + ':' + s.round;
    if (pk !== phaseKey) {
      phaseStart = performance.now() - (s.elapsed || 0);
      onPhaseChange(s, state);
      phaseKey = pk;
    }
    state = s;
    render();
  });

  function onPhaseChange(s, prev) {
    lastTick = -1;
    if (s.phase === 'intro') SFX.whoosh();
    if (s.phase === 'guess') SFX.start();
    if (s.phase === 'reveal') {
      const anyRight = s.players.some((p) => p.right);
      if (anyRight) SFX.reveal(); else SFX.nobody();
    }
    if (s.phase === 'podium' && prev && prev.phase !== 'podium') SFX.fanfare();
  }

  const since = () => performance.now() - phaseStart;
  const ranked = (players) => [...players].sort((a, b) => b.score - a.score);

  function render() {
    const s = state;
    const key = s.theme + (s.phase === 'guess' || s.phase === 'reveal' ? 'round' + s.round : s.phase + s.round);
    if (key !== screenKey) { screenKey = key; build(s); }
    update(s);
  }

  // ---------- screens ----------
  function build(s) {
    if (s.phase === 'lobby') {
      stage.innerHTML = `
        <div class="logo"><span class="hat-icon">${T.hat}</span><div><h1>Hat Trick</h1><div class="sub">${T.tagline}</div></div></div>
        <button class="switch" id="themeSwitch" type="button" role="switch" aria-checked="${s.theme === 'christmas'}" tabindex="-1"><kbd>C</kbd>Christmas mode<i></i></button>
        <div class="lobby">
          <div class="joinbox"><div class="qr"><img src="qr.png" alt="Scan to join"></div>
            <div class="code">Room <b>${esc(s.room)}</b></div>
            <div class="url">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
          <div class="lobby-right">
            <div class="how">
              <div><b>1</b> ${T.howCrop}</div>
              <div><b>2</b> ${T.howZoom}</div>
              <div><b>3</b> Pick the anime on your phone. Faster = more points</div>
              <div><b>🔥</b> Three right in a row: streak bonus. Last round counts double</div>
            </div>
            <div class="lobby-status" id="lobbyStatus"></div>
            <div class="players" id="players"></div>
          </div>
        </div>`;
      document.getElementById('themeSwitch').onclick = toggleTheme;
    } else if (s.phase === 'intro') {
      stage.innerHTML = `<div class="intro">
        <div class="intro-label">${s.final ? 'Final round' : 'Round'}</div>
        <div class="intro-num">${s.final ? '×2' : s.round}</div>
        <div class="intro-of">${s.final ? 'Double points!' : 'of ' + s.rounds}</div></div>`;
    } else if (s.phase === 'guess' || s.phase === 'reveal') {
      stage.innerHTML = `
        <div class="topbar"><div class="roundtag ${s.final ? 'final' : ''}">${s.final ? 'FINAL ROUND · DOUBLE POINTS' : `Round ${s.round} of ${s.rounds}`}</div>
          <div class="prompt" id="prompt">Which anime is this?</div></div>
        <div class="play">
          <div class="left">
            <div class="frame" id="frame" style="width:${FRAME_W}px;height:${FRAME_H}px"><div class="win"><img id="pic" alt="" draggable="false"></div><div class="frame-shade"></div>
              <div class="answer-banner" id="banner"></div></div>
            <div class="timebar"><div id="timefill"></div></div>
          </div>
          <div class="right">
            <div class="choices" id="choices">${s.choices.map((c, i) => `<div class="choice c${i}" data-i="${i}"><span class="ic">${T.icons[i]}</span><span class="t">${esc(c)}</span></div>`).join('')}</div>
            <div class="mini" id="mini"></div>
          </div>
        </div>`;
      const img = document.getElementById('pic');
      img.onload = () => { img.classList.add('ready'); };
      img.src = s.picture.url;
    } else if (s.phase === 'podium') {
      const r = ranked(s.players);
      const top = [r[1], r[0], r[2]];
      const streaker = [...s.players].sort((a, b) => (b.bestStreak || 0) - (a.bestStreak || 0))[0];
      const sharp = [...s.players].sort((a, b) => (b.rightCount || 0) - (a.rightCount || 0))[0];
      const awards = [
        sharp && sharp.rightCount ? `🎯 Most spotted: <b>${esc(sharp.name)}</b> (${sharp.rightCount}/${s.rounds})` : '',
        streaker && streaker.bestStreak >= 3 ? `🔥 Longest streak: <b>${esc(streaker.name)}</b> (${streaker.bestStreak})` : '',
      ].filter(Boolean);
      stage.innerHTML = `
        <h1 class="podium-title">Final scores</h1>
        <div class="podium">${top.map((p, i) => p ? `<div class="step s${[2, 1, 3][i]}"><div class="pname">${[2, 1, 3][i] === 1 ? '👑 ' : ''}${esc(p.name)}</div><div class="pscore">${p.score}</div><div class="block">${[2, 1, 3][i]}</div></div>` : '<div class="step empty"></div>').join('')}</div>
        <div class="rest">${r.slice(3).map((p, i) => `<span>${i + 4}. ${esc(p.name)} <b>${p.score}</b></span>`).join('')}</div>
        <div class="awards">${awards.map((a) => `<span>${a}</span>`).join('')}</div>
        <div class="again">👑 VIP: play again from your phone, or press Space</div>`;
    }
  }

  function update(s) {
    if (s.phase === 'lobby') {
      const st = document.getElementById('lobbyStatus');
      st.innerHTML = s.players.length
        ? `<b>${s.players.length}</b> ${T.crowd(s.players.length)} in · ${s.rounds} rounds · waiting for 👑 to start`
        : 'Scan the code to join';
      document.getElementById('players').innerHTML = s.players.map((p) => `<div class="player ${p.connected ? '' : 'off'}">${p.id === s.vipId ? '👑 ' : ''}${esc(p.name)}</div>`).join('');
    }
    if (s.phase === 'guess' || s.phase === 'reveal') {
      const mini = document.getElementById('mini');
      mini.innerHTML = ranked(s.players).map((p) => {
        let tag = '';
        if (s.phase === 'guess') tag = p.answered ? '<span class="lock">🔒</span>' : '<span class="think">…</span>';
        else tag = p.right ? `<span class="plus">+${p.gained}</span>` : '<span class="miss">✗</span>';
        return `<div class="mrow ${p.connected ? '' : 'off'} ${s.phase === 'reveal' ? (p.right ? 'good' : 'bad') : ''}"><span class="mn">${esc(p.name)}${p.streak >= 3 ? ' 🔥' : ''}</span><span class="ms">${p.score}</span>${tag}</div>`;
      }).join('');
      if (s.phase === 'reveal') {
        const right = s.choices.indexOf(s.answer.anime);
        document.querySelectorAll('.choice').forEach((el) => el.classList.toggle(+el.dataset.i === right ? 'correct' : 'wrong', true));
        const banner = document.getElementById('banner');
        if (!banner.classList.contains('show')) {
          const winners = s.players.filter((p) => p.right).sort((a, b) => a.answeredMs - b.answeredMs);
          banner.innerHTML = `<div class="an">${esc(s.answer.anime)}</div>${s.answer.character ? `<div class="ch">${esc(s.answer.character)}</div>` : ''}
            <div class="who">${winners.length ? `⚡ Fastest: <b>${esc(winners[0].name)}</b> in ${(winners[0].answeredMs / 1000).toFixed(1)}s` : T.nobody}</div>`;
          banner.classList.add('show');
          document.getElementById('prompt').textContent = winners.length ? `${winners.length} of ${s.players.length} got it` : 'Stumped everyone';
          document.getElementById('frame').classList.add('revealed');
        }
      }
    }
  }

  // ---------- the zoom: from the hat to the whole picture ----------
  // The picture is seen through a peephole: a square window around the hat that widens to the
  // whole frame while the picture zooms out, so even narrow portrait pictures start as a tight crop.
  function zoomAt(p, pic) {
    const { w, h, hat } = pic;
    const win = FRAME_H + (FRAME_W - FRAME_H) * p; // window width; its height is the frame's
    const s0 = Math.min(FRAME_W / w, FRAME_H / h); // whole picture visible
    const sFill = Math.max(FRAME_H / w, FRAME_H / h); // the square window full of picture
    const sTight = Math.max(sFill, s0, FRAME_H / (2 * hat.r * w)); // the hat fills the window
    const scale = sTight * Math.pow(s0 / sTight, p);
    let cx = (hat.x + (0.5 - hat.x) * p) * w;
    let cy = (hat.y + (0.5 - hat.y) * p) * h;
    // Keep the window filled with picture while the picture is bigger than it
    const hw = win / 2 / scale;
    const hh = FRAME_H / 2 / scale;
    cx = hw * 2 >= w ? w / 2 : Math.min(Math.max(cx, hw), w - hw);
    cy = hh * 2 >= h ? h / 2 : Math.min(Math.max(cy, hh), h - hh);
    const side = Math.max(0, (FRAME_W - Math.min(win, w * scale)) / 2);
    return {
      transform: `translate(${FRAME_W / 2 - cx * scale}px, ${FRAME_H / 2 - cy * scale}px) scale(${scale})`,
      clip: `inset(0 ${side}px 0 ${side}px round 18px)`,
    };
  }
  function place(img, z) {
    img.style.transform = z.transform;
    img.parentNode.style.clipPath = z.clip;
  }

  function frame() {
    requestAnimationFrame(frame);
    const s = state;
    if (!s) return;
    if (s.phase === 'guess' || s.phase === 'reveal') {
      const img = document.getElementById('pic');
      const fill = document.getElementById('timefill');
      if (!img) return;
      const t = since();
      if (s.phase === 'guess') {
        const lin = Math.min(1, Math.max(0, (t - 1200) / (s.guessMs - 1200)));
        place(img, zoomAt(Math.pow(lin, 2), s.picture));
        const left = Math.max(0, 1 - t / s.guessMs);
        fill.style.width = left * 100 + '%';
        fill.classList.toggle('low', left < 0.3);
        const secLeft = Math.ceil((s.guessMs - t) / 1000);
        if (secLeft <= 5 && secLeft > 0 && secLeft !== lastTick) { lastTick = secLeft; SFX.tick(); }
      } else {
        place(img, zoomAt(1, s.picture));
        fill.style.width = Math.max(0, 1 - t / s.revealMs) * 100 + '%';
        fill.classList.add('reveal');
      }
    }
  }
  requestAnimationFrame(frame);
})();
