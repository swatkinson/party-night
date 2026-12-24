// Dialed In: TV screen
(function () {
  const socket = PARTY.socket(); // this room's channel (party.js is served by the hub)
  let st = null, offset = 0;
  const now = () => Date.now() + offset;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = (id) => st?.players.find((p) => p.id === id);
  const nm = (id) => P(id)?.name || '?';
  const col = (id) => P(id)?.color || '#8C806C';

  drawBackground($('bg'));
  $('mark').innerHTML = markHtml();

  // ---------- stage scaling ----------
  function fit() {
    const s = Math.min(innerWidth / 1600, innerHeight / 900);
    const el = $('stage');
    el.style.transform = `scale(${s})`;
    el.style.left = (innerWidth - 1600 * s) / 2 + 'px';
    el.style.top = (innerHeight - 900 * s) / 2 + 'px';
  }
  addEventListener('resize', fit); fit();

  // ---------- sound ----------
  const unlock = () => { Sound.unlock(); setTimeout(() => $('soundToast').classList.toggle('hidden', Sound.unlocked), 100); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  setTimeout(() => $('soundToast').classList.toggle('hidden', Sound.unlocked), 600);
  const sfx = (n, o) => Sound.play(n, o);
  socket.on('sfx', (n) => {
    if (n === 'twist' || n === 'fanfare') return; // the wheel / final screen make their own
    sfx(n);
  });

  // ---------- controls ----------
  let ctlTimer;
  addEventListener('mousemove', () => { $('controls').classList.add('show'); clearTimeout(ctlTimer); ctlTimer = setTimeout(() => $('controls').classList.remove('show'), 2500); });
  const emit = (ev, d) => socket.emit(ev, d || {}, () => {});
  function fullscreen() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}); }
  function renderControls() {
    const b = [];
    const ph = st?.phase;
    b.push(`<button data-a="mute">${Sound.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>`);
    b.push('<button data-a="fs">⛶ Fullscreen</button>');
    b.push(`<button data-a="voice">${Voice.on ? '🗣 Voice on' : '🤐 Voice off'}</button>`);
    if (ph === 'lobby' && st.tutorial) b.push('<button data-a="tprev">◂ Back</button><button class="primary" data-a="tnext">Next ▸</button><button data-a="tstop">Exit tutorial</button>');
    else if (ph === 'lobby') b.push('<button data-a="howto">How to play</button>');
    if (ph === 'lobby' && st.canStart && !st.tutorial) b.push('<button class="primary" data-a="start">Start game</button>');
    if (ph === 'clue' || ph === 'twist') b.push('<button data-a="reveal">Reveal now</button><button data-a="next">Skip clue</button>');
    if (ph === 'write') b.push('<button data-a="next">End writing</button>');
    if (ph === 'lines') b.push('<button data-a="next">Reveal now</button>');
    if (ph === 'reveal') b.push('<button class="primary" data-a="next">Next ▸</button>');
    if (ph && ph !== 'lobby') b.push('<button data-a="lobby">Back to lobby</button>');
    const html = b.join('');
    if ($('controls').innerHTML !== html) $('controls').innerHTML = html;
    $('controls').classList.toggle('pin', ph === 'reveal' && revealDone);
  }
  $('controls').addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (!a) return;
    if (a === 'mute') { Sound.setMuted(!Sound.muted); if (Sound.muted) Voice.stop(); renderControls(); }
    if (a === 'voice') { Voice.set(!Voice.on); renderControls(); }
    if (a === 'howto') emit('tutorial', { action: 'start' });
    if (a === 'tprev') emit('tutorial', { action: 'prev' });
    if (a === 'tnext') emit('tutorial', { action: 'next' });
    if (a === 'tstop') emit('tutorial', { action: 'stop' });
    if (a === 'fs') fullscreen();
    if (a === 'start') emit('start');
    if (a === 'reveal') emit('forceReveal');
    if (a === 'next') emit('next');
    if (a === 'lobby' && confirm('End this game and go back to the lobby?')) emit('backToLobby');
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F') fullscreen();
    if (e.key === 'm' || e.key === 'M') { Sound.setMuted(!Sound.muted); if (Sound.muted) Voice.stop(); renderControls(); }
    if (e.key === 'v' || e.key === 'V') { Voice.set(!Voice.on); renderControls(); }
    if (st?.phase === 'lobby' && st.tutorial) {
      const last = st.tutorial.step >= st.tutorial.count - 1;
      if ((e.key === ' ' || e.key === 'Enter') && last && st.canStart) { e.preventDefault(); emit('start'); return; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); emit('tutorial', { action: 'next' }); }
      if (e.key === 'ArrowLeft') emit('tutorial', { action: 'prev' });
      if (e.key === 'Escape') emit('tutorial', { action: 'stop' });
      return;
    }
    if ((e.key === 'h' || e.key === 'H') && st?.phase === 'lobby') emit('tutorial', { action: 'start' });
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (st?.phase === 'lobby' && st.canStart) emit('start');
      else if (st?.phase === 'reveal' && revealDone) emit('next');
    }
  });

  // ---------- connection ----------
  socket.on('connect', () => { socket.emit('tv:hello', {}, () => {}); $('conn')?.remove(); });
  socket.on('disconnect', () => {
    if ($('conn')) return;
    $('stage').insertAdjacentHTML('beforeend', '<div class="conn" id="conn">Reconnecting to the game…</div>');
  });

  // ---------- dial ----------
  const dial = new Dial($('dial'), 'tv');
  const sketch = new SketchView($('sketchCanvas'));

  // ---------- render ----------
  let screen = null, lastPhase = null, lastTurnNo = -1, lastRoundIdx = -2, revealedTurn = -1, revealDone = false, wheelTurn = -1, lastPowerCount = 0;
  socket.on('state', (s) => {
    window.__st = s;
    st = s; offset = s.now - Date.now();
    try { render(); } catch (e) { console.error(e); }
    lastPhase = s.phase;
  });

  function show(id) {
    if (screen === id) return;
    screen = id;
    document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('on', el.id === 's-' + id));
  }

  function render() {
    const ph = st.phase;
    renderHeader();
    renderControls();
    music();
    if (ph !== 'lobby' || !st.tutorial) stopTutorial();
    if (ph === 'lobby' && st.tutorial) { show('tutorial'); renderTutorial(); }
    else if (ph === 'lobby') { show('lobby'); renderLobby(); }
    else if (ph === 'intro') { show('intro'); renderIntro(); }
    else if (ph === 'twist') { show('twist'); renderTwist(); }
    else if (ph === 'clue' || ph === 'reveal') { show('play'); renderPlay(); }
    else if (ph === 'write') { show('write'); renderWrite(); }
    else if (ph === 'lines') { show('lines'); renderLines(); }
    else if (ph === 'final') { show('final'); renderFinal(); }
    if (st.turn) lastTurnNo = st.turn.no;
    if (st.round) lastRoundIdx = st.round.idx;
  }

  function music() {
    const ph = st.phase, fin = st.round?.kind === 'finale';
    Sound.music(ph === 'lobby' ? 'lobby' : ph === 'final' ? 'results' : fin ? 'finale' : 'guessing');
  }

  function renderHeader() {
    const ph = st.phase, r = st.round;
    let html = '';
    const n = st.players.filter((p) => p.connected).length;
    if (ph === 'lobby') html = `<span class="pill">Lobby</span><span class="sub">${n} player${n === 1 ? '' : 's'}</span>`;
    else if (ph === 'intro') {
      html = '<div class="track">' + st.rounds.map((k, i) => {
        const label = k === 'finale' ? 'Finale' : `Round ${i + 1}`;
        const cls = i < r.idx ? 'done' : i === r.idx ? 'now' : '';
        return (i ? '<span class="sep"></span>' : '') + `<span class="${cls}">${label}${i < r.idx ? ' ✓' : ''}</span>`;
      }).join('') + '</div>';
    } else if (ph === 'write' || ph === 'lines') html = `<span class="pill">${r.kind === 'finale' ? 'Finale · 2× Points' : esc(r.label) + (r.kind === 'double' ? ' · Double Points' : '')}</span><span class="sub">${ph === 'write' ? 'Writing clues' : 'Placing lines'}</span>`;
    else if (ph === 'final') html = '<span class="pill">Final Results</span><span class="sub">Thanks for playing</span>';
    else if (r?.kind === 'finale') html = `<span class="pill">Finale · Clue ${st.turnInRound} of ${st.turnsInRound}</span><span class="sub">2× points</span>`;
    else if (r) html = `<span class="pill">${esc(r.label)}${r.kind === 'double' ? ' · Double Points' : ''}</span><span class="sub">Clue ${st.turnInRound} of ${st.turnsInRound}</span>`;
    if ($('meta').innerHTML !== html) $('meta').innerHTML = html;
  }

  // ---------- lobby ----------
  function renderLobby() {
    $('joinUrl').textContent = (st.joinUrl || location.host).replace(/^https?:\/\//, '');
    $('roomCode').textContent = PARTY.room;
    const ps = st.players;
    const roster = ps.map((p) => `<div class="pcard${p.connected ? '' : ' away'}" data-id="${p.id}"><span class="dot" style="--c:${p.color}"></span><span class="nm">${esc(p.name)}</span>${p.id === st.vipId ? '<span class="vip">♛ VIP</span>' : ''}</div>`).join('')
      + (ps.length < 12 ? `<div class="pcard more"><span class="dot"></span>${ps.length ? 'Room for more…' : 'Waiting for players…'}</div>` : '');
    const r = $('roster');
    r.classList.toggle('many', ps.length > 7);
    if (r.dataset.html !== roster) { r.dataset.html = roster; r.innerHTML = roster; }
    const s = st.settings;
    const packs = [s.packs.default && 'Default', s.packs.christmas && 'Christmas', s.packs.player && `Player cards <i>(${st.playerCardCount})</i>`].filter(Boolean);
    $('sPacks').innerHTML = packs.length ? packs.join(' · ') : '<i>None selected</i>';
    const rounds = [s.normalRounds && `${s.normalRounds} Normal`, s.doubleRounds && `${s.doubleRounds} Double points`, s.finale && 'Finale'].filter(Boolean);
    $('sRounds').innerHTML = rounds.length ? rounds.join(' · ') : '<i>No rounds</i>';
    const pw = Object.keys(POWER_INFO).filter((k) => s.powerups[k]).map((k) => POWER_INFO[k].name);
    $('sExtras').innerHTML = `Twists ${s.twists ? 'on' : 'off'} · ${pw.length ? 'Power-ups: ' + pw.join(', ') : 'No power-ups'}`;
    const vip = P(st.vipId);
    const n = ps.filter((p) => p.connected).length;
    $('lobbyWait').innerHTML = n < 2 ? 'Need at least 2 players — scan the code!'
      : !st.canStart ? `${esc(vip?.name || 'The VIP')} needs to pick at least one pack and round`
        : `${esc(vip?.name || 'The VIP')} is setting up the game…`;
  }

  // ---------- how to play ----------
  // The TV narrates each step sentence by sentence (highlighting it in the caption and cueing the
  // matching animation), then asks the server to move on. The server only accepts that 'auto' step if
  // it still names the current step, so the VIP pressing Next mid-sentence simply wins.
  const tdial = new Dial($('tutDial'), 'tv');
  const EX = { target: 72, band: 3.6, guesses: [{ id: 'a', name: 'Zoe', color: '#3D6CD6', value: 66 }, { id: 'b', name: 'Max', color: '#8A55C9', value: 71.4 }, { id: 'c', name: 'Nana', color: '#3C9A5A', value: 76 }] };
  const exPoints = (v) => { const d = Math.abs(v - EX.target); return d <= EX.band / 2 ? 4 : d <= EX.band * 1.5 ? 3 : d <= EX.band * 2.5 ? 2 : 0; };
  const exNeedles = () => EX.guesses.map((g) => ({ id: g.id, value: g.value, color: g.color, label: g.name }));
  let tutSeq = null, sweepRaf = null, tutTimers = [];
  const tutLater = (ms, fn) => tutTimers.push(setTimeout(fn, ms));

  function stopTutorial() {
    if (tutSeq === null) return;
    tutSeq = null;
    Voice.stop();
    cancelAnimationFrame(sweepRaf);
    tutTimers.forEach(clearTimeout); tutTimers = [];
  }

  function renderTutorial() {
    const tu = st.tutorial;
    if (tutSeq === tu.seq) return;
    stopTutorial();
    tutSeq = tu.seq;
    const steps = TUTORIAL.steps(st.settings), i = Math.min(tu.step, steps.length - 1), step = steps[i];
    $('tutStep').textContent = `How to play · ${i + 1} of ${steps.length}`;
    $('tutTitle').textContent = step.title;
    $('tutTitle').style.animation = 'none'; void $('tutTitle').offsetWidth; $('tutTitle').style.animation = '';
    $('tutDots').innerHTML = steps.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('');
    $('tutCaption').innerHTML = step.say.map((t) => `<p>${esc(t)}</p>`).join('');
    $('tutBanner').classList.add('hidden');
    const cue = setupTutorialStep(step);
    narrate(step, cue, tu.seq, tu.step);
  }

  async function narrate(step, cue, seq, idx) {
    const ps = [...$('tutCaption').children];
    await sleep(500);
    for (let k = 0; k < step.say.length; k++) {
      if (tutSeq !== seq) return;
      ps.forEach((p, j) => { p.className = j < k ? 'done' : j === k ? 'now' : ''; });
      cue(k);
      await Voice.say(step.say[k]);
      await sleep(250);
    }
    if (tutSeq !== seq) return;
    ps.forEach((p) => (p.className = 'done'));
    await sleep(step.practice ? 7000 : step.id === 'ready' ? 4000 : 1400); // time to try the dial on the practice step
    if (tutSeq === seq && step.id !== 'ready') emit('tutorial', { action: 'auto', step: idx, seq });
  }

  // Lays out one step's visual; returns cue(k), called as sentence k starts.
  function setupTutorialStep(step) {
    const panel = $('tutPanel'), wrap = $('tutDialWrap'), clue = $('tutClue');
    const usePanel = (html) => { wrap.classList.add('hidden'); clue.innerHTML = ''; panel.classList.remove('hidden'); panel.innerHTML = html; };
    panel.classList.add('hidden'); wrap.classList.remove('hidden'); $('tutSecret').classList.add('hidden');
    clue.innerHTML = '';
    tdial.clear('needles', 'labels', 'avg', 'pops', 'erasers', 'ghosts');
    tdial.setAvg(null);
    tdial.setTarget(null);
    tdial.setCover(false);
    const showClue = () => { clue.innerHTML = '<span class="typed"><span class="q">“</span>Coffee<span class="q">”</span></span>'; };
    const sweep = () => { // a needle drifting back and forth across the scale
      const t0 = performance.now();
      tdial.setNeedles([{ id: 's', value: 50, color: '#EE6A3A' }]);
      const g = tdial.layers.needles.firstElementChild;
      (function loop() {
        const v = 50 + 44 * Math.sin((performance.now() - t0) / 900);
        if (g) g.style.transform = `rotate(${(v - 50) * 1.8}deg)`;
        sweepRaf = requestAnimationFrame(loop);
      })();
    };
    switch (step.id) {
      case 'welcome': {
        tdial.setCover(true);
        return () => {};
      }
      case 'spectrum':
        return (k) => { if (k === 1) sweep(); };
      case 'target':
        tdial.setCover(true);
        return (k) => {
          if (k === 1) { tdial.setTarget(EX.target, EX.band); sfx('reveal'); tdial.openCover(); $('tutSecret').classList.remove('hidden'); }
        };
      case 'clue':
        tdial.setTarget(EX.target, EX.band);
        $('tutSecret').classList.remove('hidden');
        return (k) => { if (k === 1) tutLater(2600, () => { showClue(); sfx('submit'); }); };
      case 'guess':
        tdial.setCover(true); showClue();
        return (k) => { if (k === 1) tdial.setNeedles(exNeedles(), { reserve: 62, animate: true, delay: 1200, stagger: 900, onEach: () => sfx('tick') }); };
      case 'reveal':
        tdial.setCover(true); showClue();
        tdial.setNeedles(exNeedles(), { reserve: 62 });
        return (k) => {
          if (k === 0) { tdial.setTarget(EX.target, EX.band); sfx('reveal'); tdial.openCover(); }
          if (k === 1) { tdial.pop(EX.guesses.map((g) => ({ id: g.id, text: '+' + exPoints(g.value), good: true }))); sfx('points'); }
          if (k === 2) { tdial.burst('b'); sfx('bullseye'); }
        };
      case 'giver': {
        showClue();
        tdial.setTarget(EX.target, EX.band);
        tdial.setNeedles(exNeedles(), { reserve: 62 });
        tdial.pop(EX.guesses.map((g) => ({ id: g.id, text: '+' + exPoints(g.value), good: true })), 0);
        const avg = +(EX.guesses.reduce((a, g) => a + g.value, 0) / EX.guesses.length).toFixed(1);
        return (k) => {
          if (k === 0) { sfx('whoosh'); tdial.setAvg(avg, true); }
          if (k === 1) { sfx('mindmeld'); const b = $('tutBanner'); b.className = 'banner mm'; b.innerHTML = '<div class="b-in"><div class="b-t">Mind Meld!</div><div class="b-s">Everyone scored: +2 for whoever wrote the clue</div></div>'; }
        };
      }
      case 'turns': {
        const ps = st.players.filter((p) => p.connected);
        const people = ps.length >= 2 ? ps : [{ id: 'x', name: 'You', color: '#EE6A3A' }, { id: 'y', name: 'Your friends', color: '#3D6CD6' }];
        usePanel(`<div class="tut-people">${people.map((p) => `<span class="chip" data-id="${p.id}"><span class="dot" style="--c:${p.color}"></span>${esc(p.name)}<span class="mic">✎</span></span>`).join('')}</div>`);
        const turnsCue = (k) => { if (k === 1) { n = 0; hop(); } };
        let n = 0;
        const hop = () => {
          panel.querySelectorAll('.chip').forEach((c, j) => { const on = j === n % people.length; c.classList.toggle('now', on); c.querySelector('.mic').textContent = on ? '💬' : '✓'; });
          n++; tutLater(1300, hop);
        };
        return turnsCue;
      }
      case 'rounds': {
        const s = st.settings, items = [];
        for (let k = 0; k < s.normalRounds; k++) items.push('<div class="tut-round"><b>Round ' + (items.length + 1) + '</b><span>Normal</span></div>');
        for (let k = 0; k < s.doubleRounds; k++) items.push('<div class="tut-round x2"><b>Round ' + (items.length + 1) + '</b><span>2× points</span></div>');
        if (s.finale) items.push('<div class="tut-round fin"><b>Finale</b><span>Same card · 2×</span></div>');
        usePanel(`<div class="tut-rounds">${items.map((h, k) => h.replace('class="tut-round', `style="animation-delay:${k * 0.15}s" class="tut-round`)).join('<span class="tut-arrow">›</span>')}</div>`);
        return () => {};
      }
      case 'finale': {
        const EXF = [{ id: 'a', name: 'Igloo', color: '#3D6CD6', target: 12, value: 15 }, { id: 'b', name: 'Bath', color: '#8A55C9', target: 57, value: 54 }, { id: 'c', name: 'Lava', color: '#EE6A3A', target: 88, value: 88 }];
        tdial.setSlices(EXF.map((f) => ({ value: f.target, band: EX.band, color: f.color })));
        return (k) => {
          if (k === 1) sfx('submit');
          if (k === 2) tdial.setNeedles(EXF.map((f) => ({ id: f.id, value: f.value, color: f.color, label: f.name })), { animate: true, stagger: 700, onEach: () => sfx('tick') });
        };
      }
      case 'twists': {
        usePanel(`<svg class="tut-wheel" viewBox="-260 -260 520 520" id="tutWheel"></svg>
          <div style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;width:100%">${TUTORIAL.TWISTS.map(([k, n]) => `<div class="tut-card card" data-k="${k}" style="width:180px;padding:14px 16px;flex-direction:row;align-items:center;gap:10px"><span class="ic" style="width:46px;height:46px;font-size:24px">${TWIST_INFO[k].icon}</span><b style="font-size:21px;white-space:nowrap">${n}</b></div>`).join('')}</div>`);
        drawWheel($('tutWheel'), 'tutWheelSpin');
        let angle = 0;
        return (k) => {
          const tw = TUTORIAL.TWISTS[k - 1];
          panel.querySelectorAll('.tut-card').forEach((c) => c.classList.toggle('now', !!tw && c.dataset.k === tw[0]));
          if (!tw) return;
          const seg = 360 / WHEEL.length, idx = WHEEL.indexOf(tw[0]);
          angle = Math.ceil(angle / 360) * 360 + 360 - idx * seg;
          $('tutWheelSpin').style.transform = `rotate(${angle}deg)`;
          sfx('wheelLand');
        };
      }
      case 'powers': {
        usePanel(step.powers.map((k) => `<div class="tut-card card" data-k="${k}"><span class="ic">${POWER_ICON[k]}</span><b>${POWER_INFO[k].name}</b><span>${esc(POWER_INFO[k].desc)}</span></div>`).join(''));
        return (k) => {
          const pw = step.powers[k - 1];
          panel.querySelectorAll('.tut-card').forEach((c) => c.classList.toggle('now', c.dataset.k === pw));
          if (pw) sfx('powerup');
        };
      }
      case 'ready': {
        const vip = P(st.vipId);
        usePanel(`<div class="tut-ready"><div class="big">Ready?</div><div class="sub">${vip ? `${esc(vip.name)} starts the game from their phone` : 'Start the game from the VIP\'s phone'} · or press Space</div></div>`);
        return (k) => { if (k === 1) sfx('fanfare'); };
      }
    }
    return () => {};
  }

  // ---------- round intro ----------
  function renderIntro() {
    const r = st.round;
    if (lastRoundIdx === r.idx && lastPhase === 'intro') return;
    const pal = ['#1E8584', '#F2B33D'];
    $('rays').innerHTML = Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * 360, long = i % 2 === 0;
      return `<i style="height:${long ? 70 : 44}px;background:${pal[i % 2]};transform:rotate(${a}deg) translateY(${long ? 270 : 285}px) ${a > 90 && a < 270 ? '' : ''};animation-delay:${0.3 + i * 0.02}s;opacity:.8"></i>`;
    }).join('');
    const normals = st.rounds.filter((k) => k === 'normal').length;
    if (r.kind === 'finale') {
      $('introKicker').textContent = 'Last call';
      $('introTitle').innerHTML = 'THE <span class="o">FINALE</span>';
      $('introSub').innerHTML = '<span class="badge">2×</span> One card. A different secret target each. A line for every clue';
    } else if (r.kind === 'double') {
      $('introKicker').textContent = r.label;
      $('introTitle').innerHTML = 'DOUBLE <span class="o">POINTS</span>';
      $('introSub').innerHTML = '<span class="badge">2×</span> Every point counts twice';
    } else {
      $('introKicker').textContent = r.label;
      $('introTitle').innerHTML = r.idx === 0 ? 'GET <span class="o">DIALED IN</span>' : 'KEEP IT <span class="o">DIALED</span>';
      $('introSub').innerHTML = r.idx === 0 ? 'Everyone writes a clue at the same time' : `Round ${r.idx + 1} of ${normals} — scores carry over`;
    }
    const sorted = [...st.players].filter((p) => p.connected || p.score).sort((a, b) => b.score - a.score);
    $('introStandings').innerHTML = r.idx === 0 ? '' : '<span class="label">Standings</span>' + sorted.slice(0, 6).map((p, i) =>
      `<span class="chip${i === 0 && p.score > 0 ? ' lead' : ''}"><span class="dot" style="--c:${p.color}"></span>${esc(p.name)}<b>${p.score}</b></span>`).join('');
    Voice.say(r.kind === 'finale' ? 'The Finale! Everyone gets the same card, but a different target. For double points.' : r.kind === 'double' ? `${r.label}. Double points!` : r.idx === 0 ? `${r.label}. Let's get Dialed In!` : r.label, { interrupt: true });
    // retrigger CSS animations
    $('s-intro').querySelectorAll('.burst-star,.intro-kicker,.intro-title,.intro-sub,.standings').forEach((el) => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
  }

  // ---------- twist wheel ----------
  const WHEEL = ['sketch', 'sniper', 'rush', 'oneword', 'emoji'];
  const WHEEL_FILL = { sketch: '#EE6A3A', sniper: '#7AB3A8', rush: '#FBF3E2', oneword: '#74A69A', emoji: '#F2C97A' };
  const WHEEL_INK = { sketch: '#FFF8EA', sniper: '#FFF8EA', rush: '#6E6455', oneword: '#FFF8EA', emoji: '#6E6455' };
  const WHEEL_LABEL = { sketch: 'SKETCH', sniper: 'SNIPER', rush: 'RUSH', oneword: 'ONE WORD', emoji: 'EMOJI' };
  let wheelAngle = 0;
  function drawWheel(svg = $('wheel'), spinId = 'wheelSpin') {
    const R = 236, seg = 360 / WHEEL.length;
    let h = '<g class="rim">';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, big = i % 4 === 0, r1 = R + 16, r2 = big ? R + 34 : R + 24;
      h += `<line x1="${Math.sin(a) * r1}" y1="${-Math.cos(a) * r1}" x2="${Math.sin(a) * r2}" y2="${-Math.cos(a) * r2}" stroke="#F2B33D" stroke-width="${big ? 5 : 3}" stroke-linecap="round"/>`;
      if (big) h += `<circle cx="${Math.sin(a) * (R + 34)}" cy="${-Math.cos(a) * (R + 34)}" r="5" fill="#1E8584"/>`;
    }
    h += `</g><g class="spin" id="${spinId}">`;
    WHEEL.forEach((k, i) => {
      const a0 = (i * seg - seg / 2) * Math.PI / 180, a1 = (i * seg + seg / 2) * Math.PI / 180;
      const p = (a, r) => `${Math.sin(a) * r} ${-Math.cos(a) * r}`;
      h += `<path d="M0 0L${p(a0, R)}A${R} ${R} 0 0 1 ${p(a1, R)}Z" fill="${WHEEL_FILL[k]}" stroke="#FFF8EA" stroke-width="5"/>`;
      h += `<g transform="rotate(${i * seg})"><text x="0" y="${-R + 52}" text-anchor="middle" font-family="Jost" font-weight="700" font-size="30" letter-spacing="2" fill="${WHEEL_INK[k]}">${WHEEL_LABEL[k]}</text>`
        + `<text x="0" y="${-R + 120}" text-anchor="middle" dominant-baseline="central" font-size="54" fill="${WHEEL_INK[k]}" font-family="Jost">${TWIST_INFO[k].icon}</text></g>`;
    });
    h += `</g><circle r="${R}" fill="none" stroke="#1E8584" stroke-width="10"/><circle r="44" fill="#1E8584" stroke="#FFF8EA" stroke-width="7"/><circle r="15" fill="#F2B33D"/>`;
    svg.innerHTML = h;
  }
  drawWheel();

  function renderTwist() {
    const t = st.turn;
    if (!t || wheelTurn === t.no) return;
    wheelTurn = t.no;
    const info = TWIST_INFO[t.twist];
    $('twistName').textContent = ''; $('twistName').classList.remove('show');
    $('twistLine').classList.remove('show');
    $('twistLine').innerHTML = `<span class="ic">${info.icon}</span><span>${info.line(`<span class="dot" style="--c:${col(t.psychicId)};width:16px;height:16px"></span> <b>${esc(nm(t.psychicId))}</b>`)}</span>`;
    const spinEl = $('wheelSpin');
    const idx = WHEEL.indexOf(t.twist), seg = 360 / WHEEL.length;
    const remaining = (st.twistEndsAt || now()) - now();
    const target = Math.ceil(wheelAngle / 360) * 360 + 360 * 5 - idx * seg + (Math.random() - 0.5) * seg * 0.6;
    const land = () => {
      $('twistName').textContent = info.name; $('twistName').classList.add('show');
      $('twistLine').classList.add('show');
      sfx('wheelLand');
      Voice.say(`Twist! ${info.name}. ${info.line(nm(t.psychicId))}`, { interrupt: true });
    };
    if (remaining < 2500) { // joined late: no spin
      spinEl.style.transition = 'none'; spinEl.style.transform = `rotate(${target}deg)`; wheelAngle = target; land(); return;
    }
    const dur = Math.min(3600, remaining - 1600);
    spinEl.style.transition = 'none'; spinEl.style.transform = `rotate(${wheelAngle}deg)`;
    void spinEl.getBoundingClientRect();
    spinEl.style.transition = `transform ${dur}ms cubic-bezier(.12,.72,.18,1)`;
    spinEl.style.transform = `rotate(${target}deg)`;
    const from = wheelAngle; wheelAngle = target;
    // ticks as segments pass the pointer
    const pointer = document.querySelector('.pointer');
    pointer.classList.add('wiggle');
    const t0 = performance.now();
    let lastSeg = Math.floor(from / seg);
    const ease = (x) => 1 - Math.pow(1 - x, 3.2);
    (function tick() {
      const x = Math.min(1, (performance.now() - t0) / dur);
      const ang = from + (target - from) * ease(x);
      const sg = Math.floor((ang + seg / 2) / seg);
      if (sg !== lastSeg) { lastSeg = sg; sfx('wheelTick'); }
      if (x < 1 && wheelTurn === t.no) requestAnimationFrame(tick);
      else { pointer.classList.remove('wiggle'); if (wheelTurn === t.no) land(); }
    })();
  }

  // ---------- play: clue + reveal ----------
  let dialTurn = -1;
  function renderPlay() {
    const t = st.turn;
    const newTurn = dialTurn !== t.no;
    if (newTurn) {
      dialTurn = t.no; revealedTurn = -1; revealDone = false; lastPowerCount = 0;
      dial.clear('needles', 'labels', 'avg', 'pops', 'erasers', 'ghosts');
      dial.setTarget(null);
      dial.setCover(true);
      $('banner').classList.add('hidden'); $('splash').classList.add('hidden');
      document.querySelectorAll('.toastbar').forEach((e) => e.remove());
    }
    // giver line
    const tw = t.twist ? `<span class="tw">${TWIST_INFO[t.twist].icon} ${TWIST_INFO[t.twist].name}</span>` : '';
    $('giver').innerHTML = `<span class="dot" style="--c:${col(t.psychicId)}"></span>${esc(nm(t.psychicId))}'s clue ${tw}`;
    // ends + byline
    $('endL').textContent = '← ' + t.card.left;
    $('endR').textContent = t.card.right + ' →';
    $('byline').textContent = t.card.pack === 'player' && t.card.author ? `✎ Card written by ${t.card.author}` : t.card.pack === 'christmas' ? '❄ Christmas pack' : '';
    // sketch
    const sk = t.twist === 'sketch';
    $('dialRow').classList.toggle('with-sketch', sk);
    $('sketchCard').classList.toggle('hidden', !sk);
    if (sk && newTurn) { sketch.fit(); sketch.play(t.clue.sketch); }
    renderClue(t);
    speakTurn(t);
    renderTimer(t);
    if (st.phase === 'clue') {
      if (t.powerCount > lastPowerCount && !newTurn) toast('⚡ Someone just played a <b>power-up</b>…');
      lastPowerCount = t.powerCount;
      renderScores('lock');
    } else if (st.phase === 'reveal' && revealedTurn !== t.no) {
      revealedTurn = t.no;
      renderControls(); // Next waits for this reveal to finish
      const late = lastPhase === null || t.shown; // this TV (re)loaded into a reveal that already ran
      runReveal(t, late);
    } else if (st.phase === 'reveal' && revealDone) renderScores('final');
  }

  // Read each clue out as it comes up: whose it is, the scale, then the clue. Emoji and sketches are left
  // to the eyes. In the finale the reveal does its own talking.
  let spokenTurn = -1;
  function speakTurn(t) {
    if (st.phase !== 'clue' || spokenTurn === t.no) return;
    spokenTurn = t.no;
    Voice.say([`${nm(t.psychicId)}'s clue.`, `${t.card.left}.`, 'To.', `${t.card.right}.`, ...(t.clue.text ? ['The clue is:', `${t.clue.text}.`] : [])],
      { interrupt: !t.twist }); // let the wheel finish its sentence
  }

  function renderClue(t) {
    const a = $('clueArea');
    const html = t.twist === 'emoji' ? `<div class="emoji-row">${t.clue.emoji.map((e) => `<span class="f">${esc(e)}</span>`).join('')}</div>`
      : t.twist === 'sketch' ? `<div class="clue-hint">${st.phase === 'clue' ? 'What did they draw?' : 'The masterpiece ✎'}</div>`
        : `<div class="clue-text typed"><span class="q">“</span>${esc(t.clue.text)}<span class="q">”</span></div>`;
    if (a.dataset.html !== t.no + html) { a.dataset.html = t.no + html; a.innerHTML = html; }
  }

  let timerLoop = null, lastSec = null;
  function renderTimer(t) {
    const on = st.phase === 'clue' && t.rushEndsAt;
    $('timer').classList.toggle('hidden', !on);
    if (!on) { cancelAnimationFrame(timerLoop); timerLoop = null; return; }
    if (timerLoop) return;
    const total = t.rushEndsAt - now();
    const full = 30000 * (total > 30000 ? total / 30000 : 1);
    (function loop() {
      if (st.phase !== 'clue' || !st.turn?.rushEndsAt) { timerLoop = null; return; }
      const left = Math.max(0, st.turn.rushEndsAt - now());
      const sec = Math.ceil(left / 1000);
      $('timerTxt').textContent = sec;
      $('timerArc').style.strokeDashoffset = 326.7 * (1 - left / full);
      $('timer').classList.toggle('hurry', sec <= 5);
      if (sec !== lastSec && sec <= 5 && sec > 0) sfx('countdown');
      lastSec = sec;
      timerLoop = requestAnimationFrame(loop);
    })();
  }

  function toast(html, ms = 2600) {
    document.querySelectorAll('.toastbar').forEach((e) => e.remove());
    $('s-play').insertAdjacentHTML('beforeend', `<div class="toastbar">${html}</div>`);
    const el = $('s-play').lastElementChild;
    setTimeout(() => el.remove(), ms);
  }

  // scoreboard: mode 'lock' (clue phase) | 'pre' (scores before this turn) | 'final'
  let rowPos = {};
  function renderScores(mode) {
    const t = st.turn, res = t?.results;
    const deltas = res?.deltas || {};
    const score = (p) => mode === 'pre' ? p.score - (deltas[p.id] || 0) : p.score;
    const ps = st.players.filter((p) => p.connected || p.score || t?.psychicId === p.id);
    const sorted = mode === 'lock' ? ps : [...ps].sort((a, b) => score(b) - score(a));
    $('scoresTitle').textContent = mode === 'lock' ? 'Locking in' : 'Scores';
    $('s-play').querySelector('.scores').classList.toggle('compact', ps.length > 7);
    const html = sorted.map((p) => {
      let stt = '';
      if (mode === 'lock') {
        if (!p.connected) stt = '<span class="st off">AWAY</span>';
        else if (p.id === t.psychicId) stt = `<span class="st mic" style="--c:${p.color}"><svg width="20" height="22" viewBox="0 0 20 22" fill="none" stroke="#FFF8EA" stroke-width="2.4" stroke-linecap="round"><rect x="6" y="1.5" width="8" height="12" rx="4" fill="#FFF8EA" stroke="none"/><path d="M2.5 10a7.5 7.5 0 0 0 15 0M10 17.5v3"/></svg></span>`;
        else if (p.locked) stt = '<span class="st ok">✓</span>';
        else stt = '<span class="st wt"><i></i><i></i><i></i></span>';
      } else if (mode === 'final' && deltas[p.id]) stt = `<span class="d${deltas[p.id] < 0 ? ' neg' : ''}">${deltas[p.id] > 0 ? '+' : ''}${deltas[p.id]}</span>`;
      return `<div class="srow2${p.connected ? '' : ' away'}" data-id="${p.id}"><span class="dot" style="--c:${p.color}"></span><span class="n">${esc(p.name)}</span><span class="s">${score(p)}</span>${stt}</div>`;
    }).join('');
    const box = $('scoreRows');
    if (box.dataset.html !== html) {
      // FLIP: animate rows moving to their new order
      const before = {};
      box.querySelectorAll('.srow2').forEach((r) => (before[r.dataset.id] = r.getBoundingClientRect().top));
      box.dataset.html = html; box.innerHTML = html;
      box.querySelectorAll('.srow2').forEach((r) => {
        const b = before[r.dataset.id];
        if (b === undefined) return;
        const dy = b - r.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) r.animate([{ transform: `translateY(${dy / (parseFloat($('stage').style.transform.slice(6)) || 1)}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.4,1.3,.5,1)' });
      });
    }
    const foot = $('scoresFoot');
    if (mode === 'lock') {
      foot.className = 'scores-foot';
      foot.innerHTML = `<span>${t.lockedCount} of ${t.guesserCount} locked in</span><span class="pips">${Array.from({ length: t.guesserCount }, (_, i) => `<i class="${i < t.lockedCount ? 'on' : ''}"></i>`).join('')}</span>`;
    } else if (mode === 'final' && res) {
      foot.className = 'scores-foot note';
      const pp = res.psychic.pts;
      foot.innerHTML = res.avg == null ? 'Nobody guessed this one.' : `${esc(nm(res.psychic.id))} ${pp > 0 ? `earned <b>+${pp}</b> from the average line${res.mindMeld ? ' (incl. Mind Meld!)' : ''}` : 'got nothing from the average line'}.`;
    } else { foot.className = 'scores-foot'; foot.innerHTML = ''; }
  }

  function banner(title, sub, cls = '', ms = 1900) {
    const b = $('banner');
    b.className = 'banner ' + cls;
    b.innerHTML = `<div class="b-in"><div class="b-t">${title}</div>${sub ? `<div class="b-s">${sub}</div>` : ''}</div>`;
    return sleep(ms).then(() => b.classList.add('hidden'));
  }

  function sunSvg(icon, color = '#EE6A3A') {
    let rays = '';
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, l = i % 2 ? 14 : 26;
      rays += `<line x1="${110 + Math.cos(a) * 82}" y1="${110 + Math.sin(a) * 82}" x2="${110 + Math.cos(a) * (82 + l)}" y2="${110 + Math.sin(a) * (82 + l)}" stroke="#F2B33D" stroke-width="5" stroke-linecap="round"/>`;
    }
    return `<svg class="sun" viewBox="0 0 220 220"><g class="rays2">${rays}</g><circle cx="110" cy="110" r="72" fill="#FFF8EA"/><circle cx="110" cy="110" r="62" fill="${color}"/><g transform="translate(80 80) scale(2.5)" fill="none" stroke="#FFF8EA" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icon.replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
  }

  function splash(html, ms = 3000) {
    const s = $('splash');
    s.innerHTML = `<div class="splash">${html}</div>`;
    s.classList.remove('hidden');
    return sleep(ms).then(() => s.classList.add('hidden'));
  }

  const nameSpan = (id) => `<span style="color:${col(id)}">${esc(nm(id).toUpperCase())}</span>`;

  async function runReveal(t, late) {
    const res = t.results, no = t.no;
    const alive = () => st.turn?.no === no && st.phase === 'reveal';
    const sniper = t.twist === 'sniper';
    const guesses = [...res.guesses].sort((a, b) => a.value - b.value);
    const needles = guesses.map((g) => ({ id: g.id, value: g.value, color: col(g.id), label: nm(g.id) }));
    const erasers = res.powers.filter((p) => p.type === 'eraser').map((p) => ({ value: p.value, width: t.eraserWidth, color: col(p.by), label: `${nm(p.by).toUpperCase()}'S ERASER` }));
    const pops = () => guesses.map((g) => ({ id: g.id, text: g.final > 0 ? '+' + g.final : String(g.final), good: g.final > 0 }));
    if (late) {
      dial.setTarget(t.target, t.band, { sniper }); dial.setCover(false);
      dial.setNeedles(needles, { reserve: 62 }); dial.setAvg(res.avg); dial.setErasers(erasers); dial.pop(pops(), 0);
      revealDone = true; renderScores('final'); renderControls();
      socket.emit('tv:revealShown', { no }, () => {});
      return;
    }
    renderScores('pre');
    $('scoresTitle').textContent = 'Reveal';
    if (t.kind === 'finale') await Promise.race([Promise.all([Voice.say([`${nm(t.psychicId)}'s clue:`, `${t.clue.text}.`], { interrupt: true }), sleep(1500)]), sleep(4500)]);
    await sleep(500);
    if (!alive()) return;
    // 1. needles swing in
    if (needles.length) {
      const ps = dial.setNeedles(needles, { reserve: 62, animate: true, stagger: Math.max(320, Math.min(650, 2600 / needles.length)), onEach: () => sfx('tick') });
      await Promise.all(ps); await sleep(800);
    }
    if (!alive()) return;
    // 2. average line
    if (res.avg != null) { sfx('whoosh'); dial.setAvg(res.avg, true); await sleep(900); }
    // 3. drumroll + cover
    sfx('drumroll');
    await sleep(1500);
    if (!alive()) return;
    dial.setTarget(t.target, t.band, { sniper });
    sfx('reveal');
    await dial.openCover();
    if (!alive()) return;
    // 4. erasers
    if (erasers.length) { sfx('erase'); dial.setErasers(erasers, true); await sleep(900); }
    // 5. points
    dial.pop(pops());
    sfx('points');
    await sleep(300 + guesses.length * 180);
    const top = 4 * (sniper ? 2 : 1);
    const bulls = guesses.filter((g) => g.base >= top);
    if (bulls.length) {
      bulls.forEach((g) => dial.burst(g.id));
      sfx('bullseye');
      await banner('Bullseye!', bulls.map((g) => esc(nm(g.id))).join(' & ') + (bulls.some((g) => g.erasedBy) ? ' … but erased!' : ''));
    } else if (guesses.length && guesses.every((g) => g.base === 0)) {
      sfx('miss');
      await banner('Total miss!', 'Not a single point on the board');
    }
    if (!alive()) return;
    if (res.mindMeld) { sfx('mindmeld'); await banner('Mind Meld!', `Everyone scored — +2 bonus for ${esc(nm(res.psychic.id))}`, 'mm', 2200); }
    // 6. power-up splashes
    for (const p of res.powers) {
      if (!alive()) return;
      const by = p.by;
      if (p.type === 'steal') {
        const s = res.steals.find((x) => x.by === by) || { amount: 0 };
        const vp = P(p.victim), bp = P(by);
        sfx('steal');
        await splash(`${sunSvg(POWER_ICON.steal)}<span class="ptag">POWER-UP</span><h2>${nameSpan(by)} used <span class="s">Steal</span><br>on ${nameSpan(p.victim)}!</h2>`
          + `<div class="sub">${s.amount ? `−${s.amount} from ${esc(nm(p.victim))}, +${s.amount} to ${esc(nm(by))}` : `…but ${esc(nm(p.victim))} had nothing to steal!`}</div>`
          + (s.amount && vp && bp ? `<div class="xfer"><span class="chip"><span class="dot" style="--c:${vp.color}"></span>${esc(vp.name)}<b>${vp.score}</b><span class="delta" style="background:${vp.color}">−${s.amount}</span></span><span class="arrow">⟶</span><span class="chip"><span class="dot" style="--c:${bp.color}"></span>${esc(bp.name)}<b>${bp.score}</b><span class="delta" style="background:${bp.color}">+${s.amount}</span></span></div>` : ''), 3400);
      } else if (p.type === 'eraser') {
        const hit = res.guesses.filter((g) => g.erasedBy === by);
        sfx('erase');
        await splash(`${sunSvg(POWER_ICON.eraser, '#1E8584')}<span class="ptag">POWER-UP</span><h2>${nameSpan(by)} used <span class="s">Eraser</span></h2>`
          + `<div class="sub">${hit.length ? `Wiped out ${hit.map((g) => esc(nm(g.id))).join(', ')}!` : 'Nobody was standing there. Swing and a miss!'}</div>`, 2800);
      } else if (p.type === 'double') {
        const g = res.guesses.find((x) => x.id === by);
        sfx('double');
        await splash(`${sunSvg(POWER_ICON.double, '#F2B33D')}<span class="ptag">POWER-UP</span><h2>${nameSpan(by)} went <span class="s">Double Down</span></h2>`
          + `<div class="sub">${g && g.pts > 0 ? `It paid off: ${g.pts / 2} became ${g.pts}!` : 'Double nothing is still nothing…'}</div>`, 2800);
      } else if (p.type === 'peek') {
        sfx('peek');
        await splash(`${sunSvg(POWER_ICON.peek, '#8A55C9')}<span class="ptag">POWER-UP</span><h2>${nameSpan(by)} used <span class="s">Peek</span></h2><div class="sub">They were watching everyone's needles. Sneaky.</div>`, 2400);
      }
    }
    if (!alive()) return;
    // 7. scoreboard
    revealDone = true;
    socket.emit('tv:revealShown', { no }, () => {});
    renderScores('final');
    renderControls();
  }

  // ---------- everyone writes / everyone places lines ----------
  let cdLoop = null, cdSec = null;
  function countdown(num, arc) {
    cancelAnimationFrame(cdLoop);
    const src = () => (st.write || st.lines)?.endsAt, ends = src();
    const key = countdown.key === ends ? countdown.total : Math.max(1, ends - now());
    countdown.key = ends; countdown.total = key;
    (function loop() {
      if (src() !== ends) return;
      const left = Math.max(0, ends - now()), s = Math.ceil(left / 1000);
      num.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (arc) arc.style.strokeDashoffset = 578 * (1 - left / countdown.total);
      num.classList.toggle('hurry', s <= 10);
      if (s !== cdSec && s <= 10 && s > 0) sfx('countdown');
      cdSec = s;
      cdLoop = requestAnimationFrame(loop);
    })();
  }

  function renderWrite() {
    const r = st.round, w = st.write;
    $('wrTitle').textContent = w.finale ? 'THE FINALE' : r.label.toUpperCase();
    $('wrSub').innerHTML = w.finale ? 'Same card for everyone, a different target each <span class="star">✦</span> <b>Double points</b>'
      : `Everyone writes a clue at the same time${r.kind === 'double' ? ' <span class="star">✦</span> <b>Double points</b>' : ''}`;
    $('wrCard').classList.toggle('hidden', !w.finale);
    if (w.finale) $('wrCard').innerHTML = `<span>← ${esc(w.card.left)}</span><span>${esc(w.card.right)} →</span>`;
    const ps = st.players.filter((p) => p.writing);
    const html = ps.map((p) => `<div class="fp${p.written ? ' done' : ''}"><span class="av" style="--c:${p.color}">${esc(p.name[0].toUpperCase())}</span><div><div class="nm">${esc(p.name)}</div><div class="stt">${p.written ? '✓ Written' : p.connected ? '✎ Writing…' : 'Away'}</div></div></div>`).join('');
    const box = $('finPlayers');
    box.classList.toggle('many', ps.length > 5);
    if (box.dataset.html !== html) { box.dataset.html = html; box.innerHTML = html; }
    if (lastPhase !== 'write') Voice.say(w.finale ? ['The card is:', `${w.card.left}.`, 'To.', `${w.card.right}.`, 'Write a clue for your own target.'] : 'Check your phone for your secret target, and write a clue for it.');
    countdown($('finNum'), $('finArc'));
  }

  let lnDial = null;
  function renderLines() {
    const L = st.lines;
    if (!lnDial) { lnDial = new Dial($('lnDial'), 'tv'); lnDial.setCover(true); }
    $('lnL').textContent = '← ' + L.card.left; $('lnR').textContent = L.card.right + ' →';
    const list = L.clues.map((c) => `<div class="lnclue"><span class="dot" style="--c:${col(c.id)}"></span><div><div class="tx">“${esc(c.text)}”</div><div class="by">${esc(nm(c.id))}</div></div></div>`).join('');
    const box = $('lnClues');
    box.classList.toggle('many', L.clues.length > 5);
    if (box.dataset.html !== list) { box.dataset.html = list; box.innerHTML = list; }
    const who = st.players.filter((p) => p.connected && L.clues.some((c) => c.id !== p.id));
    $('lnWho').innerHTML = who.map((p) => `<span class="${p.placed ? 'ok' : ''}"><span class="dot" style="--c:${p.color}"></span>${esc(p.name)}${p.placed ? ' ✓' : ''}</span>`).join('');
    if (lastPhase !== 'lines') Voice.say(['Here are the clues.', ...L.clues.map((c) => `${nm(c.id)}: ${c.text}.`), 'Place a line for each one!'], { interrupt: true });
    countdown($('lnNum'));
  }

  // ---------- final ----------
  const AWARD_ICON = {
    mindmeld: '<svg viewBox="0 0 56 56"><circle cx="21" cy="28" r="14" fill="#1E8584"/><circle cx="35" cy="28" r="14" fill="#EE6A3A" opacity=".9"/><path d="M28 16a14 14 0 0 1 0 24a14 14 0 0 1 0-24z" fill="#F2B33D"/></svg>',
    wildest: '<svg viewBox="0 0 56 56" fill="none" stroke-linecap="round"><path d="M6 42a22 22 0 0 1 44 0" stroke="#1E8584" stroke-width="5"/><path d="M28 42L46 14" stroke="#8A55C9" stroke-width="5"/><circle cx="28" cy="42" r="5" fill="#2A2B33"/><path d="M47 6v8M43 10h8" stroke="#EE6A3A" stroke-width="3"/></svg>',
    clue: '<svg viewBox="0 0 56 56"><path d="M8 10h40v28H22l-10 10v-10H8z" fill="#1E8584"/><path d="M28 14q2 8 10 10q-8 2-10 10q-2-8-10-10q8-2 10-10z" fill="#F2B33D"/></svg>',
    victim: '<svg viewBox="0 0 56 56" fill="none" stroke-linecap="round"><circle cx="26" cy="30" r="18" stroke="#F2B33D" stroke-width="8"/><circle cx="26" cy="30" r="6" fill="#F2B33D"/><path d="M30 26L48 8M40 8h8v8" stroke="#EE6A3A" stroke-width="4.5"/></svg>',
    bullseye: '<svg viewBox="0 0 56 56" fill="none"><circle cx="28" cy="28" r="22" stroke="#EE6A3A" stroke-width="5"/><circle cx="28" cy="28" r="13" stroke="#1E8584" stroke-width="5"/><circle cx="28" cy="28" r="5" fill="#F2B33D"/></svg>',
    fence: '<svg viewBox="0 0 56 56" fill="none" stroke="#C98E1F" stroke-width="4.5" stroke-linecap="round"><path d="M12 48V14l4-6 4 6v34M26 48V14l4-6 4 6v34M40 48V14l4-6 4 6v34M8 22h44M8 38h44"/></svg>',
  };
  let finalShown = false;
  function renderFinal() {
    if (finalShown && lastPhase === 'final') return;
    finalShown = true;
    const sorted = [...st.players].sort((a, b) => b.score - a.score);
    const places = ['1st', '2nd', '3rd'];
    $('podium').innerHTML = sorted.slice(0, 3).map((p, i) => `<div class="pod p${i + 1}"><div class="top" style="display:flex;flex-direction:column;align-items:center">${i === 0 ? `<svg class="crown" viewBox="0 0 100 100"><path d="${STAR_PATH}"/></svg>` : ''}<span class="av" style="--c:${p.color}">${esc(p.name[0].toUpperCase())}</span><span class="nm">${esc(p.name)}</span></div><div class="block"><span class="place">${places[i]}</span><span class="pts">${p.score}</span><span class="pl">PTS</span></div></div>`).join('');
    $('rest').innerHTML = sorted.slice(3).map((p, i) => `<span>${i + 4}th <span class="dot" style="--c:${p.color};width:12px;height:12px"></span> <b>${esc(p.name)}</b> · ${p.score} pts</span>`).join('');
    $('awards').innerHTML = (st.awards || []).map((a, i) => `<div class="award card" style="animation-delay:${2 + i * 0.35}s">${AWARD_ICON[a.key] || ''}<div><div class="k">${esc(a.title)}</div><div class="w">${esc(a.who)}</div><div class="nt">${esc(a.note)}</div></div></div>`).join('') || '<div class="muted">No awards this time.</div>';
    setTimeout(() => sfx('fanfare'), 1500);
  }
  // reset "final" memo when leaving
  socket.on('state', () => { if (st.phase !== 'final') finalShown = false; });
})();
