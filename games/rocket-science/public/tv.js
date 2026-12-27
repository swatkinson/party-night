// Rocket Science — TV screen. Renders whatever state the server sends; never decides anything itself.
(() => {
  const stage = document.getElementById('stage');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const socket = PARTY.socket(); // this room's channel; PARTY comes from party.js (served by the hub)

  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1600, innerHeight / 900)})`; };
  addEventListener('resize', fit);
  fit();

  socket.on('connect', () => socket.emit('tv:hello'));
  socket.on('state', (s) => {
    if (s.phase === 'lobby') {
      stage.innerHTML = `
        <h1>Rocket Science</h1>
        <div class="lobby">
          <div><div class="qr"><img src="qr.png" alt="Scan to join"></div><div class="code">Room <b>${esc(s.room)}</b></div><div class="url muted">${esc(s.joinUrl.replace(/^https?:\/\//, ''))}</div></div>
          <div>
            <div class="muted" style="font-size:30px">${s.players.length ? 'Waiting for the VIP to start…' : 'Scan the code to join'}</div>
            <div class="players">${s.players.map((p) => `<div class="player ${p.connected ? '' : 'off'}">${p.id === s.vipId ? '👑 ' : ''}${esc(p.name)}</div>`).join('')}</div>
          </div>
        </div>`;
    } else if (s.phase === 'playing') {
      stage.innerHTML = `<h1>Tap your phones!</h1><div class="big">${s.taps}</div>
        <div class="players">${s.players.map((p) => `<div class="player">${esc(p.name)}: ${p.score}</div>`).join('')}</div>`;
    } else if (s.phase === 'over') {
      const ranked = [...s.players].sort((a, b) => b.score - a.score);
      stage.innerHTML = `<h1>That's the game!</h1><div class="big">${esc(ranked[0]?.name)} wins</div>
        <div class="players">${ranked.map((p) => `<div class="player">${esc(p.name)}: ${p.score}</div>`).join('')}</div>`;
    }
  });
})();
