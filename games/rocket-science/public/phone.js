// Rocket Science — phone controller. Joins with a name, then shows only what this player needs.
(() => {
  const app = document.getElementById('app');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const KEY = 'rocket-science-player'; // per-game localStorage key, so games don't share ids
  const socket = PARTY.socket(); // this room's channel; PARTY comes from party.js (served by the hub)
  let myId = localStorage.getItem(KEY);
  let state = null;
  let error = '';

  const send = (event, data) => new Promise((res) => socket.emit(event, data, (r) => {
    error = r && r.error ? r.error : '';
    render();
    res(r);
  }));

  socket.on('connect', () => { if (myId) send('join', { id: myId }); });
  socket.on('state', (s) => { state = s; render(); });

  function render() {
    if (!state || !state.me) {
      app.innerHTML = `<h1>Rocket Science</h1><p class="muted">Type your name to join.</p>
        <form id="f"><input id="name" maxlength="16" autocomplete="off" placeholder="Your name" value=""><p class="err">${esc(error)}</p>
        <button>Join</button></form>`;
      document.getElementById('f').onsubmit = async (e) => {
        e.preventDefault();
        const r = await send('join', { name: document.getElementById('name').value });
        if (r && r.id) { myId = r.id; localStorage.setItem(KEY, r.id); }
      };
      return;
    }
    const { me } = state;
    if (state.phase === 'lobby') {
      app.innerHTML = `<h1>You're in, ${esc(me.name)}!</h1>
        <p class="muted">${state.count} player${state.count === 1 ? '' : 's'} so far. Look at the TV.</p>
        ${state.isVip ? '<button id="start">Everyone\'s in, start</button>' : '<p class="muted">The VIP starts the game.</p>'}
        <p class="err">${esc(error)}</p>`;
      const b = document.getElementById('start');
      if (b) b.onclick = () => send('start');
    } else if (state.phase === 'playing') {
      app.innerHTML = `<h1>${esc(me.name)}: ${me.score}</h1><button class="tapbtn" id="tap">Tap!</button>
        ${state.isVip ? '<button id="finish" style="background:var(--panel)">End the game</button>' : ''}<p class="err">${esc(error)}</p>`;
      document.getElementById('tap').onclick = () => send('tap');
      const f = document.getElementById('finish');
      if (f) f.onclick = () => send('finish');
    } else if (state.phase === 'over') {
      // Every game's last phone screen ends with PARTY.backButton(), so players can leave for the next game
      app.innerHTML = `<h1>${me.score} point${me.score === 1 ? '' : 's'}!</h1>
        ${state.isVip ? '<button id="lobby">Play again</button>' : '<p class="muted">The VIP can start another game.</p>'}
        ${PARTY.backButton()}<p class="err">${esc(error)}</p>`;
      const l = document.getElementById('lobby');
      if (l) l.onclick = () => send('backToLobby');
    }
  }
  render();
})();
