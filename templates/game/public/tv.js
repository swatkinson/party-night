// __TITLE__ — TV screen. Renders whatever state the server sends; never decides anything itself.
(() => {
  const stage = document.getElementById('stage');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  // Socket.IO lives under this game's prefix (e.g. /my-game/socket.io)
  const socket = io({ path: new URL('socket.io', location.href).pathname });

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('state', (s) => {
    if (s.phase === 'lobby') {
      stage.innerHTML = `
        <h1>__TITLE__</h1>
        <div class="lobby">
          <div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="url muted">${esc(s.joinUrl)}</div></div>
          <div>
            <div class="muted" style="font-size:30px">${s.players.length ? 'Waiting for the VIP to start…' : 'Scan the code to join'}</div>
            <div class="players">${s.players.map((p) => `<div class="player ${p.connected ? '' : 'off'}">${p.id === s.vipId ? '👑 ' : ''}${esc(p.name)}</div>`).join('')}</div>
          </div>
        </div>`;
    } else if (s.phase === 'playing') {
      stage.innerHTML = `<h1>Tap your phones!</h1><div class="big">${s.taps}</div>
        <div class="players">${s.players.map((p) => `<div class="player">${esc(p.name)}: ${p.score}</div>`).join('')}</div>`;
    }
  });
})();
