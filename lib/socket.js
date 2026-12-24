// Socket.IO for one game, on the shared http server, under the game's prefix.
// Client side: io({ path: BASE + '/socket.io' }) — see templates/game for the pattern.
const { Server } = require('socket.io');

function createIo(ctx, opts = {}) {
  return new Server(ctx.server, {
    path: ctx.base + '/socket.io',
    // Several games share one http server, so a game must not destroy WebSocket upgrades meant for another
    destroyUpgrade: false,
    maxHttpBufferSize: 1e6,
    ...opts,
  });
}

module.exports = { createIo };
