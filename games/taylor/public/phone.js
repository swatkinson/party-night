// Taylor's Highly Specific Music Game — phone controller. Join with a name, then tap the song.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'taylor-player';
  const SHAPES = ['▲', '◆', '●', '■', '★', '♥'];
  const socket = PARTY.socket();
  let myId = localStorage.getItem(KEY);
  let state = null;
  let error = '';
  let picks = []; // Double Trouble: the two songs being chosen
  let picksFor = -1;
  let shown = '';

  const send = (event, data) => new Promise((res) => socket.emit(event, data, (r) => {
    error = r && r.error ? r.error : '';
    render(true);
    res(r);
  }));

  socket.on('connect', () => { if (myId) send('join', { id: myId }); });
  socket.on('state', (s) => { state = s; render(); });

  const shape = (i) => `<div class="shape" style="background:var(--o${i})">${SHAPES[i]}</div>`;
  const eq = () => `<div class="eq">${Array.from({ length: 7 }, (_, i) => `<i style="animation-delay:${(i * 173) % 900 / 1000}s"></i>`).join('')}</div>`;
  const head = (s) => `<div class="head"><span>${s.round ? `${s.round.icon} ${esc(s.round.name)}` : ''}</span><span><b>${s.me.score}</b> pts</span></div>`;
  const vipSkip = (s, text = 'Skip ▶') => (s.isVip ? `<button class="ghost" id="adv">${text}</button>` : '');

  function render(force) {
    if (!state || !state.me) return renderJoin();
    const s = state;
    // Don't rebuild the screen (and lose a half-made Double Trouble pick) on every timer update
    const key = JSON.stringify([s.phase, s.token, s.step, s.me, s.isVip, s.settings, s.count, s.correct, picks, error]);
    if (key === shown && !force) return;
    shown = key;
    if (picksFor !== s.token) { picks = []; picksFor = s.token; }
    const me = s.me;
    let html = '';
    if (s.phase === 'lobby' || s.phase === 'final') {
      const f = s.final;
      if (f) {
        html += `<div class="result ${me.rank === 1 ? 'good' : 'meh'}"><div class="big">${me.rank === 1 ? '🏆' : me.rank <= 3 ? '🎉' : '🎶'}</div><h1>${me.rank === 1 ? 'You win!' : `You came #${me.rank}`}</h1><div class="pts">${me.score}</div><div>points</div></div>`;
      } else {
        html += `<h1>You're in, ${esc(me.name)}!</h1><p class="muted" style="margin:0">${s.count} player${s.count === 1 ? '' : 's'} so far. Watch the TV.</p>`;
      }
      if (s.isVip) {
        html += `<div class="card"><div class="label">👑 You're the VIP</div>
          <div class="label">Length</div><div class="seg">${Object.entries(s.lengths).map(([k, v]) => `<button data-len="${k}" class="${s.settings.length === k ? 'on' : ''}">${esc(v.label)}</button>`).join('')}</div>
          <div class="label" style="margin-top:14px">Songs from</div><div class="seg">${Object.entries(s.eras).map(([k, v]) => `<button data-era="${k}" class="${s.settings.era === k ? 'on' : ''}">${esc(v.label)}</button>`).join('')}</div></div>
          <button id="start">${f ? 'Play again' : "Everyone's in. Start!"}</button>
          ${f ? '<button class="ghost" id="lobby">Back to lobby</button>' : ''}`;
      } else html += `<div class="wait"><p class="muted">${f ? 'The VIP can start another game.' : 'The 👑 VIP starts the game.'}</p></div>`;
      if (f) html += PARTY.backButton();
    } else if (s.phase === 'intro') {
      html += `${head(s)}<div class="wait"><div class="big">${s.round.icon}</div><div class="label">Round ${s.round.n} of ${s.round.of}</div><h1>${esc(s.round.name)}</h1><p class="muted">${esc(s.round.blurb)}</p></div>${vipSkip(s)}`;
    } else if (s.phase === 'loading') {
      html += `${head(s)}<div class="wait">${eq()}<h2>Get ready…</h2><p class="muted">Song ${s.round.q} of ${s.round.qOf}</p></div>`;
    } else if (s.phase === 'guess') {
      const two = s.picks === 2;
      const locked = me.answer != null;
      const chosen = locked ? [].concat(me.answer) : picks;
      html += head(s);
      if (s.round.key === 'ladder') html += `<div class="worth">${locked ? `Locked in at ${s.ladderPoints[Math.max(0, s.step)]}… or did you?` : `Worth ${s.ladderPoints[Math.max(0, s.step)]} points right now`}</div>`;
      if (two && !locked) html += `<div class="worth">Two songs at once: pick both (${picks.length}/2)</div>`;
      html += `<div class="choices">${s.options.map((o, i) => `<button class="choice ${chosen.includes(i) ? 'sel' : locked ? 'dim' : ''}" data-i="${i}" ${locked ? 'disabled' : ''}>${shape(i)}<div><div class="t">${esc(o.title)}</div><div class="a">${esc(o.artist)}</div></div></button>`).join('')}</div>`;
      if (locked) html += '<p class="muted" style="text-align:center;margin:0">🔒 Locked in. Fingers crossed.</p>';
      else if (two) html += `<button id="lock" ${picks.length === 2 ? '' : 'disabled'}>Lock in both</button>`;
    } else if (s.phase === 'reveal') {
      const hits = typeof me.wasRight === 'number' ? me.wasRight : me.wasRight ? 1 : 0;
      const cls = me.answer == null ? 'meh' : me.gained ? 'good' : 'bad';
      const msg = me.answer == null ? 'Too slow!' : s.picks === 2 ? (hits === 2 ? 'Both! Legend.' : hits === 1 ? 'Got one of them' : 'Neither. Oof.') : hits ? (me.wasFirst ? 'First to know! ⚡' : 'Correct!') : 'Nope!';
      html += `${head(s)}<div class="result ${cls}"><h1>${msg}</h1><div class="pts">+${me.gained}</div><div>#${me.rank} · ${me.score} pts</div></div>
        <div class="choices">${s.options.map((o, i) => (s.correct.includes(i) ? `<div class="choice right">${shape(i)}<div><div class="t">${esc(o.title)}</div><div class="a">${esc(o.artist)}</div></div></div>` : '')).join('')}</div>
        <div class="spacer"></div>${vipSkip(s, 'Next song ▶')}`;
    } else if (s.phase === 'scores') {
      html += `${head(s)}<div class="wait"><div class="big">${me.rank === 1 ? '👑' : '📈'}</div><h1>You're #${me.rank}</h1><p class="muted">${me.score} points after round ${s.round.n}</p></div>${vipSkip(s, 'Next round ▶')}`;
    }
    html += `<p class="err">${esc(error)}</p>`;
    app.innerHTML = html;

    app.querySelectorAll('[data-len]').forEach((b) => { b.onclick = () => send('settings', { length: b.dataset.len }); });
    app.querySelectorAll('[data-era]').forEach((b) => { b.onclick = () => send('settings', { era: b.dataset.era }); });
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    on('start', () => send('start'));
    on('lobby', () => send('backToLobby'));
    on('adv', () => send('advance'));
    on('lock', () => { navigator.vibrate?.(30); send('answer', { choices: picks, token: s.token }); });
    app.querySelectorAll('.choice[data-i]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.i);
        if (s.picks === 2) {
          picks = picks.includes(i) ? picks.filter((x) => x !== i) : picks.length < 2 ? [...picks, i] : [picks[1], i];
          render(true);
        } else { navigator.vibrate?.(30); send('answer', { choice: i, token: s.token }); }
      };
    });
  }

  function renderJoin() {
    if (document.getElementById('f')) return;
    app.innerHTML = `<div style="margin-top:6vh"><div class="logo"><div class="l1" style="font-size:22px">TAYLOR'S</div><div class="grad" style="font-size:44px">Highly Specific</div><div style="font-size:44px">Music Game</div></div></div>
      <p class="muted">2010s hits only. Type your name to join.</p>
      <form id="f" style="display:grid;gap:12px"><input id="name" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Your name"><p class="err" id="jerr">${esc(error)}</p>
      <button>Join</button></form>`;
    document.getElementById('f').onsubmit = async (e) => {
      e.preventDefault();
      const r = await new Promise((res) => socket.emit('join', { name: document.getElementById('name').value }, res));
      if (r && r.id) { myId = r.id; localStorage.setItem(KEY, r.id); error = ''; } else { error = r?.error || ''; document.getElementById('jerr').textContent = error; }
    };
  }
  render();
})();
