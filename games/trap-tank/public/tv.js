// Trap Tank — TV screen. Renders whatever state the server sends; never decides anything itself.
// A scene is rebuilt only when the phase (or the pitch) changes, so animations aren't restarted by
// every vote or lock-in; smaller bits are patched in place.
(() => {
  const stage = document.getElementById('stage');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const $ = (q) => stage.querySelector(q);
  const socket = PARTY.socket();
  const art = {}; // drawings by key, sent once by the server
  const REACTS = ['💰', '🔥', '😂', '😬', '🤯'];
  let s = null, sceneKey = '', endsAt = 0, lastTick = -1, timers = [], stopReplay = null, soundOn = false;

  const fit = () => { stage.style.transform = `translate(-50%, -50%) scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  const enableSound = () => { if (Sound.unlock()) { soundOn = true; const h = $('.sound-hint'); if (h) h.remove(); } };
  addEventListener('pointerdown', enableSound);
  addEventListener('keydown', (e) => {
    enableSound();
    if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
    if (e.key.toLowerCase() === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleTheme();
    if ((e.key === ' ' || e.key === 'Enter') && s) {
      e.preventDefault();
      if (e.repeat) return; // a held key is one press
      if (s.phase === 'lobby') socket.emit('start', {}, () => {});
      else if (s.phase === 'final') socket.emit('again', {}, () => {});
      else socket.emit('advance', { step: s.step }, () => {});
    }
  });

  const toggleTheme = () => { if (s?.phase === 'lobby') socket.emit('theme', { theme: Theme.other() }, () => {}); };

  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('art', (a) => { Object.assign(art, a); fillSheets(); });
  socket.on('reaction', ({ k, name }) => floatReaction(k, name));
  socket.on('state', (next) => {
    const prev = s;
    s = next;
    endsAt = s.left ? Date.now() + s.left : 0;
    Theme.apply(s.theme, s.phase);
    Sound.ambience(['lobby', 'brief', 'draw'].includes(s.phase) ? Theme.now.sounds.ambience : null);
    const key = [s.theme, s.phase, s.round, s.pitch?.idx ?? ''].join('|');
    if (key !== sceneKey) { sceneKey = key; build(prev); } else patch(prev);
  });

  // ---------- helpers ----------
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const roomChip = (r) => `${r.icon} ${esc(r.name)}`;
  const sheet = (k, cls = '') => `<div class="sheet paper ${cls}" data-art="${esc(k)}"><canvas width="1000" height="750"></canvas></div>`;
  function fillSheets() {
    stage.querySelectorAll('[data-art]').forEach((el) => {
      const c = el.querySelector('canvas');
      if (c && !el.dataset.drawn && art[el.dataset.art]) {
        el.dataset.drawn = '1';
        if (el.dataset.replay) { stopReplay?.(); stopReplay = Art.replay(c, art[el.dataset.art], 4200); } else Art.render(c, art[el.dataset.art]);
      }
    });
  }
  const timerHtml = () => '<div class="timer" id="timer"></div>';
  const playersHtml = () => s.players.map((p) => `<div class="player ${p.connected ? '' : 'off'}">${p.id === s.vipId ? '👑 ' : ''}${esc(p.name)}${p.trophies ? ` <span class="t">🏆${p.trophies}</span>` : ''}</div>`).join('');

  // Runs every frame: the clock and the pitch ring
  function frame() {
    const t = $('#timer');
    const left = endsAt ? Math.max(0, endsAt - Date.now()) : 0;
    const secs = Math.ceil(left / 1000);
    if (t) {
      t.textContent = endsAt ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : '';
      t.classList.toggle('hot', !!endsAt && secs <= 10);
    }
    const ring = $('#ring circle.fg');
    if (ring && s?.pitch) {
      const total = s.settings.pitchSecs * 1000;
      ring.style.strokeDashoffset = String(440 * (1 - left / total));
      $('#ring b').textContent = secs;
    }
    const bar = $('#bar');
    if (bar && s) bar.style.transform = `scaleX(${left / (s.phase === 'draw' ? s.settings.drawSecs * 1000 : 45000)})`;
    if (endsAt && secs <= 5 && secs > 0 && secs !== lastTick && ['draw', 'pitch', 'vote'].includes(s?.phase)) { lastTick = secs; Sound.tick(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function floatReaction(k, name) {
    if (s?.phase !== 'pitch') return;
    const el = document.createElement('div');
    el.className = 'react';
    el.style.left = (1000 + Math.random() * 480) + 'px';
    el.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    el.innerHTML = `${REACTS[k] || '🔥'}<small>${esc(name)}</small>`;
    stage.appendChild(el);
    setTimeout(() => el.remove(), 2700);
    if (k === 0) Sound.chaching(); else Sound.pop();
  }

  const BURST = (word, { fill, ink } = Theme.now.burst) => `<svg viewBox="0 0 400 260" width="440"><polygon points="200,0 236,70 320,20 292,96 400,100 310,150 380,230 270,190 240,260 196,196 140,258 130,186 20,236 80,160 0,110 96,96 60,20 156,66" fill="${fill}" stroke="${ink}" stroke-width="10"/><text x="200" y="152" text-anchor="middle" font-family="Lucky, sans-serif" font-size="74" fill="${ink}">${word}</text></svg>`;
  const BONKS = ['BONK!', 'THWACK!', 'SPLAT!', 'KA-BOING!', 'WHAM!', 'SPLOOSH!', 'CLANG!'];

  // ---------- scenes ----------
  function build(prev) {
    timers.forEach(clearTimeout); timers = [];
    stopReplay?.(); stopReplay = null;
    stage.querySelectorAll('.react').forEach((el) => el.remove());
    lastTick = -1;
    const scene = document.createElement('div');
    scene.className = 'scene';
    scene.innerHTML = (SCENES[s.phase] || (() => ''))(prev);
    stage.querySelector('.scene')?.remove();
    stage.prepend(scene);
    if (!soundOn && !Sound.ok()) stage.insertAdjacentHTML('beforeend', $('.sound-hint') ? '' : '<div class="sound-hint">🔊 Click or press a key for sound</div>');
    fillSheets();
    (ENTER[s.phase] || (() => {}))(prev);
  }

  function patch(prev) {
    if (s.phase === 'lobby') {
      $('#players').innerHTML = playersHtml();
      $('#settings').innerHTML = settingsLine();
      $('#waiting').textContent = waitingLine();
      if (prev && s.players.length > prev.players.length) Sound.join();
    }
    if (s.phase === 'brief' || s.phase === 'draw') {
      const doneBefore = new Set((prev?.house || []).filter((h) => h.done).map((h) => h.pid));
      for (const h of s.house || []) {
        const el = stage.querySelector(`[data-room="${h.pid}"]`);
        if (!el) continue;
        el.classList.toggle('done', h.done);
        el.querySelector('.st').textContent = h.done ? '✔ trap ready' : 'drawing…';
        if (h.done && !doneBefore.has(h.pid)) Sound.lock();
      }
    }
    if (s.phase === 'pitch') { const g = $('#gone'); if (g) g.style.display = s.pitch.here ? 'none' : 'block'; }
    if (s.phase === 'vote') {
      const v = $('#voters');
      if (v) v.innerHTML = votersHtml();
      if (prev && s.voted.length > (prev.voted || []).length) Sound.lock();
    }
  }

  const settingsLine = () => `${Theme.now.words.roundsIcon} ${s.settings.rounds} round${s.settings.rounds === 1 ? '' : 's'} · ✏️ ${s.settings.drawSecs}s to draw · 🎤 ${s.settings.pitchSecs}s to pitch`;
  const waitingLine = () => (s.players.length < 3 ? `Need ${3 - s.players.length} more inventor${3 - s.players.length === 1 ? '' : 's'} (3 to 10)` : 'The VIP starts the game from their phone, or press Space');
  const votersHtml = () => s.players.filter((p) => s.voters.includes(p.id)).map((p) => `<span class="${s.voted.includes(p.id) ? 'in' : ''}">${esc(p.name)}</span>`).join('');
  const houseHtml = () => {
    const n = (s.house || []).length;
    return `<div class="house"><div class="roof"><div class="chim"></div></div><div class="walls ${n <= 3 ? 'n3' : n === 4 || n === 8 ? 'n4' : ''}">${(s.house || []).map((h, i) => `<div class="rm ${h.done ? 'done' : ''}" data-room="${esc(h.pid)}" style="animation-delay:${0.15 * i}s">
      <div class="ic">${h.room.icon}</div><div class="nm">${esc(h.room.name)}</div><div class="who">${esc(h.name)}</div><div class="st">${h.done ? '✔ trap ready' : 'drawing…'}</div></div>`).join('')}</div></div>`;
  };

  const SCENES = {
    lobby: () => `<div class="lobby">
        <div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="code">Room <b>${esc(s.room)}</b></div><div class="url muted">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
        <div style="flex:1">
          <div class="logo">TRAP<br><span>TANK</span></div>
          <div class="pitchline">${Theme.now.words.premise}</div>
          <div class="hazard" style="width:520px;margin:18px 0"></div>
          <div class="muted" style="font-size:30px" id="waiting">${waitingLine()}</div>
          <div class="players" id="players">${playersHtml()}</div>
          <div class="settings muted" id="settings">${settingsLine()}</div>
        </div>
      </div>${Theme.switchHtml('<kbd>C</kbd>')}`,
    brief: () => `<div class="topbar"><div class="roundtag">ROUND ${s.round} OF ${s.rounds}</div><div class="roundtag" style="color:var(--muted)">Midnight is coming…</div></div>
      <h1 style="text-align:center;margin-top:6px">Defend your room!</h1>
      <div class="twist" style="margin-top:18px"><b>TONIGHT:</b>${esc(s.twist)}</div>
      ${houseHtml()}`,
    draw: () => `<div class="topbar"><div class="roundtag">ROUND ${s.round} OF ${s.rounds} · DRAW YOUR TRAP</div>${timerHtml()}</div>
      <div class="bar"><div id="bar"></div></div>
      <div class="twist" style="margin-top:18px;font-size:30px"><b>TONIGHT:</b>${esc(s.twist)}</div>
      ${houseHtml()}
      <div class="muted" style="text-align:center;font-size:26px;margin-top:16px">Use at least one of the items on your phone. Your secret pitch card is on there too.</div>`,
    pitch: () => {
      const p = s.pitch;
      return `<div class="spot"></div>
      <div class="topbar"><div class="roundtag">ROUND ${s.round} · PITCH ${p.idx + 1} OF ${p.total}</div><div class="roundtag" style="color:var(--muted)">TONIGHT: ${esc(s.twist)}</div></div>
      <div class="pitch">
        <div class="sheet paper big-sheet" data-art="${esc(p.key)}" data-replay="1"><canvas width="1000" height="750"></canvas><div class="tape l"></div><div class="tape r"></div></div>
        <div class="info">
          <div class="label">NOW PITCHING TO THE DEN</div>
          <div class="who">${esc(p.name)}</div>
          <div class="trap">“${esc(p.trap)}”</div>
          <div class="room">Defending the <b>${roomChip(p.room)}</b></div>
          <div class="items">${p.items.map((i) => `<span class="chip">${esc(i)}</span>`).join('')}</div>
          <div class="gone" id="gone" style="display:${p.here ? 'none' : 'block'}">${esc(p.name)} has left the building. The Den will have to imagine the pitch.</div>
          <div class="ring" id="ring"><svg width="150" height="150"><circle cx="75" cy="75" r="70" stroke="rgba(255,255,255,.15)" stroke-width="10" fill="none"/><circle class="fg" cx="75" cy="75" r="70" stroke="#FFC93C" stroke-width="10" fill="none" stroke-dasharray="440" stroke-linecap="round"/></svg><b></b></div>
        </div>
      </div>`;
    },
    vote: () => `<div class="topbar"><h1>The Den votes</h1>${timerHtml()}</div>
      <div class="muted" style="font-size:30px;margin-top:6px">One investment each, on your phone. Only first place gets built.</div>
      <div class="grid">${s.entrants.map((e, i) => `<div class="card" style="animation-delay:${i * 0.08}s">${sheet(e.key)}<div class="tt">“${esc(e.trap)}”</div><div class="by">${esc(e.name)} · ${roomChip(e.room)}</div></div>`).join('')}</div>
      <div class="voters" id="voters">${votersHtml()}</div>`,
    reveal: () => `<div class="topbar"><div class="roundtag">ROUND ${s.round} OF ${s.rounds} · MIDNIGHT</div></div>
      <div class="reveal" id="reveal"><div class="drum">The Den has decided…</div></div>`,
    final: () => {
      const champs = s.players.filter((p) => s.champions.includes(p.id));
      return `<div class="topbar"><div class="roundtag">${Theme.now.words.finalTag}</div><div class="roundtag" style="color:var(--muted)">Rocco and Dwayne are in the back of a police car</div></div>
      <div class="champ">${champs.length ? `<span class="trophy">🏆</span><div class="w">${champs.map((p) => esc(p.name)).join(' & ')}</div><div style="font-size:34px">${champs.length > 1 ? 'share the title of' : 'is crowned'} Master Trapsmith with ${champs[0].trophies} trap${champs[0].trophies === 1 ? '' : 's'} built</div>`
        : '<div class="w">Nobody won.</div><div style="font-size:34px">The Den never agreed on anything. The burglars took the sofa.</div>'}</div>
      <h2 style="text-align:center;margin-bottom:14px">The traps that got built</h2>
      <div class="hall">${s.hall.map((h, i) => `<div class="card" style="animation-delay:${i * 0.12}s">${sheet(h.key)}<div class="tt">“${esc(h.trap)}”</div><div class="by">${esc(h.name)} · Round ${h.round} · ${esc(h.room)}</div></div>`).join('') || '<div class="muted" style="font-size:30px">None. Not one.</div>'}</div>
      <div class="muted" style="text-align:center;font-size:26px;margin-top:auto">The VIP can play again from their phone, or press Space.</div>`;
    },
  };

  const ENTER = {
    lobby: () => { const b = $('#theme'); b.onclick = () => { b.blur(); toggleTheme(); }; }, // blurred so Space still starts the game
    brief: () => { Sound[Theme.now.sounds.brief](); },
    draw: () => { Sound.whoosh(); },
    pitch: () => { Sound.whoosh(); },
    vote: () => { Sound.chaching(); },
    final: () => { Sound.fanfare(); later(900, () => Sound.fanfare()); },
    reveal: () => {
      const r = s.result, box = $('#reveal');
      Sound.drumroll(2.2);
      later(2400, () => {
        if (!r.winners.length) return noWinner(box);
        const one = r.winners.length === 1;
        const w = one ? 760 : Math.min(560, 1400 / r.winners.length - 30);
        box.innerHTML = r.winners.map((e) => `<div class="win"><div class="sheet paper" data-art="${esc(e.key)}" style="width:${w}px;height:${w * 0.75}px"><canvas width="1000" height="750"></canvas></div><div class="stamp">BUILT!</div></div>`).join('')
          + `<div class="caption" id="cap"></div>`;
        fillSheets();
        later(350, () => Sound.stamp());
        const e = r.winners[0];
        later(1500, () => {
          $('#cap').innerHTML = `Midnight. Rocco creeps into the <b>${esc(e.room.name)}</b>…`;
          box.insertAdjacentHTML('beforeend', `<div class="burglar walk" id="burglar">${Theme.now.burglars.sneak}</div>`);
          let n = 0; const steps = setInterval(() => { Sound.step(); if (++n > 7) clearInterval(steps); }, 320); timers.push(steps);
        });
        later(4200, () => {
          const b = $('#burglar'); if (!b) return;
          b.classList.replace('walk', 'fly');
          box.insertAdjacentHTML('beforeend', `<div class="burst">${BURST(BONKS[Math.floor(Math.random() * BONKS.length)])}</div>`);
          const sc = stage.querySelector('.scene'); sc.classList.add('shake'); later(520, () => sc.classList.remove('shake'));
          Sound.bonk(); later(250, () => Sound.boing());
        });
        later(6200, () => {
          const names = r.winners.map((x) => esc(x.name)).join(' & ');
          box.innerHTML = `<div class="banner">
            <div style="display:flex;gap:30px;justify-content:center;margin-bottom:20px">${r.winners.map((x) => sheet(x.key, '')).join('')}</div>
            <div class="w">${names} ${one ? 'wins' : 'win'} the round!</div>
            <div class="v">${r.entrants === 1 ? 'The only trap in the Den, so it got built without a vote.' : `“${r.winners.map((x) => esc(x.trap)).join('” and “')}” · ${r.votes} vote${r.votes === 1 ? '' : 's'} from the Den${one ? '' : ' each: a dead heat'}`}</div>
            <div class="tally">${s.players.map((p) => `<span>${esc(p.name)} 🏆${p.trophies}</span>`).join('')}</div>
            <div class="muted" style="font-size:24px;margin-top:16px">${s.round < s.rounds ? 'Next round coming up…' : 'And that was the last burglar of the night…'}</div>
          </div>`;
          box.querySelectorAll('.sheet').forEach((el) => { el.style.width = '300px'; el.style.height = '225px'; });
          fillSheets();
          Sound.fanfare();
        });
      });
    },
  };

  function noWinner(box) {
    Sound.sad();
    const [tv, bag] = Theme.now.burglars.loot;
    box.innerHTML = `<div class="banner"><div class="w">The Den built nothing.</div><div class="v">No votes, no traps. Rocco and Dwayne stroll in the front door…</div></div><div class="burglar steal" style="bottom:40px">${tv}</div>`;
    later(900, () => box.insertAdjacentHTML('beforeend', `<div class="burglar steal" style="bottom:40px">${bag}</div>`));
  }
})();
